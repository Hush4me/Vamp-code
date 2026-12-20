# Connect an OpenCode client to Vampcode

Vampcode bundles OpenCode 2.6.6 and keeps its own Windows app identity. Use
`vampcode-cli.cmd` beside `Vampcode.exe` to invoke the bundled CLI.

Start a dedicated server in PowerShell and leave the terminal open:

```powershell
$vampCli = Join-Path $env:LOCALAPPDATA 'Programs\Vampcode Safe Skills Preview\app\vampcode-cli.cmd'
$env:OPENCODE_PASSWORD = [guid]::NewGuid().ToString('N')
$env:OPENCODE_SERVER_PASSWORD = $env:OPENCODE_PASSWORD
& $vampCli serve --hostname 127.0.0.1 --port 4097
```

In Vampcode, open Settings → Servers and add `http://127.0.0.1:4097`.
Use the username `opencode` and the password stored in
`$env:OPENCODE_SERVER_PASSWORD` in the server terminal. Select the new server
in Vampcode. Configure other local API clients with the same URL and
credentials. The CLI supports `--server` for commands that accept a server URL.

This server is separate from the private engine Vampcode starts on launch.
Clients must select the same shared endpoint to work against the same running
server. Close the server terminal when finished and keep it on loopback.

