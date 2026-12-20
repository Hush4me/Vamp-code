<h1 align="center">Vampcode · Nocturne R11.2 Red Cathedral</h1>

<p align="center"><strong>Vampcode by vice</strong> · Built on <a href="https://github.com/anomalyco/opencode">OpenCode</a></p>

<p align="center">A Windows coding workspace. Choose a model, tune its reasoning effort and bring your project instructions into chat.</p>

<p align="center"><a href="https://github.com/Hush4me/Vamp-code/releases/download/nocturne-r11.2/Vampcode-Nocturne-R11.2-vice-x64.exe"><strong>Download R11.2 for Windows x64</strong></a> · <a href="https://github.com/Hush4me/Vamp-code/releases/tag/nocturne-r11.2">Release notes</a> · <a href="#skills">Skills</a> · <a href="#build-from-source">Build</a></p>

<p align="center"><img src="vampcode/showcase/red-cathedral.jpg" alt="Red Cathedral and the new session controls in Vampcode for Windows" width="100%" /></p>

## What changed in R11.2

**Vampcode by vice** now appears in Settings beside the version. The Windows app and installer also include the vice credit and a link to this repository in their file properties. To verify your download, compare its SHA-256 with the value below.

## Red Cathedral in R11.1

**Red Cathedral replaces Blood Moon.** Ravens cross the spires, embers rise through the fog and the doorway pulses against the wet steps. The scene keeps moving during chat. A new wordmark sits above a wider composer with a crimson send button.

- **Workflows** opens six shortcuts beside Skills. Pick one to add a skill request to your draft, then describe the task and send it.
- **Open project** opens the folder picker from a new session. The current project and Git status stay visible below the shortcuts.
- **Session search** leaves the scene visible around the field. A soft blur separates the sticky header from scrolling results.
- **Provider errors** distinguish an exhausted free allowance from temporary rate limits. A conversation summary only gets a completion divider after it succeeds.

### Preview your work

Choose **Browser** on the new session screen or press **Ctrl+Shift+B** in the editor. Start your dev server first. Open a shortcut for port 3000, 5173 or 8080, or enter a web address. The browser runs in a separate Vampcode window.

| Task | Control |
| --- | --- |
| Keep a preview visible while coding | Stay on top |
| Check a narrow layout | Select 390 px or 768 px, up to the available window width |
| Share a visual bug | Copy image, then paste the visible page into chat |
| Revisit a page | Ctrl+L and choose a recent path from this window |
| Search the page | Ctrl+F, then Enter for the next match |
| Refresh without cache | Ctrl+Shift+R |
| Silence a preview | Mute |

The browser uses an in-memory session shared by preview windows until Vampcode exits. Downloads, pop-ups and permission prompts are blocked. Some sign-in flows require an external browser.

**Skills** now supports arrow keys in search, Enter to insert and Reset filters to clear search, favorites filtering and category together. The Windows build bundles OpenCode 2.6.6 and keeps Vampcode’s Electron interface.

## Ten animated themes

Choose **Ethereal** in Settings for drifting glass and an upright wordmark above the composer. The nine themes below range from Red Cathedral’s skyline to Afterimage’s moving contours.

<table>
<tr>
<td align="center" width="33%"><img src="vampcode/showcase/red-cathedral.jpg" alt="Red Cathedral" width="100%"><br><strong>Red Cathedral</strong></td>
<td align="center" width="33%"><img src="vampcode/showcase/vampcode-aurora.gif" alt="Polar Veil animated background" width="100%"><br><strong>Polar Veil</strong></td>
<td align="center" width="33%"><img src="vampcode/showcase/vampcode-eclipse.gif" alt="Violet Eclipse animated background" width="100%"><br><strong>Violet Eclipse</strong></td>
</tr>
<tr>
<td align="center" width="33%"><img src="vampcode/showcase/vampcode-rain.gif" alt="Midnight Rain animated background" width="100%"><br><strong>Midnight Rain</strong></td>
<td align="center" width="33%"><img src="vampcode/showcase/vampcode-vesper.gif" alt="Vesper animated background" width="100%"><br><strong>Vesper</strong></td>
<td align="center" width="33%"><img src="vampcode/showcase/vampcode-razor-silk.gif" alt="Razor Silk animated background" width="100%"><br><strong>Razor Silk</strong></td>
</tr>
<tr>
<td align="center" width="33%"><img src="vampcode/showcase/vampcode-molten-edge.gif" alt="Molten Edge animated background" width="100%"><br><strong>Molten Edge</strong></td>
<td align="center" width="33%"><img src="vampcode/showcase/vampcode-obsidian.gif" alt="Obsidian animated background" width="100%"><br><strong>Obsidian</strong></td>
<td align="center" width="33%"><img src="vampcode/showcase/vampcode-afterimage.gif" alt="Afterimage animated background" width="100%"><br><strong>Afterimage</strong></td>
</tr>
</table>

