import { describe, it, expect } from 'vitest';
import { buildThemePalettes } from './theme-palettes';
import { DEFAULT_COLOR_STATE, type DecodedState } from './url-state/color';
import { contrastRatio } from './color-math';
import { colorCssExport, colorTailwindExport, colorLlmBriefing, colorSemanticExport } from './color-code-export';

const BRANDS = ['#2563eb', '#0d9488', '#e11d48', '#7c3aed', '#ca8a04', '#111827'];

function setup(overrides: Partial<DecodedState> = {}) {
  const state = { ...DEFAULT_COLOR_STATE, ...overrides };
  return { state, pal: buildThemePalettes(state) };
}

describe('selection and grip tokens', () => {
  it('defines selection, selection-foreground and grip in light and dark', () => {
    const { state, pal } = setup();
    const css = colorSemanticExport(state, pal);
    for (const block of css.split('.dark {')) {
      expect(block).toContain('--selection: var(--primary);');
      expect(block).toContain('--selection-foreground: var(--primary-foreground);');
      expect(block).toContain('--grip: var(--color-surface-400);');
    }
  });

  it.each(BRANDS)('keeps grip at 3:1 on background, card and elevated for %s', (brandHex) => {
    const { pal } = setup({ brandHex });
    const s = Object.fromEntries(pal.surface.map(e => [e.step, e.hex]));
    for (const bg of [50, 25, 0, 875, 825, 800]) {
      expect(contrastRatio(s[400], s[bg])).toBeGreaterThanOrEqual(3);
    }
  });

  it('ships the base block for selection and scrollbar in CSS and Tailwind', () => {
    const { state, pal } = setup();
    for (const out of [colorCssExport(state, pal), colorTailwindExport(state, pal)]) {
      expect(out).toContain('::selection');
      expect(out).toContain('background-color: var(--selection);');
      expect(out).toContain('scrollbar-color: var(--grip) transparent;');
    }
    expect(colorTailwindExport(state, pal)).toContain('--color-grip: var(--grip);');
  });

  it('documents both tokens in the briefing', () => {
    const { state, pal } = setup();
    const briefing = colorLlmBriefing(state, pal);
    expect(briefing).toContain('`--selection`');
    expect(briefing).toContain('`--grip`');
  });
});
