import { beforeEach, describe, expect, test } from "bun:test"

const src = await Bun.file(new URL("../public/oc-theme-preload.js", import.meta.url)).text()

const run = () => Function(src)()

beforeEach(() => {
  document.head.innerHTML = ""
  document.documentElement.removeAttribute("data-theme")
  document.documentElement.removeAttribute("data-vc-atmosphere")
  document.documentElement.removeAttribute("data-color-scheme")
  localStorage.clear()
  Object.defineProperty(window, "matchMedia", {
    value: () =>
      ({
        matches: false,
      }) as MediaQueryList,
    configurable: true,
  })
})

describe("theme preload", () => {
  test("migrates stock themes to Red Cathedral before mount", () => {
    localStorage.setItem("opencode-theme-id", "oc-1")
    localStorage.setItem("opencode-theme-css-light", "--background-base:#fff;")
    localStorage.setItem("opencode-theme-css-dark", "--background-base:#000;")

    run()

    expect(document.documentElement.dataset.theme).toBe("vampcode")
    expect(document.documentElement.dataset.colorScheme).toBe("dark")
    expect(localStorage.getItem("opencode-theme-id")).toBe("vampcode")
    expect(localStorage.getItem("opencode-theme-css-light")).toBeNull()
    expect(localStorage.getItem("opencode-theme-css-dark")).toBeNull()
    expect(document.getElementById("oc-theme-preload")).toBeNull()
  })

  test("retains every added theme and its atmosphere before the renderer mounts", async () => {
    const registry = await Bun.file(new URL("../../ui/src/theme/vampcode-scenes.ts", import.meta.url)).text()
    const ids = [...registry.matchAll(/id: "(vampcode-[^"]+)"/g)].map((match) => match[1]!)
    expect(ids).toHaveLength(6)
    for (const id of ids) {
      localStorage.setItem("opencode-theme-id", id)
      run()
      expect(localStorage.getItem("opencode-theme-id")).toBe(id)
      expect(document.documentElement.dataset.theme).toBe(id)
      expect(document.documentElement.hasAttribute("data-vc-atmosphere")).toBe(true)
    }
  })

  test("keeps cached css for non-default themes", () => {
    localStorage.setItem("opencode-color-scheme", "light")
    localStorage.setItem("opencode-theme-id", "vampcode-rain")
    localStorage.setItem("opencode-theme-css-light", "--background-base:#fff;")

    run()

    expect(document.documentElement.dataset.theme).toBe("vampcode-rain")
    expect(document.getElementById("oc-theme-preload")?.textContent).toContain("--background-base:#fff;")
  })
})

