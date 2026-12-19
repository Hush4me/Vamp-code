import { mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { join, resolve } from "node:path"
import { fileURLToPath } from "node:url"

const names = ["karpathy-guidelines", "caveman", "graphify", "reverse-engineer-anything", "crackme", "zword"]

export function validateSafeGuides(guides) {
  if (!Array.isArray(guides) || guides.length !== names.length ||
      names.some((name, index) => guides[index]?.name !== name)) {
    throw new Error("Expected exactly the six reviewed Vampcode guides")
  }
  for (const item of guides) {
    for (const field of ["description", "group", "body"]) {
      if (typeof item[field] !== "string" || !item[field].trim()) {
        throw new Error("Missing " + field + " for " + item.name)
      }
    }
  }
  return guides
}

export function installSafeSkills(root) {
  const guides = validateSafeGuides(JSON.parse(readFileSync(new URL("./guides.json", import.meta.url), "utf8")))
  const notice = readFileSync(new URL("./ATTRIBUTION.txt", import.meta.url), "utf8")
  mkdirSync(root)
  for (const { name, description, body } of guides) {
    const dir = join(root, name)
    mkdirSync(dir)
    const frontMatter = ["---", "name: " + name, "description: " + JSON.stringify(description), "---", ""].join("\n")
    writeFileSync(join(dir, "SKILL.md"), frontMatter + "\n" + body + "\n", { flag: "wx" })
  }
  writeFileSync(join(root, "ATTRIBUTION.txt"), notice, { flag: "wx" })
  return guides.length
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.length !== 3) throw new Error("Usage: node bundle.mjs <new output directory>")
  console.log("Bundled " + installSafeSkills(resolve(process.argv[2])) + " reviewed skills")
}
