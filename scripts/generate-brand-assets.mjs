#!/usr/bin/env node

/**
 * RepayIntel Brand Asset Generator
 *
 * Generates PNG brand marks at multiple sizes from SVG source definitions.
 * Also regenerates favicon.svg to keep branding in sync.
 *
 * Usage:
 *   cd frontend
 *   pnpm add -D sharp
 *   node ../scripts/generate-brand-assets.mjs
 *   pnpm remove sharp
 *
 * Output (in frontend/public/brand/):
 *   logo-mark-light-{64,128,256,512}.png  — blue box, white R (for dark/coloured backgrounds)
 *   logo-mark-dark-{64,128,256,512}.png   — light box, blue R (for light backgrounds)
 *   logo-mark-light.svg                   — vector source
 *   logo-mark-dark.svg                    — vector source
 *
 * Output (in frontend/public/):
 *   favicon.svg                           — adaptive favicon (light/dark mode)
 */

import { createRequire } from 'module'
import { writeFileSync } from 'fs'
import { resolve, dirname } from 'path'
import { fileURLToPath } from 'url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const frontendDir = resolve(__dirname, '../frontend')

// Resolve sharp from frontend/node_modules regardless of where script is invoked
const require = createRequire(resolve(frontendDir, 'package.json'))
const sharp = require('sharp')

const brandDir = resolve(frontendDir, 'public/brand')
const publicDir = resolve(frontendDir, 'public')

// ── Brand constants (single source of truth) ──

const BRAND_COLOR = '#1A4FBB'
const BRAND_COLOR_LIGHT = '#EEEEF5'
const BRAND_WHITE = '#FFFFFF'
const CORNER_RADIUS = 24 // for 128px base; scaled proportionally

// R monogram paths (viewBox="4 1 23 30")
const R_MARK_PATHS = (strokeColor, fillColor) => `
  <line x1="6" y1="3" x2="6" y2="29" stroke="${strokeColor}" stroke-width="3.5" stroke-linecap="round"/>
  <path d="M 6 3 C 6 3 25 3 25 13 C 25 22 6 22 6 22" fill="none" stroke="${strokeColor}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
  <line x1="6" y1="22" x2="24" y2="29" stroke="${strokeColor}" stroke-width="3.5" stroke-linecap="round"/>
  <polygon fill="${fillColor}" points="24,29 18.53,29.24 22.13,28.27 20.13,25.14"/>
`

// ── SVG builders ──

function buildMarkSvg(size, bgColor, markColor) {
  const rx = Math.round((CORNER_RADIUS / 128) * size)
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <rect width="${size}" height="${size}" rx="${rx}" fill="${bgColor}"/>
  <g transform="translate(${size * 0.195}, ${size * 0.156}) scale(${(size / 128) * 2.8})">
    ${R_MARK_PATHS(markColor, markColor)}
  </g>
</svg>`
}

function buildFaviconSvg() {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="32" height="32">
  <title>RepayIntel</title>
  <style>
    @media (prefers-color-scheme: light) {
      .box { fill: ${BRAND_COLOR}; }
      .mark { stroke: ${BRAND_WHITE}; }
      .mark-fill { fill: ${BRAND_WHITE}; }
    }
    @media (prefers-color-scheme: dark) {
      .box { fill: ${BRAND_COLOR_LIGHT}; }
      .mark { stroke: ${BRAND_COLOR}; }
      .mark-fill { fill: ${BRAND_COLOR}; }
    }
  </style>
  <rect class="box" width="32" height="32" rx="7"/>
  <g transform="translate(5, 4) scale(0.69)">
    <line class="mark" x1="6" y1="3" x2="6" y2="29"
      stroke-width="3.5" stroke-linecap="round" fill="none"/>
    <path class="mark" d="M 6 3 C 6 3 25 3 25 13 C 25 22 6 22 6 22"
      fill="none" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
    <line class="mark" x1="6" y1="22" x2="24" y2="29"
      stroke-width="3.5" stroke-linecap="round" fill="none"/>
    <polygon class="mark-fill" points="24,29 18.53,29.24 22.13,28.27 20.13,25.14"/>
  </g>
</svg>`
}

// ── Generate assets ──

const SIZES = [64, 128, 256, 512]

const variants = [
  { name: 'logo-mark-light', bg: BRAND_COLOR, mark: BRAND_WHITE },
  { name: 'logo-mark-dark', bg: BRAND_COLOR_LIGHT, mark: BRAND_COLOR },
]

console.log('RepayIntel Brand Asset Generator\n')

// Generate SVG source files + PNGs
for (const variant of variants) {
  // Write SVG source (128px canonical size)
  const svg128 = buildMarkSvg(128, variant.bg, variant.mark)
  const svgPath = resolve(brandDir, `${variant.name}.svg`)
  writeFileSync(svgPath, svg128)
  console.log(`  svg  ${variant.name}.svg`)

  // Generate PNGs at each size
  for (const size of SIZES) {
    const svg = buildMarkSvg(size, variant.bg, variant.mark)
    const outPath = resolve(brandDir, `${variant.name}-${size}.png`)
    await sharp(Buffer.from(svg)).resize(size, size).png().toFile(outPath)
    console.log(`  png  ${variant.name}-${size}.png`)
  }
}

// Generate favicon
const faviconPath = resolve(publicDir, 'favicon.svg')
writeFileSync(faviconPath, buildFaviconSvg())
console.log(`  svg  favicon.svg`)

console.log(`\nDone! ${variants.length * SIZES.length} PNGs + ${variants.length + 1} SVGs generated.`)
