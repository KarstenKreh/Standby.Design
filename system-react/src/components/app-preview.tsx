import { useLayoutEffect, useRef, useState } from 'react';
import type { PaletteEntry } from '@core/palette';
import { INPUT_STEPS } from '@core/input-steps';
import type { ThemePalettes, AccentPalette } from '@core/theme-palettes';
import type { ComputedLevel } from '@core/scale';
import type { SpacingToken } from '@core/spacing';
import type { ShapeUrlState as ShapeState } from '@core/url-state/shape';
import type { UrlState as SymbolState } from '@core/url-state/symbol';
import type { SampleIconName } from '@core/sample-icons';
import { SampleIcon } from '@core/sample-icon';
import { computeIconTokens } from '@core/icon-tokens';
import { resolveIconSet } from '@core/symbol-code-export';
import { spaceRelations } from '@core/space-code-export';
import { PhoneMockup, phoneScale } from '@/components/phone-mockup';
import { contrastRatio, invertHex } from '@core/color-math';
import { fontFamily } from '@core/fontshare';
import { generateShadows, generateNeumorphicInset, type ShadowConfig, type ShadowType } from '@core/shadows';
import { LiquidGlass } from '@core/liquid-glass';
import { BrutalistEcho, deriveBorderFromBg, type BrutalistLevel } from '@core/brutalist-echo';
import type { FgContrastMode } from '@core/url-state/color';

export type PreviewPalette = ThemePalettes & { brandInvert: boolean; errorInvert: boolean };

type PaletteResult = PreviewPalette;

interface AppPreviewProps {
  palette: PaletteResult | null;
  scale: ComputedLevel[] | null;
  spacing: SpacingToken[] | null;
  shape: Partial<ShapeState> | null;
  symbol: SymbolState;
  headingFont?: string;
  bodyFont?: string;
  headingWeight?: number;
  screenIdx?: number;
  fgContrastMode?: FgContrastMode;
}

function p(pal: PaletteEntry[], step: number): string {
  return pal.find(e => e.step === step)?.hex || '#888';
}

function lvl(scale: ComputedLevel[], name: string) {
  return scale.find(l => l.level === name);
}

const PHONE_WIDTH = 300;
const PHONE_SCALE = phoneScale(PHONE_WIDTH);

type IconSize = 'xs' | 'sm' | 'md';
type Relation = 'within' | 'inline' | 'sibling' | 'group' | 'section';
const RELATION_FALLBACK: Record<Relation, number> = { within: 4, inline: 8, sibling: 16, group: 32, section: 64 };

interface Tokens {
  bg: string; bgCard: string; bgElevated: string;
  fg: string; muted: string;
  primary: string; primaryFg: string;
  accent: string; accentVis: string;
  destructive: string; destructiveFg: string;
  success: string; successVis: string;
  warning: string; warningVis: string;
  primarySecondary: string; successSecondary: string;
  accentSecondary: string; destructiveSecondary: string;
  primarySecondaryFg: string; successSecondaryFg: string;
  accentSecondaryFg: string; destructiveSecondaryFg: string;
  border: string; borderMuted: string; input: string;
  radius: number; borderW: number;
  shadow: string;
  shadowSm: string;
  shadowInset: string;
  isNeomorph: boolean;
  isGlass: boolean;
  isNeobrutalism: boolean;
  isDark: boolean;
  glassDepth: number;
  glassBlur: number;
  glassDispersion: number;
  brutalistOffsetX: number;
  brutalistOffsetY: number;
  brutalistScale: number;
  brutalistStrength: number;
  brutalistStrokeWidth: number;
  brutalistVariant: 'outlined' | 'solid';
  brutalistColorMode: 'auto' | 'custom';
  brutalistCustomColor: string;
  fs: (name: string) => string | undefined;
  lh: (name: string) => number | undefined;
  ls: (name: string) => string | undefined;
  grip: string;
  iconSet: string;
  icon: (size: IconSize) => number;
  gap: (relation: Relation) => number;
  headingFf?: string; bodyFf?: string;
  headingFw: number;
}

function pickFg(bgHex: string, lightHex: string, darkHex: string, fgMode: FgContrastMode): string {
  const lightCR = contrastRatio(lightHex, bgHex);
  const darkCR = contrastRatio(darkHex, bgHex);
  if (fgMode === 'preferDark') {
    if (darkCR >= 4.5) return darkHex;
    if (lightCR >= 4.5) return lightHex;
    return darkHex;
  }
  if (fgMode === 'preferLight') {
    if (lightCR >= 4.5) return lightHex;
    if (darkCR >= 4.5) return darkHex;
    return lightHex;
  }
  return lightCR >= darkCR ? lightHex : darkHex;
}

