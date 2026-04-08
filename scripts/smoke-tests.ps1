param(
  [string]$BaseApi = "http://localhost:4000",
  [string]$BaseWeb = "http://localhost:5173",
  [string]$AdminEmail = "",
  [string]$AdminPassword = "",
  [string]$Pincode = "641001"
)

$ErrorActionPreference = "Stop"

function Assert-Ok($condition, $message) {
  if (-not $condition) {
    throw $message
  }
}

Write-Host "Running smoke tests..."

$health = Invoke-RestMethod -Uri "$BaseApi/api/health" -Method Get -TimeoutSec 10
Assert-Ok ($health.ok -eq $true) "Health endpoint failed"

$ready = Invoke-RestMethod -Uri "$BaseApi/api/ready" -Method Get -TimeoutSec 10
Assert-Ok ($ready.ok -eq $true) "Readiness endpoint failed"

$productsResponse = Invoke-RestMethod -Uri "$BaseApi/api/products" -Method Get -TimeoutSec 10
Assert-Ok ($productsResponse.products.Count -ge 0) "Products endpoint failed"

$productsFilteredResponse = Invoke-RestMethod -Uri "$BaseApi/api/products?sort=rating_desc&inStock=true" -Method Get -TimeoutSec 10
Assert-Ok ($productsFilteredResponse.products.Count -ge 0) "Filtered products endpoint failed"

$deliveryOptions = Invoke-RestMethod -Uri "$BaseApi/api/orders/delivery-options?pincode=$Pincode" -Method Get -TimeoutSec 10
Assert-Ok ($deliveryOptions.availableDates.Count -gt 0) "Delivery options endpoint returned no dates"

$webRequest = [System.Net.HttpWebRequest]::Create($BaseWeb)
$webRequest.Method = "GET"
$webRequest.Timeout = 10000
$webResponse = $webRequest.GetResponse()
$webStatusCode = [int]$webResponse.StatusCode
$webResponse.Close()
Assert-Ok ($webStatusCode -eq 200) "Web homepage failed"

if ($AdminEmail -and $AdminPassword) {
  Write-Host "Checking admin endpoints..."
  $adminLoginBody = @{ email = $AdminEmail; password = $AdminPassword } | ConvertTo-Json
  $adminLoginResponse = Invoke-RestMethod `
    -Uri "$BaseApi/api/admin/auth/login" `
    -Method Post `
    -Headers @{ "Content-Type" = "application/json" } `
    -Body $adminLoginBody `
    -TimeoutSec 10

  if ($adminLoginResponse.requiresTwoFactor -eq $true) {
    Write-Warning "Admin account has 2FA enabled. Skipping authenticated admin smoke checks."
  } else {
    Assert-Ok ([bool]$adminLoginResponse.token) "Admin login did not return token"
    $adminAuthHeaders = @{ Authorization = "Bearer $($adminLoginResponse.token)" }

    $adminStats = Invoke-RestMethod -Uri "$BaseApi/api/admin/stats" -Method Get -Headers $adminAuthHeaders -TimeoutSec 10
    Assert-Ok ($adminStats.stats.orders -ge 0) "Admin stats endpoint failed"

    $adminAnalytics = Invoke-RestMethod -Uri "$BaseApi/api/admin/analytics" -Method Get -Headers $adminAuthHeaders -TimeoutSec 10
    Assert-Ok ($adminAnalytics.analytics.revenuePaise -ge 0) "Admin analytics endpoint failed"
  }
} else {
  Write-Host "AdminEmail/AdminPassword not provided. Skipping authenticated admin checks."
}

Write-Host "Smoke tests passed."
