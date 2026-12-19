import { execFile } from "node:child_process"
import { createHash } from "node:crypto"
import { createReadStream } from "node:fs"
import { lstat, mkdir, mkdtemp, open, rename, rmdir, unlink, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { promisify } from "node:util"
import { BUNDLED_ENGINE_VERSION, compareEngineVersions, type EngineRelease } from "./vampcode-release"

type Approval = { version: string; archiveHash: string; engineHash: string }
type Candidate = { version: string; executable: string; quarantine: () => Promise<void> }
const exec = promisify(execFile)

// Add a pin only after Windows UI, API and backwards-safe profile tests pass for these exact bytes.
const approvals: readonly Approval[] = [{
  version: "2.6.4",
  archiveHash: "9e8edcbf47798ad89b9b788c50d2a7a967a73f6ddddb2b6e6d90d7fc945a1197",
  engineHash: "c8979099482aae4e8e31c450059c21637cd28574ff9b2eb29d14e62071e5f045",
}]

const stageScript = [
  "$ErrorActionPreference='Stop'",
  "Add-Type -AssemblyName System.IO.Compression.FileSystem",
  "$archive=[IO.Compression.ZipFile]::OpenRead($env:VAMP_ARCHIVE)",
  "try {",
  "  $entry=@($archive.Entries | Where-Object { $_.Name -ieq 'opencode.exe' })",
  "  if($entry.Count -ne 1 -or $entry[0].FullName -cne 'opencode.exe' -or $entry[0].Length -lt 70 -or $entry[0].Length -gt 512MB){ throw 'Unexpected engine archive contents' }",
  "  $src=$entry[0].Open()",
  "  try {",
  "    $out=[IO.File]::Open($env:VAMP_EXTRACT, 'CreateNew', 'ReadWrite', 'None')",
  "    try {",
  "      $buf=New-Object byte[] 131072; [long]$total=0",
  "      while(($n=$src.Read($buf,0,$buf.Length)) -gt 0){",
  "        $total+=$n; if($total -gt $entry[0].Length){throw 'Engine data exceeds the declared size'}; $out.Write($buf,0,$n)",
  "      }",
  "      if($total -ne $entry[0].Length){throw 'Unexpected engine size'}",
  "      $out.Flush($true); $out.Position=0",
  "      $read=[IO.BinaryReader]::new($out,[Text.Encoding]::UTF8,$true)",
  "      try {",
  "        if($read.ReadUInt16() -ne 0x5A4D){throw 'Expected a Windows executable'}",
  "        $out.Position=60; $offset=$read.ReadUInt32()",
  "        if($offset -lt 64 -or $offset -gt ($total-26)){throw 'Invalid executable header'}",
  "        $out.Position=$offset",
  "        if($read.ReadUInt32() -ne 0x4550 -or $read.ReadUInt16() -ne 0x8664){throw 'Expected a Windows x64 executable'}",
  "        $out.Position=$offset+24",
  "        if($read.ReadUInt16() -ne 0x20b){throw 'Expected a 64-bit PE header'}",
  "      } finally { $read.Dispose() }",
  "    } finally { $out.Dispose() }",
  "  } finally { $src.Dispose() }",
  "} finally { $archive.Dispose() }",
].join("\n")

async function sha256(path: string) {
  const hash = createHash("sha256")
  for await (const chunk of createReadStream(path)) hash.update(chunk)
  return hash.digest("hex")
}

function paths(cache: string, approved: Approval) {
  const key = approved.version + "-" + approved.engineHash.slice(0, 16)
  const directory = join(cache, key)
  return { directory, executable: join(directory, "opencode.exe"), bad: join(cache, key + ".bad") }
}

async function canUse(cache: string, approved: Approval) {
  const { directory, executable, bad } = paths(cache, approved)
  const [root, folder, exe, blocked] = await Promise.all([cache, directory, executable, bad]
    .map((path) => lstat(path).catch(() => undefined)))
  if (blocked || !root?.isDirectory() || root.isSymbolicLink() || !folder?.isDirectory() || folder.isSymbolicLink() ||
      !exe?.isFile() || exe.isSymbolicLink() || exe.size < 70 || exe.size > 512 * 1024 * 1024) return false
  return (await sha256(executable).catch(() => "")) === approved.engineHash
}

export async function pickStagedEngine(cache: string): Promise<Candidate | undefined> {
  const eligible = approvals.filter((entry) => compareEngineVersions(entry.version, BUNDLED_ENGINE_VERSION) > 0)
    .sort((a, b) => compareEngineVersions(b.version, a.version))
  for (const approved of eligible) {
    if (!await canUse(cache, approved)) continue
    const { executable, bad } = paths(cache, approved)
    return { version: approved.version, executable, quarantine: async () => {
      await writeFile(bad, "Engine readiness failed\n", { flag: "wx" }).catch(() => {})
    } }
  }
}

async function download(release: EngineRelease, into: string) {
  const signal = AbortSignal.timeout(120_000)
  let url = new URL(release.url)
  for (let redirects = 0; redirects < 3; redirects++) {
    const response = await fetch(url, { redirect: "manual", signal, headers: { "User-Agent": "Vampcode" } })
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location")
      await response.body?.cancel().catch(() => {})
      if (!location) throw new Error("Missing engine download redirect")
      url = new URL(location, url)
      if (url.protocol !== "https:" || url.hostname !== "release-assets.githubusercontent.com" || url.port || url.username || url.password) {
        throw new Error("Untrusted engine download redirect")
      }
      continue
    }
    if (!response.ok || !response.body) {
      await response.body?.cancel().catch(() => {})
      throw new Error("OpenCode engine download failed")
    }
    const reader = response.body.getReader()
    const hash = createHash("sha256")
    let count = 0
    try {
      const file = await open(into, "wx")
      try {
        for (;;) {
          const { done, value } = await reader.read()
          if (done) break
          count += value.byteLength
          if (count > release.size) throw new Error("OpenCode engine exceeds the expected size")
          hash.update(value)
          await file.writeFile(value)
        }
        await file.sync()
      } finally { await file.close() }
      if (count !== release.size || hash.digest("hex") !== release.sha256) throw new Error("OpenCode engine checksum mismatch")
      return
    } finally {
      await reader.cancel().catch(() => {})
      reader.releaseLock()
    }
  }
  throw new Error("Too many redirects for the OpenCode engine download")
}