function buildTokens(
  palette: PaletteResult | null, scale: ComputedLevel[] | null,
  spacing: SpacingToken[] | null, shape: Partial<ShapeState> | null, symbol: SymbolState,
  dark: boolean, headingFont?: string, bodyFont?: string, headingWeight?: number,
  fgContrastMode: FgContrastMode = 'best',
): Tokens {
  const brand = palette?.brand || [];
  const surface = palette?.surface || [];
  const error = palette?.error || [];
  const errorSurface = palette?.errorSurface || [];

  const radius = shape?.borderRadius ?? 8;
  const borderW = (shape?.borderEnabled ?? true) ? (shape?.borderWidth ?? 1) : 0;
  const isNeomorph = shape?.shapeStyle === 'neomorph';
  const isGlass = shape?.shapeStyle === 'glass';
  const isNeobrutalism = shape?.shapeStyle === 'neobrutalism';

  // Surface base (overall app bg) — neomorph & paper both compute this the same;
  // neomorph re-uses it for card/elevated to achieve the monochromatic effect below.
  const baseBg = dark ? p(surface, 875) : p(surface, 50);

  // Shadow engine — route neomorph → 'neumorphic', paper → user's shadowType (default 'normal').
  // Glass and Neobrutalism don't use box-shadow in this preview (brutalism uses DOM-sibling echoes).
  const resolvedShadowType: ShadowType = isNeomorph ? 'neumorphic' : (shape?.shadowType ?? 'normal');
  const shadowConfig: ShadowConfig = {
    type: resolvedShadowType,
    strength: shape?.shadowStrength ?? 1,
    blurScale: shape?.shadowBlurScale ?? 1,
    scale: shape?.shadowScale ?? 1.272,
    colorMode: shape?.shadowColorMode ?? 'auto',
    customColor: shape?.shadowCustomColor ?? '#000000',
  };
  const shadowsEnabled = (shape?.shadowEnabled ?? true) && !isGlass && !isNeobrutalism;
  const shadowSet = shadowsEnabled ? generateShadows(baseBg, dark, shadowConfig) : [];
  const insetSet = shadowsEnabled && isNeomorph ? generateNeumorphicInset(baseBg, dark, shadowConfig) : [];
  const pickShadow = (name: string) => shadowSet.find(s => s.name === name)?.shadow ?? 'none';
  const pickInset = (name: string) => insetSet.find(s => s.name === name)?.shadow ?? 'none';
  const shadow = pickShadow('sm');
  const shadowSm = pickShadow('sm');
  const shadowInset = pickInset('sm');

  const findAccent = (name: string) =>
    palette?.accentPalettes?.find(a => a.cssName === name);

  /** Resolve an accent's semantic color, respecting pin (for buttons, text) */
  const resolveAccent = (ap: AccentPalette | undefined, fallbackPal: PaletteEntry[]) => {
    if (!ap) return dark ? p(fallbackPal, 400) : p(fallbackPal, 600);
    if (ap.pin) return dark && ap.invert ? invertHex(ap.hex) : ap.hex;
    return dark ? p(ap.palette, 400) : p(ap.palette, 600);
  };

  /** Resolve an accent's palette step — always visible on bg (for bars, dots, decorative) */
  const resolveAccentVisible = (ap: AccentPalette | undefined, fallbackPal: PaletteEntry[]) => {
    const pal = ap?.palette || fallbackPal;
    return dark ? p(pal, 400) : p(pal, 600);
  };

  const firstAccent = palette?.accentPalettes?.[0];
  const successPal = findAccent('success');
  const warningPal = findAccent('warning');

  const iconTokens = computeIconTokens(symbol.iconBaseSize, symbol.iconScale, 0, symbol.snapTo4px);
  const relations = spaceRelations(spacing ?? []);

  const l = (name: string) => scale ? lvl(scale, name) : undefined;

  // Neomorph collapses bg/card/elevated to the same surface — dual shadows carry depth.
  const bgCardHex = isNeomorph ? baseBg : (dark ? p(surface, 825) : p(surface, 25));
  const bgElevatedHex = isNeomorph ? baseBg : (dark ? p(surface, 800) : p(surface, 25));

  const pinnedFill = (pinnedHex: string, invert: boolean) => dark && invert ? invertHex(pinnedHex) : pinnedHex;
  const primaryHex = palette?.brandSwatchOverride
    ? pinnedFill(palette.brandSwatchOverride.hex, palette.brandInvert)
    : (dark ? p(brand, 400) : p(brand, 600));
  const destructiveHex = palette?.errorSwatchOverride
    ? pinnedFill(palette.errorSwatchOverride.hex, palette.errorInvert)
    : (dark ? p(error, 400) : p(error, 600));
  const fillFg = (fillHex: string, pal: PaletteEntry[]) => pickFg(fillHex, p(pal, 25), p(pal, 975), fgContrastMode);
  const secondaryFg = (secondaryHex: string, pal: PaletteEntry[]) => pickFg(secondaryHex, p(pal, 100), p(pal, 900), fgContrastMode);
  const successSecondaryPal = successPal?.palette || brand;
  const accentSecondaryPal = palette?.accentPalettes?.[0]?.palette || brand;
  const primarySecondaryHex = dark ? p(brand, 800) : p(brand, 200);
  const successSecondaryHex = p(successSecondaryPal, dark ? 800 : 200);
  const accentSecondaryHex = p(accentSecondaryPal, dark ? 800 : 200);
  const destructiveSecondaryHex = dark ? p(error, 800) : p(error, 200);

  return {
    bg: baseBg,
    bgCard: bgCardHex,
    bgElevated: bgElevatedHex,
    fg: dark ? p(surface, 25) : p(surface, 975),
    muted: dark ? p(surface, 300) : p(surface, 700),
    primary: primaryHex,
    primaryFg: fillFg(primaryHex, brand),
    accent: resolveAccent(firstAccent, brand),
    accentVis: resolveAccentVisible(firstAccent, brand),
    destructive: destructiveHex,
    destructiveFg: fillFg(destructiveHex, errorSurface),
    success: resolveAccent(successPal, brand),
    successVis: resolveAccentVisible(successPal, brand),
    warning: resolveAccent(warningPal, brand),
    warningVis: resolveAccentVisible(warningPal, brand),
    primarySecondary: primarySecondaryHex,
    successSecondary: successSecondaryHex,
    accentSecondary: accentSecondaryHex,
    destructiveSecondary: destructiveSecondaryHex,
    primarySecondaryFg: secondaryFg(primarySecondaryHex, brand),
    successSecondaryFg: secondaryFg(successSecondaryHex, successSecondaryPal),
    accentSecondaryFg: secondaryFg(accentSecondaryHex, accentSecondaryPal),
    destructiveSecondaryFg: secondaryFg(destructiveSecondaryHex, error),
    border: dark ? p(surface, 600) : p(surface, 300),
    borderMuted: dark ? p(surface, 700) : p(surface, 200),
    input: p(surface, INPUT_STEPS[dark ? 'dark' : 'light'].rest),
    radius, borderW, shadow, shadowSm, shadowInset, isNeomorph,
    isGlass,
    isNeobrutalism,
    isDark: dark,
    glassDepth: shape?.glassDepth ?? 0.2,
    glassBlur: shape?.glassBlur ?? 1.0,
    glassDispersion: shape?.glassDispersion ?? 0.5,
    brutalistOffsetX: shape?.shadowOffsetX ?? 2,
    brutalistOffsetY: shape?.shadowOffsetY ?? 4,
    brutalistScale: shape?.shadowScale ?? 1.272,
    brutalistStrength: shape?.shadowStrength ?? 1,
    brutalistStrokeWidth: borderW || 1,
    brutalistVariant: shape?.brutalistVariant ?? 'outlined',
    brutalistColorMode: shape?.shadowColorMode ?? 'auto',
    brutalistCustomColor: shape?.shadowCustomColor ?? '#000000',
    fs: (name: string) => { const v = l(name); return v ? `${v.maxRem}rem` : undefined; },
    lh: (name: string) => l(name)?.lineHeight,
    ls: (name: string) => { const v = l(name); return v?.letterSpacing ? `${v.letterSpacing}em` : undefined; },
    grip: p(surface, 400),
    iconSet: resolveIconSet(symbol).set.id,
    icon: (size) => (iconTokens.sizes.find(s => s.name === size)?.px ?? 16) * PHONE_SCALE,
    gap: (relation) => {
      const step = relations.find(r => r.name === relation)?.step;
      return (spacing?.find(s => s.name === step)?.px ?? RELATION_FALLBACK[relation]) * PHONE_SCALE;
    },
    headingFf: headingFont ? fontFamily(headingFont) : undefined,
    bodyFf: bodyFont ? fontFamily(bodyFont) : undefined,
    headingFw: headingWeight ?? 700,
  };
}

