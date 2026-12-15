import { describe, it, expect } from 'vitest';
import { generateSpaceCss, generateSpaceTailwind, generateSpaceLlmBriefing, generateSpaceDesignTokens, spaceOptsFromState, spaceDesignTokens } from './space-code-export';
import { DEFAULT_SPACE_URL_STATE } from './url-state/space';

const defaults = spaceOptsFromState(DEFAULT_SPACE_URL_STATE);

describe('generateSpaceTailwind', () => {
  const tw = generateSpaceTailwind(defaults);

  it('never registers a container key that overrides a static width utility', () => {
    expect(tw).not.toMatch(/--container-full:/);
    expect(tw).toContain('--container-fullwidth: 1920px;');
  });

  it('restores the stock max-w-* sizes that named spacing tokens shadow', () => {
    expect(tw).toContain('--max-width-md: 28rem;');
    expect(tw).toContain('--max-width-3xs: 16rem;');
  });

  it('keeps the fluid anchors and prose measure outside @theme', () => {
    const afterTheme = tw.slice(tw.indexOf('}\n') + 2);
    expect(afterTheme).toContain('--fluid-min-vw: 375px;');
    expect(afterTheme).toContain('--fluid-max-vw: 1920px;');
    expect(afterTheme).toContain('--prose-max: 65ch;');
  });

  it('leaves containers without a clashing name untouched', () => {
    expect(tw).toContain('--container-prose: 680px;');
  });
});

describe('space briefing and tokens', () => {
  it('tells the reader about the renamed Tailwind container', () => {
    expect(generateSpaceLlmBriefing(defaults)).toContain('--container-fullwidth');
  });

  it('exports breakpoints, containers and aspect ratios as design tokens', () => {
    const tokens = JSON.parse(generateSpaceDesignTokens(defaults));
    expect(Object.keys(tokens)).toEqual(['spacing', 'breakpoint', 'container', 'aspect']);
    expect(tokens.container['prose-max'].$value).toBe('65ch');
  });
});

describe('spacing by relation', () => {
  const pairs = [['within', '3xs'], ['inline', '2xs'], ['sibling', 'sm'], ['group', 'lg'], ['section', '2xl']];

  it('points each relation at a step of the scale in CSS and Tailwind', () => {
    const css = generateSpaceCss(defaults);
    const tw = generateSpaceTailwind(defaults);
    for (const [rel, step] of pairs) {
      expect(css).toContain(`--space-${rel}: var(--space-${step});`);
      expect(tw).toContain(`--spacing-${rel}: var(--spacing-${step});`);
    }
  });

  it('aliases the relations in DTCG', () => {
    const spacing = spaceDesignTokens(defaults).spacing as Record<string, { $value: string }>;
    for (const [rel, step] of pairs) expect(spacing[rel].$value).toBe(`{spacing.${step}}`);
  });

  it('resolves to 4, 8, 16, 32 and 64 px on the default scale', () => {
    const md = generateSpaceLlmBriefing(defaults);
    for (const [rel, px] of [['within', 4], ['inline', 8], ['sibling', 16], ['group', 32], ['section', 64]]) {
      expect(md).toMatch(new RegExp(`\\| --space-${rel} \\| --space-[0-9a-z]+ \\| ${px}px \\|`));
    }
  });
});
