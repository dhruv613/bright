# Windows shortcut for scripts/build_unified.mjs (the cross-platform build).
$ErrorActionPreference = "Stop"
node (Join-Path $PSScriptRoot "build_unified.mjs")
if ($LASTEXITCODE -ne 0) { throw "Unified build failed" }
