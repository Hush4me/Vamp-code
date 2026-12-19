# Vampcode

Vampcode is an independent Windows x64 desktop fork of [OpenCode 1.19.6](https://github.com/anomalyco/opencode/tree/v1.19.6). Open a folder, select a model and start a coding session.

![Vampcode new session with a crimson moon above the mountains](vampcode/preview.png)

## Install

Download the unsigned Windows installer from [Releases](https://github.com/Hush4me/Vamp-code/releases) or build it below. Close Vampcode before installing an update.

The opening animation settles above the composer. Select a connected model, then click the effort control beside it to choose a reasoning level. Models without adjustable effort show Fixed. Use **Skills** to search 868 bundled guides and insert one into your draft. Review it before sending.

## Project modes

Click the effort control beside the model. Open **Auto · Customize AGENTS.md**, import a Markdown file or paste text, then save and turn on **Auto**. This saves a local snapshot per project. Auto appends the full text to each regular chat message sent to the provider, so leave secrets out. Reimport to refresh the snapshot. Switching Auto off stops future additions and leaves existing history intact.

**Persistent** asks the model to retry and verify within the current turn. Neither toggle changes model capacity, overrides service limits or schedules new messages. Normal OpenCode project instructions apply separately.

## Appearance and storage

The custom theme starts in dark mode. Switch themes in Settings. Select the pause button in the lower right of Home or New session to stop the moving background. Windows reduced motion also turns off the animation.

Desktop settings and default server data live under `%APPDATA%\io.vampcode.desktop`. Explicit XDG environment settings and project configuration can still be shared. Uninstalling preserves your data. Updates are manual so upstream releases cannot replace Vampcode.

## Build from source

Use Windows x64, Git, Bun 1.5, Node.js 26 with npm, 7-Zip and NSIS 3.13. From the repository root run the following in PowerShell, adjusting the tool paths as needed.

```powershell
.\vampcode\build.ps1 -SevenZip 'C:\Program Files\7-Zip\7z.exe' -NSIS 'C:\Program Files (x86)\NSIS\makensis.exe'
```

The build compiles the Electron main process, preload and renderer from this fork. It reuses the matching Electron runtime, native dependencies and server sidecar from the checksum-verified upstream Windows release. The script prints the temporary staging path and writes the installer at the repository root. Build outputs can differ from the release checksum.

The original project is available under the [MIT license](LICENSE). See [upstream documentation](README.opencode.md) for the original toolchain. OpenCode provider names and some translated strings retain upstream branding.

