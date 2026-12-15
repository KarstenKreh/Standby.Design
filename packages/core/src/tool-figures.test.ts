import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const hub = readFileSync(resolve(__dirname, '../../../index.html'), 'utf8');
const source = readFileSync(resolve(__dirname, 'tool-figures.tsx'), 'utf8');
const figures = source.slice(source.indexOf('const FIGURES'), source.indexOf('const SYSTEM_FIGURE'));

const geometry = (markup: string) =>
  [...markup.matchAll(/ (d|x|y|cx|cy|r|rx|width|height|fill-opacity|fillOpacity)="([^"]*)"/g)]
    .map(([, name, value]) => `${name.replace('fillOpacity', 'fill-opacity')}=${value}`);

describe('Formen der Werkzeuge', () => {
  it.each(['color', 'motion', 'role', 'shape', 'space', 'symbol', 'type'])('%s sieht aus wie auf der Startseite', (part) => {
    const onHub = hub.match(new RegExp(`<symbol id="figure-${part}"[^>]*>(.*?)</symbol>`, 's'));
    const inTools = figures.match(new RegExp(`\\b${part}: \\(\\s*<>(.*?)</>`, 's'));
    expect(geometry(onHub![1]).length).toBeGreaterThan(0);
    expect(geometry(inTools![1])).toEqual(geometry(onHub![1]));
  });
});
