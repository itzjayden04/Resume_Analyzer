/**
 * Turns an uploaded file into plain text, entirely in the browser.
 * Supported: PDF, DOCX, DOC (Word 97-2003), ODT, RTF, TXT, MD, HTML.
 */
import CFB from '../vendor/cfb.mjs';

export const ACCEPTED = ['pdf', 'docx', 'doc', 'odt', 'rtf', 'txt', 'md', 'html', 'htm'];
export const MAX_BYTES = 10 * 1024 * 1024;

/** An error whose message is safe and useful to show to the user. */
export class ResumeFileError extends Error {}

/**
 * @param {string} name file name, used for its extension
 * @param {ArrayBuffer} buffer file contents
 * @returns {Promise<string>} text with one line per paragraph or visual line
 */
export async function extractText(name, buffer) {
  const extension = name.includes('.') ? name.split('.').pop().toLowerCase() : '';
  if (!ACCEPTED.includes(extension)) {
    throw new ResumeFileError(`This file type isn't supported. Use one of: ${ACCEPTED.join(', ')}.`);
  }
  if (buffer.byteLength > MAX_BYTES) throw new ResumeFileError('This file is larger than 10 MB. Upload a smaller one.');
  if (buffer.byteLength === 0) throw new ResumeFileError('This file is empty.');

  const bytes = new Uint8Array(buffer);
  let text;
  try {
    text = await readByContent(bytes, extension);
  } catch (error) {
    if (error instanceof ResumeFileError) throw error;
    console.error(error);
    throw new ResumeFileError("This file couldn't be read. It may be damaged; try saving it again as PDF or DOCX.");
  }
  text = tidy(text);
  if (text.replace(/\s/g, '').length < 40) {
    throw new ResumeFileError(extension === 'pdf'
      ? 'No text was found in this PDF. It is probably a scanned image; export a text PDF from Word instead.'
      : 'This file contains almost no text to analyze.');
  }
  return text;
}

/** Trust the file's signature first: resumes are often saved with a wrong extension. */
function readByContent(bytes, extension) {
  const head = String.fromCharCode(...bytes.subarray(0, 8));
  if (head.startsWith('%PDF') || extension === 'pdf') return readPdf(bytes);
  if (head.startsWith('PK')) return readZip(bytes);
  if (head.startsWith('\xD0\xCF\x11\xE0')) return readDoc(bytes);
  if (head.startsWith('{\\rtf')) return readRtf(decodeText(bytes));
  if (extension === 'docx' || extension === 'odt') throw new Error('Not a zip-based document');
  const text = decodeText(bytes);
  // Some job sites export HTML pages named ".doc".
  if (extension.startsWith('htm') || /^\s*<(?:!doctype|html)/i.test(text)) return readHtml(text);
  if (extension === 'doc') throw new Error('Not a Word binary document');
  return text;
}

