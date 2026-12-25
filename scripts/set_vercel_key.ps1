# Copies AIO_KEY from secrets.h into Vercel as a private variable, then redeploys.
# The key is never printed.
Set-Location "$PSScriptRoot\.."
$text = [IO.File]::ReadAllText("$PWD\esp32-mqtt\src\secrets.h")
$key = [regex]::Match($text, '#define\s+AIO_KEY\s+"([^"]+)"').Groups[1].Value
if (-not $key) { Write-Host "No AIO_KEY in secrets.h"; exit 1 }
vercel env rm AIO_KEY production --yes *> $null
$key | vercel env add AIO_KEY production --sensitive
if ($LASTEXITCODE -ne 0) { Write-Host "Vercel did not accept it."; exit 1 }
vercel redeploy https://bluestar-smart-web-dashboard.vercel.app --target production
if ($LASTEXITCODE -ne 0) { Write-Host "Saved, but the redeploy failed. Tell Claude."; exit 1 }
Write-Host "Done. Phones now only need the PIN."
