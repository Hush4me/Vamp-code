import { expect, test } from "bun:test"
import { animatedScene, animatedScenes, sceneTheme } from "./vampcode-scenes"
import { nightfallBitmap, paintNightfallScene } from "../components/nightfall-scenes"

function snapshot(id: string, t: number) {
  const events: unknown[] = []
  const ctx = new Proxy({}, {
    get: (_, key) => (...args: unknown[]) => {
      events.push([key, ...args])
      if (key === "createRadialGradient") {
        return { addColorStop: (offset: number, color: string) => events.push(["colorStop", offset, color]) }
      }
    },
    set: (_, key, value) => { events.push([key, value]); return true },
  }) as CanvasRenderingContext2D
  paintNightfallScene(ctx, animatedScene(id)!, 1280, 720, t)
  return events
}

test("all six added scenes are registered and have different motion patterns", () => {
  expect(animatedScenes).toHaveLength(6)
  expect(new Set(animatedScenes.map(scene => sceneTheme(scene).id)).size).toBe(6)
  expect(new Set(animatedScenes.map(scene => scene.motion)).size).toBe(6)
  const signatures = animatedScenes.map(scene => snapshot(scene.id, 0.63).map((event) => (event as unknown[])[0]).join(","))
  expect(new Set(signatures).size).toBe(6)
  for (const scene of animatedScenes) {
    const first = snapshot(scene.id, 0.63)
    const later = snapshot(scene.id, 1.17)
    expect(later).not.toEqual(first)
    expect(later.length).toBeLessThan(650)
  }
})

test("large and high-resolution viewports cannot allocate an oversized canvas", () => {
  for (const [w, h] of [[1280, 720], [3840, 2160], [7680, 4320], [4000, 200], [200, 3800]] as const) {
    const bitmap = nightfallBitmap(w, h)
    expect(bitmap.width).toBeLessThanOrEqual(Math.min(w, 1440))
    expect(bitmap.height).toBeLessThanOrEqual(Math.min(h, 900))
    expect(bitmap.width * bitmap.height).toBeLessThanOrEqual(900_000)
  }
})