function tidy(text) {
  return text
    .normalize('NFKC') // splits ligatures such as "ﬁ" that PDFs often contain
    .replace(/\r\n?/g, '\n')
    .replace(/[\u200b-\u200d\ufeff\u00ad]/g, '')
    .replace(/[^\S\n\t]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function decodeText(bytes) {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder('utf-16be').decode(bytes);
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
}

/* ---------- PDF ---------- */

async function readPdf(bytes) {
  const pdfjs = await import('../vendor/pdf.min.mjs'); // loaded only when needed
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('../vendor/pdf.worker.min.mjs', import.meta.url).href;
  const task = pdfjs.getDocument({ data: bytes, isEvalSupported: false, verbosity: 0 });
  try {
    const pdf = await task.promise;
    const pages = [];
    for (let number = 1; number <= pdf.numPages; number += 1) {
      const page = await pdf.getPage(number);
      pages.push(linesFromItems((await page.getTextContent()).items));
    }
    return pages.join('\n');
  } catch (error) {
    if (error.name === 'PasswordException') {
      throw new ResumeFileError('This PDF is password protected. Remove the password and upload it again.');
    }
    throw error;
  } finally {
    await task.destroy();
  }
}

/** Rebuild lines from positioned text fragments, keeping the PDF's own reading order. */
function linesFromItems(items) {
  let text = '';
  let previous = null;
  for (const item of items) {
    if (!item.str) continue;
    const [, , , , x, y] = item.transform;
    const height = item.height || previous?.height || 10;
    if (previous) {
      const drop = Math.abs(previous.y - y);
      if (drop > height * 1.8) text += '\n\n';
      else if (drop > height * 0.5) text += '\n';
      else if (x - previous.end > height * 0.15 && !/\s$/.test(text)) text += ' ';
    }
    text += item.str;
    previous = { y, end: x + item.width, height };
  }
  return text;
}

/* ---------- DOCX and ODT: zipped XML ---------- */

function readZip(bytes) {
  const zip = CFB.read(bytes, { type: 'array' });
  const read = (wanted) => zip.FullPaths
    .map((path, i) => [path.replace(/^Root Entry\//, ''), zip.FileIndex[i]])
    .filter(([path]) => wanted.test(path))
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([, file]) => new TextDecoder().decode(new Uint8Array(file.content)));

  const body = read(/^word\/document\d*\.xml$/);
  if (body.length) {
    // Contact details are often placed in the page header, so read that first.
    return [...read(/^word\/header\d*\.xml$/), ...body].map(docxToText).join('\n');
  }
  const odt = read(/^content\.xml$/);
  if (odt.length) {
    const header = read(/^styles\.xml$/)[0]?.match(/<style:header>[\s\S]*?<\/style:header>/)?.[0] ?? '';
    return `${odtToText(header)}\n${odtToText(odt[0])}`;
  }
  throw new Error('Zip file is not a DOCX or ODT document');
}

function docxToText(xml) {
  return decodeEntities(xml
    .replace(/<mc:Fallback>[\s\S]*?<\/mc:Fallback>/g, '') // duplicate copy of text boxes
    .replace(/<w:(?:instrText|delText)\b[^>]*>[\s\S]*?<\/w:(?:instrText|delText)>/g, '')
    .replace(/<w:p\b[^>]*>(?=(?:(?!<\/w:p>)[\s\S])*?<w:(?:numPr>|pStyle w:val="List))/g, '\n• ') // list items
    .replace(/<w:tab\/>/g, '\t')
    .replace(/<w:(?:br|cr)\b[^>]*\/>|<\/w:p>/g, '\n')
    .replace(/<[^>]+>/g, ''));
}

function odtToText(xml) {
  return decodeEntities(xml
    .replace(/^[\s\S]*?<office:body>/, '')
    .replace(/<text:list-item\b[^>]*>/g, '• ')
    .replace(/<text:tab\/>/g, '\t')
    .replace(/<text:s\b[^>]*\/>/g, ' ')
    .replace(/<text:line-break\/>|<\/text:(?:p|h)>/g, '\n')
    .replace(/<[^>]+>/g, ''));
}

/* ---------- DOC: Word 97-2003 binary ---------- */

/**
 * A .doc stores its text in pieces. The header (FIB) gives the location of the
 * piece table, and each entry says where a piece is and how it is encoded.
 * Reference: Microsoft [MS-DOC], section 2.4.1 "Retrieving Text".
 */
function readDoc(bytes) {
  const container = CFB.read(bytes, { type: 'array' });
  const stream = (name) => {
    const entry = CFB.find(container, name);
    return entry && new Uint8Array(entry.content);
  };
  const word = stream('/WordDocument');
  if (!word) throw new Error('No WordDocument stream');
  const fib = new DataView(word.buffer, word.byteOffset, word.byteLength);
  const flags = fib.getUint16(0x0a, true);
  if (flags & 0x0100) throw new ResumeFileError('This document is password protected. Remove the password and upload it again.');

  const table = stream(flags & 0x0200 ? '/1Table' : '/0Table');
  if (!table) throw new Error('No table stream');
  const view = new DataView(table.buffer, table.byteOffset, table.byteLength);
  let position = fib.getUint32(0x01a2, true);
  while (view.getUint8(position) === 0x01) position += 3 + view.getUint16(position + 1, true); // skip formatting
  if (view.getUint8(position) !== 0x02) throw new Error('Piece table not found');

  const size = view.getUint32(position + 1, true);
  const start = position + 5;
  const count = (size - 4) / 12;
  let text = '';
  for (let i = 0; i < count; i += 1) {
    const length = view.getUint32(start + (i + 1) * 4, true) - view.getUint32(start + i * 4, true);
    const pointer = view.getUint32(start + (count + 1) * 4 + i * 8 + 2, true);
    const compressed = (pointer & 0x40000000) !== 0;
    const offset = pointer & 0x3fffffff;
    text += compressed
      ? new TextDecoder('windows-1252').decode(word.subarray(offset / 2, offset / 2 + length))
      : new TextDecoder('utf-16le').decode(word.subarray(offset, offset + length * 2));
  }
  return text
    .replace(/\x13[^\x13-\x15]*\x14/g, '') // field codes such as HYPERLINK; keep the visible text
    .replace(/\x13[^\x13-\x15]*\x15/g, '')
    .replace(/[\r\x07\x0b\x0c]/g, '\n')
    .replace(/[\x00-\x08\x0e-\x1f]/g, '');
}

/* ---------- RTF and HTML ---------- */

function readRtf(source) {
  const skip = /^(?:fonttbl|colortbl|stylesheet|info|pict|object|listtable|listoverridetable|generator|themedata|datastore|latentstyles|xmlnstbl|fldinst|rsidtbl|pgdsctbl)$/;
  const symbols = { par: '\n', line: '\n', row: '\n', sect: '\n', page: '\n', cell: '\t', tab: '\t', bullet: '•', endash: '–', emdash: '—', lquote: '‘', rquote: '’', ldblquote: '“', rdblquote: '”' };
  const cp1252 = new TextDecoder('windows-1252');
  const token = /\\([a-z]+)(-?\d+)? ?|\\'([0-9a-f]{2})|\\([^a-z])|([{}])|([^\\{}\r\n]+)/gi;
  const stack = [];
  let state = { hidden: false, fallback: 1 };
  let toSkip = 0; // characters left of the plain-text fallback after \u
  let output = '';
  for (const [, word, number, hex, symbol, brace, plain] of source.matchAll(token)) {
    if (brace === '{') stack.push({ ...state });
    else if (brace === '}') state = stack.pop() || state;
    else if (word) {
      if (skip.test(word)) state.hidden = true;
      else if (word === 'uc') state.fallback = Number(number);
      else if (word === 'u' && !state.hidden) {
        output += String.fromCharCode((Number(number) + 65536) % 65536);
        toSkip = state.fallback;
      } else if (symbols[word] && !state.hidden) output += symbols[word];
    } else if (symbol === '*') state.hidden = true;
    else if (!state.hidden) {
      let piece = plain ?? (hex ? cp1252.decode(Uint8Array.of(parseInt(hex, 16))) : { '~': ' ', _: '-', '\n': '\n' }[symbol] ?? (/[\\{}]/.test(symbol) ? symbol : ''));
      if (toSkip > 0) {
        const dropped = Math.min(toSkip, piece.length);
        piece = piece.slice(dropped);
        toSkip -= dropped;
      }
      output += piece;
    }
  }
  return output;
}

function readHtml(html) {
  return decodeEntities(html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style|head)\b[\s\S]*?<\/\1>/gi, '')
    .replace(/\s+/g, ' ')
    .replace(/<li\b[^>]*>/gi, '\n• ')
    .replace(/<(?:br|\/p|\/div|\/h[1-6]|\/tr|\/ul|\/section)\b[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, ' '));
}

function decodeEntities(text) {
  const named = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', bull: '•', rsquo: '’', middot: '·' };
  return text.replace(/&(?:#x([0-9a-f]+)|#(\d+)|(\w+));/gi, (whole, hex, decimal, name) => {
    if (name) return named[name] ?? whole;
    const code = hex ? parseInt(hex, 16) : Number(decimal);
    return code <= 0x10ffff ? String.fromCodePoint(code) : '';
  });
}
