# 雀神茶馆 · Windows 一键局域网启动脚本
# 使用单端口统一托管（3001）：同时提供已构建的 PWA 网页 + WebSocket 好友联机服务

$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

$port = 3001
if ($env:PORT) { $port = [int]$env:PORT }

# 过滤虚拟网卡，优先匹配真实 WLAN / Wi-Fi / Ethernet / 以太网 IPv4
$candidates = Get-NetIPAddress -AddressFamily IPv4 | Where-Object {
  $_.IPAddress -notlike "169.254.*" -and
  $_.IPAddress -notlike "127.*" -and
  $_.InterfaceAlias -notmatch "VMware|VMnet|Virtual|Loopback|vEthernet|WSL|Bluetooth|本地连接"
}

$ip = ($candidates | Where-Object { $_.InterfaceAlias -match "^(WLAN|Wi-Fi)" } | Select-Object -First 1 -ExpandProperty IPAddress)
if (-not $ip) {
  $ip = ($candidates | Where-Object { $_.InterfaceAlias -match "Ethernet|以太网" } | Select-Object -First 1 -ExpandProperty IPAddress)
}
if (-not $ip) {
  $ip = ($candidates | Select-Object -First 1 -ExpandProperty IPAddress)
}
if (-not $ip) { $ip = "localhost" }

if (-not (Test-Path (Join-Path $PSScriptRoot "dist\index.html"))) {
  Write-Host "未检测到 dist 构建产物，正在自动执行 npm run build ..." -ForegroundColor Yellow
  npm run build
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}

Write-Host ""
Write-Host "===============================================" -ForegroundColor Green
Write-Host "  🀄 雀神茶馆 · 单端口统一服务即将启动" -ForegroundColor Yellow
Write-Host "===============================================" -ForegroundColor Green
Write-Host "  电脑浏览器访问:  http://localhost:${port}" -ForegroundColor Cyan
Write-Host "  iPhone 同一WiFi: http://${ip}:${port}" -ForegroundColor Green
Write-Host "  联机 WS 服务:    ws://${ip}:${port}/ws" -ForegroundColor Gray
Write-Host ""
Write-Host "  iOS 安装小贴士: 用 iPhone Safari 打开上面的地址" -ForegroundColor Yellow
Write-Host "  -> 点底部分享按钮 -> 添加到主屏幕 -> 断网也能玩!" -ForegroundColor Yellow
Write-Host "===============================================" -ForegroundColor Green
Write-Host ""

$env:PORT = "$port"
npm run server
