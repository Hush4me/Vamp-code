import { readFileSync, writeFileSync } from "node:fs"

// Convert the official stable lint index to offline reference guides.
const html = readFileSync(process.argv[2], "utf8")
const guides = []
for (const article of html.split('<article id="').slice(1)) {
  const lint = article.split('"')[0]
  const category = article.match(/lint-group group-([\w-]+)/)?.[1]
  if (!category || category === "deprecated" || !/^[a-z0-9_]+$/.test(lint)) continue
  const doc = article.split('<div class="lint-doc-md">')[1]?.split('<div class="lint-additional-info">')[0]
  if (!doc) continue
  const body = doc.replace(/<\/(h3|p|pre|li)>/g, "\n\n").replace(/<[^>]+>/g, "")
    .replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&quot;", '"').replaceAll("&#39;", "'")
    .replaceAll("&amp;", "&").replace(/\n{3,}/g, "\n\n").trim()
  const summary = body.replace(/^What it does\s*/i, "").replace(/\s+/g, " ").split(/\. /)[0].slice(0, 190)
  if (body.length < 80 || !summary) continue
  guides.push({
    name: "clippy-" + lint.replaceAll("_", "-"),
    group: "Rust Clippy / " + category,
    description: lint + " · " + summary,
    body: "Check the affected Rust crate with cargo clippy -- -W clippy::" + lint +
      ". Confirm the diagnostic applies to this toolchain and project. Review the example before changing code, then rerun the lint and affected tests.\n\n" +
      body + "\n\nRust Project Contributors, MIT. https://clippy.rust-lang.org/stable/index.html#" + lint,
  })
}
if (guides.length < 726) throw Error("Incomplete Clippy import")
writeFileSync(new URL("./clippy.json", import.meta.url), JSON.stringify(guides, null, 2) + "\n")
console.log(guides.length, Math.max(...guides.map(g=>g.name.length)))
