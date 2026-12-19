import { describe, expect, test } from "bun:test"
import { effortDialogLimits, effortDialogPlacement } from "./effort-dialog-layout"

describe("effort dialog position", () => {
  test("anchors above the composer when there is room", () => {
    const limits = effortDialogLimits({ left: 0, top: 0, width: 1280, height: 680 })
    const result = effortDialogPlacement(limits, { left: 600, top: 600, bottom: 624, width: 62 }, 324, 314)
    expect(result).toMatchObject({ left: 469, top: 277, originX: 162, originY: 314 })
  })

  test("pins both ends to a panned, zoomed visible viewport instead of the window", () => {
    const limits = effortDialogLimits({ left: 190, top: 210, width: 310, height: 222 })
    expect(limits).toEqual({ left: 198, right: 492, top: 218, bottom: 424, width: 294, height: 206 })
    const result = effortDialogPlacement(limits, { left: 610, top: 442, bottom: 464, width: 65 }, 294, 206)
    expect(result).toEqual({ left: 198, top: 218, originX: 294, originY: 206, scaleX: 1, scaleY: 1 })
  })

  test("opening animation cannot overshoot the visible limits on either axis", () => {
    const limits = effortDialogLimits({ left: 30, top: 55, width: 350, height: 240 })
    for (const left of [0, 32, 150, 349, 550]) {
      for (const top of [0, 55, 125, 241, 555]) {
        const w = 321
        const h = 216
        const p = effortDialogPlacement(limits, { left, top, bottom: top + 28, width: 48 }, w, h)
        expect(p.left - p.originX * (p.scaleX - 1)).toBeGreaterThanOrEqual(limits.left - 1e-8)
        expect(p.left + w + (w - p.originX) * (p.scaleX - 1)).toBeLessThanOrEqual(limits.right + 1e-8)
        expect(p.top - p.originY * (p.scaleY - 1)).toBeGreaterThanOrEqual(limits.top - 1e-8)
        expect(p.top + h + (h - p.originY) * (p.scaleY - 1)).toBeLessThanOrEqual(limits.bottom + 1e-8)
      }
    }
  })
})
