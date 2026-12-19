import { BUNDLED_ENGINE_VERSION, compareEngineVersions, readLatestEngine, type EngineRelease } from "./vampcode-release"

type EngineUpdateStatus =
  | { kind: "current" | "unavailable"; current: string }
  | { kind: "waiting" | "staged"; current: string; latest: string }

export function createEngineUpdateChecker(options: {
  current?: () => string
  read?: () => Promise<EngineRelease | null>
  stage?: (release: EngineRelease) => Promise<boolean>
  now?: () => number
} = {}) {
  let pending: Promise<EngineUpdateStatus> | undefined
  let last: { expires: number; result: EngineUpdateStatus } | undefined
  const current = options.current ?? (() => BUNDLED_ENGINE_VERSION)
  const now = options.now ?? Date.now

  const perform = async (): Promise<EngineUpdateStatus> => {
    const version = current()
    try {
      const latest = await (options.read ?? readLatestEngine)()
      if (!latest) return { kind: "unavailable", current: version }
      if (compareEngineVersions(latest.version, version) <= 0) return { kind: "current", current: version }
      const staged = await options.stage?.(latest)
      return { kind: staged ? "staged" : "waiting", current: version, latest: latest.version }
    } catch {
      return { kind: "unavailable", current: version }
    }
  }

  return {
    check(): Promise<EngineUpdateStatus> {
      if (pending) return pending
      if (last && last.expires > now() && last.result.current === current()) return Promise.resolve(last.result)
      pending = perform().then((result) => {
        last = { result, expires: now() + (result.kind === "unavailable" ? 5 * 60_000 : 60_000) }
        return result
      }).finally(() => { pending = undefined })
      return pending
    },
  }
}
