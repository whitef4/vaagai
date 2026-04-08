param(
  [string]$EnvFile = ".env.production"
)

$ErrorActionPreference = "Stop"

if (!(Test-Path $EnvFile)) {
  throw "Missing env file: $EnvFile"
}

$lines = Get-Content $EnvFile

function Update-Or-Insert($key, $value) {
  $updated = $false
  for ($i = 0; $i -lt $lines.Count; $i++) {
    if ($lines[$i] -match "^$key=") {
      $lines[$i] = "$key=$value"
      $updated = $true
      break
    }
  }
  if (-not $updated) {
    $script:lines += "$key=$value"
  }
}

function New-Secret([int]$bytes = 48) {
  return [Convert]::ToBase64String((1..$bytes | ForEach-Object { Get-Random -Minimum 0 -Maximum 256 }))
}

if (-not ($lines | Where-Object { $_ -match "^JWT_ADMIN_SECRET=" -and $_ -notmatch "replace_" })) {
  Update-Or-Insert "JWT_ADMIN_SECRET" (New-Secret)
  Write-Host "Generated JWT_ADMIN_SECRET"
}
if (-not ($lines | Where-Object { $_ -match "^JWT_USER_SECRET=" -and $_ -notmatch "replace_" })) {
  Update-Or-Insert "JWT_USER_SECRET" (New-Secret)
  Write-Host "Generated JWT_USER_SECRET"
}

Set-Content -Path $EnvFile -Value $lines

$unresolvedPatterns = @(
  "replace_me",
  "rzp_live_xxxxx",
  "api.example.com",
  "91XXXXXXXXXX",
  "Your Full Business Address",
  "33ABCDE1234F1Z5",
  "\+91XXXXXXXXXX",
  "support@vaagay.com"
)

Write-Host "Remaining placeholders:"
$hasUnresolved = $false
foreach ($line in (Get-Content $EnvFile)) {
  foreach ($pattern in $unresolvedPatterns) {
    if ($line -match $pattern) {
      Write-Host " - $line"
      $hasUnresolved = $true
      break
    }
  }
}

if (-not $hasUnresolved) {
  Write-Host " - none"
}