## Working in Vampcode

1. Open a project and start a session. The animated V settles above the composer.
2. Connect a provider and pick a model. Open the effort dial beside the prompt to choose a reasoning level supported by that model. Provider limits and billing still apply.
3. Open **Auto** to edit your project’s AGENTS.md instructions. Save them and enable Auto to include them on the first turn of a new session. Keep credentials out of this text.
4. Enable **Persistent** to ask the model to keep working until it verifies the result or finds a blocker. Tool permissions still apply.
5. Type `/btw` followed by a question to open a separate answer without adding a turn to the main chat.
6. Use the file tree, session history, terminal and change review to inspect work as it happens.

## Skills

On builds with native skill support, the model can load any bundled skill through OpenCode’s skill tool when it applies. Open **Skills**, search by task or category, then select **Use skill in chat** to request a particular skill. Tools such as Graphify and Z-Word require separate installations.

| R10 guide | When to use it |
| --- | --- |
| Karpathy Guidelines | Scope a change, check assumptions and agree on a test. |
| Caveman | Keep replies short while preserving exact values and warnings. |
| Graphify | Navigate an existing local code graph or fall back to source search. |
| Reverse Engineer Anything | Compare behavior across authorized local builds. |
| Crackme | Study control flow in an educational exercise. |
| Z-Word | Compare a local decompiler listing with the original binary. |

### 1,723 native skills

The expanded picker contains **1,723 native skills**, including the six above. Save frequent skills as favorites and filter the picker to your saved collection.

### Workflow shortcuts

Type the shortcut followed by your task. A project command with the same name takes priority.

| Shortcut | What it loads |
| --- | --- |
| `/plan` | Build an implementation plan with testable steps. |
| `/debug` | Reproduce a bug and isolate the first failure. |
| `/review` | Review changes for defects and missing coverage. |
| `/test` | Write a failing test for the next observable behavior. |
| `/handoff` | Capture decisions, verification and next actions for another session. |
| `/verify` | Check the exact build against the requested outcomes. |

Six new engineering skills cover implementation planning, context handoffs, review triage, performance tracing, dialog accessibility, and reversible rollouts.

The engineering collection includes original workflows informed by [Superpowers](https://github.com/obra/superpowers), [Matt Pocock’s skills](https://github.com/mattpocock/skills), [Anthropic’s skills](https://github.com/anthropics/skills) and [Vercel’s agent skills](https://github.com/vercel-labs/agent-skills). Search for systematic debugging, vertical TDD, worktree isolation, verification evidence, requirements interviews, spec slicing, domain modeling, architecture seams, frontend art direction, browser journeys, React waterfalls or component composition.

| Collection | Guides |
| --- | ---: |
| Windows APIs | 207 |
| Kernel drivers | 167 |
| Python | 160 |
| Rust | 130 |
| JavaScript | 90 |
| TypeScript | 80 |
| Software engineering | 38 |
| Binary analysis | 14 |
| [Rust Clippy](https://clippy.rust-lang.org/stable/index.html) lint references | 831 |

See [source notices](vampcode/notices) and [guide attribution](vampcode/safe-skills/ATTRIBUTION.txt). The Clippy references include examples, rationale and a command to check the relevant lint.

## Install and update

Close Vampcode Safe Skills Preview and run the unsigned Windows x64 installer. Windows still lists this release as Vampcode Safe Skills Preview. Verify the R11.2 download with PowerShell.

```powershell
Get-FileHash .\Vampcode-Nocturne-R11.2-vice-x64.exe -Algorithm SHA256
```

Expected SHA-256 for R11.2 is `5240E286DFC06F99C455BA8C20597E08DA8A8E67CCCE0B4B593A25D8ED747355`.

R10 and earlier require a manual upgrade. Starting with the R10.1 source build, Vampcode checks GitHub shortly after startup and every 12 hours for a newer Nocturne release with a Windows installer. **View release** opens GitHub. **Later** dismisses the offer for that launch. The OpenCode engine check runs separately.

## Build from source

For the published R11.2 snapshot, use [the tagged source archive](https://github.com/Hush4me/Vamp-code/archive/refs/tags/nocturne-r11.2.zip). The vampcode branch tracks development.

On Windows x64, install Bun, Node.js with npm, 7-Zip and NSIS. From the repository root, run:

```powershell
node --test vampcode/safe-skills/bundle.test.mjs
.\vampcode\build.ps1
```

The build verifies the upstream desktop and engine archives before packaging. See [the build script](vampcode/build.ps1) for local archive and tool path options.

Vampcode is an independent fork of [OpenCode](https://github.com/anomalyco/opencode). See [LICENSE](LICENSE).


