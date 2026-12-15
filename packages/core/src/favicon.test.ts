import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { faviconHref } from './favicon';
import { DEFAULT_COLOR_STATE } from './url-state/color';

const pages = {
  home: ['index.html', 'public/privacy.html', 'public/impressum.html', 'public/docs/rules.html', 'public/docs/research.html', 'docs/page-kit.mjs', 'qa-gallery/index.html'],
  color: ['color-react/index.html'],
  motion: ['motion-react/index.html'],
  role: ['role-react/index.html'],
  shape: ['shape-react/index.html'],
  space: ['space-react/index.html'],
  symbol: ['symbol-react/index.html'],
  type: ['type-react/index.html'],
  system: ['system-react/index.html'],
} as const;

describe('Favicon', () => {
  const cases = Object.entries(pages).flatMap(([tool, files]) => files.map((file) => [file, tool as keyof typeof pages] as const));

  it.each(cases)('%s startet mit dem Symbol für %s in der Standardfarbe', (file, tool) => {
    const html = readFileSync(resolve(__dirname, '../../..', file), 'utf8');
    const href = html.match(/<link rel="icon"[^>]*href="([^"]*)"/)?.[1];
    expect(href).toBe(faviconHref(tool, DEFAULT_COLOR_STATE.brandHex));
  });

  it('zeichnet die Form hell auf dunkler und dunkel auf heller Marke', () => {
    expect(decodeURIComponent(faviconHref('type', '#14213d'))).toContain('<g fill="#ffffff">');
    expect(decodeURIComponent(faviconHref('type', '#f5c542'))).toContain('<g fill="#111111">');
  });
});
