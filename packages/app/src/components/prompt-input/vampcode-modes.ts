import { createSignal } from "solid-js"
import workflow from "./vampcode-guidance.md?raw"

export { workflow }
export function readGuide(dir:string) {
  return localStorage.getItem("vampcode.guide:"+dir) ?? workflow
}
export function saveGuide(dir:string, value:string) {
  localStorage.setItem("vampcode.guide:"+dir,value)
  update(n=>n+1)
}
const [revision, update] = createSignal(0)
type Mode = "auto" | "persistent"
function key(dir: string, mode: Mode) {
  return "vampcode.mode:" + mode + ":" + dir
}
export function active(dir: string, mode: Mode) {
  revision()
  return typeof localStorage !== "undefined" && localStorage.getItem(key(dir,mode)) === "on"
}
export function toggle(dir: string, mode: Mode) {
  localStorage.setItem(key(dir,mode), active(dir,mode) ? "off" : "on")
  update(n => n+1)
}
export function guidance(dir: string) {
  return [
    active(dir,"auto") && "Project instructions (AGENTS.md)\n" + readGuide(dir),
    active(dir,"persistent") && "Persistent mode: Work through the requested task until verified or genuinely blocked. Check assumptions, use evidence to revise failed approaches, and stop repeating unsuccessful attempts. Respect permission boundaries and report any remaining blocker.",
  ].filter(Boolean).join("\n\n")
}