/* ─── Brutalism helpers ─── */
function pressClass(t: Tokens): string {
  if (t.isNeobrutalism) return 'neobrutalism-press';
  if (t.isGlass) return 'glass-press';
  if (t.isNeomorph) return 'neomorph-press';
  return 'paper-press';
}

function pressVars(t: Tokens): React.CSSProperties {
  if (!t.isNeobrutalism) return {};
  const oX = t.brutalistOffsetX / t.brutalistScale;
  const oY = t.brutalistOffsetY / t.brutalistScale;
  return {
    ['--press-x' as string]: `${oX}px`,
    ['--press-y' as string]: `${oY}px`,
  };
}

function brutalBorder(t: Tokens, bg: string): string {
  return t.brutalistColorMode === 'custom' ? t.brutalistCustomColor : deriveBorderFromBg(bg);
}
function BrutalistWrap({
  t, level, radius, bg, children, style,
}: {
  t: Tokens;
  level: BrutalistLevel;
  radius: number;
  bg: string;
  children: React.ReactNode;
  style?: React.CSSProperties;
}) {
  const border = brutalBorder(t, bg);
  const isSolid = t.brutalistVariant === 'solid';
  return (
    <div style={{ position: 'relative', ...style }}>
      <BrutalistEcho
        level={level}
        offsetX={t.brutalistOffsetX}
        offsetY={t.brutalistOffsetY}
        scale={t.brutalistScale}
        strokeWidth={isSolid ? 0 : t.brutalistStrokeWidth}
        borderRadius={radius}
        bgColor={isSolid ? border : bg}
        borderColor={border}
        opacity={t.brutalistStrength}
      />
      {children}
    </div>
  );
}

function Icon({ t, name, size, color, onClick }: { t: Tokens; name: SampleIconName; size: IconSize; color?: string; onClick?: () => void }) {
  return <SampleIcon setId={t.iconSet} name={name} size={t.icon(size)} color={color} onClick={onClick} style={onClick && { cursor: 'pointer' }} />;
}

function ScrollArea({ t, children }: { t: Tokens; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [thumb, setThumb] = useState({ top: 0, height: 100 });
  const measure = () => {
    const el = ref.current;
    if (el) setThumb({ top: (el.scrollTop / el.scrollHeight) * 100, height: (el.clientHeight / el.scrollHeight) * 100 });
  };
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div style={{ flex: 1, minHeight: 0, position: 'relative' }}>
      <div ref={ref} onScroll={measure} style={{ height: '100%', overflow: 'auto', scrollbarWidth: 'none' }}>{children}</div>
      {thumb.height < 100 && (
        <div style={{ position: 'absolute', inset: '2px 2px 2px auto', width: '3px', pointerEvents: 'none' }}>
          <div style={{ position: 'absolute', top: `${thumb.top}%`, height: `${thumb.height}%`, width: '100%', borderRadius: '2px', backgroundColor: t.grip }} />
        </div>
      )}
    </div>
  );
}

/* ─── Card helper ─── */
function Card({ t, children, style, pad = '8px 10px' }: {
  t: Tokens;
  children: React.ReactNode;
  style?: React.CSSProperties;
  /** Inner padding. Pass `'0 10px'` for list cards so rows provide the vertical rhythm and divider-to-content and edge-to-content gaps stay symmetric. */
  pad?: string;
}) {
  if (t.isGlass) {
    // No semantic border on glass surfaces — LiquidGlass draws its own 1px
    // inset rim; stacking both reads as a double border on dark backdrops.
    return (
      <div style={{
        position: 'relative',
        backgroundColor: t.bgCard,
        borderRadius: t.radius,
        overflow: 'hidden',
        ...style,
      }}>
        <LiquidGlass depth={t.glassDepth} blur={t.glassBlur} dispersion={t.glassDispersion} cornerRadius={t.radius} onDark={t.isDark}>
          <div style={{ padding: pad }}>{children}</div>
        </LiquidGlass>
      </div>
    );
  }
  if (t.isNeobrutalism) {
    return (
      <div style={{
        backgroundColor: t.bgCard,
        borderRadius: t.radius,
        border: `${t.brutalistStrokeWidth}px solid ${brutalBorder(t, t.bgCard)}`,
        padding: pad,
        ...style,
      }}>
        {children}
      </div>
    );
  }
  return (
    <div style={{
      backgroundColor: t.bgCard,
      borderRadius: t.radius,
      boxShadow: t.shadow,
      border: t.borderW ? `${t.borderW}px solid ${t.border}` : 'none',
      padding: pad,
      ...style,
    }}>
      {children}
    </div>
  );
}

/* ─── Dashboard Screen ─── */
const barData = [
  { label: 'Mon', pct: 85 },
  { label: 'Tue', pct: 62 },
  { label: 'Wed', pct: 94 },
  { label: 'Thu', pct: 45 },
];

const activities = [
  { name: 'Sarah Chen', action: 'Completed task', time: '2m', status: 'success' as const, initials: 'SC' },
  { name: 'Alex Rivera', action: 'Left a comment', time: '15m', status: 'warning' as const, initials: 'AR' },
  { name: 'Jordan Lee', action: 'Reported issue', time: '1h', status: 'error' as const, initials: 'JL' },
];


