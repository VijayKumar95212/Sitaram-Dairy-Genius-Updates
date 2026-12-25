param(
  [Parameter(Mandatory=$true)][string]$SetupExe,
  [Parameter(Mandatory=$true)][string]$Version,
  [string]$OutputZip = "Sitaram-Dairy-Genius-Update-$Version.zip"
)
$ErrorActionPreference = 'Stop'
if ($Version -notmatch '^\d+\.\d+\.\d+$') { throw 'Version format must be like 2.2.1' }
if (!(Test-Path -LiteralPath $SetupExe -PathType Leaf)) { throw "Setup EXE not found: $SetupExe" }
if ([IO.Path]::GetExtension($SetupExe) -ne '.exe') { throw 'SetupExe must be a Windows .exe installer.' }
$temp = Join-Path $env:TEMP ("SitaramUpdatePackage-" + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $temp | Out-Null
try {
  $installerName = 'Sitaram-Dairy-Genius-Setup.exe'
  Copy-Item -LiteralPath $SetupExe -Destination (Join-Path $temp $installerName)
  $hash = (Get-FileHash -LiteralPath (Join-Path $temp $installerName) -Algorithm SHA256).Hash.ToLowerInvariant()
  $manifest = [ordered]@{
    format = 'sitaram-dairy-update'
    formatVersion = 1
    appId = 'in.sitaramdairy.genius'
    version = $Version
    installer = $installerName
    sha256 = $hash
  }
  $manifest | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $temp 'manifest.json') -Encoding UTF8
  if (Test-Path -LiteralPath $OutputZip) { Remove-Item -LiteralPath $OutputZip -Force }
  Compress-Archive -Path (Join-Path $temp '*') -DestinationPath $OutputZip -CompressionLevel Optimal
  Write-Host "Created update package: $OutputZip" -ForegroundColor Green
} finally {
  Remove-Item -LiteralPath $temp -Recurse -Force -ErrorAction SilentlyContinue
}
