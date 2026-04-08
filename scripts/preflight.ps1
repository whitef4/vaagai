param(
  [string]$EnvFile = ".env.production"
)

$ErrorActionPreference = "Stop"

function Check-Command($name) {
  return [bool](Get-Command $name -ErrorAction SilentlyContinue)
}

function Fail($message) {
  Write-Host "FAILED: $message" -ForegroundColor Red
}

function Pass($message) {
  Write-Host "OK: $message" -ForegroundColor Green
}

if (!(Test-Path $EnvFile)) {
  throw "Missing env file: $EnvFile"
}

Write-Host "Running preflight checks using $EnvFile"

if (Check-Command "node") { Pass "node available" } else { Fail "node missing" }
if (Check-Command "npm") { Pass "npm available" } else { Fail "npm missing" }
if (Check-Command "docker") { Pass "docker available" } else { Fail "docker missing (required for compose deployment)" }

$content = Get-Content $EnvFile
$placeholders = @(
  "replace_me",
  "rzp_live_xxxxx",
  "api.example.com",
  "91XXXXXXXXXX",
  "Your Full Business Address",
  "33ABCDE1234F1Z5",
  "+91XXXXXXXXXX",
  "support@vaagay.com"
)

$foundPlaceholder = $false
foreach ($line in $content) {
  foreach ($token in $placeholders) {
    if ($line -match [Regex]::Escape($token)) {
      Fail "placeholder detected in env: $line"
      $foundPlaceholder = $true
      break
    }
  }
}

if (-not $foundPlaceholder) {
  Pass "no obvious placeholder values detected in env file"
}

Write-Host "Preflight complete."