function DashboardScreen({ t }: { t: Tokens }) {
  const hFf = t.headingFf || t.bodyFf || 'sans-serif';
  const bFf = t.bodyFf || 'sans-serif';
  const avatarColors = [t.primarySecondary, t.accentSecondary, t.destructiveSecondary];
  const statusMap = {
    success: { label: 'Done', color: t.success },
    warning: { label: 'Review', color: t.warning },
    error: { label: 'Bug', color: t.destructive },
  };

  return (
    <div style={{ padding: '10px', display: 'flex', flexDirection: 'column', gap: t.gap('sibling'), fontFamily: bFf }}>

      {/* Widget 1: Greeting */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: t.gap('within') }}>
        <div style={{ fontSize: t.fs('body-s') || '0.8rem', lineHeight: t.lh('body-s') || 1.4, color: t.muted }}>
          Good morning
        </div>
        <div style={{ fontSize: t.fs('h3') || '1.3rem', lineHeight: t.lh('h3') || 1.2, letterSpacing: t.ls('h3'), fontFamily: hFf, fontWeight: t.headingFw, color: t.fg }}>
          Dashboard
        </div>
      </div>

      {/* Widget 2: Stat Cards */}
      <div style={{ display: 'flex', gap: t.gap('inline') }}>
        {([
          { label: 'Revenue', value: '$12.4k', change: '+12%', color: t.success, secondaryBg: t.successSecondary },
          { label: 'Users', value: '3,842', change: '+8%', color: t.accent, secondaryBg: t.accentSecondary },
          { label: 'Errors', value: '23', change: '+3', color: t.destructive, secondaryBg: t.destructiveSecondary },
        ]).map((stat) => {
          const statContent = (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.5rem', color: t.muted }}>{stat.label}</span>
                <span style={{
                  fontSize: '0.4rem', fontWeight: 600,
                  padding: '1px 4px', borderRadius: Math.max(2, t.radius - 4),
                  backgroundColor: stat.secondaryBg, color: pickFg(stat.secondaryBg, stat.color, t.fg, 'best'),
                }}>{stat.change}</span>
              </div>
              <div style={{ fontSize: t.fs('h5') || '0.95rem', fontWeight: t.headingFw, fontFamily: hFf, letterSpacing: t.ls('h5'), color: t.fg }}>{stat.value}</div>
            </>
          );
          if (t.isGlass) {
            return (
              <div key={stat.label} style={{
                flex: 1, position: 'relative',
                backgroundColor: t.bgCard,
                borderRadius: t.radius,
                overflow: 'hidden',
              }}>
                <LiquidGlass depth={t.glassDepth} blur={t.glassBlur} dispersion={t.glassDispersion} cornerRadius={t.radius} onDark={t.isDark}>
                  <div style={{ padding: '6px 8px', display: 'flex', flexDirection: 'column', gap: '2px' }}>
                    {statContent}
                  </div>
                </LiquidGlass>
              </div>
            );
          }
          if (t.isNeobrutalism) {
            const isSolid = t.brutalistVariant === 'solid';
            return (
              <BrutalistWrap key={stat.label} t={t} level="sm" radius={t.radius} bg={t.bgCard} style={{ flex: 1 }}>
                <div style={{
                  position: 'relative',
                  backgroundColor: t.bgCard,
                  borderRadius: t.radius,
                  border: isSolid ? 'none' : `${t.brutalistStrokeWidth}px solid ${brutalBorder(t, t.bgCard)}`,
                  padding: '6px 8px',
                  display: 'flex', flexDirection: 'column', gap: '2px',
                }}>
                  {statContent}
                </div>
              </BrutalistWrap>
            );
          }
          return (
            <div key={stat.label} style={{
              flex: 1,
              backgroundColor: t.bgCard,
              borderRadius: t.radius,
              boxShadow: t.shadow,
              border: t.borderW ? `${t.borderW}px solid ${t.border}` : 'none',
              padding: '6px 8px',
              display: 'flex', flexDirection: 'column', gap: '2px',
            }}>
              {statContent}
            </div>
          );
        })}
      </div>

      {/* Widget 3: Bar Chart */}
      <Card t={t}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
          <div style={{ fontSize: t.fs('body-s') || '0.8rem', fontWeight: 600, fontFamily: hFf, color: t.fg }}>Weekly Activity</div>
          <div style={{ fontSize: t.fs('caption') || '0.65rem', color: t.muted }}>This week</div>
        </div>
        {(() => {
          // Use all available colors: primary, accent, success, warning, destructive
          // Cycle through them; they gracefully fallback to primary tones if not configured
          const barColors = [t.primary, t.accentVis, t.successVis, t.warningVis];
          return barData.map((bar, i) => (
            <div key={bar.label} style={{ display: 'flex', alignItems: 'center', gap: '4px', marginBottom: '3px' }}>
              <div style={{ fontSize: '0.55rem', color: t.muted, width: '24px', textAlign: 'right', flexShrink: 0 }}>{bar.label}</div>
              <div style={{ flex: 1, height: '6px', backgroundColor: t.bg, borderRadius: '3px', overflow: 'hidden' }}>
                <div style={{ width: `${bar.pct}%`, height: '100%', backgroundColor: barColors[i % barColors.length], borderRadius: '3px' }} />
              </div>
              <div style={{ fontSize: '0.5rem', color: t.muted, width: '20px', flexShrink: 0 }}>{bar.pct}%</div>
            </div>
          ));
        })()}
      </Card>

      {/* Widget 4: Activity List */}
      <Card t={t} pad="0 10px">
        <div style={{ fontSize: t.fs('body-s') || '0.8rem', fontWeight: 600, fontFamily: hFf, color: t.fg, padding: '8px 0 4px' }}>
          Recent Activity
        </div>
        {activities.map((act, i) => (
          <div key={act.name} style={{
            display: 'flex', alignItems: 'center', gap: '6px',
            padding: '6px 0',
            borderBottom: i < activities.length - 1 ? `${t.borderW || 1}px solid ${t.borderMuted}` : 'none',
          }}>
            <div style={{
              width: '26px', height: '26px', borderRadius: '50%',
              backgroundColor: avatarColors[i % avatarColors.length],
              color: pickFg(avatarColors[i % avatarColors.length], [t.primary, t.accent, t.destructive][i % 3], t.fg, 'best'),
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: '0.5rem', fontWeight: 600, flexShrink: 0,
            }}>{act.initials}</div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: t.fs('caption') || '0.65rem', fontWeight: 600, color: t.fg, lineHeight: 1.3 }}>{act.name}</div>
              <div style={{ fontSize: '0.55rem', color: t.muted, lineHeight: 1.3 }}>{act.action}</div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '2px', flexShrink: 0 }}>
              <div style={{ fontSize: '0.5rem', color: t.muted }}>{act.time}</div>
              <div style={{
                fontSize: '0.45rem', fontWeight: 600,
                padding: '1px 5px', borderRadius: Math.max(2, t.radius - 4),
                color: statusMap[act.status].color,
                backgroundColor: statusMap[act.status].color + '20',
              }}>{statusMap[act.status].label}</div>
            </div>
          </div>
        ))}
      </Card>

      {/* Widget 5: Quick Actions */}
      <div style={{ display: 'flex', gap: t.gap('inline') }}>
        {([
          { label: 'Create', bg: t.primary, fg: t.primaryFg, transparent: false },
          { label: 'Export', bg: t.bg, fg: t.fg, transparent: true },
          { label: 'Delete', bg: t.destructive, fg: t.destructiveFg, transparent: false },
        ] as const).map((b) => {
          const btnR = Math.max(3, t.radius - 2);
          const isSolid = t.brutalistVariant === 'solid';
          // Brutalism: outlined buttons need a solid surface behind them, otherwise the button's
          // own border stacks on top of the echo's offset border and reads as two interlocking strokes.
          // Give transparent buttons the card bg in brutalism so they look like Create/Delete structurally.
          const effectiveBg = t.isNeobrutalism && b.transparent ? t.bgCard : b.bg;
          const useTransparentFill = b.transparent && !t.isNeobrutalism;
          const echoBg = useTransparentFill ? t.bg : effectiveBg;
          const btnStyle: React.CSSProperties = {
            flex: 1, padding: '4px 8px',
            borderRadius: btnR,
            backgroundColor: useTransparentFill ? 'transparent' : effectiveBg,
            color: b.fg,
            fontSize: t.fs('caption') || '0.65rem', fontWeight: 600, fontFamily: bFf, cursor: 'pointer',
            border: t.isNeobrutalism
              ? (isSolid ? 'none' : `${t.brutalistStrokeWidth}px solid ${brutalBorder(t, echoBg)}`)
              : (b.transparent ? `${t.borderW || 1}px solid ${t.border}` : 'none'),
            position: 'relative',
          };
          const cls = pressClass(t);
          const vars = pressVars(t);
          if (t.isNeobrutalism) {
            return (
              <BrutalistWrap key={b.label} t={t} level="sm" radius={btnR} bg={echoBg} style={{ flex: 1, display: 'flex' }}>
                <button className={cls} style={{ ...btnStyle, ...vars, flex: 'initial', width: '100%' }}>{b.label}</button>
              </BrutalistWrap>
            );
          }
          return <button key={b.label} className={cls} style={{ ...btnStyle, ...vars }}>{b.label}</button>;
        })}
      </div>
    </div>
  );
}

