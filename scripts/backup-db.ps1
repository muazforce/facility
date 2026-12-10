<#
.SYNOPSIS
  Backup harian DB Supabase Facility (FM Data) ke komputer ini (guna Docker Desktop + Supabase CLI).

.DESCRIPTION
  Hasilkan roles.sql, schema.sql dan data.sql melalui `supabase db dump`, mampatkan
  ke facility-<tarikh>.zip, dan simpan N salinan terbaharu. Connection string disimpan
  dienkripsi dengan Windows DPAPI (hanya akaun Windows anda boleh membacanya) di
  %USERPROFILE%\.facility\backup-db.xml, bukan dalam repo.

.EXAMPLE
  # Sekali sahaja: simpan connection string (Session pooler, port 5432)
  powershell -ExecutionPolicy Bypass -File scripts\backup-db.ps1 -SetConnection

.EXAMPLE
  # Jalankan backup
  powershell -ExecutionPolicy Bypass -File scripts\backup-db.ps1

.EXAMPLE
  # Backup + salinan kedua ke cakera luar
  powershell -ExecutionPolicy Bypass -File scripts\backup-db.ps1 -MirrorPath E:\Backups\Facility
#>
param(
  [string]$BackupRoot = (Join-Path $env:USERPROFILE 'Backups\Facility'),
  [int]$Keep = 30,
  [string]$MirrorPath,
  [string]$CliVersion = 'latest',
  [switch]$SetConnection
)

$ErrorActionPreference = 'Stop'
$CredFile = Join-Path $env:USERPROFILE '.facility\backup-db.xml'

# ---------------------------------------------------------------------------
# Simpan connection string (sekali sahaja)
# ---------------------------------------------------------------------------
if ($SetConnection) {
  $dir = Split-Path $CredFile
  if (-not (Test-Path $dir)) { New-Item -ItemType Directory -Force $dir | Out-Null }
  Write-Host 'Tampal connection string Session pooler dari Supabase Dashboard > Connect.'
  Write-Host 'Contoh: postgresql://postgres.<ref>:<PASSWORD>@aws-0-<region>.pooler.supabase.com:5432/postgres'
  $secure = Read-Host -AsSecureString 'Connection string'
  $secure | Export-Clixml -Path $CredFile
  Write-Host "Disimpan (dienkripsi DPAPI) di $CredFile"
  exit 0
}

# ---------------------------------------------------------------------------
# Helper
# ---------------------------------------------------------------------------
$Stamp = Get-Date -Format 'yyyy-MM-dd_HHmm'
$LogDir = Join-Path $BackupRoot 'logs'
New-Item -ItemType Directory -Force $LogDir | Out-Null
$LogFile = Join-Path $LogDir "backup-$Stamp.log"
$script:Secrets = @()

function Hide-Secrets([string]$text) {
  foreach ($s in $script:Secrets) {
    if ($s) { $text = $text.Replace($s, '***') }
  }
  return $text
}

function Write-Log([string]$msg) {
  $line = '{0}  {1}' -f (Get-Date -Format 'HH:mm:ss'), (Hide-Secrets $msg)
  Write-Host $line
  Add-Content -Path $LogFile -Value $line -Encoding UTF8
}

# PowerShell 5.1 menukar stderr program luar kepada ralat; jalankan dengan
# 'Continue' dan semak exit code sendiri.
function Invoke-Native([string]$exe, [string[]]$arguments) {
  $prev = $ErrorActionPreference
  $ErrorActionPreference = 'Continue'
  try {
    $out = & $exe @arguments 2>&1 | ForEach-Object { "$_" } | Out-String
    $code = $LASTEXITCODE
  } finally {
    $ErrorActionPreference = $prev
  }
  return [pscustomobject]@{ Code = $code; Output = $out }
}

function Test-DockerRunning {
  (Invoke-Native 'docker' @('info', '--format', '{{.ServerVersion}}')).Code -eq 0
}

function Start-DockerDesktop {
  $candidates = @()
  $dockerCmd = Get-Command docker -ErrorAction SilentlyContinue
  if ($dockerCmd) {
    # ...\DockerDesktop\resources\bin\docker.exe -> ...\DockerDesktop\Docker Desktop.exe
    $root = Split-Path (Split-Path (Split-Path $dockerCmd.Source))
    $candidates += (Join-Path $root 'Docker Desktop.exe')
  }
  $candidates += (Join-Path $env:ProgramFiles 'Docker\Docker\Docker Desktop.exe')
  $exe = $candidates | Where-Object { Test-Path $_ } | Select-Object -First 1
  if (-not $exe) { throw 'Docker Desktop tidak dijumpai. Pasang atau buka Docker Desktop secara manual.' }
  Write-Log "Docker tidak berjalan; membuka $exe"
  Start-Process -FilePath $exe | Out-Null
  $deadline = (Get-Date).AddMinutes(4)
  while ((Get-Date) -lt $deadline) {
    Start-Sleep -Seconds 5
    if (Test-DockerRunning) { Write-Log 'Docker sedia.'; return }
  }
  throw 'Docker Desktop tidak sedia dalam masa 4 minit.'
}

