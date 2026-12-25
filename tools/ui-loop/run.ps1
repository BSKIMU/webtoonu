param([ValidateRange(2,20)][int]$Repeat = 3, [string]$Baseline, [switch]$LocalEditor)
$previous = $env:NODE_PATH
try {
    $modules = "$HOME/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules"
    if (Test-Path $modules) { $env:NODE_PATH = "$modules;$previous" }
    $arguments = @("$PSScriptRoot/run.cjs", $Repeat)
    if ($Baseline) { $arguments += (Resolve-Path -LiteralPath $Baseline -ErrorAction Stop).Path }
    if ($LocalEditor) { $arguments += '--local-editor' }
    & node @arguments
    exit $LASTEXITCODE
} finally {
    $env:NODE_PATH = $previous
}
