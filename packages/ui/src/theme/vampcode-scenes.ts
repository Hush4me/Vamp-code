import type { DesktopTheme, HexColor, ThemeVariant } from "./types"

type Motion = "vesper" | "razor-silk" | "molten-edge" | "obsidian" | "afterimage" | "ethereal"

type Scene = {
  id: string
  name: string
  motion: Motion
  night: HexColor
  ground: HexColor
  glow: HexColor
  lightAccent: HexColor
  darkAccent: HexColor
  trace: HexColor
}

export const animatedScenes = [
  { id: "vampcode-ethereal", name: "Ethereal", motion: "ethereal", night: "#080d20", ground: "#141d39", glow: "#556fc3", lightAccent: "#384d91", darkAccent: "#cad8ff", trace: "#8c9fe6" },
  { id: "vampcode-vesper", name: "Vesper", motion: "vesper", night: "#080608", ground: "#190d11", glow: "#b21938", lightAccent: "#71223d", darkAccent: "#ff657d", trace: "#b21938" },
  { id: "vampcode-razor-silk", name: "Razor Silk", motion: "razor-silk", night: "#080608", ground: "#190d11", glow: "#960e32", lightAccent: "#71223d", darkAccent: "#ff8199", trace: "#960e32" },
  { id: "vampcode-molten-edge", name: "Molten Edge", motion: "molten-edge", night: "#080608", ground: "#190d11", glow: "#bf481b", lightAccent: "#71223d", darkAccent: "#ffaf64", trace: "#bf481b" },
  { id: "vampcode-obsidian", name: "Obsidian", motion: "obsidian", night: "#080608", ground: "#190d11", glow: "#633540", lightAccent: "#71223d", darkAccent: "#e0c6c6", trace: "#633540" },
  { id: "vampcode-afterimage", name: "Afterimage", motion: "afterimage", night: "#080608", ground: "#190d11", glow: "#a2263b", lightAccent: "#71223d", darkAccent: "#ffa4a8", trace: "#a2263b" },
] as const satisfies readonly Scene[]

export type AnimatedScene = typeof animatedScenes[number]

const sceneMap = new Map<string, AnimatedScene>(animatedScenes.map((scene) => [scene.id, scene]))

export function animatedScene(id?: string) {
  return id ? sceneMap.get(id) : undefined
}

export function sceneTheme(scene: AnimatedScene): DesktopTheme {
  const variant = (dark: boolean): ThemeVariant => {
    const neutral = dark ? scene.night : "#fff9fb"
    const ink = dark ? "#f7eef6" : "#211824"
    const accent = dark ? scene.darkAccent : scene.lightAccent
    return {
      palette: {
        neutral,
        ink,
        primary: accent,
        accent,
        interactive: accent,
        success: dark ? "#7ed5ab" : "#28614a",
        warning: dark ? "#ebbb75" : "#774b16",
        error: dark ? "#ff8c8b" : "#992c34",
        info: dark ? "#a8c9ff" : "#305486",
      },
      overrides: {
        "background-base": neutral,
        "button-primary-base": accent,
        "icon-invert-base": dark ? "#14101a" : "#ffffff",
        "border-focus": accent,
        "text-interactive-base": accent,
      },
      v2Overrides: {
        "v2-text-text-accent": accent,
        "v2-text-text-accent-hover": accent,
        "v2-border-border-focus": accent,
      },
    }
  }
  return { id: scene.id, name: scene.name, light: variant(false), dark: variant(true) }
}

export function sceneCss(scene: AnimatedScene) {
  return [
    "--vc-atmosphere-night:" + scene.night,
    "--vc-atmosphere-ground:" + scene.ground,
    "--vc-atmosphere-glow:" + scene.glow,
  ].join(";") + ";"
}
