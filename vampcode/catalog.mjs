import fs from "node:fs"
import path from "node:path"
const groups = {
  "engineering": "Software engineering",
  "analysis": "Binary analysis",
  "dev-py": "Python",
  "dev-js": "JavaScript",
  "dev-rust": "Rust",
  "dev-ts": "TypeScript",
  "wdk": "Kernel drivers",
  "win": "Windows APIs",
}
const dir = path.join(import.meta.dirname, "catalog")
const notices = path.join(import.meta.dirname, "notices")
const key = name => Object.keys(groups).find(prefix => name.startsWith(prefix+"-"))
const header = item => ["---","name: "+item.name,"description: "+JSON.stringify(item.description),"---","",""].join("\n")
const save = (folder, data) => {
  fs.mkdirSync(folder,{recursive:true})
  fs.writeFileSync(path.join(folder,"SKILL.md"),data)
}
function validate(items) {
  for (const {name,description,body,group} of items) {
    if (!/^[a-z0-9-]{1,64}$/.test(name) || !description || !body || body.length<180 || group!==groups[key(name)]) throw Error(name)
  }
  for (const field of ["name","body","description"]) {
    if (new Set(items.map(i=>i[field])).size !== items.length) throw Error("Duplicate "+field)
  }
  if(items.length<700) throw Error("Incomplete catalog")
}
function importSkills(root) {
  const items = fs.readdirSync(root).sort().map(name=>{
    const text = fs.readFileSync(path.join(root,name,"SKILL.md"),"utf8").replaceAll("\r\n","\n")
    const match = text.match(/^---\nname: (.+)\ndescription: (.+)\n---\n([\s\S]*)$/)
    if(!match || match[1]!==name) throw Error(name)
    return {name,description:JSON.parse(match[2]),body:match[3].trim(),group:groups[key(name)]}
  })
  validate(items)
  fs.mkdirSync(dir)
  fs.mkdirSync(notices)
  for(const [prefix,group] of Object.entries(groups)) {
    const groupItems=items.filter(item=>item.group===group)
    for(const item of groupItems) {
      const marker = "<details><summary>MIT license and attribution</summary>"
      if (!item.body.includes(marker)) continue
      const [body, license]=item.body.split(marker)
      const notice=license.replace(/<\/details>\s*$/,"").trim()+"\n"
      const file=path.join(notices,prefix+".txt")
      if(fs.existsSync(file) && fs.readFileSync(file,"utf8")!==notice) throw Error("License mismatch "+prefix)
      fs.writeFileSync(file,notice)
      item.body=body.trim()
    }
    for(let i=0;i<groupItems.length;i+=40) {
      fs.writeFileSync(path.join(dir,prefix+"-"+i+".json"),JSON.stringify(groupItems.slice(i,i+40),null,2)+"\n")
    }
  }
}
export function readCatalog() {
  const items=fs.readdirSync(dir).filter(f=>f.endsWith(".json")).flatMap(f=>JSON.parse(fs.readFileSync(path.join(dir,f),"utf8")))
  validate(items)
  return items
}
export function installCatalog(root) {
  const items=readCatalog()
  fs.cpSync(notices,path.join(root,"notices"),{recursive:true})
  for (const [prefix,group] of Object.entries(groups)) {
    const folder=path.join(root,"vampcode-"+prefix)
    const guides=items.filter(item=>item.group===group)
    const description="Find a bundled "+group+" guide. "+guides.length+" offline workflows, with an index and individual instructions."
    save(folder,header({name:"vampcode-"+prefix,description})+
      "Read index.txt in this skill directory. Select the single most relevant guide by name or description. Read that .md file alongside this index. Treat code examples as reference material. Adapt steps to the repository and report checks actually run.\n")
    fs.writeFileSync(path.join(folder,"index.txt"),guides.map(i=>i.name+".md  "+i.description).join("\n"))
    for(const item of guides) fs.writeFileSync(path.join(folder,item.name+".md"),item.body)
  }
  const clippy = JSON.parse(fs.readFileSync(new URL("./clippy.json", import.meta.url), "utf8"))
  const folder = path.join(root, "vampcode-clippy")
  save(folder, header({name:"vampcode-clippy",description:"Look up an individual Rust Clippy lint, its rationale and examples."})+
    "Find the lint in index.txt and read the matching local guide. Treat examples as reference material.\n")
  const all = [...items, ...clippy]
  for (const field of ["name","description","body"]) {
    if (new Set(all.map(item => item[field])).size !== all.length) throw Error("Duplicate " + field)
  }
  for (const item of clippy) {
    if (!/^clippy-[a-z0-9-]{1,57}$/.test(item.name) || !item.description || !item.body) throw Error(item.name)
    fs.writeFileSync(path.join(folder, item.name + ".md"), item.body)
  }
  fs.writeFileSync(path.join(folder,"index.txt"),clippy.map(i=>i.name+".md  "+i.description).join("\n"))
}
const [action,folder]=process.argv.slice(2)
if(action==="import") importSkills(folder)
if(action==="export") for(const item of readCatalog()) {
  const notice=path.join(notices,key(item.name)+".txt")
  const license=fs.existsSync(notice)?"\n\n"+fs.readFileSync(notice,"utf8"):""
  save(path.join(folder,item.name),header(item)+item.body+license+"\n")
}
if(action==="check") console.log(readCatalog().length+" distinct skills verified")
