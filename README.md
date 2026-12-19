<p align="center">
  <img src="vampcode/showcase/nocturne.svg" width="100%" alt="Vampcode · Nocturne R5" />
</p>

<p align="center"><strong>A Windows coding workspace built on OpenCode.</strong><br/>
Pick a model, set its reasoning effort, and bring your own project instructions into chat.</p>

<p align="center">
  <a href="https://github.com/Hush4me/Vamp-code/releases/download/nocturne-r5/Vampcode-Nocturne-2.6.4-Preview-r5-x64.exe"><strong>Download R5 for Windows x64</strong></a> &nbsp; · &nbsp;
  <a href="https://github.com/Hush4me/Vamp-code/releases/tag/nocturne-r5">Release notes</a> &nbsp; · &nbsp;
  <a href="#build-from-source">Build from source</a> &nbsp; · &nbsp;
  <a href="https://github.com/Hush4me/Vamp-code/issues">Report a bug</a>
</p>

## Four scenes after dark

Choose a theme in **Settings → General → Appearance**. The scene continues behind active chats, all the way down to the typing box. Windows reduced motion slows the background and skips the opening flight.

| Blood Moon | Polar Veil |
| :--- | :--- |
| ![Crimson moon, bats and rising embers](vampcode/showcase/blood-moon.png) | ![Snow falling beneath a green aurora](vampcode/showcase/polar-veil.png) |
| **Violet Eclipse** | **Midnight Rain** |
| ![Violet corona and shooting stars](vampcode/showcase/violet-eclipse.png) | ![Rain and clouds over a blue valley](vampcode/showcase/midnight-rain.png) |

## Your first session

1. Close any running Vampcode Preview window and run the [unsigned Windows installer](https://github.com/Hush4me/Vamp-code/releases/download/nocturne-r5/Vampcode-Nocturne-2.6.4-Preview-r5-x64.exe). R5 bundles the OpenCode **2.6.4** engine. Windows may still display **1.3.0** in Installed Apps.
2. Open a project folder and select a model from a connected provider. The control beside the model shows its available reasoning levels. **Fixed** means the model exposes no adjustable effort.
3. Select **Skills** to find a guide, insert it into your draft, and review what will be sent. Try asking the model to trace a failing test before editing its code.

When you reopen Vampcode after working in a chat, the logo settles above a fresh composer. Your previous conversation stays in its tab. If you left a draft open, Vampcode restores it in place.

<details>
<summary><strong>Verify the R5 installer in PowerShell</strong></summary>

Run this command from the download folder and compare the result with the SHA-256 below.

```powershell
Get-FileHash .\Vampcode-Nocturne-2.6.4-Preview-r5-x64.exe -Algorithm SHA256
```

```text
0a514f2967f036ab3a9620462b4f11048527d34c80cd13e0d175659e578983c0
```

</details>

## Project instructions

Open the effort control beside the model to configure either mode.

| Mode | What reaches the model |
| :--- | :--- |
| **Auto** | The full saved project guide on the first regular message of a new conversation. Later turns can refer to it in chat history. |
| **Persistent** | A reminder on each turn to verify results, revise failed approaches, and report blockers. It sends no follow-up messages on its own. |

Under **Auto → Customize AGENTS.md**, import Markdown or paste your own instructions. Save the guide and start a new chat. Vampcode keeps a local snapshot for each project. Reimport the file after editing it and keep credentials out of any text sent to your provider.

Both modes include the selected provider and model ID. Provider quotas and model capabilities still apply.

<details>
<summary><strong>Example project guide</strong></summary>

```markdown
# Working in this repository

Reproduce reported failures before changing code.
Keep unrelated edits intact.
Run the smallest test that covers the change, then the package suite.
Include the commands you ran and any checks you could not complete.
```

</details>

## Build from source

Use Windows x64 with Git, Bun 1.5, Node.js 26 with npm, 7-Zip and NSIS 3.13. Adjust the tool paths to match your installation.

```powershell
git clone --branch nocturne-r5 https://github.com/Hush4me/Vamp-code.git
Set-Location Vamp-code
.\vampcode\build.ps1 -SevenZip 'C:\Program Files\7-Zip\7z.exe' -NSIS 'C:\Program Files (x86)\NSIS\makensis.exe'
```

The [build script](vampcode/build.ps1) compiles the Electron desktop app, verifies the upstream runtime and engine downloads, and writes an installer in the repository root. Local builds can produce a different checksum.

Vampcode Preview stores its profile under `%APPDATA%\io.vampcode.desktop.preview`. The desktop shell is based on [OpenCode 1.19.6](https://github.com/anomalyco/opencode/tree/v1.19.6). See the [upstream README](README.opencode.md) and [MIT license](LICENSE).

---

<p align="center"><img src="vampcode/art/vampcode.svg" width="38" alt="Vampcode" /><br/><sub>Vampcode Nocturne · Independent Windows desktop fork</sub></p>
