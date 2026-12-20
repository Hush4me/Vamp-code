

export const currentPreview = "nocturne-r11.2"
const repo = "Hush4me/Vamp-code"
function version(tag: string) {
  const match = /^nocturne-?r([1-9]\d{0,5})(?:\.(\d{1,5}))?$/i.exec(tag)
  return match ? Number(match[1]) * 100000 + Number(match[2] ?? 0) : 0
}

export function newerPreview(data: unknown, current = currentPreview) {
  if (!Array.isArray(data)) return
  let best = current
  for (const release of data) {
    const tag = release?.tag_name
    if (release?.draft !== false || typeof tag !== "string" || version(tag) <= version(best)) continue
    if (!Array.isArray(release.assets) || !release.assets.some((a: { name?: string; state?: string }) =>
      a?.state === "uploaded" && /^Vampcode-.*x64\.exe$/i.test(a.name ?? ""))) continue
    best = tag
  }
  if (best !== current) return { tag: best, url: "https://github.com/" + repo + "/releases/tag/" + best }
}

export async function checkPreview() {
  const response = await fetch("https://api.github.com/repos/" + repo + "/releases?per_page=50", {
    signal: AbortSignal.timeout(8000),
    redirect: "error",
    headers: { Accept: "application/vnd.github+json", "User-Agent": "Vampcode-Nocturne" },
  })
  if (!response.ok) return
  const data = await response.json()
  const preview = newerPreview(data)
  if (!preview) return
  const release = data.find((entry: { tag_name?: string }) => entry?.tag_name === preview.tag)
  const asset = release?.assets.find((entry: { state?: string; name?: string; digest?: string; size?: number }) =>
    entry?.state === "uploaded" && /^Vampcode-[a-z0-9.-]+-x64\.exe$/i.test(entry.name ?? "") &&
    /^sha256:[0-9a-f]{64}$/i.test(entry.digest ?? "") && Number.isSafeInteger(entry.size) &&
    entry.size! > 0 && entry.size! < 1024 ** 3)
  const installer = asset ? {
    url: "https://github.com/" + repo + "/releases/download/" + preview.tag + "/" + asset.name,
    digest: String(asset.digest).slice(7).toLowerCase(),
    size: Number(asset.size),
  } : undefined
  return { ...preview, installer }
}
import { createHash } from "node:crypto"
import { createWriteStream } from "node:fs"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { Readable, Transform } from "node:stream"
import { pipeline } from "node:stream/promises"


export async function downloadPreview(installer: { url: string; digest: string; size: number }) {
  const directory = await mkdtemp(join(tmpdir(), "vampcode-update-"))
  const file = join(directory, "VampcodeSetup.exe")
  try {
    const response = await fetch(installer.url, { signal: AbortSignal.timeout(15 * 60 * 1000) })
    if (!response.ok || !response.body) throw Error("Download failed")
    const hash = createHash("sha256")
    let bytes = 0
    await pipeline(Readable.fromWeb(response.body as Parameters<typeof Readable.fromWeb>[0]), new Transform({
      transform(chunk: Buffer, _encoding, callback) {
        bytes += chunk.length
        if (bytes > installer.size) return callback(Error("Unexpected installer size"))
        hash.update(chunk)
        callback(null, chunk)
      },
    }), createWriteStream(file, { flags: "wx" }))
    if (bytes !== installer.size || hash.digest("hex") !== installer.digest) throw Error("Installer verification failed")
    return file
  } catch (error) {
    await rm(directory, { recursive: true, force: true }).catch(() => {})
    throw error
  }
}


