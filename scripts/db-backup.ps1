param(
  [string]$OutputDir = ".\backups",
  [string]$EnvFile = ".env.production"
)

$ErrorActionPreference = "Stop"

if (!(Test-Path $OutputDir)) {
  New-Item -Path $OutputDir -ItemType Directory | Out-Null
}

if (!(Test-Path $EnvFile)) {
  throw "Missing env file: $EnvFile"
}

$timestamp = Get-Date -Format "yyyyMMdd-HHmmss"
$backupFile = Join-Path $OutputDir "vaagay-$timestamp.archive.gz"

Write-Host "Creating DB backup: $backupFile"
docker compose --env-file $EnvFile exec -T db mongodump --db vaagay --archive --gzip > $backupFile

Write-Host "Backup complete: $backupFile"
