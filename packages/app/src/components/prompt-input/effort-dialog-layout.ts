export type EffortViewport = Readonly<{ left: number; top: number; width: number; height: number }>
type Anchor = Readonly<{ left: number; top: number; bottom: number; width: number }>

const gap = 8
const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), Math.max(min, max))

export function effortDialogLimits(viewport: EffortViewport) {
  const xGap = Math.min(gap, viewport.width / 4)
  const yGap = Math.min(gap, viewport.height / 4)
  return {
    left: viewport.left + xGap,
    right: viewport.left + viewport.width - xGap,
    top: viewport.top + yGap,
    bottom: viewport.top + viewport.height - yGap,
    width: viewport.width - 2 * xGap,
    height: viewport.height - 2 * yGap,
  }
}

export function effortDialogPlacement(
  limits: ReturnType<typeof effortDialogLimits>,
  anchor: Anchor,
  width: number,
  height: number,
) {
  const aboveSpace = anchor.top - limits.top
  const belowSpace = limits.bottom - anchor.bottom
  const above = aboveSpace >= height + gap + 1 || (belowSpace < height + gap + 1 && aboveSpace > belowSpace)
  const center = anchor.left + anchor.width / 2
  const left = clamp(center - width / 2, limits.left, limits.right - width)
  const top = clamp(above ? anchor.top - height - gap - 1 : anchor.bottom + gap + 1, limits.top, limits.bottom - height)
  const originX = clamp(center - left, 0, width)
  const originY = above ? height : 0
  const scale = (leading: number, trailing: number, origin: number, size: number, preferred: number) =>
    1 + Math.min(preferred, Math.max(0, leading) / Math.max(1, origin), Math.max(0, trailing) / Math.max(1, size - origin))
  return {
    left,
    top,
    originX,
    originY,
    scaleX: scale(left - limits.left, limits.right - left - width, originX, width, 0.025),
    scaleY: scale(top - limits.top, limits.bottom - top - height, originY, height, 0.035),
  }
}
