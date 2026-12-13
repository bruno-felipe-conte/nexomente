<#
.SYNOPSIS
  Gera o pacote Desktop Windows (NSIS ou diretorio portatil) do NexoMente
  (lendo a versao atual de package.json) e calcula checksums SHA-256 dos artefatos em dist-electron/.

.DESCRIPTION
  Script idempotente de empacotamento para execucao no Windows PowerShell
  na raiz do repositorio (WSL2 nao possui wine para gerar NSIS).

.PARAMETER Mode
  "installer" -> executa `npm run build:win` (instalador NSIS .exe)
  "desktop"   -> executa `npm run build:desktop` (diretorio portatil win-unpacked)

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File .\scripts\build-release-win.ps1
  powershell -ExecutionPolicy Bypass -File .\scripts\build-release-win.ps1 -Mode desktop
#>

[CmdletBinding()]
param(
  [ValidateSet('installer', 'desktop')]
  [string]$Mode = 'installer'
)

$ErrorActionPreference = 'Stop'

$RepoRoot = Resolve-Path (Join-Path $PSScriptRoot '..')
Set-Location $RepoRoot

Write-Host '=== NexoMente - Empacotamento Windows Desktop ===' -ForegroundColor Cyan
Write-Host "Diretorio: $RepoRoot"
Write-Host "Modo selecionado: $Mode"

# 1. Validar Node.js e npm
$nodeCmd = Get-Command node -ErrorAction SilentlyContinue
$npmCmd = Get-Command npm -ErrorAction SilentlyContinue
if (-not $nodeCmd -or -not $npmCmd) {
  throw 'Node.js e npm sao obrigatorios no PATH do Windows para gerar o build Desktop.'
}
Write-Host "Node.js: $(node -v) | npm: $(npm -v)"

# 2. Validar ativos obrigatorios de build
$requiredFiles = @(
  (Join-Path $RepoRoot 'package.json'),
  (Join-Path $RepoRoot 'build\icon.png')
)
foreach ($req in $requiredFiles) {
  if (-not (Test-Path $req)) {
    throw "Arquivo obrigatorio nao encontrado para empacotamento: $req"
  }
}
Write-Host 'Ativos obrigatorios validados (package.json e build\icon.png presentes; modelo GGUF local e opcional/configuravel em runtime).' -ForegroundColor Green

# 3. Validar espaco livre minimo (4 GB) no drive atual
$driveLetter = (Get-Location).Drive.Name
$psDrive = Get-PSDrive -Name $driveLetter
$freeGb = [math]::Round($psDrive.Free / 1GB, 2)
Write-Host "Espaco livre no drive ${driveLetter}: $freeGb GB"
if ($psDrive.Free -lt 4GB) {
  throw "Espaco livre insuficiente no drive ${driveLetter}: ($freeGb GB). Sao necessarios pelo menos 4 GB livres."
}

# 3.5. Garantir bindings nativos Windows (quando node_modules foi instalado via WSL2 Linux)
$winRolldownBinding = Join-Path $RepoRoot 'node_modules\@rolldown\binding-win32-x64-msvc'
if (-not (Test-Path $winRolldownBinding)) {
  Write-Host 'Bindings nativos Windows (@rolldown/binding-win32-x64-msvc) ausentes em node_modules (instalacao anterior feita no WSL2 Linux).' -ForegroundColor Yellow
  Write-Host 'Executando npm ci --legacy-peer-deps no Windows para restaurar dependencias nativas win32...' -ForegroundColor Yellow
  & npm ci --legacy-peer-deps
  if ($LASTEXITCODE -ne 0) {
    throw "Falha ao executar 'npm ci --legacy-peer-deps' no Windows (exit code $LASTEXITCODE)."
  }
}

# 4. Executar empacotamento
$npmScript = if ($Mode -eq 'installer') { 'build:win' } else { 'build:desktop' }
Write-Host "Executando: npm run $npmScript ..." -ForegroundColor Yellow
& npm run $npmScript
if ($LASTEXITCODE -ne 0) {
  throw "Falha ao executar 'npm run $npmScript' (exit code $LASTEXITCODE)."
}

# 5. Validar instalador, inventariar artefatos da versao atual e gerar SHA256SUMS.txt
$distElectron = Join-Path $RepoRoot 'dist-electron'
if (-not (Test-Path $distElectron)) {
  throw "Diretorio dist-electron nao foi gerado em $distElectron."
}

$PkgVersion = (Get-Content (Join-Path $RepoRoot 'package.json') -Raw | ConvertFrom-Json).version

if ($Mode -eq 'installer') {
  $setupName = "NexoMente Setup ${PkgVersion}.exe"
  $setupPath = Join-Path $distElectron $setupName
  if (-not (Test-Path $setupPath)) {
    throw "Instalador esperado nao encontrado: $setupPath"
  }
  $setupLength = (Get-Item $setupPath).Length
  if ($setupLength -le 10MB -or $setupLength -ge 2GB) {
    $setupMb = [math]::Round($setupLength / 1MB, 2)
    throw "Tamanho invalido para $setupName (${setupMb} MB): esperado entre 10 MB e 2 GB (limite NSIS 32-bit / GitHub Releases)."
  }
}

$artifacts = Get-ChildItem -Path $distElectron -File | Where-Object {
  $_.Name -like "*$PkgVersion*" -and
  $_.Name -ne 'SHA256SUMS.txt' -and
  $_.Name -notlike '*.__uninstaller.exe' -and
  $_.Name -notlike 'builder-*.yml'
} | Sort-Object Name

$sumsFile = Join-Path $distElectron 'SHA256SUMS.txt'
$sumLines = @()
Write-Host "`nArtefatos da v${PkgVersion} em dist-electron/:" -ForegroundColor Green
foreach ($item in $artifacts) {
  $hash = (Get-FileHash -Path $item.FullName -Algorithm SHA256).Hash.ToLowerInvariant()
  $sizeMb = [math]::Round($item.Length / 1MB, 2)
  $sumLines += "$hash  $($item.Name)"
  Write-Host ("  - {0} ({1} MB) | SHA256: {2}" -f $item.Name, $sizeMb, $hash)
}

if ($sumLines.Count -gt 0) {
  Set-Content -Path $sumsFile -Value $sumLines -Encoding UTF8
  Write-Host "`nArquivo de checksums gerado: $sumsFile" -ForegroundColor Cyan
} else {
  Write-Host "`nAviso: nenhum arquivo da versao ${PkgVersion} encontrado em dist-electron/ para SHA256SUMS.txt (verifique subdiretorios como win-unpacked/)." -ForegroundColor Yellow
}

Write-Host "`nProximo passo: anexe o instalador (.exe) e SHA256SUMS.txt na GitHub Release v${PkgVersion}:" -ForegroundColor Cyan
Write-Host "https://github.com/bruno-felipe-conte/nexomente/releases/tag/v${PkgVersion}" -ForegroundColor White
