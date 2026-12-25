# Copies AIO_KEY from secrets.h into Vercel as a private variable, then redeploys.
# The key is never printed.
# First makes sure the PIN is not 1234, changing it on the ESP32 if needed. Keep the AC on.
param(
  [string]$Api = "https://io.adafruit.com/api/v2",
  [string]$NewPin,       # for testing; normally you are asked
  [switch]$SkipVercel    # for testing
)
Set-Location "$PSScriptRoot\.."
$text = [IO.File]::ReadAllText("$PWD\esp32-mqtt\src\secrets.h")
function Get-Define($name) { [regex]::Match($text, "#define\s+$name\s+`"([^`"]+)`"").Groups[1].Value }
$key = Get-Define 'AIO_KEY'
if (-not $key) { Write-Host "No AIO_KEY in secrets.h"; exit 1 }
$feeds = "$Api/$(Get-Define 'AIO_USERNAME')/feeds"
$headers = @{ 'X-AIO-Key' = $key }

function Get-PinHash($pin) { $h = [uint64]5381; foreach ($c in $pin.ToCharArray()) { $h = ($h * 33 + [int]$c) % 4294967296 }; $h }
function Get-DevicePinHash {
  foreach ($row in (Invoke-RestMethod "$feeds/bluestar-ac-status/data?limit=50" -Headers $headers -TimeoutSec 20)) {
    $hash = ($row.value | ConvertFrom-Json).pinHash
    if ($hash) { return [uint64]$hash }
  }
}
function Read-Pin($prompt) {
  $secure = Read-Host $prompt -AsSecureString
  [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure))
}
function Test-WeakPin($pin) {
  $pin -notmatch '^\d{4}$' -or $pin -match '^(\d)\1{3}$' -or '01234567890'.Contains($pin) -or '09876543210'.Contains($pin)
}

if ((Get-DevicePinHash) -eq (Get-PinHash '1234')) {
  Write-Host "Your PIN is still 1234. Pick a new one first."
  if ($NewPin) { $pin = $NewPin } else {
    $pin = Read-Pin "New 4-digit PIN"
    if ((Read-Pin "Type it again") -ne $pin) { Write-Host "They don't match. Nothing was changed."; exit 1 }
  }
  if (Test-WeakPin $pin) { Write-Host "Use 4 digits that aren't easy to guess. Nothing was changed."; exit 1 }
  $body = @{ value = (@{ pin = '1234'; newPin = $pin } | ConvertTo-Json -Compress) } | ConvertTo-Json -Compress
  $null = Invoke-RestMethod "$feeds/bluestar-ac-set/data" -Method Post -Headers $headers -ContentType 'application/json' -Body $body -TimeoutSec 20
  Write-Host "Waiting for the ESP32 to confirm..."
  $done = $false
  foreach ($i in 1..10) {
    Start-Sleep -Seconds 3
    if ((Get-DevicePinHash) -eq (Get-PinHash $pin)) { $done = $true; break }
  }
  if (-not $done) { Write-Host "The ESP32 didn't confirm. Is the AC on? Phones were not changed."; exit 1 }
  Write-Host "PIN changed."
}
if ($SkipVercel) { Write-Host "(test) stopping before Vercel"; exit 0 }
$key | vercel env add AIO_KEY production --sensitive --force
if ($LASTEXITCODE -ne 0) { Write-Host "Vercel did not accept it."; exit 1 }
vercel redeploy https://bluestar-smart-web-dashboard.vercel.app -e production
if ($LASTEXITCODE -ne 0) { Write-Host "Saved, but the redeploy failed. Tell Claude."; exit 1 }
Write-Host "Done. Phones now only need the PIN."
