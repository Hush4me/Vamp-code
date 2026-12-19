export const currentPreview = "nocturne-r10.1"
const repo = "Hush4me/Vamp-code"

function version(tag: string) {
  const match = /^nocturne-r([1-9]\d{0,5})(?:\.(\d{1,5}))?$/.exec(tag)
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
  if (response.ok) return newerPreview(await response.json())
}
