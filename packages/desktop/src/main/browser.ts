import { BrowserWindow, WebContentsView, clipboard } from "electron"
import toolbar from "./browser.html?raw"

const windows = new WeakMap<BrowserWindow, BrowserWindow>()

export function wireBrowser(parent: BrowserWindow) {
  parent.webContents.on("before-input-event", (event, key) => {
    if (key.type !== "keyDown" || !key.control || !key.shift || key.code !== "KeyB") return
    event.preventDefault()
    openBrowser(parent)
  })
}

function address(input: string) {
  const text = input.trim()
  if (!text) return
  try {
    const local = /^(localhost|127\.0\.0\.1|\[::1\])(:|\/|$)/i.test(text)
    const url = new URL(local ? "http://" + text : !text.includes("://") ? "https://" + text : text)
    if (["https:", "http:"].includes(url.protocol) && !url.username && !url.password) return url.href
  } catch {}
}

export function openBrowser(parent: BrowserWindow) {
  const previous = windows.get(parent)
  if (previous && !previous.isDestroyed()) {
    previous.show()
    return
  }
  const safe = { sandbox: true, contextIsolation: true, nodeIntegration: false }
  const win = new BrowserWindow({
    parent, width: 1080, height: 800, minWidth: 720, minHeight: 390,
    title: "Vampcode Browser", backgroundColor: "#101013",
    webPreferences: { ...safe, partition: "vamp-toolbar" },
  })
  windows.set(parent, win)
  win.removeMenu()
  const bar = win.webContents
  const view = new WebContentsView({ webPreferences: { ...safe, partition: "vamp-preview" } })
  const page = view.webContents
  const session = page.session
  page.on("enter-html-full-screen", () => win.setFullScreen(false))
  session.setPermissionRequestHandler((_wc, _permission, reply) => reply(false))
  session.setPermissionCheckHandler(() => false)
  const block = (event: Electron.Event) => event.preventDefault()
  session.on("will-download", block)
  page.setWindowOpenHandler(() => ({ action: "deny" }))
  for (const name of ["will-navigate", "will-redirect"] as const) {
    page.on(name, (event, url) => { if (!/^https?:\/\//i.test(url) || !address(url)) event.preventDefault() })
  }
  win.on("closed", () => {
    session.off("will-download", block)
    if (!page.isDestroyed()) page.close()
  })
  let width = 0
  function resize() {
    const [w,h] = win.getContentSize()
    const size = Math.min(width || w, w)
    view.setBounds({ x: Math.floor((w-size)/2), y: 92, width: size, height: h-92 })
  }
  win.on("resize", resize)
  function update(action: string, data = "") {
    if (!bar.isDestroyed()) void bar.executeJavaScript("window.receive?.(" + JSON.stringify([action,data]) + ")").catch(() => {})
  }
  function go(input: string) {
    const url = address(input)
    if (!url) return update("status", "Enter an HTTP or HTTPS address")
    if (!win.contentView.children.includes(view)) win.contentView.addChildView(view)
    resize()
    void page.loadURL(url).catch(() => {})
  }
  page.on("did-start-loading", () => update("loading"))
  page.on("did-stop-loading", () => update("stop"))
  page.on("did-fail-load", (_,code,message,url,main) => {
    if (main && code !== -3) {
      update("url",url)
      update("status",message)
    }
  })
  page.on("did-navigate", (_,url) => update("url",url))
  page.on("did-navigate-in-page", (_,url,main) => { if (main) update("url",url) })
  page.on("found-in-page", (_,result) => update("status", result.activeMatchOrdinal + " / " + result.matches))
  function key(event: Electron.Event, input: Electron.Input) {
    if (input.type !== "keyDown" || !input.control) return
    if (input.code === "KeyR") input.shift ? page.reloadIgnoringCache() : page.reload()
    else if (["KeyL","KeyF"].includes(input.code)) {
      bar.focus()
      update(input.code === "KeyL" ? "location" : "find")
    } else return
    event.preventDefault()
  }
  page.on("before-input-event",key)
  bar.on("before-input-event",key)
  bar.on("will-navigate",block)
  bar.setWindowOpenHandler(({url}) => {
    const cmd = new URL(url)
    const value = cmd.searchParams.get("q") ?? ""
    switch (cmd.hostname) {
      case "go": go(value); break
      case "back": page.navigationHistory.goBack(); break
      case "forward": page.navigationHistory.goForward(); break
      case "reload": page.reload(); break
      case "mute": page.setAudioMuted(!page.isAudioMuted()); break
      case "stop": page.stop(); break
      case "copy": clipboard.writeText(page.getURL()); update("status","Copied URL"); break
      case "shot": void page.capturePage().then(image => {
        if (!image.isEmpty()) { clipboard.writeImage(image); update("status","Copied image") }
      }).catch(() => update("status","Capture failed")); break
      case "find": if (value) page.findInPage(value)
        else { page.stopFindInPage("clearSelection"); update("status") }
        break
      case "pin": win.setAlwaysOnTop(!win.isAlwaysOnTop()); break
      case "width": width = [390,768].includes(Number(value)) ? Number(value) : 0; resize(); break
      case "zoom": page.setZoomFactor(Math.max(0.5, Math.min(2, Number(value)/100 || 1))); break
    }
    return { action: "deny" }
  })
  void win.loadURL("data:text/html;charset=utf-8," + encodeURIComponent(toolbar))
}

