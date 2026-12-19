import { expect, test } from "bun:test"
import { resolveThemeVariant } from "./resolve"
import { resolveThemeVariantV2 } from "./v2/resolve"
import type { DesktopTheme } from "./types"
import rain from "./themes/vampcode-rain.json"
import aurora from "./themes/vampcode-aurora.json"
import eclipse from "./themes/vampcode-eclipse.json"
import blood from "./themes/vampcode.json"
import { animatedScenes, sceneTheme } from "./vampcode-scenes"

function luminance(hex: string) {
  const rgb = [1, 3, 5].map((start) => {
    const value = parseInt(hex.slice(start, start + 2), 16) / 255
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * rgb[0]! + 0.7152 * rgb[1]! + 0.0722 * rgb[2]!
}

function contrast(text: string, surface: string) {
  const a = luminance(text)
  const b = luminance(surface)
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
}

for (const theme of [blood, rain, aurora, eclipse, ...animatedScenes.map(sceneTheme)]) for (const mode of ["light", "dark"] as const) {
  test(`${theme.name} ${mode} action labels, links and code meet AA contrast`, () => {
    const variant = (theme as DesktopTheme)[mode]
    const tokens = resolveThemeVariant(variant, mode === "dark")
    const v2 = resolveThemeVariantV2(variant, mode === "dark")
    expect(contrast(tokens["icon-invert-base"]!, tokens["button-primary-base"]!)).toBeGreaterThanOrEqual(4.5)
    const bg = tokens["background-base"]!
    expect(contrast(v2["v2-text-text-accent"]!, bg)).toBeGreaterThanOrEqual(4.5)
    for (const key of Object.keys(variant.overrides ?? {})) {
      if (!key.startsWith("syntax-") && !key.startsWith("text-")) continue
      expect(contrast(tokens[key]!, bg)).toBeGreaterThanOrEqual(4.5)
    }
  })
}