/* ─── Messenger Screen (Telegram/Signal style) ─── */
const chatContacts = [
  { name: 'Sarah Chen', msg: 'The new designs look amazing!', time: '10:25', unread: 2, online: true, initials: 'SC' },
  { name: 'Alex Rivera', msg: 'Can you review the PR?', time: '09:45', unread: 0, online: true, initials: 'AR' },
  { name: 'Team Design', msg: 'Maya: Sent the files', time: 'Yesterday', unread: 5, online: false, initials: 'TD' },
  { name: 'Jordan Lee', msg: 'Meeting at 3pm tomorrow', time: 'Yesterday', unread: 0, online: false, initials: 'JL' },
  { name: 'Maya Patel', msg: 'Sounds good!', time: 'Mon', unread: 0, online: false, initials: 'MP' },
  { name: 'Bot Updates', msg: 'Deploy v2.4.1 successful', time: 'Mon', unread: 0, online: false, initials: 'BU' },
  { name: 'Lisa Wang', msg: 'See you at the standup', time: 'Sun', unread: 0, online: false, initials: 'LW' },
  { name: 'David Kim', msg: 'Thanks for the feedback!', time: 'Sat', unread: 0, online: false, initials: 'DK' },
  { name: 'Nora Berg', msg: 'Invoice is on its way', time: 'Fri', unread: 0, online: false, initials: 'NB' },
  { name: 'Omar Haddad', msg: 'Let me check the numbers', time: 'Fri', unread: 0, online: false, initials: 'OH' },
  { name: 'Priya Shah', msg: 'Draft is ready', time: 'Thu', unread: 0, online: false, initials: 'PS' },
  { name: 'Tom Becker', msg: 'Back on Monday', time: 'Wed', unread: 0, online: false, initials: 'TB' },
];

const chatMessages = [
  { sent: false, text: 'Hey! How\'s the design system coming along?', time: '10:22' },
  { sent: true, text: 'Really well! Just finished the token generator.', time: '10:24', read: true },
  { sent: false, text: 'The new designs look amazing! Love the color palette', time: '10:25' },
  { sent: true, text: 'Thanks! The fluid type scale makes such a difference.', time: '10:26', read: true },
  { sent: false, text: 'Can you share the link?', time: '10:27' },
  { sent: true, text: 'Sure! standby.design/system', time: '10:28', read: false },
];

