import { spawn } from "node:child_process"
import { randomUUID } from "node:crypto"
import { join } from "node:path"

export function withNativeSkills(raw: string | undefined, skillsPath: string) {
  // Leave unsupported override formats for the engine to diagnose.
  try {
    const config = JSON.parse(raw ?? "{}")
    if (!config || typeof config !== "object" || Array.isArray(config)) return raw
    const skills = config.skills ?? []
    if (!Array.isArray(skills)) return raw
    return JSON.stringify({ ...config, skills: [...new Set([...skills, skillsPath])] })
  } catch {
    return raw
  }
}

export function launchEngine(
  executable = join(process.resourcesPath, "opencode-cli.exe"),
  environment: NodeJS.ProcessEnv = process.env,
  cwd?: string,
) {
  const password = randomUUID()
  const env = {
    ...environment,
    OPENCODE_PASSWORD: password,
    OPENCODE_SERVER_PASSWORD: password,
    OPENCODE_CONFIG_CONTENT: withNativeSkills(
      environment.OPENCODE_CONFIG_CONTENT,
      join(process.resourcesPath, "vampcode-native-skills"),
    ),
  }
  const child = spawn(executable,
    ["serve", "--stdio", "--hostname", "127.0.0.1", "--port", "0", "--cors", "oc://renderer"],
    { windowsHide: true, env, cwd })
  return new Promise<{url:string; username:string; password:string; stop:()=>Promise<void>}>((resolve,reject) => {
    let pending = ""
    const timer=setTimeout(()=>{child.kill();reject(Error("Engine startup timed out"))},45000)
    child.once("error",error=>{clearTimeout(timer);reject(error)})
    child.once("exit",()=>{clearTimeout(timer);reject(Error("Engine exited during startup"))})
    child.stderr.on("data",()=>{})
    child.stdout.on("data",data=>{
      pending+=data.toString()
      const lines=pending.split("\n")
      pending=lines.pop() ?? ""
      for(const line of lines) {
        try {
          const value=JSON.parse(line)
          if(typeof value.url!=="string")continue
          const url=new URL(value.url)
          if(url.protocol!=="http:" || url.hostname!=="127.0.0.1" || !url.port || url.username || url.password)continue
          clearTimeout(timer)
          resolve({url:value.url,username:"opencode",password,stop:()=>new Promise<void>(done=>{
            if (child.exitCode !== null || child.signalCode !== null) return done()
            const kill=setTimeout(()=>{child.kill();done()},6000)
            child.once("exit",()=>{clearTimeout(kill);done()})
            child.stdin.end()
          })})
        }catch{}
      }
    })
  })
}
