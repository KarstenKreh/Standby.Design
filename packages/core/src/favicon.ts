import { contrastRatio } from './color-math';
import type { Tool } from './tool-nav';

const GLYPHS: Record<Tool, string> = {
  home: '<path fill-rule="evenodd" d="M16 7a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 4a5 5 0 1 1 0 10 5 5 0 0 1 0-10Z"/>',
  color: '<path d="M12 6.8v18.4a10 10 0 0 1 0-18.4Z" opacity=".5"/><path d="M12 6.8a10 10 0 0 1 8 0v18.4a10 10 0 0 1-8 0Z" opacity=".75"/><path d="M20 6.8a10 10 0 0 1 0 18.4Z"/>',
  motion: '<circle cx="19" cy="13" r="7"/><circle cx="9" cy="19" r="3" opacity=".75"/><circle cx="7" cy="25" r="2" opacity=".5"/>',
  role: '<rect x="6" y="6" width="20" height="9" rx="4.5" opacity=".5"/><path fill-rule="evenodd" d="M10.5 17h11a4.5 4.5 0 0 1 0 9h-11a4.5 4.5 0 0 1 0-9Zm11 2a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5Z"/>',
  shape: '<path d="M6 26V16A10 10 0 0 1 16 6h10v6h-8a6 6 0 0 0-6 6v8Z" opacity=".5"/><path d="M14 26v-8a4 4 0 0 1 4-4h8v12Z"/>',
  space: '<path d="M6 6h6v6H6Z" opacity=".5"/><path d="M14 6h12v6H14ZM6 14h6v12H6Z" opacity=".75"/><path d="M14 14h12v12H14Z"/>',
  symbol: '<path d="M16 16v-5a5 5 0 1 0-5 5ZM16 16v5a5 5 0 1 0 5-5Z"/><path d="M16 16h5a5 5 0 1 0-5-5ZM16 16h-5a5 5 0 1 0 5 5Z" opacity=".6"/>',
  type: '<path d="M4 26 8 14h3l4 12h-3.2L9.5 18.5 7.2 26Z" opacity=".6"/><path d="M13.5 26l6-20H23l6 20h-4l-3.75-13.5L17.5 26Z"/>',
  system: '<circle cx="11" cy="11" r="5"/><path d="M17 16 21.5 6 26 16Z"/><path d="M6 26v-3a5 5 0 0 1 5-5h4v8Z"/><path d="M18 18h8v8h-8Z"/>',
};

const LIGHT = '#ffffff';
const DARK = '#111111';

export function faviconHref(tool: Tool, brandHex: string): string {
  const figure = contrastRatio(LIGHT, brandHex) >= contrastRatio(DARK, brandHex) ? LIGHT : DARK;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="${brandHex}"/><g fill="${figure}">${GLYPHS[tool]}</g></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}