export async function stageReviewedEngine(cache: string, release: EngineRelease) {
  const approved = approvals.find((entry) => entry.version === release.version && entry.archiveHash === release.sha256)
  if (!approved || compareEngineVersions(approved.version, BUNDLED_ENGINE_VERSION) <= 0) return false
  const target = paths(cache, approved)
  if (await canUse(cache, approved)) return true
  if (await lstat(target.bad).catch(() => undefined)) return false
  await mkdir(cache, { recursive: true })
  if (!(await lstat(cache)).isDirectory() || (await lstat(cache)).isSymbolicLink()) return false
  const stage = await mkdtemp(join(cache, ".stage-"))
  const archive = join(stage, "engine.zip")
  const executable = join(stage, "opencode.exe")
  try {
    await download(release, archive)
    const ps = join(process.env.SystemRoot ?? "C:\\Windows", "System32", "WindowsPowerShell", "v1.0", "powershell.exe")
    await exec(ps, ["-NoProfile", "-NonInteractive", "-EncodedCommand", Buffer.from(stageScript, "utf16le").toString("base64")], {
      windowsHide: true,
      env: { ...process.env, VAMP_ARCHIVE: archive, VAMP_EXTRACT: executable },
      timeout: 120_000,
    })
    if (await sha256(executable) !== approved.engineHash) throw new Error("Extracted engine checksum mismatch")
    await unlink(archive)
    await rename(stage, target.directory)
    return true
  } finally {
    await unlink(archive).catch(() => {})
    await unlink(executable).catch(() => {})
    await rmdir(stage).catch(() => {})
  }
}
