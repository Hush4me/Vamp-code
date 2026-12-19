<h1 align="center">Vampcode · Nocturne R10</h1>

<p align="center">A Windows coding workspace built on OpenCode. Choose a model, tune its reasoning effort and bring your project instructions into chat.</p>

<p align="center"><a href="https://github.com/Hush4me/Vamp-code/releases/download/nocturne-r10/Vampcode-Nocturne-R10-Grunge-x64.exe"><strong>Download R10 for Windows x64</strong></a> · <a href="https://github.com/Hush4me/Vamp-code/releases/tag/nocturne-r10">Release notes</a> · <a href="#skills">Skills</a> · <a href="#build-from-source">Build</a></p>

## Nine animated themes

Choose a theme in Settings. The original four scenes use moonlight, weather and silhouettes. Five abstract scenes use the cuts in Vampcode’s V to frame the composer. These loops show the scratch-free R10.1 development build with a local test model. R10 includes a distressed overlay.

<table>
<tr>
<td align="center" width="33%"><img src="vampcode/showcase/vampcode.gif" alt="Blood Moon animated background" width="100%"><br><strong>Blood Moon</strong></td>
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
5. Use the file tree, session history, terminal and change review to inspect work as it happens.

## Skills

Open **Skills**, search by task or filter by category, then select **Add to prompt**. You can edit the inserted text before sending it. These are offline instructions. Tools such as Graphify and Z-Word require separate installations.

| R10 guide | When to use it |
| --- | --- |
| Karpathy Guidelines | Scope a change, check assumptions and agree on a test. |
| Caveman | Keep replies short while preserving exact values and warnings. |
| Graphify | Navigate an existing local code graph or fall back to source search. |
| Reverse Engineer Anything | Compare behavior across authorized local builds. |
| Crackme | Study control flow in an educational exercise. |
| Z-Word | Compare a local decompiler listing with the original binary. |

### R10.1 development library

The expanded picker contains **1,717 guides** including the six above. Related references are grouped for the engine so it can load one guide at a time.

The engineering collection includes original workflows informed by [Superpowers](https://github.com/obra/superpowers), [Matt Pocock’s skills](https://github.com/mattpocock/skills), [Anthropic’s skills](https://github.com/anthropics/skills) and [Vercel’s agent skills](https://github.com/vercel-labs/agent-skills). Search for systematic debugging, vertical TDD, worktree isolation, verification evidence, requirements interviews, spec slicing, domain modeling, architecture seams, frontend art direction, browser journeys, React waterfalls or component composition.

| Collection | Guides |
| --- | ---: |
| Windows APIs | 207 |
| Kernel drivers | 167 |
| Python | 160 |
| Rust | 130 |
| JavaScript | 90 |
| TypeScript | 80 |
| Software engineering | 32 |
| Binary analysis | 14 |
| [Rust Clippy](https://clippy.rust-lang.org/stable/index.html) lint references | 831 |

See [source notices](vampcode/notices) and [guide attribution](vampcode/safe-skills/ATTRIBUTION.txt). The Clippy references include examples, rationale and a command to check the relevant lint.

## Install and update

Close Vampcode Safe Skills Preview and run the unsigned Windows x64 installer. The preview has its own installation directory. Verify the R10 download with PowerShell.

```powershell
Get-FileHash .\Vampcode-Nocturne-R10-Grunge-x64.exe -Algorithm SHA256
```

Expected R10 SHA-256 is `aba0d8dcd404261408f1dae7e49f616fdb55fa492cb246ef5655a5d836f2c0d5`.

R10 and earlier require a manual upgrade. Starting with the R10.1 source build, Vampcode checks GitHub shortly after startup and every 12 hours for a newer Nocturne preview with a Windows installer. **View release** opens GitHub. **Later** dismisses the offer for that launch. The OpenCode engine check runs separately.

## Build from source

For the published R10 snapshot, use [the attached R10 source archive](https://github.com/Hush4me/Vamp-code/releases/download/nocturne-r10/Vampcode-Nocturne-R10-Grunge-Source.zip). The vampcode branch tracks development.

On Windows x64, install Bun, Node.js with npm, 7-Zip and NSIS. From the repository root, run:

```powershell
node --test vampcode/safe-skills/bundle.test.mjs
.\vampcode\build.ps1
```

The build verifies the upstream desktop and engine archives before packaging. See [the build script](vampcode/build.ps1) for local archive and tool path options.

Vampcode is an independent fork of [OpenCode](https://github.com/anomalyco/opencode). See [LICENSE](LICENSE).
