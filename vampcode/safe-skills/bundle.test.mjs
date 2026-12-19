import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { test } from "node:test"
import { fileURLToPath } from "node:url"
import { validateSafeGuides } from "./bundle.mjs"

const guides = JSON.parse(readFileSync(new URL("./guides.json", import.meta.url), "utf8"))
const script = fileURLToPath(new URL("./bundle.mjs", import.meta.url))
const names = ["karpathy-guidelines", "caveman", "graphify", "reverse-engineer-anything", "crackme", "zword"]
const testRoot = mkdtempSync(join(process.env.VAMPCODE_SAFE_TEST_ROOT ?? tmpdir(), "safe-skills-test-"))
const invoke = (dir) => spawnSync(process.execPath, [script, dir], { encoding: "utf8" })

test("entry point emits precisely the picker guides, plus attribution, and no executables", () => {
  const out = join(testRoot, "payload")
  const result = invoke(out)
  assert.equal(result.status, 0, result.stderr)
  assert.match(result.stdout, /Bundled 6 reviewed skills/)
  assert.deepEqual(readdirSync(out).sort(), ["ATTRIBUTION.txt", ...names].sort())
  assert.match(readFileSync(join(out, "ATTRIBUTION.txt"), "utf8"), /original Vampcode editions/)
  assert.deepEqual(guides.map(({ name }) => name), names)
  for (const guide of guides) {
    assert.deepEqual(readdirSync(join(out, guide.name)), ["SKILL.md"])
    const skill = readFileSync(join(out, guide.name, "SKILL.md"), "utf8")
    assert.equal(skill, ["---", "name: " + guide.name,
      "description: " + JSON.stringify(guide.description), "---", "", guide.body, ""].join("\n"))
  }
})

test("entry point rejects and leaves intact an existing destination", () => {
  const existing = mkdtempSync(join(testRoot, "existing-"))
  writeFileSync(join(existing, "sentinel.txt"), "keep")
  assert.notEqual(invoke(existing).status, 0)
  assert.deepEqual(readdirSync(existing), ["sentinel.txt"])
  assert.equal(readFileSync(join(existing, "sentinel.txt"), "utf8"), "keep")
})

test("allowlist fails closed on additions, duplicates, omissions and path names", () => {
  assert.throws(() => validateSafeGuides([...guides, { ...guides[0], name: "other" }]), /six reviewed/)
  assert.throws(() => validateSafeGuides([guides[0], guides[0], guides[2]]), /six reviewed/)
  assert.throws(() => validateSafeGuides(guides.slice(1)), /six reviewed/)
  assert.throws(() => validateSafeGuides([{ ...guides[0], name: "../outside" }, ...guides.slice(1)]), /six reviewed/)
})
