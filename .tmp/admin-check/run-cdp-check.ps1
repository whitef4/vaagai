$ErrorActionPreference = "Stop"

$repoRoot = "C:\Users\91936\Desktop\Vaagay-the-farm-fresh"
$outDir = Join-Path $repoRoot ".tmp\admin-check"
New-Item -ItemType Directory -Force -Path $outDir | Out-Null

& npm.cmd run create-admin -w apps/api -- --email=codex+aligncheck@example.com --name="Codex Align" --password="Admin@12345" | Out-Null

$loginBody = @{ email = "codex+aligncheck@example.com"; password = "Admin@12345" } | ConvertTo-Json
$login = Invoke-RestMethod -Method Post -Uri "http://localhost:4000/api/admin/auth/login" -ContentType "application/json" -Body $loginBody
if (-not $login.token -or -not $login.csrfToken) {
  throw "Admin login did not return token/csrfToken"
}

$edgePath = "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
$userDataDir = Join-Path $outDir "edge-cdp-profile"
New-Item -ItemType Directory -Force -Path $userDataDir | Out-Null

$edge = Start-Process -FilePath $edgePath -ArgumentList @(
  "--headless=new",
  "--disable-gpu",
  "--remote-debugging-port=9223",
  "--user-data-dir=$userDataDir",
  "about:blank"
) -PassThru

try {
  $cdpReady = $false
  for ($i = 0; $i -lt 40; $i++) {
    try {
      $targets = Invoke-RestMethod -Uri "http://127.0.0.1:9223/json/list" -UseBasicParsing
      if ($targets) { $cdpReady = $true; break }
    } catch {}
    Start-Sleep -Milliseconds 250
  }
  if (-not $cdpReady) { throw "CDP endpoint not ready" }

  $pageTarget = ($targets | Where-Object { $_.type -eq "page" } | Select-Object -First 1)
  if (-not $pageTarget) { throw "No CDP page target found" }

  $ws = [System.Net.WebSockets.ClientWebSocket]::new()
  $ws.ConnectAsync([Uri]$pageTarget.webSocketDebuggerUrl, [Threading.CancellationToken]::None).Wait()

  $script:cdpId = 0
  function Send-Cdp {
    param(
      [System.Net.WebSockets.ClientWebSocket]$Socket,
      [string]$Method,
      [hashtable]$Params
    )

    $script:cdpId++
    $id = $script:cdpId
    if (-not $Params) { $Params = @{} }
    $payload = @{ id = $id; method = $Method; params = $Params } | ConvertTo-Json -Compress -Depth 20
    $bytes = [Text.Encoding]::UTF8.GetBytes($payload)
    $seg = [ArraySegment[byte]]::new($bytes)
    $Socket.SendAsync($seg, [System.Net.WebSockets.WebSocketMessageType]::Text, $true, [Threading.CancellationToken]::None).Wait()

    while ($true) {
      $buffer = New-Object byte[] 262144
      $ms = New-Object System.IO.MemoryStream
      do {
        $segment = [ArraySegment[byte]]::new($buffer)
        $result = $Socket.ReceiveAsync($segment, [Threading.CancellationToken]::None).Result
        if ($result.Count -gt 0) {
          $ms.Write($buffer, 0, $result.Count)
        }
      } until ($result.EndOfMessage)

      $jsonText = [Text.Encoding]::UTF8.GetString($ms.ToArray())
      if (-not $jsonText) { continue }

      try {
        $msg = $jsonText | ConvertFrom-Json -Depth 50
      } catch {
        continue
      }

      if ($msg.id -eq $id) {
        if ($msg.error) {
          throw "CDP $Method failed: $($msg.error.message)"
        }
        return $msg
      }
    }
  }

  Send-Cdp -Socket $ws -Method "Page.enable" -Params @{} | Out-Null
  Send-Cdp -Socket $ws -Method "Runtime.enable" -Params @{} | Out-Null
  Send-Cdp -Socket $ws -Method "Page.navigate" -Params @{ url = "http://localhost:5173/admin/dashboard" } | Out-Null
  Start-Sleep -Seconds 2

  $setSessionJs = @"
localStorage.setItem('vaagay_admin_token', '$($login.token)');
localStorage.setItem('vaagay_admin_csrf', '$($login.csrfToken)');
window.location.href = '/admin/dashboard';
"@
  Send-Cdp -Socket $ws -Method "Runtime.evaluate" -Params @{ expression = $setSessionJs } | Out-Null
  Start-Sleep -Seconds 2

  $openProductsTabJs = @"
(() => {
  const btn = Array.from(document.querySelectorAll('button')).find((b) => (b.textContent || '').trim() === 'Products');
  if (btn) btn.click();
})();
"@

  $shots = @(
    @{ name = "products-desktop"; width = 1366; height = 900; mobile = $false },
    @{ name = "products-tablet"; width = 1024; height = 900; mobile = $false },
    @{ name = "products-mobile"; width = 390; height = 844; mobile = $true }
  )

  foreach ($s in $shots) {
    Send-Cdp -Socket $ws -Method "Emulation.setDeviceMetricsOverride" -Params @{
      width = [int]$s.width
      height = [int]$s.height
      deviceScaleFactor = 1
      mobile = [bool]$s.mobile
    } | Out-Null
    Start-Sleep -Milliseconds 700
    Send-Cdp -Socket $ws -Method "Runtime.evaluate" -Params @{ expression = $openProductsTabJs } | Out-Null
    Start-Sleep -Seconds 2
    $shot = Send-Cdp -Socket $ws -Method "Page.captureScreenshot" -Params @{ format = "png"; fromSurface = $true }
    $png = [Convert]::FromBase64String($shot.result.data)
    $path = Join-Path $outDir ("$($s.name).png")
    [IO.File]::WriteAllBytes($path, $png)
  }

  try { Send-Cdp -Socket $ws -Method "Emulation.clearDeviceMetricsOverride" -Params @{} | Out-Null } catch {}
  $ws.Dispose()

  Get-ChildItem $outDir -Filter "products-*.png" | Select-Object Name,Length
}
finally {
  if ($edge -and -not $edge.HasExited) {
    Stop-Process -Id $edge.Id -Force
  }

  & npm.cmd exec -w apps/api tsx -- -e "import 'dotenv/config'; import { PrismaClient } from '@prisma/client'; (async()=>{ const prisma = new PrismaClient(); await prisma.adminUser.deleteMany({ where: { email: 'codex+aligncheck@example.com' } }); await prisma.`$disconnect(); console.log('TEMP_ALIGN_ADMIN_REMOVED'); })();" | Out-Null
}
