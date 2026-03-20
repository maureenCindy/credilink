# RepayIntel — Brand Identity Reference

**Version:** 1.0
**Date:** March 2026
**Status:** Approved

---

## Logo Concept

### The R Monogram

The RepayIntel logo is built around a single bold geometric **R** where the diagonal leg terminates in an arrowhead. The arrowhead is the key storytelling device — it transforms a letterform into a directional mark that communicates the act of repayment: money received, obligation met, commitment honoured.

Three concepts were explored before arriving at this direction:

| Option | Name | Concept | Decision |
|--------|------|---------|----------|
| A | The Cycle Mark | Near-complete circular arc — two arcs representing receive and repay, with a clock tick at the 12 o'clock gap | Strong on legibility at small sizes, but the story is implicit |
| B | The Balance Arrow | Two parallel arrows (blue down, green up) with a clock face at the axis | Dynamic but loses nuance below medium sizes |
| **C** | **The R Monogram** | **Bold R where the leg becomes a repayment arrow** | **Chosen — brand initial as the narrative** |

### Why 

The R monogram is the strongest of the three because it earns its meaning rather than illustrating it. A circle arrow says "cycle." Two opposing arrows say "exchange." The R says *RepayIntel* — and the arrowhead on the leg says everything else without needing a second element. The brand name and the brand story are baked into a single letterform.

---

## Logo Mark Anatomy

```
  ┌─────────────────────────────────────────────────────┐
  │                                                     │
  │   │ ← Stem (vertical, round cap top and bottom)    │
  │   │                                                 │
  │   │╮                                                │
  │   │ ╰──────╮  ← Bowl (D-curve cubic bezier)        │
  │   │ ╭──────╯     apex marks the brand's            │
  │   │╯             rightmost extent                  │
  │   │                                                 │
  │   │  ╲                                              │
  │   │   ╲  ← Diagonal leg                            │
  │   │    ╲                                            │
  │   │     ▶  ← Arrowhead (filled polygon,            │
  │              direction: lower-right)                │
  │                                                     │
  └─────────────────────────────────────────────────────┘
```

**Stroke weight:** 11px at 220px viewBox (scales proportionally)
**Stroke caps:** Round on all terminals
**Arrowhead:** Solid filled polygon, aligned precisely to the leg's angle
**Colour:** `#1A4FBB` Navy Blue (light mode) · `#FFFFFF` White (dark mode)

---

## Wordmark

```
RepayIntel
```

- **"Repay"** — Georgia serif, bold, near-black `#0F0E0A` (light) / white `#FFFFFF` (dark)
- **"Intel"** — Georgia serif, bold italic, navy `#1A4FBB` (light) / sky blue `#7BA7E8` (dark)
- **Tagline** — Arial, 9px, letter-spacing 3, warm grey `#9B9890` (light) / muted blue `#4D6A99` (dark)

The serif choice — Georgia — is deliberate. It positions RepayIntel as a trusted, considered, financial-grade product rather than a generic SaaS tool. The italic on "Intel" creates movement and signals intelligence within a grounded typographic frame.

---

## Logo Files

| File | Mode | Use |
|------|------|-----|
| `repayintel-logo-light.svg` | Light | Website header, print, light backgrounds |
| `repayintel-logo-dark.svg` | Dark | Dark headers, app splash, night mode |
| `repayintel-favicon.svg` | Light | Browser tab — navy R on white square |
| `repayintel-favicon-dark.svg` | Dark | Browser tab — white R on navy square |

### PNG Export Sizes

| Use | Width | Height |
|-----|-------|--------|
| Website header | 440px | 420px |
| Retina website header | 660px | 630px |
| App store icon | 1024px | 1024px (favicon only, square) |
| Email header | 220px | 210px |
| Open Graph / social | 440px | 420px |

To export from SVG to PNG, open in Inkscape → File → Export PNG, or run:

```bash
npx svgexport repayintel-logo-light.svg logo@2x.png 2x
npx svgexport repayintel-logo-dark.svg logo-dark@2x.png 2x
npx svgexport repayintel-favicon.svg favicon-32.png 32:32
npx svgexport repayintel-favicon.svg favicon-192.png 192:192
```

---

## Brand Colour System

### Primary Palette

| Name | Hex | RGB | Usage |
|------|-----|-----|-------|
| **Brand Navy** | `#1A4FBB` | R26 G79 B187 | Logo mark, primary buttons, links, active states |
| **Navy Hover** | `#163FA0` | R22 G63 B160 | Button hover, pressed states |
| **Navy Tint** | `#EEF3FC` | R238 G243 B252 | Chip backgrounds, selected highlights, info banners |
| **Sky Blue** | `#7BA7E8` | R123 G167 B232 | "Intel" tspan on dark backgrounds |
| **Deep Navy** | `#0A1628` | R10 G22 B40 | Dark mode page background, dark logo backdrop |

### Neutral Palette

| Name | Hex | RGB | Usage |
|------|-----|-----|-------|
| **Ink Black** | `#0F0E0A` | R15 G14 B10 | Headings, body text (light mode) |
| **Ink Secondary** | `#5C5A52` | R92 G90 B82 | Subtitles, secondary body text |
| **Warm Grey** | `#9B9890` | R155 G152 B144 | Captions, taglines, placeholder text |
| **Off White** | `#FAFAF8` | R250 G250 B248 | Page canvas (light mode) |
| **Surface** | `#F4F3F0` | R244 G243 B240 | Card and panel backgrounds |
| **Border** | `#E0DED8` | R224 G222 B216 | Dividers, card borders, input outlines |
| **Border Strong** | `#CCC9C2` | R204 G201 B194 | Hover borders, focused inputs |
| **Muted Blue** | `#4D6A99` | R77 G106 B153 | Tagline text on dark backgrounds |

