import { spawn } from "node:child_process"
import { randomUUID } from "node:crypto"
import { mkdirSync, rmSync } from "node:fs"
import * as http from "node:http"
import { createServer } from "node:net"
import { homedir, tmpdir } from "node:os"
import { join } from "node:path"
import { getCACertificates, setDefaultCACertificates } from "node:tls"
import type { Event } from "electron"
import { app, BrowserWindow, dialog, shell } from "electron"
import { checkPreview, currentPreview, downloadPreview } from "./nocturne-update"

import { Deferred, Effect, Fiber } from "effect"
import contextMenu from "electron-context-menu"

import type { ServerReadyData } from "../preload/types"
import { checkAppExists, resolveAppPath } from "./apps"
import { CHANNEL } from "./constants"
import { registerIpcHandlers, sendDeepLinks, sendMenuCommand } from "./ipc"
import { forwardInitializationFailure } from "./initialization"
import { exportDebugLogs, initCrashReporter, initLogging, startNetLog, write as writeLog } from "./logging"
import { createMenu } from "./menu"
import {
  finishFirstLaunchOnboarding,
  initializeOldLayoutEligibility,
  isFirstLaunchOnboardingPending,
  isOldLayoutEligible,
} from "./onboarding"
import {
  getDefaultServerUrl,
  preferAppEnv,
  setDefaultServerUrl,
  spawnLocalServer,
  type SidecarListener,
} from "./server"
import { setupAutoUpdater, showUpdaterDialog } from "./updater"
import { safeWebContentsURL } from "./window-state"
import {
  getLastFocusedWindow,
  registerRendererProtocol,
  setRelaunchHandler,
  setAppQuitting,
  setBackgroundColor,
  setDockIcon,
  restoreMainWindows,
} from "./windows"
import { createWslServersController } from "./wsl/servers"
import { registerWslIpcHandlers } from "./wsl/ipc"
import { spawnWslSidecar } from "./wsl/sidecar"
import { cleanupStoreFiles } from "./store-cleanup"
import { startEngineWithFallback } from "./vampcode-engine-activation"
import { startBackgroundCli } from "./background-cli"
import { stageReviewedEngine } from "./vampcode-engine-cache"
import { BUNDLED_ENGINE_VERSION } from "./vampcode-release"
import { createEngineUpdateChecker } from "./vampcode-update-check"
import { setNativeTranslations } from "./native-translations"

const APP_NAMES: Record<string, string> = {
  dev: "Vampcode Dev",
  beta: "Vampcode Beta",
  prod: "Vampcode",
}
const APP_IDS: Record<string, string> = {
  dev: "io.vampcode.desktop.dev",
  beta: "io.vampcode.desktop.beta",
  prod: "io.vampcode.desktop",
}
const TEST_ONBOARDING = process.env.OPENCODE_TEST_ONBOARDING === "1"
const ENGINE_PREVIEW = import.meta.env.VAMPCODE_ENGINE_PREVIEW === true
const SIDECAR_VERSION = ENGINE_PREVIEW || process.env.OPENCODE_SIDECAR_V2 === "1" ? "v2" : "v1"
const jsCallStackFeature = "DocumentPolicyIncludeJSCallStacksInCrashReports"

let logger: ReturnType<typeof initLogging>
let server: SidecarListener | null = null

const pendingDeepLinks: string[] = []

function useEnvProxy() {
  try {
    // Electron 41.2 runs Node 24.14.1; latest @types/node@24 is 24.12.2.
    ;(http as any).setGlobalProxyFromEnv()
  } catch (error) {
    logger.warn("failed to load proxy environment", error)
  }
}

function emitDeepLinks(urls: string[]) {
  if (urls.length === 0) return
  pendingDeepLinks.push(...urls)
  const win = getLastFocusedWindow()
  if (win) sendDeepLinks(win, urls)
}

async function killSidecar() {
  if (!server) return
  const current = server
  server = null
  await current.stop()
}

