import { createPackageWithOptions, extractAll } from "@electron/asar"
import { rcedit } from "rcedit"
import { installSafeSkills } from "./safe-skills/bundle.mjs"
import { installCatalog } from "./catalog.mjs"
import { cpSync, readFileSync, writeFileSync, mkdirSync, renameSync, rmSync } from "node:fs"
import { join, resolve } from "node:path"

const [base, stage] = process.argv.slice(2)
if (!base || !stage) throw Error("Expected extracted upstream directory and new staging directory")
const root = import.meta.dirname
const app = join(stage, "app")
const src = join(stage, "source")
const archive = join(app, "resources/app.asar")
mkdirSync(stage)
cpSync(base, app, {recursive:true, filter: p => !p.endsWith("app-update.yml") && !p.endsWith("elevate.exe")})
extractAll(archive, src)
const pkg = JSON.parse(readFileSync(join(src,"package.json"),"utf8"))
if (pkg.version !== "1.19.6") throw Error("Unexpected OpenCode version")
Object.assign(pkg, {name:"vampcode", productName:"Vampcode", version:"1.4.2", author:"vice and Vampcode contributors", buildTag:"vice", homepage:"https://github.com/Hush4me/Vamp-code"})
writeFileSync(join(src,"package.json"), JSON.stringify(pkg,null,2))
for (const dir of ["renderer","preload"]) rmSync(join(src,"out",dir), {recursive:true})
cpSync(resolve(root,"../packages/desktop/out"),join(src,"out"),{recursive:true})
cpSync(resolve(root,"../LICENSE"),join(app,"LICENSE.OpenCode.txt"))
for (const notice of ["LICENSE.Solid-Sonner.txt", "LICENSE.DndKit-DOM.txt"]) {
  cpSync(join(root, "renderer-notices", notice), join(app, notice))
}
installSafeSkills(join(app,"resources","vampcode-native-skills"))
cpSync(join(root,"vampcode-cli.cmd"),join(app,"vampcode-cli.cmd"))
installCatalog(join(app,"resources","vampcode-native-skills"))
for (const ext of ["ico","png"]) {
  for (const dest of [src,app]) {
    mkdirSync(join(dest,"resources/icons"),{recursive:true})
    cpSync(join(root,"art/vampcode."+ext), join(dest,"resources/icons/icon."+ext))
  }
}
await createPackageWithOptions(src, archive, {unpackDir:"node_modules/{@lydell,@parcel,@msgpackr-extract}/**"})
const exe = join(app,"Vampcode.exe")
renameSync(join(app,"OpenCode.exe"),exe)
await rcedit(exe, {
  icon:join(root,"art/vampcode.ico"),
  "file-version":"1.4.2", "product-version":"1.4.2",
  "version-string":{ProductName:"Vampcode",FileDescription:"Vampcode",InternalName:"Vampcode",OriginalFilename:"Vampcode.exe",CompanyName:"vice and Vampcode contributors",Comments:"Vampcode by vice | https://github.com/Hush4me/Vamp-code",LegalCopyright:"OpenCode and Vampcode contributors"}
})


