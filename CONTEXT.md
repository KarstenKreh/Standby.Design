# standby.design

Design tool suite at [standby.design](https://standby.design). Generates production-ready design systems (colors, typography, spacing) for designers and developers.

---

## Architecture

```
standby.design/              Hub landing page (static HTML)
├── /color                    Color Palette Generator (React SPA)
├── /type                     Fluid Type Scale Generator (React SPA)
├── /shape                    Shape Token Generator (React SPA)
├── /symbol                   Icon Style Recommender (React SPA)
├── /motion                   Motion Token Generator (React SPA)
├── /system                   Design System Viewer (React SPA)
├── /api/fonts                Fontshare catalog proxy (CORS workaround)
├── /color/og-image?c=HEX    Dynamic OG image endpoint (SVG → PNG via sharp)
└── og-server.js              Node.js server: routing, static files, OG injection
```

### Apps

| App | Dir | Route | Purpose |
|-----|-----|-------|---------|
| **Color** | `color-react/` | `/color` | OKLCH palette generation: 18-step scales, semantic tokens, shadows, light/dark/HC modes, shadcn/ui export |
| **Type** | `type-react/` | `/type` | Fluid type scales with `clamp()`, three scale modes, Fontshare font preview, spacing derivation |
| **Shape** | `shape-react/` | `/shape` | Shape tokens with style selector (Paper/Glass/Neomorph/Neobrutalism): shadows, borders, radii, liquid glass, focus rings |
| **Symbol** | `symbol-react/` | `/symbol` | Icon style recommender: curated sets (Material/Lucide/Phosphor) with style variants, sizing tokens |
| **Motion** | `motion-react/` | `/motion` | Spring-based motion tokens from two character axes (energy, material): six primitive springs, semantic tokens, CSS/SwiftUI/Compose/Motion/design-token export |
| **System** | `system-react/` | `/system` | Combined design system viewer: merges color + type + shape + symbol into a single export |
| **Hub** | `index.html` | `/` | Landing page linking to all tools |
| **Legacy** | `color/` | — | Original vanilla JS color tool (superseded, kept for reference only — never edit) |

### Shared Stack

All four React apps share identical dependencies:
- **React 18.3** + **Vite 5.4** + **TypeScript 5.6**
- **Tailwind CSS v4.2** (with `@tailwindcss/vite` plugin)
- **Zustand 5** (state management)
- **Base UI React 1.3** (headless components)
- **Lucide React** (icons), **Sonner** (toasts), **next-themes** (dark mode)
- **shared.css** — full Standby.Design theme: primitive tokens (Brand/Surface/Error/Neutral/Success/Warning/Info), semantic tokens (light+dark, shadcn/ui compatible), Tailwind v4 `@theme inline` bridge
- **packages/core/** — shared pure utility modules + a few shared React components, imported via `@core` alias. Contains: color-math, palette, shadows, ring, surface, scale, spacing, clamp, typography, fontshare, unified-hash, math, syntax-highlight, code-block, liquid-glass, brutalist-echo, pirate-footer, tool-nav, app-shell

### Shared Patterns

- **State**: Zustand stores. Defaults live next to each codec in `packages/core/src/url-state/*.ts` (`DEFAULT_COLOR_STATE`, `DEFAULT_TYPE_STATE`, `DEFAULT_SHAPE_STATE`, `DEFAULT_SYMBOL_STATE`, `DEFAULT_SPACE_URL_STATE`, `DEFAULT_MOTION_URL_STATE`); stores, System and MCP all start from them. System and Role are read-only (no store).
- **Hash sync**: each tool calls `startHashSync()` (`@core/hash-sync`) in `src/lib/hash-sync.ts` before the first render. It hydrates the store from its segment, rewrites the segment on every store change and keeps the other segments. `useCurrentHash()` feeds the tool nav and share links. Editing the hash by hand reloads the page.
- **One resolution for every consumer**: `resolveDesignSystem(segments)` (`@core/design-system`) decodes all segments with defaults and computes palettes (`buildThemePalettes`), type scale, spacing and motion. `generateSystemExport()` (`@core/system-export`) builds the combined CSS / Tailwind / DTCG / briefing / font embed for the System page and the MCP server. Tools that read another tool's segment (Shape and Role read color, Color reads shape) decode it with the same core codecs.
- **Share link in every export**: `withShareLink()` (`@core/share-link`) puts the `/system#…` link into each format (CSS comment, DTCG `$description`, briefing header, HTML comment). Every briefing ends with the design-rules footer.
- **Unified URL persistence**: All tools share a unified hash format: `#c=<color-hash>&t=<type-hash>&s=<shape-hash>&y=<symbol-hash>&p=<space-hash>&m=<motion-hash>`. Each tool reads/writes only its own segment, preserves the rest. Legacy hashes are auto-detected for backward compatibility. See `packages/core/src/unified-hash.ts`.
- **Cross-tool navigation**: Color → Type → System flow via links that carry the full hash. Each link encodes the current tool's state and passes through the other segments.
- **Export**: CSS custom properties, Tailwind v4 `@theme`, design tokens JSON, LLM Briefing (Markdown). System app provides a merged export combining color + type + shape tokens. All code blocks use shared syntax highlighting (`@core/syntax-highlight`) and a shared `CodeBlock` component (`@core/code-block`). "Copy All" dropdown bundles multiple export sections (format choice + checkboxes).
- **UI**: shadcn/ui-style components in `components/ui/` (Button, Tabs, Slider, etc.)
- **Dark-only UI**: All apps force dark mode for their own chrome

---

## Color App — Color Palette Generator

### Core Concept

Takes a brand color (hex) and generates an 18-step perceptually uniform palette in OKLCH color space, with semantic token mapping, shadow generation, and multi-mode export.

### State (`store/theme-store.ts`)

| Field | Type | Default | Purpose |
|-------|------|---------|---------|
| `brandHex` | string | `#335A7F` | Primary brand color |
| `bgColorHex` | string | — | Surface tint color (can auto-match brand) |
| `bgAutoMatch` | boolean | true | Surface mirrors brand color |
| `errorColorHex` | string | `#CC3333` | Error/destructive color |
| `errorAutoMatch` | boolean | true | Error auto-derives from brand hue |
| `currentMode` | `'balanced' \| 'exact'` | — | Palette generation algorithm |
| `chromaScale` | number | 0–1.0 | Surface saturation (0=grey, 1=vibrant) |
| `brandPin` / `errorPin` | boolean | — | Lock semantic tokens to exact input hex |
| `brandInvert` / `errorInvert` | boolean | — | Invert pinned color lightness in dark mode (L → 1-L) |
| `fgContrastMode` | `'best' \| 'preferLight' \| 'preferDark'` | — | Text color strategy on colored backgrounds |
| `extraAccents` | Accent[] | 3 defaults | Up to 3 additional named accent colors (default: Success, Warning, Info with autoMatch) |
| `themeName` | string | — | User-defined name (appears in exports, title, OG) |

**Accent fields**: `{ name, hex, pin, invert, autoMatch, autoHue }` — `autoMatch` derives the accent hue from the brand color, `invert` mirrors lightness in dark mode.

### Palette Generation (`lib/palette.ts`)

**18 Steps**: `[25, 50, 75, 100, 200, 300, 400, 500, 600, 700, 800, 825, 850, 875, 900, 925, 950, 975]`

Zones:
- **Light Surfaces** (25–100): Near-white, low chroma
- **Core Palette** (200–800): Main usable range
- **Dark Surfaces** (825–875): Dark mode backgrounds
- **High Contrast** (900–975): Near-black, minimal chroma

**Two Modes**:

| Mode | Step 500 Lightness | Chroma Envelope | Use Case |
|------|-------------------|-----------------|----------|
| **Balanced** | Always L=0.50 (perceptual midpoint) | Inverted parabola: `1 - (2L-1)²` | Even light/dark distribution |
| **Exact** | Input color's actual lightness | Parabolic: `1 - (1-norm)²` | Brand-exact midpoint |

**Chroma Envelope**: Controls how saturation distributes across the scale. Maximum at midpoint, falling to zero at white/black extremes. Creates natural, smooth palettes.

**Surface Chroma Correction**: `pow(L / 0.45, 1.2)` boosts chroma for very dark surfaces (L < 0.45) so they don't look washed out.

**Gamut Safety**: All colors clamped to sRGB via binary search (20 iterations) with 95% safety margin.

**Generated Palettes**: Brand (full chroma), Surface (reduced by `chromaScale`), Error, Error Surface, Neutral (0% chroma), + up to 3 accent colors.

### Color Math (`lib/color-math.ts`)

Conversion pipeline: `Hex → RGB → Linear sRGB → OKLab → OKLCH` (and reverse)

Key functions:
- `hexToOklch()` / `oklchToHex()` — full pipeline
- `isInGamut(L, C, H)` — sRGB gamut check with ±0.001 tolerance
- `maxChromaInGamut(L, H)` — binary search for maximum displayable chroma
- `contrastRatio(hex1, hex2)` — WCAG contrast ratio
- `relativeLuminance(hex)` — ITU-R BT.709 coefficients
- `rgbToHsv` / `hsvToRgb` / `rgbToHsl` / `hslToRgb` — for color picker UI

### Shadows (`lib/shadows.ts`)

5 elevation levels scaled by **golden ratio** (phi ≈ 1.618):
- xs (0.618×), sm (0.786×), md (1×), lg (1.272×), xl (1.618×)

Each level: 2-layer CSS shadow with hue-matched color from surface palette. Dark mode shadows use 2× alpha multiplier.

### Semantic Tokens (`lib/code-export.ts`)

**4 export formats**:

| Format | Function | Output |
|--------|----------|--------|
| Primitives OKLCH | `generatePrimitivesOklch()` | `:root { --color-brand-25: oklch(...); ... }` |
| Primitives Hex | `generatePrimitivesHex()` | Same but hex values |
| Semantic | `generateSemantic()` | `:root` + `.dark` with shadcn/ui-compatible mappings |
| LLM Briefing | `generateLlmBriefing()` | Markdown doc for AI code generation |

**Semantic mapping** (shadcn/ui compatible):
- `--primary` → brand-600 (light) / brand-400 (dark)
- `--background` → surface-50 (light) / surface-875 (dark)
- `--destructive` → error-600 (light) / error-400 (dark)
- `--border`, `--muted`, `--accent`, `--ring`, `--sidebar-*` — all mapped
- Each accent color gets 12 semantic tokens × 2 modes

**Foreground contrast logic**: Picks light or dark text based on WCAG contrast ratio and user preference mode (best/preferLight/preferDark).

**Lightness Invert** (`invertHex` in `color-math.ts`): For pinned colors, mirrors OKLCH lightness (L → 1-L) while preserving hue and chroma, with gamut clamping. Allows e.g. black buttons in light mode, white in dark mode. Applied per-color via `brandInvert`, `errorInvert`, `accent.invert`.

**Contrast Warnings**: When a pinned color has low contrast (< WCAG AA 4.5:1) against light or dark surfaces, a warning icon appears with tooltip specifying which mode is affected. Also injected as CSS comments in the semantic export and as a callout in the LLM briefing.

### URL State (`lib/url-state.ts`)

Format: `#brand,bg,bgAuto,error,errAuto,chroma%,mode,brandPin,errorPin,fgMode,name,brandInvert,errorInvert!accentName:hex:pin:autoMatch:autoHue:invert`

Backwards compatible: old URLs with fewer fields decode with invert=false defaults.

Also supports `?t=ThemeName&c=HEX` query params for server-side OG tag injection.

### Components

**Controls**: `seed-colors.tsx` (main panel), `color-picker.tsx` (HSV picker with HSL/RGB inputs), `color-input.tsx` (hex input + swatch), `accent-inputs.tsx` (up to 3 extra colors with auto/pin/invert), `chroma-slider.tsx` (0–100% surface saturation), `mode-switch.tsx` (segmented toggle)

**UI Components**: `ui/tooltip.tsx` (Base UI tooltip with zero delay, TooltipProvider in App root), `ui/toggle.tsx`, `ui/button.tsx`, etc.

**Preview**: `surface-preview.tsx` (2×2 grid), `surface-panel.tsx` (one theme mode with cards, buttons, accent badges)

**Export**: `code-export.tsx` (4-tab code viewer + "Copy All" dropdown), `palette-table.tsx` (step/hex/oklch table), `primitive-tabs.tsx` (tabbed palettes: Brand/Error/Accents/Neutral)

### Data Flow

```
User controls → Zustand store → usePalette() memoized computation
  → SurfacePreview (live 4-mode preview)
  → PrimitiveTabs (palette tables)
  → CodeExport (on-demand generation)
  → useUrlState() (hash sync)
  → useFavicon() (dynamic favicon)
  → useThemeCss() (app chrome variables)
```

---

## Type App — Fluid Type Scale Generator

### Core Concept

Generates fluid typographic scales using CSS `clamp()` for responsive sizing, with three mathematical approaches, font management via Fontshare, and derived spacing tokens.

### State (`store/type-store.ts`)

| Field | Type | Default | Purpose |
|-------|------|---------|---------|
| `scaleMode` | `'golden' \| 'traditional' \| 'custom'` | `'custom'` | Scale algorithm |
| `baseSize` | number | 1.0 | Desktop base in rem (0.5–2.0) |
| `mobileBaseSize` | number | 1.0 | Mobile base in rem (≤ baseSize) |
| `customRatio` | number | 1.272 | Custom scale multiplier (1.067–1.618) |
| `mobileRatioMode` | `'auto' \| 'custom'` | `'auto'` | Mobile ratio derivation |
| `mobileRatio` | number | 1.2 | Manual mobile ratio |
| `autoShrink` | number | 25 | % reduction for auto mobile ratio |
| `headingFont` / `bodyFont` / `monoFont` | string | `'satoshi'` | Fontshare slugs |
| `headingWeight` | number | 500 | Font weight (100–900) |
| `weightCompensation` | boolean | true | Optical weight correction |
| `lineHeightOverrides` | Record | {} | Per-level line-height overrides |
| `letterSpacingOverrides` | Record | {} | Per-level letter-spacing overrides |
| `spacingBaseMultiplier` | number | 1.0 | Uniform spacing scale factor |
| `previewViewport` | number | 1920 | Preview viewport width (320–1920px) |

**11 Type Levels**: Display, H1, H2, H3, H4, H5, H6, Body-L, Body-M, Body-S, Caption

### Three Scale Modes (`lib/scale.ts`)

#### Golden Ratio (area-based, ≈ 1.272)

Design heuristic within the empirical perceptual corridor (1.20–1.50): at this factor, the perceived visual area of letterforms scales by φ. Hard-coded lookup table of min/max rem values.

| Level | Min (rem) | Max (rem) |
|-------|-----------|-----------|
| Display | 3.00 | 4.70 |
| H1 | 2.40 | 3.70 |
| H2 | 2.20 | 2.90 |
| H3 | 1.80 | 2.20 |
| H4 | 1.50 | 1.70 |
| H5 | 1.20 | 1.30 |
| H6 | 1.00 | 1.00 |
| Body-S | 1.00 | 1.00 |
| Caption | 0.79 | 0.79 |

(At baseSize=1.0. All values scale proportionally.)

#### Traditional Typographic Scale

Classical Renaissance point sizes (6pt Nonpareille to 72pt Imperial). Users assign a canonical size per level from 19 predefined options. Separate desktop/mobile assignments.

#### Custom Ratio

Compound multiplication: `size = baseSize × ratio^step`

Step mapping: Display=6, H1=5, H2=4, H3=3, H4=2, H5=1, H6=0, Caption=-1

Preset ratios: Minor Second (1.067), Major Second (1.125), Minor Third (1.2), Major Third (1.25), **Golden Ratio area (1.272)**, Perfect Fourth (1.333), Augmented Fourth (1.414), Perfect Fifth (1.5), Golden Ratio (1.618). Slider shows tick marks at 1.20 and 1.50 (empirical corridor boundaries).

**Auto mobile ratio**: `effectiveRatio = 1 + (ratio - 1) × (1 - shrink/100)`

### Fluid Typography (`lib/clamp.ts`)

Linear interpolation between mobile (375px) and desktop (1920px):

```
slope = (maxSize - minSize) / (120rem - 23.4375rem)
intercept = minSize - slope × 23.4375rem
→ clamp(minRem, slope×100vw ± interceptRem, maxRem)
```

### Typography Defaults (`lib/typography.ts`)

**Line Heights**: Display 1.05 → Body 1.5 (WCAG compliant gradient)
**Letter Spacing**: Display -0.04em → Caption +0.01em (tighter headings, looser small text)

User overrides take precedence per level.

### Spacing Tokens (`lib/spacing.ts`)

Derived from Body-M: `baseline = bodyM_maxRem × lineHeight × multiplier`

9 steps: 3xs (0.25×), 2xs (0.5×), xs (0.75×), sm (1×), md (1.5×), lg (2×), xl (3×), 2xl (4×), 3xl (6×)

Rounded to grid: <1rem → 0.25rem grid, <4rem → 0.5rem grid, else 1rem.

### Font Management (`lib/fontshare.ts`)

- Fontshare API catalog (~100 fonts), lazy-loaded with seed catalog for instant start
- System mono stacks (system-mono, consolas, sf-mono) — no external loading
- On-demand font loading via `<link>` injection
- Categories: Sans, Serif, Display, Mono, Handwritten
- Production: proxied through `/api/fonts` to avoid CORS

### Code Export (`lib/code-export.ts`, `lib/design-token-export.ts`)

| Format | Content |
|--------|---------|
| CSS Custom Properties | `--text-*`, `--leading-*`, `--tracking-*`, `--font-*`, `--font-weight-heading`, `--space-*` |
| Tailwind v4 | Same tokens in `@theme { }` block |
| W3C Design Tokens | DTCG JSON (compatible with Figma, Style Dictionary) |
| Fontshare Embed | `<link>` snippet for selected fonts |
| LLM Briefing | Markdown doc: fonts and heading weight, type scale (min/max/clamp), line heights, letter spacing, spacing tokens |

### URL State (`lib/url-state.ts`)

Format: `#mode,baseSize,customRatio,mobileRatio,headingFont,bodyFont,monoFont[,traditionalAssignments...]`

### Components

**Controls**: `scale-controls.tsx` (master panel), `base-input-v2.tsx` (dual rem/px), `ratio-slider-v2.tsx` (1.067–1.618 + presets), `mobile-ratio-slider-v2.tsx` (auto/custom), `heading-weight-controls.tsx` (weight + compensation toggle), `typography-details.tsx` (per-level line-height/letter-spacing), `traditional-assignments.tsx` (desktop/mobile size dropdowns), `font-selector.tsx` (searchable dropdown with live preview + categories)

**Preview**: `type-preview.tsx` (viewport simulator 320–1920px with snap points, all 11 levels rendered at current width)

**Tables**: `scale-table.tsx` (min/max/clamp values), `scale-diagram.tsx` (visual bar chart), `spacing-table.tsx` (token table with visual bars)

**Export**: `code-export.tsx` (4-tab: CSS / Tailwind / Design Tokens / Embed)

### Data Flow

```
User controls → Zustand store → useComputedScale() memoized
  → applies typography overrides
  → useComputedSpacing() derives spacing tokens
  → TypePreview (live viewport simulation)
  → ScaleTable + ScaleDiagram (visual tables)
  → SpacingTable (spacing tokens)
  → CodeExport (on-demand generation)
  → useUrlState() (hash sync)
```

---

## Shape App — Shape Token Generator

### Core Concept

Generates production-ready shape tokens (shadows, borders, radii, focus rings) with a **style selector** that switches between visual paradigms: **Paper**, **Glass**, **Neomorph** and **Neobrutalism**.

### Style System

The `shapeStyle` field (`'paper' | 'glass' | 'neomorph' | 'neobrutalism'`) is the top-level mode. It determines which controls are visible, how the preview renders, and what tokens are exported. Switching style applies a preset (see `setShapeStyle` in the store) — e.g. Neomorph drops the border and pins the ring to the edge, Neobrutalism turns on hard offset shadows and the solid focus ring.

| Style | Visual | Controls | Export |
|-------|--------|----------|--------|
| **Paper** | Solid surfaces, box-shadows, borders | Shadow type/strength/blur/scale, Border, Radius, Ring | `--shadow-*`, `--radius-*`, `--border-width`, `--ring-*` |
| **Glass** | Liquid glass distortion (self-contained SVG filter) | Depth, Blur, Dispersion, Radius, Ring | `--glass-depth`, `--glass-blur`, `--glass-dispersion`, `--radius-*`, `--ring-*` |
| **Neomorph** | Monochromatic surfaces, dual light/dark shadows | Shadow strength/blur, Radius, Ring | `--shadow-*` (neumorphic), `--radius-*`, `--ring-*` |
| **Neobrutalism** | Hard offset outline shadow, required borders | Variant, Offset X/Y, Strength, Border, Radius, Ring | `--shadow-*` (zero blur), `--radius-*`, `--border-width`, `--ring-*` |

### State (`store/shape-store.ts`)

| Field | Type | Default | Purpose |
|-------|------|---------|---------|
| `shapeStyle` | `'paper' \| 'glass' \| 'neomorph' \| 'neobrutalism'` | `'paper'` | Top-level visual style |
| `shadowEnabled` | boolean | true | Enable shadows |
| `shadowType` | `'normal' \| 'flat'` | `'normal'` | Shadow rendering style (neumorphic and brutalist follow from `shapeStyle`) |
| `shadowStrength` | number | 1.0 | Shadow alpha multiplier |
| `shadowBlurScale` | number | 1.0 | Shadow blur multiplier |
| `shadowScale` | number | 1.272 (√φ) | Level spread ratio |
| `shadowColorMode` | `'auto' \| 'custom'` | `'auto'` | Shadow color source |
| `shadowCustomColor` | string | `'#000000'` | Shadow color when custom |
| `shadowOffsetX` | number | 2 | Brutalist shadow X offset in px |
| `shadowOffsetY` | number | 4 | Brutalist shadow Y offset in px |
| `brutalistVariant` | `'outlined' \| 'solid'` | `'outlined'` | Hollow echo vs. echo filled in border color |
| `borderEnabled` | boolean | true | Show borders |
| `borderWidth` | number | 1 | Border width in px |
| `borderColorMode` | `'auto' \| 'custom'` | `'auto'` | Border color source |
| `borderCustomColor` | string | `'#000000'` | Border color when custom |
| `borderRadius` | number | 8 | Base radius in px (scales to xs/sm/md/lg/xl) |
| `glassDepth` | number | 0.2 | Glass displacement intensity (-2 to 5) |
| `glassBlur` | number | 1.0 | Glass backdrop blur amount |
| `glassDispersion` | number | 0.5 | Chromatic aberration intensity |
| `ringWidth` | number | 2 | Focus ring width in px |
| `ringOffset` | number | 2 | Focus ring offset in px (ignored when `ringStyle` is `soft`) |
| `ringStyle` | `'soft' \| 'solid'` | `'soft'` | Ring shape — see Focus Ring below |
| `ringColorMode` | `'auto' \| 'custom'` | `'auto'` | Ring color source |
| `ringCustomColor` | string | `'#000000'` | Ring color when custom |
| `separationMode` | `'shadow' \| 'border' \| 'contrast' \| 'gap' \| 'mixed'` | `'shadow'` | How surfaces separate from the background |

Color is not part of the Shape store. `src/lib/hash-sync.ts` decodes the color segment once (`sharedColor`, `sharedPalettes`).

### Focus Ring (`packages/core/src/ring.ts`)

Two shapes for the same decision, switched by `ringStyle`:

| Value | Rendering | Offset |
|-------|-----------|--------|
| `soft` (default) | `box-shadow: 0 0 0 <ringWidth + 1>px <ring at 40%>` hugging the edge, plus the element border in the full ring color | ignored, exported as `0px` |
| `solid` | `outline: <ringWidth>px solid <ring>` | `outline-offset: <ringOffset>px` |

WCAG 2.2 asks for 3:1 contrast on focus. Under `soft` the **full-color border carries that requirement** — the translucent halo alone can miss it on light surfaces. Never strip the border and keep only the halo. Same solution shadcn uses.

`focusRingCss()` returns the four pieces (outline, offset, glow layer, border color) so previews in Shape, Role and Color render the identical ring. The exports add `--ring-halo-width` and `--ring-halo` on top of `--ring-width` / `--ring-offset` when `soft` is active. The ring color defaults to the Color app's `--ring` (the primary color). With `ringColorMode: custom` the exports also set `--ring` in `:root` and `.dark`, so the custom color wins over the color tokens.

Hashes written before `ringStyle` existed decode to `solid`, so shared links keep the ring they were designed with.

### Glass Effect (`packages/core/src/liquid-glass.tsx`)

Self-contained component — an SVG `feDisplacementMap` filter plus native `backdrop-filter`, no external runtime dependency. Chromatic aberration comes from three displacement passes with per-channel scale offsets. The filter has 35% padding, so there is no edge clipping.

**Architecture**: `LiquidGlass` wraps UI elements as a container. The glass overlay sits behind children in the DOM; children render in a `relative z-1` wrapper so the displacement filter leaves them alone.

### Preview — Palette Integration

The preview decodes the full color segment and builds the same palettes as Color, System and MCP (`buildThemePalettes`), including a custom surface color, chroma, pins and inverts. `deriveSurface(color, palettes, isDark, style)` maps them like the semantic color export: `background` = surface-50/875, `card` = surface-25/825, `primary` = brand-600/400 or the pinned (dark: inverted) brand, `destructive` = error-600/400 or the pinned error, fill foregrounds from steps 25/975 via `fillForegroundHex()`, focus ring in the primary color. The Shape export computes shadows against the same surface palette (`shapeOptsFromState(state, palettes.surface)`), so Shape, System and MCP export identical `--shadow-*` values.

### URL State

Format: `shapeStyle,shadowEnabled,shadowType,strength,blurScale,scale,shadowColorMode,shadowCustomHex,borderEnabled,borderWidth,borderColorMode,borderCustomHex,borderRadius,glassDepth,glassBlur,glassDispersion,ringWidth,ringOffset,ringColorMode,ringCustomHex,separationMode,shadowOffsetX,shadowOffsetY,brutalistVariant,ringStyle` (25 fields)

Encoded and decoded in `packages/core/src/url-state/shape.ts`. Fields are appended, never reordered — `decodeState()` returns a `Partial` and simply leaves missing tail fields unset, so the store default applies and older links keep working. It rejects anything under 21 fields. Two legacy forms are migrated on read: a 20-field hash without `shapeStyle`, and `shadowType='neumorphic'`, which becomes `shapeStyle='neomorph'`. `ringStyle` is the exception to the "leave unset" rule: absent means `solid`, because that was the only ring at the time.

### Components

**Controls**: `style-selector.tsx` (four-way segmented control), `shadow-controls.tsx`, `brutalist-shadow-controls.tsx`, `border-controls.tsx`, `radius-controls.tsx`, `ring-controls.tsx` (style switch + width + offset), `glass-controls.tsx` (depth/blur/dispersion sliders + reset button), `separation-controls.tsx`

**Preview**: `shape-preview.tsx` — unified `PreviewPanel` for all styles, rendered side by side in light and dark. Paper and Neomorph use `backgroundColor` + `boxShadow`, Glass uses `<LiquidGlass>` wrappers, Neobrutalism adds a `<BrutalistEcho>` behind each surface. Shows elevation cards (xs–xl horizontal), buttons (Primary/Secondary/Destructive), and an input with the focus ring.

**Export**: `code-export.tsx` (CSS / Tailwind v4 / Design Tokens / LLM Briefing). Glass mode suppresses shadow export. The generators live in `packages/core/src/shape-code-export.ts` and are shared with the System export and the MCP server. Each caller passes the background and card colors its own preview renders (`surfaces`), so shadow tokens match what that preview shows.

### Data Flow

```
User controls → Zustand store → PreviewPanel (style-conditional rendering)
  → deriveSurface() uses @core/palette (real palette engine)
  → Paper / Neomorph: backgroundColor + boxShadow
  → Glass: <LiquidGlass> with depth/blur/dispersion
  → Neobrutalism: <BrutalistEcho> + hard offset shadow
  → focusRingCss() for the input's focus ring
  → CodeExport (style-conditional token generation)
  → useUrlState() (hash sync, 25-field format)
```

---

## Symbol App — Icon Style Recommender

### Core Concept

Recommends curated icon sets based on visual personality. Five families (Material Symbols, Lucide, Phosphor, Solar, Radix) with style variants. Generates icon sizing tokens derived from a scale ratio.

### Icon Families (`packages/core/src/icon-sets.ts`)

| Family | Variants | Corners | Mood |
|--------|----------|---------|------|
| **Material Symbols** | Outlined, Filled | Sharp | Corporate/serious |
| **Lucide** | Outlined | Rounded | Friendly/balanced |
| **Phosphor** | Regular, Bold, Thin, Fill | Rounded | Warm/versatile |
| **Solar** | Linear, Bold, Broken | Rounded | Expressive/modern (unique broken-line variant) |
| **Radix Icons** | Regular | Sharp | Precise/minimal (native 15×15 grid) |

### Icon Sizing Tokens (`packages/core/src/icon-tokens.ts`)

6 size levels derived from `baseSize × scale^step`: xs, sm, md, lg, xl, 2xl. Optional 4px grid snapping.

### Sample Icons (`packages/core/src/sample-icons.ts`)

27 bundled SVG icon paths per variant. The first 12 (`SAMPLE_ICON_NAMES`) fill the Symbol preview grid, the rest are used by the System app preview. `sample-icon.tsx` renders them for all apps, `sampleStroke()` derives `--icon-stroke` from them. Material uses `viewBox="0 -960 960 960"`, Radix uses `viewBox="0 0 15 15"`, all others use `viewBox="0 0 24 24"`. Solar variants share base paths; Broken uses `strokeDasharray` for the characteristic gapped stroke.

### State (`store/symbol-store.ts`)

| Field | Type | Default | Purpose |
|-------|------|---------|---------|
| `preferredStyle` | `'outlined' \| 'filled' \| 'duotone' \| 'auto'` | `'auto'` | Style preference (for future Brand Layer) |
| `preferredWeight` | `'thin' \| 'regular' \| 'bold' \| 'auto'` | `'auto'` | Weight preference (for future Brand Layer) |
| `preferredCorners` | `'sharp' \| 'rounded' \| 'auto'` | `'auto'` | Corner preference (for future Brand Layer) |
| `iconBaseSize` | number | 1.25 | Base icon size in rem |
| `iconScale` | number | 1.272 | Scale ratio (√φ default) |
| `snapTo4px` | boolean | true | Round sizes to 4px grid |
| `selectedSet` | string \| null | null | Active variant ID |

### URL State (`lib/url-state.ts`)

Format: `style,weight,corners,baseSize100,scale1000,snap,setId`
Example: `a,a,a,125,1272,1,material-outlined`

### Code Export

| Format | Content |
|--------|---------|
| CSS Custom Properties | `--icon-xs` through `--icon-2xl`, `--icon-stroke` |
| Tailwind v4 | Same tokens in `@theme { }` block |
| Design Tokens (DTCG) | W3C standard JSON format |
| LLM Briefing | Markdown with set recommendation, sizing tokens, install command |

---

## Motion App — Motion Token Generator

### Core Concept

The source of truth is always a spring (`response` in seconds, `damping` as ratio). Durations and curves are derived output formats, never inputs. Logic lives in `packages/core/src/motion.ts`, exports in `packages/core/src/motion-code-export.ts`, hash state in `packages/core/src/url-state/motion.ts` (segment `m=energy,material` as percentages).

### Two Axes

| Axis | Range | Controls | Basis |
|------|-------|----------|-------|
| **Energy** | calm ↔ lively | `response` of every spring, 0.6 s → 0.25 s (log interpolation) | Speed is perceived as arousal (well replicated) |
| **Material** | firm ↔ elastic | `damping` of spatial springs, 1.0 → 0.6 | Design convention, labeled as such in the app |

Presets are positions on both axes (four corners at 15/85 plus Balanced at 50/50), with "often seen in" brand categories, not personality labels. Research notes: branch `lab/motion-lab`, `motion-lab/research-motion-perception.md`.

### Tokens

- **Primitives:** `spatial.fast/default/slow` (may overshoot) and `effect.fast/default/slow` (damping 1, never overshoot). Steps sit a factor of 1.5 apart on `response`; effects run 1.5× faster than spatial springs of the same step.
- **Semantic:** press, move, expand, enter, exit, fade; patterns navigate.forward/back (x), sheet.open/close (y), container.
- **Export:** CSS `linear()` sampled to the settle time with a fitted `cubic-bezier` fallback under `@supports not`, reduced motion sets spatial durations to 0 ms. SwiftUI (`response`/`dampingFraction`), Compose (`dampingRatio`/`stiffness`), Motion JS (`stiffness`/`damping`/`mass`), W3C design tokens with the bezier fit plus spring values in `$extensions` and a `reduced` group.
- **System and MCP:** the System page shows a Motion section (live enter/exit demo, springs, semantic tokens, edit link) and always includes motion in its combined export (CSS, Tailwind, Design Tokens tab, LLM briefing), with Balanced as default when the link has no `m=`. The MCP server has `generate_motion_tokens` (preset plus energy/material 0–100) and a `motion` section in `get_design_system` and `export_design_system`.

---

## Server (`og-server.js`)

Lightweight Node.js HTTP server (no framework) running on port 80 inside Docker.

**Responsibilities**:
1. **Static file serving** with content-type detection and immutable caching
2. **SPA fallback** — `/color/*`, `/type/*`, `/shape/*`, `/system/*` without file extension serve respective `index.html`
3. **OG tag injection** — `/color/?t=Name&c=HEX` rewrites HTML with dynamic meta tags for social sharing
4. **OG image generation** — `/color/og-image?c=HEX` renders 1200×630 SVG → PNG via sharp
5. **Fontshare proxy** — `/api/fonts` proxies the Fontshare catalog with 1h cache (CORS workaround)

---

## Deployment

| Component | Detail |
|-----------|--------|
| **Host** | Hetzner VPS at `46.225.131.97` |
| **Proxy** | Traefik v3 (Let's Encrypt SSL, HTTP→HTTPS redirect) |
| **DNS** | Namecheap A records → Hetzner IP |
| **SSH Auth** | 1Password SSH agent (item "Personal - SSH Hetzner CPX42"); no key file on disk. deploy.sh uses Windows OpenSSH — Git Bash's ssh cannot reach the agent |
| **Remote Dir** | `/opt/oklch-palette` |
| **Container** | Docker multi-stage: build color → build type → Node.js Alpine + sharp |
| **Orchestration** | Docker Compose with Traefik labels |

### Docker Build (`Dockerfile`)

```
Stage 1 (build-color):  node:20-alpine, npm ci + build color-react
Stage 2 (build-type):   node:20-alpine, npm ci + build type-react
Stage 3 (build-system): node:20-alpine, npm ci + build system-react
Stage 4 (build-shape):  node:20-alpine, npm ci + build shape-react
Stage 5 (build-symbol): node:20-alpine, npm ci + build symbol-react
Stage 6 (runtime):      node:20-alpine, sharp, copies all five dists + static assets
                        Runs og-server.js on port 80
```

### Deploy (`deploy.sh`)

1. Checks Traefik network exists
2. Uploads static files via scp
3. Tars color-react + type-react source (excluding node_modules/dist/.git)
4. Builds Docker image on server
5. `docker compose up -d --build`

### Local Dev

```bash
cd color-react  && npm run dev   # localhost:5177
cd type-react   && npm run dev   # localhost:5174
cd shape-react  && npm run dev   # localhost:5176
cd symbol-react && npm run dev   # localhost:5178
cd role-react   && npm run dev   # localhost:5180
cd system-react && npm run dev   # localhost:5175
```

### Testing

**Vitest** unit tests for all pure lib functions. Each app has its own `vitest.config.ts`. Tests in `packages/core/` are run by each app that imports them.

```bash
cd color-react  && npm test      # 158 tests — unified-hash, url-state, color-math, palette, shadows, code-export, scale, spacing, clamp
cd type-react   && npm test      # 162 tests — url-state, scale, spacing, clamp, code-export
cd shape-react  && npm test      # 153 tests — url-state, scale, spacing, clamp, shadows
cd symbol-react && npm test      # 140 tests — url-state, recommend, icon-tokens, unified-hash
```

No component tests, no E2E — only pure functions. Snapshot tests cover code-export output stability. `npm run test:watch` for dev mode.

---

## Design Decisions

- **OKLCH color space**: Perceptually uniform, superior to HSL for palette generation. Binary search gamut clamping keeps all colors in sRGB.
- **Type scale default (1.272)**: Rational design choice within the empirical perceptual corridor (1.20–1.50). At this factor, perceived area scales by φ. The classical Renaissance type scale (geometric mean 1.282) lands in the same range.
- **No backend**: All tools are client-side. Server only serves static files + injects OG tags.
- **URL-as-database**: Full configuration encoded in URL hash. No accounts, no persistence layer.
- **No copyright**: "Take what you need, make it yours" — intentionally open.
- **Fontshare proxy**: `/api/fonts` avoids CORS issues with the Fontshare API.
- **shadcn/ui compatibility**: Semantic tokens map directly to shadcn/ui CSS variables.
- **Multi-mode preview**: Color app shows Light, Dark, Light HC, Dark HC simultaneously.

## Naming & Legacy

Legacy references to "oklch-palette" remain in Docker labels, deploy paths (`/opt/oklch-palette`), and some config. The project identity is **standby.design**.

## Planned: Brand Identity Layer

Next major feature: A brand generator that maps brand descriptions (industry, tonality, energy, density) to complete design systems using the existing color + type + shape engines. Intended to make the tools accessible to non-experts. Will live at `/` or `/brand`, with deep links into `/color`, `/type`, and `/shape` for expert tweaking.
