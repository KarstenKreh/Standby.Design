import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { buildThemePalettes } from './theme-palettes';
import { DEFAULT_COLOR_STATE, type DecodedState } from './url-state/color';
import { contrastRatio } from './color-math';
import { deriveSurface } from './surface';
import type { PaletteEntry } from './palette';
import { colorCssExport, colorLlmBriefing, colorSemanticExport, colorTailwindExport } from './color-code-export';

const BRANDS = ['#2563eb', '#0d9488', '#e11d48', '#7c3aed', '#ca8a04', '#111827', '#facc15', '#ffffff'];
const SELECTORS = [':root', '.dark'] as const;
const FIELD_BACKGROUNDS = ['background', 'card', 'elevated'];

function setup(brandHex = DEFAULT_COLOR_STATE.brandHex) {
  const state: DecodedState = {
    ...DEFAULT_COLOR_STATE,
    brandHex,
    extraAccents: [{ name: 'Success', hex: '#22c55e', pin: false, autoMatch: false, autoHue: 145, invert: false }],
  };
  return { state, pal: buildThemePalettes(state) };
}

function surfaceStep(css: string, selector: string, token: string): number {
  const blocks = css.split(/(?=^(?::root|\.dark) \{)/m).filter(block => block.startsWith(selector));
  const step = blocks.map(block => block.match(new RegExp(`--${token}: var\\(--color-[a-z-]*surface-(\\d+)\\);`))?.[1]).find(Boolean);
  if (!step) throw new Error(`--${token} missing in ${selector}`);
  return Number(step);
}

function hexAt(palette: PaletteEntry[], step: number): string {
  const entry = palette.find(e => e.step === step);
  if (!entry) throw new Error(`step ${step} missing`);
  return entry.hex;
}

describe('input border tokens', () => {
  describe.each(BRANDS)('brand %s', (brandHex) => {
    const { state, pal } = setup(brandHex);
    const css = colorSemanticExport(state, pal);
    const scopes = [
      { prefix: '', palette: pal.surface },
      ...pal.accentPalettes.map(a => ({ prefix: `${a.cssName}-`, palette: a.slatedPalette })),
    ];

    it.each(SELECTORS)('keeps input and input-hover at 3:1 on every surface in %s', (selector) => {
      expect(scopes).toHaveLength(2);
      for (const { prefix, palette } of scopes) {
        const hex = (token: string) => hexAt(palette, surfaceStep(css, selector, `${prefix}${token}`));
        for (const bg of FIELD_BACKGROUNDS) {
          const rest = contrastRatio(hex('input'), hex(bg));
          const hover = contrastRatio(hex('input-hover'), hex(bg));
          expect(rest).toBeGreaterThanOrEqual(3);
          expect(hover).toBeGreaterThanOrEqual(rest * 1.25);
        }
      }
    });
  });

  it.each(SELECTORS)('matches the tokens of the tool apps and the preview in %s', (selector) => {
    const { state, pal } = setup();
    const css = colorSemanticExport(state, pal);
    const shared = readFileSync(new URL('../../../shared.css', import.meta.url), 'utf8');
    for (const token of ['input', 'input-hover', 'elevated', 'border']) {
      expect(surfaceStep(shared, selector, token)).toBe(surfaceStep(css, selector, token));
    }
    const preview = deriveSurface(state, pal, selector === '.dark');
    expect(preview.input).toBe(hexAt(pal.surface, surfaceStep(css, selector, 'input')));
  });

  it('ships the same steps in CSS, Tailwind and the briefing', () => {
    const { state, pal } = setup();
    const semantic = colorSemanticExport(state, pal);
    for (const out of [colorCssExport(state, pal), colorTailwindExport(state, pal)]) {
      for (const selector of SELECTORS) {
        for (const token of ['input', 'input-hover']) {
          expect(surfaceStep(out, selector, token)).toBe(surfaceStep(semantic, selector, token));
        }
      }
    }
    const briefing = colorLlmBriefing(state, pal);
    for (const token of ['input', 'input-hover']) {
      const [light, dark] = SELECTORS.map(selector => surfaceStep(semantic, selector, token));
      expect(briefing).toContain(`| \`--${token}\` | surface-${light} | surface-${dark} |`);
    }
  });

  it('separates fields from outline buttons in the briefing', () => {
    const { state, pal } = setup();
    const briefing = colorLlmBriefing(state, pal);
    expect(briefing).toMatch(/`--input`.*checkbox, radio button/);
    expect(briefing).toMatch(/`--border`.*outline buttons and outline toggles/);
  });
});
