param(
  [Parameter(Mandatory=$true)][string]$SetupExe,
  [Parameter(Mandatory=$true)][string]$Version,
  [string]$OutputZip = "Sitaram-Dairy-Genius-Update-$Version.zip"
)
$ErrorActionPreference = 'Stop'
if ($Version -notmatch '^\d+\.\d+\.\d+$') { throw 'Version format must be like 2.2.3' }
if (!(Test-Path -LiteralPath $SetupExe -PathType Leaf)) { throw "Setup EXE not found: $SetupExe" }
if ([IO.Path]::GetExtension($SetupExe) -ne '.exe') { throw 'SetupExe must be a Windows .exe installer.' }

$temp = Join-Path $env:TEMP ("SitaramUpdatePackage-" + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $temp | Out-Null
try {
  $installerName = 'Sitaram-Dairy-Genius-Setup.exe'
  $installerPath = Join-Path $temp $installerName
  Copy-Item -LiteralPath $SetupExe -Destination $installerPath
  $hash = (Get-FileHash -LiteralPath $installerPath -Algorithm SHA256).Hash.ToLowerInvariant()
  $manifest = [ordered]@{
    format = 'sitaram-dairy-update'
    formatVersion = 1
    appId = 'in.sitaramdairy.genius'
    version = $Version
    installer = $installerName
    sha256 = $hash
  }
  $manifestJson = $manifest | ConvertTo-Json -Depth 5
  # BOM-less UTF-8 is required because the installed Electron app parses this with JSON.parse().
  [IO.File]::WriteAllText((Join-Path $temp 'manifest.json'), $manifestJson, [Text.UTF8Encoding]::new($false))

  $outputFull = [IO.Path]::GetFullPath($OutputZip)
  if (Test-Path -LiteralPath $outputFull) { Remove-Item -LiteralPath $outputFull -Force }
  Compress-Archive -Path (Join-Path $temp '*') -DestinationPath $outputFull -CompressionLevel Optimal
  Write-Host "Created update package: $outputFull" -ForegroundColor Green
} finally {
  Remove-Item -LiteralPath $temp -Recurse -Force -ErrorAction SilentlyContinue
}
