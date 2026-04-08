param(
  [string]$AdminEmail = "admin@example.com",
  [string]$AdminName = "Owner",
  [string]$AdminPassword = "StrongPass123",
  [string]$EnvFile = ".env.production"
)

$ErrorActionPreference = "Stop"

if (!(Test-Path $EnvFile)) {
  throw "Missing env file: $EnvFile"
}
if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
  throw "Docker command not found. Install/start Docker Desktop, then rerun."
}

Write-Host "Starting production stack..."
docker compose --env-file $EnvFile up -d --build

Write-Host "Waiting for API health..."
$maxTries = 30
for ($i = 1; $i -le $maxTries; $i++) {
  try {
    $health = Invoke-RestMethod -Uri "http://localhost:4000/api/health" -Method Get -TimeoutSec 5
    if ($health.ok -eq $true) { break }
  } catch {}
  Start-Sleep -Seconds 2
  if ($i -eq $maxTries) { throw "API health check failed after waiting." }
}

Write-Host "Applying database migrations..."
Write-Host "Syncing MongoDB schema..."
docker compose --env-file $EnvFile exec api npm run prisma:migrate:deploy -w apps/api

Write-Host "Creating admin user..."
docker compose --env-file $EnvFile exec api npm run create-admin -w apps/api -- --email=$AdminEmail --name="$AdminName" --password="$AdminPassword"

Write-Host "Checking readiness..."
$ready = Invoke-RestMethod -Uri "http://localhost:4000/api/ready" -Method Get -TimeoutSec 10
if ($ready.ok -ne $true) { throw "API readiness check failed." }

Write-Host "Go-live bootstrap complete."
Write-Host "Web: http://localhost"
Write-Host "API health: http://localhost:4000/api/health"
