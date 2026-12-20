export const ENGINE_REPOSITORY = "anomalyco/opencode"
export const BUNDLED_ENGINE_VERSION = "2.6.6"
const ASSET = "opencode-windows-x64-baseline.zip"
const MAX_ASSET_BYTES = 256 * 1024 * 1024
const STABLE = /^(0|[1-9]\d{0,8})\.(0|[1-9]\d{0,8})\.(0|[1-9]\d{0,8})$/

export type EngineRelease = { version: string; url: string; sha256: string; size: number }

function components(version: string) {
  const match = STABLE.exec(version)
  return match && match[0] === version ? match.slice(1).map(Number) : undefined
}

export function compareEngineVersions(a: string, b: string) {
  const left = components(a)
  const right = components(b)
  if (!left || !right) throw new Error("Expected stable OpenCode versions")
  return left[0]! - right[0]! || left[1]! - right[1]! || left[2]! - right[2]!
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value)
}

async function boundedJson(response: Response): Promise<unknown> {
  const stream = response.body?.getReader()
  if (!stream) throw new Error("Missing OpenCode release body")
  const decode = new TextDecoder("utf-8", { fatal: true })
  let size = 0
  let body = ""
  try {
    for (;;) {
      const { done, value } = await stream.read()
      if (done) break
      size += value.byteLength
      if (size > 1024 * 1024) throw new Error("OpenCode release metadata is too large")
      body += decode.decode(value, { stream: true })
    }
    return JSON.parse(body + decode.decode())
  } finally {
    await stream.cancel().catch(() => {})
    stream.releaseLock()
  }
}

export async function readLatestEngine(fetcher: typeof fetch = fetch): Promise<EngineRelease | null> {
  const response = await fetcher("https://api.github.com/repos/" + ENGINE_REPOSITORY + "/releases/latest", {
    headers: { Accept: "application/vnd.github+json", "User-Agent": "Vampcode" },
    redirect: "error",
    signal: AbortSignal.timeout(10_000),
  })
  if (!response.ok) {
    await response.body?.cancel().catch(() => {})
    if (response.status === 404) return null
    throw new Error("OpenCode release check failed: HTTP " + response.status)
  }
  const release = await boundedJson(response)
  if (!isRecord(release) || typeof release.tag_name !== "string" || !Array.isArray(release.assets)) {
    throw new Error("Invalid OpenCode release metadata")
  }
  if (release.draft !== false || release.prerelease !== false || !release.tag_name.startsWith("v")) return null
  const version = release.tag_name.slice(1)
  if (!components(version)) return null
  const assets = release.assets.filter(
    (asset: unknown): asset is Record<string, unknown> => isRecord(asset) && asset.name === ASSET,
  )
  if (!assets.length) return null
  if (assets.length !== 1) throw new Error("Duplicate OpenCode engine assets")
  const asset = assets[0]!
  const url = "https://github.com/" + ENGINE_REPOSITORY + "/releases/download/v" + version + "/" + ASSET
  const digest = typeof asset.digest === "string" && /^sha256:[a-fA-F0-9]{64}$/.exec(asset.digest)
  if (asset.state !== "uploaded" || asset.browser_download_url !== url || !digest || digest[0] !== asset.digest ||
      typeof asset.size !== "number" || !Number.isSafeInteger(asset.size) || asset.size <= 0 || asset.size > MAX_ASSET_BYTES) {
    throw new Error("Invalid OpenCode engine asset metadata")
  }
  return { version, url, sha256: digest[0].slice(7).toLowerCase(), size: asset.size }
}