function Remove-OldBackups([string]$folder) {
  Get-ChildItem -Path $folder -Filter 'facility-*.zip' -ErrorAction SilentlyContinue |
    Sort-Object LastWriteTime -Descending |
    Select-Object -Skip $Keep |
    ForEach-Object { Write-Log "Padam backup lama: $($_.Name)"; Remove-Item $_.FullName -Force }
}

# ---------------------------------------------------------------------------
# Backup
# ---------------------------------------------------------------------------
$WorkDir = Join-Path $BackupRoot "tmp-$Stamp"
$exitCode = 0
try {
  if (-not (Test-Path $CredFile)) {
    throw "Connection string belum disimpan. Jalankan dahulu: scripts\backup-db.ps1 -SetConnection"
  }
  $secure = Import-Clixml -Path $CredFile
  $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
  try { $DbUrl = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr) }
  finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr) }
  $DbUrl = $DbUrl.Trim()
  $script:Secrets += $DbUrl
  if ($DbUrl -match '^postgres(?:ql)?://[^:]+:([^@]+)@') { $script:Secrets += $Matches[1] }

  Write-Log "Mula backup ke $BackupRoot"
  if (-not (Test-DockerRunning)) { Start-DockerDesktop }

  New-Item -ItemType Directory -Force $WorkDir | Out-Null
  # Panggil npx-cli.js terus melalui node (bukan npx.cmd): cmd.exe boleh merosakkan
  # kata laluan yang mengandungi & ^ % dalam connection string.
  $node = (Get-Command node -ErrorAction Stop).Source
  $npxCli = Join-Path (Split-Path $node) 'node_modules\npm\bin\npx-cli.js'
  if (-not (Test-Path $npxCli)) { throw "npx-cli.js tidak dijumpai di $npxCli" }
  $cli = "supabase@$CliVersion"

  $dumps = @(
    @{ File = 'roles.sql';  Extra = @('--role-only') },
    @{ File = 'schema.sql'; Extra = @() },
    @{ File = 'data.sql';   Extra = @('--use-copy', '--data-only') }
  )
  foreach ($d in $dumps) {
    $target = Join-Path $WorkDir $d.File
    Write-Log "Dump $($d.File) ..."
    $cliArgs = @($npxCli, '--yes', $cli, 'db', 'dump', '--db-url', $DbUrl, '-f', $target) + $d.Extra
    $r = Invoke-Native $node $cliArgs
    if ($r.Code -ne 0) { throw "Dump $($d.File) gagal (exit $($r.Code)):`n$($r.Output)" }
    if (-not (Test-Path $target) -or (Get-Item $target).Length -eq 0) {
      throw "Dump $($d.File) kosong."
    }
    Write-Log ("  {0:N0} KB" -f ((Get-Item $target).Length / 1KB))
  }

  # Semakan ringkas: data mesti ada jadual utama.
  if (-not (Select-String -Path (Join-Path $WorkDir 'data.sql') -Pattern '"public"."applications"' -SimpleMatch -Quiet)) {
    throw 'data.sql tidak mengandungi jadual applications; dump mungkin tidak lengkap.'
  }

  $zip = Join-Path $BackupRoot "facility-$Stamp.zip"
  Compress-Archive -Path (Join-Path $WorkDir '*') -DestinationPath $zip -Force
  Write-Log ("Siap: {0} ({1:N0} KB)" -f $zip, ((Get-Item $zip).Length / 1KB))
  Remove-OldBackups $BackupRoot

  if ($MirrorPath) {
    if (Test-Path $MirrorPath) {
      Copy-Item $zip -Destination $MirrorPath -Force
      Write-Log "Salinan kedua: $MirrorPath"
      Remove-OldBackups $MirrorPath
    } else {
      Write-Log "AMARAN: $MirrorPath tiada (cakera luar tidak dipasang?). Salinan kedua dilangkau."
    }
  }
} catch {
  Write-Log "GAGAL: $($_.Exception.Message)"
  Set-Content -Path (Join-Path $BackupRoot 'LAST_BACKUP_FAILED.txt') -Value (Hide-Secrets "$Stamp`n$($_.Exception.Message)") -Encoding UTF8
  $exitCode = 1
} finally {
  if (Test-Path $WorkDir) { Remove-Item $WorkDir -Recurse -Force }
  $DbUrl = $null
}

if ($exitCode -eq 0) {
  $flag = Join-Path $BackupRoot 'LAST_BACKUP_FAILED.txt'
  if (Test-Path $flag) { Remove-Item $flag -Force }
}

# Simpan log 60 hari
Get-ChildItem $LogDir -Filter 'backup-*.log' | Where-Object { $_.LastWriteTime -lt (Get-Date).AddDays(-60) } | Remove-Item -Force
exit $exitCode