function ensureLoopbackNoProxy() {
  const loopback = ["127.0.0.1", "localhost", "::1"]
  const upsert = (key: string) => {
    const items = (process.env[key] ?? "")
      .split(",")
      .map((value: string) => value.trim())
      .filter((value: string) => Boolean(value))

    for (const host of loopback) {
      if (items.some((value: string) => value.toLowerCase() === host)) continue
      items.push(host)
    }

    process.env[key] = items.join(",")
  }

  upsert("NO_PROXY")
  upsert("no_proxy")
}

const main = Effect.gen(function* () {
  contextMenu({ showSaveImageAs: true, showLookUpSelection: false, showSearchWithGoogle: false })

  // on macOS apps run in `/` which can cause issues with ripgrep
  try {
    process.chdir(homedir())
  } catch {}

  process.env.OPENCODE_DISABLE_EMBEDDED_WEB_UI = "true"

  const appId = ENGINE_PREVIEW ? "io.vampcode.desktop.safe-skills-preview" : app.isPackaged ? APP_IDS[CHANNEL] : APP_IDS.dev
  const onboardingTestRoot = ((): string | undefined => {
    if (!TEST_ONBOARDING) return

    const root = join(tmpdir(), `opencode-onboarding-${randomUUID()}`)
    rmSync(root, { recursive: true, force: true })
    ;["data", "config", "cache", "state", "desktop", "session"].forEach((dir) =>
      mkdirSync(join(root, dir), { recursive: true }),
    )
    process.env.OPENCODE_DB = ":memory:"
    process.env.XDG_DATA_HOME = join(root, "data")
    process.env.XDG_CONFIG_HOME = join(root, "config")
    process.env.XDG_CACHE_HOME = join(root, "cache")
    process.env.XDG_STATE_HOME = join(root, "state")
    return root
  })()
  app.setName(ENGINE_PREVIEW ? "Vampcode Safe Skills Preview" : app.isPackaged ? APP_NAMES[CHANNEL] : APP_NAMES.dev)
  app.setAppUserModelId(appId)
  app.setPath(
    "userData",
    onboardingTestRoot ? join(onboardingTestRoot, "desktop") : join(app.getPath("appData"), appId),
  )
  if (onboardingTestRoot) app.setPath("sessionData", join(onboardingTestRoot, "session"))
  initializeOldLayoutEligibility(app.getPath("userData"))
  logger = initLogging()
  initCrashReporter()

  const wslServers = createWslServersController(
    app.getVersion(),
    async (distro) => {
      logger.log("spawning wsl sidecar", { distro })
      return spawnWslSidecar(distro, {
        onLine: (line) => logger.log("wsl sidecar", { distro, stream: line.stream, text: line.text }),
      })
    },
    {
      logger: {
        log: (message, meta) => logger.log(message, meta),
        error: (message, meta) => logger.error(message, meta),
      },
    },
  )
  const stopSidecars = async () => {
    await killSidecar()
    wslServers.stopAll()
  }
  const relaunch = () => {
    setAppQuitting()
    void stopSidecars().finally(() => {
      app.relaunch()
      app.quit()
    })
  }
  // The updater starts once the app is ready. Until then nothing can be armed.
  const upgrade = { armed: () => false, stopped: false }

  try {
    setDefaultCACertificates([...new Set([...getCACertificates("default"), ...getCACertificates("system")])])
  } catch (error) {
    logger.warn("failed to load system certificates", error)
  }

  logger.log("app starting", {
    version: app.getVersion(),
    packaged: app.isPackaged,
    onboardingTest: Boolean(onboardingTestRoot),
  })

  ensureLoopbackNoProxy()
  useEnvProxy()
  app.commandLine.appendSwitch("proxy-bypass-list", "<-loopback>")
  const features = app.commandLine.getSwitchValue("enable-features")
  app.commandLine.appendSwitch("enable-features", features ? `${jsCallStackFeature},${features}` : jsCallStackFeature)
  if (!app.isPackaged) app.commandLine.appendSwitch("remote-debugging-port", "9222")

  if (!app.requestSingleInstanceLock()) {
    app.quit()
    return
  }

  if (ENGINE_PREVIEW && !TEST_ONBOARDING) {
    const profile = app.getPath("userData")
    process.env.XDG_CONFIG_HOME = join(profile, "config")
    process.env.XDG_DATA_HOME = join(profile, "data")
    process.env.XDG_CACHE_HOME = join(profile, "cache")
    process.env.XDG_STATE_HOME = join(profile, "state")
    delete process.env.OPENCODE_CONFIG_DIR
    delete process.env.OPENCODE_CONFIG
    delete process.env.OPENCODE_DB
  }
  const shellEnv = preferAppEnv(app.getPath("userData"))

  app.on("second-instance", (_event: Event, argv: string[]) => {
    const urls = argv.filter((arg: string) => arg.startsWith("opencode://"))
    if (urls.length) {
      logger.log("deep link received via second-instance", { urls })
      emitDeepLinks(urls)
    }
    const win = getLastFocusedWindow()
    if (win) {
      win.show()
      win.focus()
    }
  })

  app.on("open-url", (event: Event, url: string) => {
    event.preventDefault()
    logger.log("deep link received via open-url", { url })
    emitDeepLinks([url])
  })

  app.on("before-quit", (event) => {
    setAppQuitting()
    const stopping = stopSidecars()
    // An armed OpenCode 2 installer starts the moment the app has quit, and it replaces the files the servers run
    // from. That quit waits, once, until the servers are gone. Every other quit goes on as before.
    if (upgrade.stopped || !upgrade.armed()) return
    event.preventDefault()
    void stopping
      .catch((error) => logger.error("failed to stop servers before the upgrade", error))
      .finally(() => {
        upgrade.stopped = true
        app.quit()
      })
  })

  app.on("will-quit", () => {
    setAppQuitting()
    void stopSidecars()
  })

  app.on("child-process-gone", (_event, details) => {
    writeLog("utility", "child process gone", { details }, "error")
  })

  app.on("render-process-gone", (_event, webContents, details) => {
    writeLog("window", "app render process gone", { url: safeWebContentsURL(webContents), details }, "error")
  })

  setRelaunchHandler(() => {
    relaunch()
  })

  for (const signal of ["SIGINT", "SIGTERM"] as const) {
    process.on(signal, () => {
      setAppQuitting()
      void stopSidecars().finally(() => app.quit())
    })
  }

  const serverReady = Deferred.makeUnsafe<ServerReadyData, unknown>()

  yield* Effect.promise(() => app.whenReady())

  yield* Effect.promise(() => cleanupStoreFiles(app.getPath("userData"))).pipe(
    Effect.tap((result) =>
      Effect.sync(() => {
        if (result.deleted.length === 0) return
        logger.log("cleaned scoped store files", { count: result.deleted.length, scanned: result.scanned })
      }),
    ),
    Effect.catch((error) =>
      Effect.sync(() => {
        logger.warn("failed to clean scoped store files", error)
      }),
    ),
  )
  registerRendererProtocol()
  setDockIcon()
  const updater = setupAutoUpdater(stopSidecars)
  // macOS is left out: its installer waits for the app to exit by itself, and holding a quit there can cancel a logout.
  upgrade.armed = () => {
    if (process.platform === "darwin") return false
    const status = updater.major.getState().status
    return status === "scheduling" || status === "scheduled"
  }
  const trigger = (id: string) => {
    const win = getLastFocusedWindow()
    if (win) sendMenuCommand(win, id)
  }
  const showUpdater = () =>
    showUpdaterDialog(updater, true, () => {
      if (BrowserWindow.getAllWindows().length > 0) return trigger("update.open")
      // macOS keeps running with every window closed. A new window asks the updater as it starts, and opens the offer.
      updater.major.ask()
      restoreMainWindows()
    })
  const menuDeps = {
    trigger,
    checkForUpdates: () => void showUpdater(),
    relaunch,
  }
  const engineUpdatesEnabled = ENGINE_PREVIEW && app.isPackaged && process.platform === "win32" && process.arch === "x64"
  let currentEngineVersion = BUNDLED_ENGINE_VERSION
  const engineCache = join(app.getPath("userData"), "engine-cache")
  const engineUpdates = createEngineUpdateChecker({
    current: () => currentEngineVersion,
    stage: (release) => stageReviewedEngine(engineCache, release),
  })
  let updateDialog: Promise<void> | undefined
  const displayEngineStatus = async () => {
    if (!engineUpdatesEnabled) return
    const result = await engineUpdates.check()
    const message = result.kind === "current" ? "Your OpenCode engine is up to date"
      : result.kind === "waiting" ? "A newer OpenCode release is awaiting Vampcode compatibility checks"
      : result.kind === "staged" ? "An OpenCode engine update is ready for your next launch"
      : "Couldn’t check for OpenCode updates"
    const detail = "Current engine: " + result.current + ("latest" in result ? "\nLatest stable: " + result.latest : "")
    const opts = { title: "OpenCode engine updates", message, detail, type: "info" as const }
    const window = getLastFocusedWindow()
    if (window) await dialog.showMessageBox(window, opts)
    else await dialog.showMessageBox(opts)
  }
  const showEngineUpdater = () => {
    if (updateDialog) return updateDialog
    updateDialog = displayEngineStatus().catch(() => {}).finally(() => { updateDialog = undefined })
    return updateDialog
  }
  if (engineUpdatesEnabled && !TEST_ONBOARDING) {
    let offered = ""
    const notify = async () => {
      const update = await checkPreview()
      const win = getLastFocusedWindow()
      if (!update || offered === update.tag || !win || win.isDestroyed()) return
      offered = update.tag
      const choice = await dialog.showMessageBox(win, {
        type: "info",
        title: "Vampcode update available",
        message: "Vampcode " + update.tag.replace(/^nocturne-?/i, "").toUpperCase() + " is available",
        detail: "You’re running " + currentPreview.replace(/^nocturne-?/i, "").toUpperCase() + ".",
        buttons: update.installer ? ["Download update", "Later", "View release"] : ["View release", "Later"],
        defaultId: 0,
        cancelId: 1,
      })
      if (choice.response === 2 || (choice.response === 0 && !update.installer)) {
        await shell.openExternal(update.url)
        return
      }
      if (choice.response !== 0 || !update.installer) return
      try {
        const file = await downloadPreview(update.installer)
        const ready = await dialog.showMessageBox({
          title: "Vampcode update ready",
          message: "Save your work before installing.",
          buttons: ["Install and restart", "Later"],
          defaultId: 1,
          cancelId: 1,
        })
        if (ready.response !== 0) return
        app.once("quit", () => {
          const child = spawn(file, ["/S", "/UPDATE"], { detached: true, windowsHide: true, stdio: "ignore" })
          child.on("error", () => {})
          child.unref()
        })
        app.quit()
      } catch {
        offered = ""
        dialog.showErrorBox("Vampcode update failed", "The installer could not be downloaded or verified. Open the release page to try again.")
      }
    }
    const checkDesktop = () => void notify().catch(() => {})
    const startup = setTimeout(checkDesktop, 15000)
    const periodic = setInterval(checkDesktop, 12 * 60 * 60 * 1000)
    startup.unref()
    periodic.unref()
    app.once("will-quit", () => {
      clearTimeout(startup)
      clearInterval(periodic)
    })
    const check = () => void engineUpdates.check()
    const first = setTimeout(check, 30_000 + Math.random() * 30_000)
    const recurring = setInterval(check, 12 * 60 * 60 * 1000)
    first.unref()
    recurring.unref()
    app.once("will-quit", () => {
      clearTimeout(first)
      clearInterval(recurring)
    })
  }
  registerIpcHandlers({
    killSidecar: () => killSidecar(),
    relaunch,
    awaitInitialization: Effect.fnUntraced(
      function* () {
        logger.log("awaiting server ready")
        const res = yield* Deferred.await(serverReady)
        logger.log("server ready", { url: res.url })
        return res
      },
      (e) => Effect.runPromise(e),
    ),
    consumeInitialDeepLinks: () => pendingDeepLinks.splice(0),
    getDefaultServerUrl: () => getDefaultServerUrl(),
    setDefaultServerUrl: (url) => setDefaultServerUrl(url),
    isFirstLaunchOnboardingPending,
    finishFirstLaunchOnboarding,
    isOldLayoutEligible,
    getDisplayBackend: async () => null,
    setDisplayBackend: async () => undefined,
    checkAppExists: (appName) => checkAppExists(appName),
    resolveAppPath: async (appName) => resolveAppPath(appName),
    updater,
    showUpdater,
    showEngineUpdater,
    setBackgroundColor: (color) => setBackgroundColor(color),
    exportDebugLogs: () => exportDebugLogs(),
    recordFatalRendererError: (error) => writeLog("renderer", "fatal renderer error", { ...error }, "error"),
    setNativeTranslations: (bundle) => {
      if (setNativeTranslations(bundle)) createMenu(menuDeps)
    },
  })
  registerWslIpcHandlers(wslServers)
  void updater.start()
  const updateTimer = setInterval(() => void updater.check(), 10 * 60 * 1000)
  updateTimer.unref()
  app.once("will-quit", () => clearInterval(updateTimer))
  yield* Effect.promise(() => startNetLog()).pipe(
    Effect.catch((error) =>
      Effect.sync(() => {
        logger.warn("failed to start net log", error)
      }),
    ),
  )

  const loadingTask = yield* Effect.gen(function* () {
    logger.log("sidecar connection started", { version: SIDECAR_VERSION })

    ensureLoopbackNoProxy()
    useEnvProxy()

    if (SIDECAR_VERSION === "v2") {
      logger.log("spawning v2 sidecar")
      const sidecar = yield* Effect.promise(async () => {
        if (!ENGINE_PREVIEW) return startBackgroundCli(logger, shellEnv?.XDG_STATE_HOME)
        const preview = await startEngineWithFallback(engineUpdatesEnabled && !TEST_ONBOARDING ? engineCache : undefined)
        currentEngineVersion = preview.version
        server = { stop: preview.stop }
        return preview
      })
      yield* Deferred.succeed(serverReady, {
        url: sidecar.url,
        username: sidecar.username,
        password: sidecar.password,
      })

      if (process.platform === "win32") {
        void wslServers.initialize().catch((error) => logger.error("wsl server initialization failed", error))
      }

      logger.log("loading task finished")
      return
    }

    const port = yield* Effect.gen(function* () {
      const fromEnv = process.env.OPENCODE_PORT
      if (fromEnv) {
        const parsed = Number.parseInt(fromEnv, 10)
        if (!Number.isNaN(parsed)) return parsed
      }

      const res = yield* Deferred.make<number, unknown>()
      const socket = createServer()
      socket.on("error", (e) => Deferred.failSync(res, () => e))
      socket.listen(0, "127.0.0.1", () => {
        const address = socket.address()
        if (typeof address !== "object" || !address) {
          socket.close()
          Deferred.failSync(res, () => new Error("Failed to get port"))
          return
        }
        const port = address.port
        socket.close(() => Effect.runSync(Deferred.succeed(res, port)))
      })

      return yield* Deferred.await(res)
    })
    const hostname = "127.0.0.1"
    const url = `http://${hostname}:${port}`
    const password = randomUUID()

    logger.log("spawning sidecar", { url })
    const { listener, health } = yield* Effect.promise(() =>
      spawnLocalServer(hostname, port, password, {
        userDataPath: app.getPath("userData"),
        onStdout: (message) => writeLog("server", "stdout", { message }),
        onStderr: (message) => writeLog("server", "stderr", { message }, "warn"),
        onExit: (code) => writeLog("utility", "sidecar exited", { code }, "warn"),
      }),
    )
    server = listener
    yield* Deferred.succeed(serverReady, {
      url,
      username: "opencode",
      password,
    })

    if (process.platform === "win32") {
      void wslServers.initialize().catch((error) => logger.error("wsl server initialization failed", error))
    }

    yield* Effect.promise(() => health.wait).pipe(
      Effect.timeout("30 seconds"),
      Effect.catch((e) =>
        Effect.sync(() => {
          logger.error("sidecar health check failed", e.toString())
        }),
      ),
    )

    logger.log("loading task finished")
  }).pipe(forwardInitializationFailure(serverReady), Effect.forkChild)

  yield* Fiber.await(loadingTask)

  app.on("window-all-closed", () => {
    if (process.platform === "darwin") return
    app.quit()
  })
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length > 0) return
    restoreMainWindows()
  })

  const windows = restoreMainWindows()
  if (windows.length) createMenu(menuDeps)
})

Effect.runFork(main)
