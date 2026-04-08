param(
  [Parameter(Mandatory = $true)]
  [string]$BackupFile,
  [string]$EnvFile = ".env.production"
)

$ErrorActionPreference = "Stop"

if (!(Test-Path $BackupFile)) {
  throw "Backup file not found: $BackupFile"
}
if (!(Test-Path $EnvFile)) {
  throw "Missing env file: $EnvFile"
}

Write-Host "Restoring DB from $BackupFile"
Get-Content $BackupFile -Encoding Byte | docker compose --env-file $EnvFile exec -T db mongorestore --nsInclude=vaagay.* --archive --gzip

Write-Host "Restore complete."
