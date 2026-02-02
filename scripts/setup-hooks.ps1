# Setup git hooks for this repository (Windows)
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$HooksDir = Join-Path $ScriptDir "hooks"
$GitHooksDir = Join-Path $ScriptDir "../.git/hooks"

Write-Host "Installing git hooks..."

Get-ChildItem -Path $HooksDir -File | ForEach-Object {
    $hookName = $_.Name
    Copy-Item $_.FullName -Destination (Join-Path $GitHooksDir $hookName) -Force
    Write-Host "  ✓ Installed $hookName"
}

Write-Host "Done!"