### Semantic Palette

| Name | Hex | RGB | Usage |
|------|-----|-----|-------|
| **Success** | `#0F7A52` | R15 G122 B82 | On track, paid, confirmed, complete |
| **Success Tint** | `#E8F5EF` | R232 G245 B239 | Success badge backgrounds |
| **Warning** | `#A85C00` | R168 G92 B0 | Due soon, approaching deadline |
| **Warning Tint** | `#FEF3E2` | R254 G243 B226 | Warning badge backgrounds |
| **Danger** | `#B91C1C` | R185 G28 B28 | Overdue, errors, urgent alerts |
| **Danger Tint** | `#FEF2F2` | R254 G242 B242 | Danger badge backgrounds |

---

## Colour Usage Rules

**Do**
- Use `#1A4FBB` as the single dominant accent across both light and dark modes
- Use `#0F7A52` exclusively for positive financial states — paid, on track, saved
- Use `#B91C1C` only when something genuinely requires urgent attention — overdue payments, errors
- Pair `#0F0E0A` body text with `#FAFAF8` backgrounds for maximum readability on light surfaces
- Use `#0A1628` as the only dark background — do not use pure black

**Do not**
- Mix the navy accent with the semantic green or red as co-primary colours
- Use `#B91C1C` red for anything other than errors or genuine urgency — it signals alarm
- Use pure `#000000` black or `#FFFFFF` white — always use the warm-toned equivalents
- Apply gradients to the logo mark — it is always a flat solid fill

---

## Dark Mode Mapping

| Light Token | Dark Token | Element |
|-------------|------------|---------|
| `#FAFAF8` background | `#0A1628` background | Page canvas |
| `#FFFFFF` surface | `#0F1F3D` surface | Cards, panels |
| `#0F0E0A` text | `#EEEEF5` text | Headings, body |
| `#5C5A52` text-2 | `#9394A8` text-2 | Subtitles |
| `#9B9890` text-3 | `#5A5B70` text-3 | Captions, hints |
| `#E0DED8` border | `#252637` border | Dividers |
| `#1A4FBB` accent | `#1A4FBB` accent | Unchanged — navy works on both |
| `#0F0E0A` wordmark | `#FFFFFF` wordmark | Logo "Repay" |
| `#1A4FBB` Intel tspan | `#7BA7E8` Intel tspan | Logo "Intel" |

---

## Favicon Implementation

Place in your project's `/public` directory:

```html
<!-- In <head> -->
<link rel="icon" type="image/svg+xml" href="/repayintel-favicon.svg" />
<link rel="apple-touch-icon" sizes="180x180" href="/favicon-180.png" />
<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32.png" />
<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16.png" />
<meta name="theme-color" content="#1A4FBB" />
<meta name="theme-color" content="#0A1628" media="(prefers-color-scheme: dark)" />
```

The `theme-color` meta tag paints the browser chrome in Brand Navy on light mode and Deep Navy on dark mode — a small detail that makes the product feel polished and considered.

---

## Typography (Recommended Pairings)

| Role | Font | Weight | Size |
|------|------|--------|------|
| Display / hero headline | DM Serif Display | 400 regular / italic | 48–72px |
| Section heading | DM Serif Display | 400 | 28–40px |
| Body text | DM Sans | 400 | 16px / 1.7 line-height |
| UI labels, buttons | DM Sans | 500 | 14–16px |
| Code, amounts, IDs | JetBrains Mono | 400–500 | 13–14px |
| Logo wordmark | Georgia | 700 bold + italic | — |
| Tagline | Arial / system sans | 400 | 9px |

Google Fonts import:

```css
@import url('https://fonts.googleapis.com/css2?family=DM+Serif+Display:ital@0;1&family=DM+Sans:wght@300;400;500;600&family=JetBrains+Mono:wght@400;500&display=swap');
```

---

## CSS Custom Properties (Ready to Use)

```css
:root {
  /* Primary */
  --color-accent:         #1A4FBB;
  --color-accent-hover:   #163FA0;
  --color-accent-tint:    #EEF3FC;
  --color-accent-sky:     #7BA7E8;

  /* Backgrounds */
  --color-bg:             #FAFAF8;
  --color-surface:        #FFFFFF;
  --color-surface-2:      #F4F3F0;
  --color-surface-3:      #EDECEA;
  --color-bg-dark:        #0A1628;

  /* Text */
  --color-text-1:         #0F0E0A;
  --color-text-2:         #5C5A52;
  --color-text-3:         #9B9890;

  /* Borders */
  --color-border:         #E0DED8;
  --color-border-strong:  #CCC9C2;

  /* Semantic */
  --color-success:        #0F7A52;
  --color-success-tint:   #E8F5EF;
  --color-warning:        #A85C00;
  --color-warning-tint:   #FEF3E2;
  --color-danger:         #B91C1C;
  --color-danger-tint:    #FEF2F2;

  /* Typography */
  --font-serif:  'DM Serif Display', Georgia, serif;
  --font-sans:   'DM Sans', Arial, sans-serif;
  --font-mono:   'JetBrains Mono', monospace;
}

[data-theme="dark"], .dark {
  --color-bg:       #0A1628;
  --color-surface:  #0F1F3D;
  --color-text-1:   #EEEEF5;
  --color-text-2:   #9394A8;
  --color-text-3:   #5A5B70;
  --color-border:   #252637;
}
```

---

*This document covers the complete RepayIntel brand identity as defined in March 2026. All logo files are production-ready SVG. For questions or revisions contact the product team.*
