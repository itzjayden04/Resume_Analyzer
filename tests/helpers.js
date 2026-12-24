import { readFileSync } from 'node:fs';
import { ResumeAnalyzer } from '../site/js/analyzer.js';

export const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
export const json = (path) => JSON.parse(read(path));
export const createAnalyzer = () => new ResumeAnalyzer(json('site/data/model.json'), json('site/data/skills.json'));