function MessengerScreen({ t }: { t: Tokens }) {
  const [view, setView] = useState<'list' | 'chat'>('list');
  const btnR = Math.max(3, t.radius - 4);
  const bubbleR = Math.max(4, t.radius);
  const hFf = t.headingFf || t.bodyFf || 'sans-serif';
  const bFf = t.bodyFf || 'sans-serif';
  const avatarBgs = [t.primarySecondary, t.accentSecondary, t.successSecondary, t.destructiveSecondary, t.primarySecondary, t.accentSecondary, t.successSecondary, t.destructiveSecondary];
  const avatarFgs = [t.primary, t.accent, t.success, t.destructive, t.primary, t.accent, t.success, t.destructive];
  const fsCaption = t.fs('caption') || '0.65rem';
  const fsBody = t.fs('body-s') || '0.75rem';

  if (view === 'chat') {
    return (
      <div style={{ backgroundColor: t.bg, color: t.fg, fontFamily: bFf, overflow: 'hidden', height: '100%', display: 'flex', flexDirection: 'column' }}>
        {/* Chat header */}
        <div style={{ backgroundColor: t.bgCard, borderBottom: t.borderW ? `${t.borderW}px solid ${t.borderMuted}` : 'none', padding: '5px 10px', display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
          <Icon t={t} name="chevron-left" size="md" color={t.primary} onClick={() => setView('list')} />
          <div style={{ width: '22px', height: '22px', borderRadius: '50%', backgroundColor: t.primary, display: 'flex', alignItems: 'center', justifyContent: 'center', color: t.primaryFg, fontSize: '0.5rem', fontWeight: 600, flexShrink: 0 }}>SC</div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: fsCaption, fontWeight: 600, lineHeight: 1.2 }}>Sarah Chen</div>
            <div style={{ fontSize: '0.5rem', color: t.success }}>online</div>
          </div>
          <div style={{ display: 'flex', gap: t.gap('inline'), alignItems: 'center' }}>
            <Icon t={t} name="phone" size="sm" color={t.muted} />
            <Icon t={t} name="more-horizontal" size="sm" color={t.muted} />
          </div>
        </div>

        {/* Messages */}
        <div style={{ flex: 1, overflow: 'hidden', padding: '6px 10px', display: 'flex', flexDirection: 'column', gap: '3px' }}>
          <div style={{ textAlign: 'center', fontSize: '0.5rem', color: t.muted, padding: '2px 0' }}>Today</div>
          {chatMessages.map((m, i) => {
            const bubbleBg = m.sent ? t.primarySecondary : t.bgCard;
            const isSolid = t.brutalistVariant === 'solid';
            const brutalizeBubble = !m.sent && t.isNeobrutalism;
            const bubbleStyle: React.CSSProperties = {
              maxWidth: '78%',
              backgroundColor: bubbleBg,
              color: t.fg,
              borderRadius: bubbleR,
              borderBottomRightRadius: m.sent ? 3 : bubbleR,
              borderBottomLeftRadius: m.sent ? bubbleR : 3,
              padding: '4px 8px',
              boxShadow: m.sent || t.isNeobrutalism ? 'none' : t.shadow,
              border: brutalizeBubble
                ? (isSolid ? 'none' : `${t.brutalistStrokeWidth}px solid ${brutalBorder(t, bubbleBg)}`)
                : (!m.sent && t.borderW ? `${t.borderW}px solid ${t.border}` : 'none'),
              position: 'relative',
            };
            const bubbleContent = (
              <>
                <div style={{ fontSize: fsCaption, lineHeight: 1.4 }}>{m.text}</div>
                <div style={{ fontSize: '0.5rem', color: t.muted, textAlign: 'right', marginTop: '1px', display: 'flex', justifyContent: 'flex-end', gap: '2px', alignItems: 'center' }}>
                  {m.time}
                  {m.sent && <Icon t={t} name="check-double" size="xs" color={m.read ? t.primary : t.muted} />}
                </div>
              </>
            );
            return (
              <div key={i} style={{ display: 'flex', justifyContent: m.sent ? 'flex-end' : 'flex-start' }}>
                {brutalizeBubble ? (
                  <BrutalistWrap t={t} level="sm" radius={bubbleR} bg={bubbleBg}>
                    <div style={bubbleStyle}>{bubbleContent}</div>
                  </BrutalistWrap>
                ) : (
                  <div style={bubbleStyle}>{bubbleContent}</div>
                )}
              </div>
            );
          })}
        </div>

        {/* Input bar */}
        <div style={{ backgroundColor: t.bgCard, borderTop: t.borderW ? `${t.borderW}px solid ${t.borderMuted}` : 'none', padding: '4px 10px', display: 'flex', gap: '6px', alignItems: 'center', flexShrink: 0 }}>
          <Icon t={t} name="plus" size="md" color={t.muted} />
          {t.isGlass ? (
            <div style={{ flex: 1, position: 'relative', backgroundColor: t.bg, borderRadius: `${btnR}px`, overflow: 'hidden' }}>
              <LiquidGlass depth={t.glassDepth * 0.3} blur={t.glassBlur} dispersion={t.glassDispersion * 0.3} cornerRadius={btnR} onDark={t.isDark}>
                <div style={{ padding: '4px 8px', fontSize: fsCaption, color: t.muted }}>Message...</div>
              </LiquidGlass>
            </div>
          ) : (
            <div style={{ flex: 1, backgroundColor: t.bg, color: t.muted, border: t.borderW ? `${t.borderW}px solid ${t.input}` : 'none', borderRadius: `${btnR}px`, padding: '4px 8px', fontSize: fsCaption, boxShadow: t.isNeomorph ? t.shadowInset : undefined }}>
              Message...
            </div>
          )}
          <div style={{ width: Math.max(22, t.icon('sm') + 8), height: Math.max(22, t.icon('sm') + 8), borderRadius: '50%', backgroundColor: t.primary, color: t.primaryFg, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', flexShrink: 0 }}>
            <Icon t={t} name="arrow-up" size="sm" />
          </div>
        </div>
      </div>
    );
  }

  // Contact list view
  return (
    <div style={{ backgroundColor: t.bg, color: t.fg, fontFamily: bFf, overflow: 'hidden', height: '100%', display: 'flex', flexDirection: 'column' }}>
      {/* Header */}
      <div style={{ padding: '6px 10px 4px', flexShrink: 0 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
          <Icon t={t} name="list-filter" size="md" color={t.primary} />
          <span style={{ fontSize: fsBody, fontWeight: t.headingFw, fontFamily: hFf }}>Messages</span>
          <Icon t={t} name="edit" size="md" color={t.primary} />
        </div>
        {/* Search bar */}
        {t.isGlass ? (
          <div style={{ position: 'relative', backgroundColor: t.bgCard, borderRadius: `${btnR}px`, overflow: 'hidden' }}>
            <LiquidGlass depth={t.glassDepth * 0.3} blur={t.glassBlur} dispersion={t.glassDispersion * 0.3} cornerRadius={btnR} onDark={t.isDark}>
              <div style={{ padding: '4px 8px', fontSize: fsCaption, color: t.muted, display: 'flex', alignItems: 'center', gap: '4px' }}>
                <Icon t={t} name="search" size="sm" /> Search
              </div>
            </LiquidGlass>
          </div>
        ) : (
          <div style={{
            backgroundColor: t.bgCard, borderRadius: `${btnR}px`,
            border: t.borderW ? `${t.borderW}px solid ${t.input}` : 'none',
            padding: '4px 8px', fontSize: fsCaption, color: t.muted,
            display: 'flex', alignItems: 'center', gap: '4px',
            boxShadow: t.isNeomorph ? t.shadowInset : undefined,
          }}>
            <Icon t={t} name="search" size="sm" /> Search
          </div>
        )}
      </div>

      {/* Contact list */}
      <ScrollArea t={t}>
        {chatContacts.map((c, i) => (
          <div
            key={c.name}
            onClick={() => i === 0 ? setView('chat') : undefined}
            style={{
              display: 'flex', alignItems: 'center', gap: '8px',
              padding: '5px 10px',
              borderBottom: `${t.borderW || 1}px solid ${t.borderMuted}`,
              cursor: i === 0 ? 'pointer' : undefined,
            }}
          >
            {/* Avatar with online dot */}
            <div style={{ position: 'relative', flexShrink: 0 }}>
              <div style={{
                width: '28px', height: '28px', borderRadius: '50%',
                backgroundColor: avatarBgs[i % avatarBgs.length],
                color: avatarFgs[i % avatarFgs.length],
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: '0.45rem', fontWeight: 600,
              }}>{c.initials}</div>
              {c.online && (
                <div style={{
                  position: 'absolute', bottom: 0, right: 0,
                  width: '7px', height: '7px', borderRadius: '50%',
                  backgroundColor: t.success,
                  border: `1.5px solid ${t.bg}`,
                }} />
              )}
            </div>

            {/* Name + message */}
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                <span style={{ fontSize: fsCaption, fontWeight: 600, color: t.fg }}>{c.name}</span>
                <span style={{ fontSize: '0.5rem', color: c.unread ? t.primary : t.muted, flexShrink: 0 }}>{c.time}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.55rem', color: t.muted, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.msg}</span>
                {c.unread > 0 && (
                  <span style={{
                    minWidth: '14px', height: '14px', borderRadius: '7px',
                    backgroundColor: t.primary, color: t.primaryFg,
                    fontSize: '0.4rem', fontWeight: 700,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    padding: '0 3px', flexShrink: 0, marginLeft: '4px',
                  }}>{c.unread}</span>
                )}
              </div>
            </div>
          </div>
        ))}
      </ScrollArea>

      {/* Bottom tab bar */}
      <div style={{
        display: 'flex', justifyContent: 'space-around',
        backgroundColor: t.bgCard,
        borderTop: t.borderW ? `${t.borderW}px solid ${t.borderMuted}` : 'none',
        padding: '4px 0 2px', flexShrink: 0,
      }}>
        {([
          { icon: 'chat', label: 'Chats', active: true, badge: 7 },
          { icon: 'phone', label: 'Calls', active: false, badge: 0 },
          { icon: 'user', label: 'Contacts', active: false, badge: 0 },
          { icon: 'settings', label: 'Settings', active: false, badge: 0 },
        ] as const).map((tab) => {
          return (
            <div key={tab.label} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1px', position: 'relative' }}>
              <div style={{ position: 'relative' }}>
                <Icon t={t} name={tab.icon} size="md" color={tab.active ? t.primary : t.muted} />
                {tab.badge > 0 && (
                  <span style={{
                    position: 'absolute', top: '-3px', right: '-6px',
                    minWidth: '10px', height: '10px', borderRadius: '5px',
                    backgroundColor: t.destructive, color: t.destructiveFg,
                    fontSize: '0.35rem', fontWeight: 700,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    padding: '0 2px',
                  }}>{tab.badge}</span>
                )}
              </div>
              <span style={{ fontSize: '0.4rem', color: tab.active ? t.primary : t.muted }}>{tab.label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ─── Profile Screen ─── */
function ProfileScreen({ t }: { t: Tokens }) {
  const hFf = t.headingFf || t.bodyFf || 'sans-serif';
  const bFf = t.bodyFf || 'sans-serif';
  const fsCaption = t.fs('caption') || '0.65rem';
  const fsBody = t.fs('body-s') || '0.75rem';
  const btnR = Math.max(3, t.radius - 2);

  const settingsGroups: { items: { icon: SampleIconName; label: string; value: string; color: string; bg: string }[] }[] = [
    {
      items: [
        { icon: 'bell', label: 'Notifications', value: 'On', color: t.primarySecondaryFg, bg: t.primarySecondary },
        { icon: 'moon', label: 'Appearance', value: 'System', color: t.accentSecondaryFg, bg: t.accentSecondary },
        { icon: 'shield', label: 'Privacy', value: '', color: t.successSecondaryFg, bg: t.successSecondary },
      ],
    },
    {
      items: [
        { icon: 'help-circle', label: 'Help & Support', value: '', color: t.muted, bg: t.borderMuted },
        { icon: 'log-out', label: 'Log Out', value: '', color: t.destructiveSecondaryFg, bg: t.destructiveSecondary },
      ],
    },
  ];

  return (
    <div style={{ fontFamily: bFf, height: '100%', overflow: 'auto', scrollbarWidth: 'none' as const, backgroundColor: t.bg, color: t.fg }}>
      {/* Profile header card */}
      <div style={{
        backgroundColor: t.bgCard, padding: '12px 10px 10px',
        display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px',
        borderBottom: t.borderW ? `${t.borderW}px solid ${t.borderMuted}` : 'none',
      }}>
        {/* Avatar with camera badge */}
        <div style={{ position: 'relative' }}>
          <div style={{
            width: '44px', height: '44px', borderRadius: '50%',
            backgroundColor: t.primarySecondary, color: t.primary,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: '0.9rem', fontWeight: 700,
          }}>JD</div>
          <div style={{
            position: 'absolute', bottom: -1, right: -1,
            width: Math.max(16, t.icon('xs') + 6), height: Math.max(16, t.icon('xs') + 6), borderRadius: '50%',
            backgroundColor: t.primary, color: t.primaryFg,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            border: `1.5px solid ${t.bgCard}`,
          }}>
            <Icon t={t} name="camera" size="xs" />
          </div>
        </div>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: fsBody, fontWeight: t.headingFw, fontFamily: hFf }}>Jane Doe</div>
          <div style={{ fontSize: '0.5rem', color: t.muted }}>jane@example.com</div>
        </div>
        {/* Stats row */}
        <div style={{ display: 'flex', gap: '16px', marginTop: '4px' }}>
          {([
            { label: 'Posts', value: '128' },
            { label: 'Following', value: '847' },
            { label: 'Followers', value: '2.1k' },
          ]).map((s) => (
            <div key={s.label} style={{ textAlign: 'center' }}>
              <div style={{ fontSize: fsCaption, fontWeight: 700, color: t.fg }}>{s.value}</div>
              <div style={{ fontSize: '0.45rem', color: t.muted }}>{s.label}</div>
            </div>
          ))}
        </div>
        {/* Action buttons */}
        <div style={{ display: 'flex', gap: t.gap('inline'), width: '100%', marginTop: '6px' }}>
          {([
            { label: 'Edit Profile', bg: t.primary, fg: t.primaryFg, transparent: false },
            { label: 'Share', bg: t.bgCard, fg: t.fg, transparent: true },
          ] as const).map((b) => {
            const isSolid = t.brutalistVariant === 'solid';
            const effectiveBg = t.isNeobrutalism && b.transparent ? t.bgCard : b.bg;
            const useTransparentFill = b.transparent && !t.isNeobrutalism;
            const echoBg = useTransparentFill ? t.bg : effectiveBg;
            const btnStyle: React.CSSProperties = {
              flex: 1, padding: '4px 0', borderRadius: btnR,
              backgroundColor: useTransparentFill ? 'transparent' : effectiveBg,
              color: b.fg,
              fontSize: '0.55rem', fontWeight: 600, fontFamily: bFf, cursor: 'pointer',
              border: t.isNeobrutalism
                ? (isSolid ? 'none' : `${t.brutalistStrokeWidth}px solid ${brutalBorder(t, echoBg)}`)
                : (b.transparent ? `${t.borderW || 1}px solid ${t.border}` : 'none'),
              position: 'relative',
              ...pressVars(t),
            };
            if (t.isNeobrutalism) {
              return (
                <BrutalistWrap key={b.label} t={t} level="sm" radius={btnR} bg={echoBg} style={{ flex: 1, display: 'flex' }}>
                  <button className={pressClass(t)} style={{ ...btnStyle, flex: 'initial', width: '100%' }}>{b.label}</button>
                </BrutalistWrap>
              );
            }
            return <button key={b.label} className={pressClass(t)} style={btnStyle}>{b.label}</button>;
          })}
        </div>
      </div>

      {/* Settings groups */}
      <div style={{ padding: `${t.gap('sibling')}px 10px`, display: 'flex', flexDirection: 'column', gap: t.gap('sibling') }}>
        {settingsGroups.map((group, gi) => (
          <Card t={t} key={gi} pad="0 10px">
            {group.items.map((item, i) => {
              const tile = Math.max(20, t.icon('sm') + 8);
              return (
                <div key={item.label} style={{
                  display: 'flex', alignItems: 'center', gap: '8px',
                  padding: '8px 0',
                  borderBottom: i < group.items.length - 1 ? `${t.borderW || 1}px solid ${t.borderMuted}` : 'none',
                }}>
                  <div style={{
                    width: tile, height: tile, borderRadius: Math.max(3, t.radius - 4),
                    backgroundColor: item.bg,
                    display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                  }}>
                    <Icon t={t} name={item.icon} size="sm" color={item.color} />
                  </div>
                  <span style={{ flex: 1, fontSize: fsCaption, color: t.fg }}>{item.label}</span>
                  <span style={{ fontSize: '0.5rem', color: t.muted }}>{item.value}</span>
                  <Icon t={t} name="chevron-right" size="sm" color={t.muted} />
                </div>
              );
            })}
          </Card>
        ))}

        {/* Danger zone */}
        {(() => {
          const isSolid = t.brutalistVariant === 'solid';
          const dangerBg = t.destructiveSecondary;
          const dangerStyle: React.CSSProperties = {
            width: '100%', padding: '6px 0', borderRadius: btnR,
            backgroundColor: dangerBg, color: t.destructiveSecondaryFg,
            fontSize: fsCaption, fontWeight: 600, fontFamily: bFf, cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px',
            border: t.isNeobrutalism
              ? (isSolid ? 'none' : `${t.brutalistStrokeWidth}px solid ${brutalBorder(t, dangerBg)}`)
              : 'none',
            position: 'relative',
            ...pressVars(t),
          };
          const btn = (
            <button className={pressClass(t)} style={dangerStyle}>
              <Icon t={t} name="trash" size="sm" /> Delete Account
            </button>
          );
          if (t.isNeobrutalism) {
            return (
              <BrutalistWrap t={t} level="sm" radius={btnR} bg={dangerBg}>
                {btn}
              </BrutalistWrap>
            );
          }
          return btn;
        })()}
      </div>
    </div>
  );
}

/* ─── Phone Content Wrapper ─── */
function PhoneContent({ t, screenIdx }: { t: Tokens; screenIdx: number }) {
  return (
    <div className="phone-content" style={{ height: '100%', display: 'flex', flexDirection: 'column', backgroundColor: t.bg, color: t.fg, ['--phone-selection' as string]: t.primary, ['--phone-selection-fg' as string]: t.primaryFg }}>
      <div style={{ flex: 1, overflow: 'auto', scrollbarWidth: 'none' as const }}>
        {screenIdx === 0 && <DashboardScreen t={t} />}
        {screenIdx === 1 && <MessengerScreen t={t} />}
        {screenIdx === 2 && <ProfileScreen t={t} />}
      </div>
    </div>
  );
}

/* ─── Main Export ─── */
export function AppPreview({ palette, scale, spacing, shape, symbol, headingFont, bodyFont, headingWeight, screenIdx = 0, fgContrastMode = 'best' }: AppPreviewProps) {
  const light = buildTokens(palette, scale, spacing, shape, symbol, false, headingFont, bodyFont, headingWeight, fgContrastMode);
  const dark = buildTokens(palette, scale, spacing, shape, symbol, true, headingFont, bodyFont, headingWeight, fgContrastMode);

  return (
    <>
      <style>{`
        .phone-content ::selection { background-color: var(--phone-selection); color: var(--phone-selection-fg); }
        .phone-pair { transform-origin: bottom center; }
        @media (max-width: 700px) { .phone-pair { transform: scale(0.7); margin-top: -170px; } }
        @media (min-width: 701px) and (max-width: 900px) { .phone-pair { transform: scale(0.8); margin-top: -110px; } }
        @media (min-width: 901px) and (max-width: 1100px) { .phone-pair { transform: scale(0.9); margin-top: -55px; } }
      `}</style>
      <div className="flex justify-center items-end py-6 overflow-hidden">
        <div className="phone-pair flex items-end">
          <div className="relative z-10 -mr-10">
            <PhoneMockup width={PHONE_WIDTH} screenBg={light.bg} statusBarColor={light.fg}>
              <PhoneContent t={light} screenIdx={screenIdx} />
            </PhoneMockup>
          </div>
          <div className="relative z-0" style={{ transform: 'scale(0.92)' }}>
            <PhoneMockup width={PHONE_WIDTH} screenBg={dark.bg} statusBarColor={dark.fg}>
              <PhoneContent t={dark} screenIdx={screenIdx} />
            </PhoneMockup>
          </div>
        </div>
      </div>
    </>
  );
}
