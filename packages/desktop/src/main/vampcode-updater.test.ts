import { describe, expect, mock, test } from "bun:test"
import { readLatestEngine, compareEngineVersions, type EngineRelease } from "./vampcode-release"
import { createEngineUpdateChecker } from "./vampcode-update-check"
import { pickStagedEngine, stageReviewedEngine } from "./vampcode-engine-cache"

const version = "2.6.7"
const sha256 = "9e8edcbf47798ad89b9b788c50d2a7a967a73f6ddddb2b6e6d90d7fc945a1197"
const name = "opencode-windows-x64-baseline.zip"
const url = "https://github.com/anomalyco/opencode/releases/download/v" + version + "/" + name
const latest: EngineRelease = { version, url, sha256, size: 100 }
const asset = { name, browser_download_url: url, digest: "sha256:" + sha256, size: 100, state: "uploaded" }
const release = { tag_name: "v" + version, prerelease: false, draft: false, assets: [asset] }
const fixture = (body: unknown, status = 200) => (async (input: RequestInfo | URL) => {
  expect(String(input)).toBe("https://api.github.com/repos/anomalyco/opencode/releases/latest")
  return Response.json(body, { status })
}) as typeof fetch

describe("official stable releases", () => {
  test("sorts version parts numerically", () => {
    expect(compareEngineVersions("2.6.10", "2.6.9")).toBeGreaterThan(0)
    expect(compareEngineVersions("2.9.99", "2.10.0")).toBeLessThan(0)
    expect(compareEngineVersions("2.6.6", "2.6.6")).toBe(0)
  })
  test("selects the canonical checked engine asset", async () => {
    expect(await readLatestEngine(fixture(release))).toEqual(latest)
  })
  for (const payload of [
    { ...release, draft: true },
    { ...release, prerelease: true },
    { ...release, tag_name: "v2.6.7-rc.1" },
    { ...release, tag_name: "v2.06.5" },
    { ...release, assets: [] },
  ]) {
    test("ignores an ineligible release: " + JSON.stringify(payload).slice(0, 85), async () => {
      expect(await readLatestEngine(fixture(payload))).toBeNull()
    })
  }
  for (const assets of [
    [asset, asset],
    [{ ...asset, digest: null }],
    [{ ...asset, size: 300 * 1024 * 1024 }],
    [{ ...asset, browser_download_url: url.replace("github.com", "github.com.example.org") }],
    [{ ...asset, browser_download_url: url.replace("v2.6.7", "v2.6.6") }],
  ]) {
    test("rejects unsafe asset metadata: " + JSON.stringify(assets).slice(-66), async () => {
      await expect(readLatestEngine(fixture({ ...release, assets }))).rejects.toThrow()
    })
  }
  test("rejects a service error without staging", async () => {
    await expect(readLatestEngine(fixture(release, 503))).rejects.toThrow("HTTP 503")
  })
  test("rejects metadata beyond the decoded response cap", async () => {
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new Uint8Array(1024 * 1024))
        controller.enqueue(Uint8Array.of(32))
        controller.close()
      },
    })
    await expect(readLatestEngine((async () => new Response(body)) as typeof fetch)).rejects.toThrow("too large")
  })
  test("rejects invalid UTF-8 in an otherwise valid release", async () => {
    const bytes = new TextEncoder().encode(JSON.stringify({ ...release, unused: "@" }))
    bytes[bytes.lastIndexOf(64)] = 255
    await expect(readLatestEngine((async () => new Response(bytes)) as typeof fetch)).rejects.toThrow()
  })
})

describe("safe engine update checks", () => {
  test("shares the same check and stages a reviewed new version once", async () => {
    let resolve!: (value: EngineRelease) => void
    const read = mock(() => new Promise<EngineRelease>((done) => { resolve = done }))
    const stage = mock(async (_release: EngineRelease) => true)
    const check = createEngineUpdateChecker({ read, stage })
    const first = check.check()
    expect(check.check()).toBe(first)
    resolve(latest)
    expect(await first).toEqual({ kind: "staged", current: "2.6.6", latest: "2.6.7" })
    expect(read).toHaveBeenCalledTimes(1)
    expect(stage).toHaveBeenCalledWith(latest)
  })
  test("never stages an equal or older version", async () => {
    const stage = mock(async () => true)
    for (const version of ["2.6.6", "2.6.3"]) {
      expect((await createEngineUpdateChecker({ read: async () => ({ ...latest, version }), stage }).check()).kind)
        .toBe("current")
    }
    expect(stage).not.toHaveBeenCalled()
  })
  test("never reaches disk or download for an unreviewed version", async () => {
    const invalidPath = String.fromCharCode(0)
    const status = await createEngineUpdateChecker({
      read: async () => latest,
      stage: (item) => stageReviewedEngine(invalidPath, item),
    }).check()
    expect(status).toEqual({ kind: "waiting", current: "2.6.6", latest: "2.6.7" })
    expect(await pickStagedEngine(invalidPath)).toBeUndefined()
  })
  test("caches failures and permits another check after cooldown", async () => {
    let now = 0, fail = true
    const stage = mock(async () => { if (fail) throw new Error("checksum mismatch"); return true })
    const check = createEngineUpdateChecker({ read: async () => latest, stage, now: () => now })
    expect((await check.check()).kind).toBe("unavailable")
    fail = false
    now = 299_999
    expect((await check.check()).kind).toBe("unavailable")
    expect(stage).toHaveBeenCalledTimes(1)
    now = 300_000
    expect((await check.check()).kind).toBe("staged")
    expect(stage).toHaveBeenCalledTimes(2)
  })
})

