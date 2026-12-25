# Reads the new Adafruit IO key from the clipboard, checks it works, and writes it into secrets.h.
# The key is never printed.
param(
  [string]$Secrets = "$PSScriptRoot\..\esp32-mqtt\src\secrets.h",
  [string]$Key = (Get-Clipboard -Raw)
)
$Key = "$Key".Trim()
if ($Key -notmatch '^aio_[A-Za-z0-9]{20,}$') { Write-Host "The clipboard doesn't hold an Adafruit IO key. Copy it and run this again."; exit 1 }
$text = [IO.File]::ReadAllText($Secrets)
$user = [regex]::Match($text, '#define\s+AIO_USERNAME\s+"([^"]+)"').Groups[1].Value
try {
  $null = Invoke-RestMethod -Uri "https://io.adafruit.com/api/v2/$user/feeds" -Headers @{ 'X-AIO-Key' = $Key } -TimeoutSec 20
} catch { Write-Host "Adafruit refused that key, or there is no internet. Nothing was changed."; exit 1 }
$new = [regex]::Replace($text, '(#define\s+AIO_KEY\s+")[^"]*(")', { param($m) $m.Groups[1].Value + $Key + $m.Groups[2].Value })
[IO.File]::WriteAllText($Secrets, $new)
Write-Host "Saved. Now tell Claude to flash the ESP32."
