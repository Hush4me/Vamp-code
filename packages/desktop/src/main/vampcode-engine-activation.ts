import { mkdtemp, mkdir, realpath, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { basename, dirname, join } from "node:path"
import { setTimeout as delay } from "node:timers/promises"
import { launchEngine } from "./vampcode-engine"
import { pickStagedEngine } from "./vampcode-engine-cache"
import { BUNDLED_ENGINE_VERSION } from "./vampcode-release"

type Engine = Awaited<ReturnType<typeof launchEngine>>

async function ready(engine: Engine, version: string) {
  const endpoint = new URL("/api/info", engine.url)
  const authorization = "Basic " + Buffer.from(engine.username + ":" + engine.password).toString("base64")
  const deadline = Date.now() + 12_000
  while (Date.now() < deadline) {
    const response = await fetch(endpoint, {
      headers: { authorization },
      redirect: "error",
      signal: AbortSignal.timeout(Math.min(1_500, Math.max(1, deadline - Date.now()))),
    }).catch(() => undefined)
    const info: unknown = response?.ok ? await response.json().catch(() => undefined) : undefined
    if (info && typeof info === "object" && "version" in info && info.version === version && "pid" in info &&
        typeof info.pid === "number" && Number.isInteger(info.pid)) return
    await delay(250)
  }
  throw new Error("Reviewed OpenCode engine did not report the expected version")
}

async function probe(executable: string, version: string) {
  const temp = await realpath(tmpdir())
  const root = await mkdtemp(join(temp, "vampcode-engine-probe-"))
  let engine: Engine | undefined
  try {
    const [home, config, data, state, cache, appdata, local] = ["home", "config", "data", "state", "cache", "appdata", "local"]
      .map((dir) => join(root, dir))
    await Promise.all([home, config, data, state, cache, appdata, local].map((dir) => mkdir(dir)))
    const systemRoot = process.env.SystemRoot ?? "C:\\Windows"
    engine = await launchEngine(executable, {
      SystemRoot: systemRoot,
      WINDIR: systemRoot,
      PATH: join(systemRoot, "System32"),
      HOME: home,
      USERPROFILE: home,
      APPDATA: appdata,
      LOCALAPPDATA: local,
      TEMP: root,
      TMP: root,
      XDG_CONFIG_HOME: config,
      XDG_DATA_HOME: data,
      XDG_STATE_HOME: state,
      XDG_CACHE_HOME: cache,
      OPENCODE_TEST_HOME: home,
      OPENCODE_CONFIG_DIR: config,
      OPENCODE_CONFIG_CONTENT: "{}",
      OPENCODE_DB: ":memory:",
      OPENCODE_DISABLE_AUTOUPDATE: "true",
      OPENCODE_DISABLE_MODELS_FETCH: "true",
      OPENCODE_DISABLE_FILEWATCHER: "true",
    }, root)
    await ready(engine, version)
  } finally {
    await engine?.stop().catch(() => {})
    if (dirname(root) === temp && basename(root).startsWith("vampcode-engine-probe-")) {
      await rm(root, { recursive: true, force: true }).catch(() => {})
    }
  }
}

export async function startEngineWithFallback(cache?: string) {
  const candidate = cache ? await pickStagedEngine(cache).catch(() => undefined) : undefined
  if (candidate) {
    let active: Engine | undefined
    try {
      await probe(candidate.executable, candidate.version)
      active = await launchEngine(candidate.executable)
      await ready(active, candidate.version)
      return { ...active, version: candidate.version }
    } catch {
      await active?.stop().catch(() => {})
      await candidate.quarantine()
    }
  }
  return { ...await launchEngine(), version: BUNDLED_ENGINE_VERSION }
}
