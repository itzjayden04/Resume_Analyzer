/**
 * Packs the whole website into offline/ResumeAnalyzer.html, a single file that
 * opens by double-click with no server, installation or internet.
 *
 * Usage (needs Node.js):  npx --yes --package=esbuild@0.28.2 -- node offline/build.mjs
 * Run it again after changing anything in site/.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');

// Browsers block fetch() and web workers on file:// pages, so the data files are
// embedded and the PDF reader runs on the main thread.
const files = Object.fromEntries(['data/model.json', 'data/skills.json', 'samples/software-engineer.txt', 'samples/job-description.txt']
  .map((path) => [path, read(`site/${path}`)]));
const entry = `
  import './site/vendor/pdf.worker.min.mjs';
  const files = ${JSON.stringify(files)};
  window.fetch = async (path) => new Response(files[path] ?? null, { status: path in files ? 200 : 404 });
  import('./site/js/app.js');
`;
const script = execFileSync('esbuild', [
  '--bundle', '--minify', '--format=iife', '--charset=utf8', '--platform=browser', '--external:fs', '--log-level=error',
  '--define:import.meta.url="https://offline.invalid/"',
], { input: entry, cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, shell: process.platform === 'win32' });

const icon = `data:image/svg+xml,${encodeURIComponent(read('site/icon.svg'))}`;
const html = read('site/index.html')
  .replace('href="icon.svg"', () => `href="${icon}"`)
  .replace('<link rel="stylesheet" href="styles.css">', () => `<style>${read('site/styles.css')}</style>`)
  .replace(/\s*<script type="module"[^>]*><\/script>/, '')
  .replace('</body>', () => `<script>${script.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--')}</script>\n</body>`);
writeFileSync(new URL('offline/ResumeAnalyzer.html', root), html);
console.log(`wrote offline/ResumeAnalyzer.html (${Math.round(html.length / 1024)} KB)`);
