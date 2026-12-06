$ErrorActionPreference = "Stop"

$projectRoot = (Get-Location).Path
$sourceRoot = $PSScriptRoot

$files = @(
    @{
        Source = Join-Path $sourceRoot "files\backend\src\app.ts"
        Target = Join-Path $projectRoot "backend\src\app.ts"
        Name = "backend/src/app.ts"
    },
    @{
        Source = Join-Path $sourceRoot "files\frontend\src\components\dashboard\dashboard-app.tsx"
        Target = Join-Path $projectRoot "frontend\src\components\dashboard\dashboard-app.tsx"
        Name = "frontend/src/components/dashboard/dashboard-app.tsx"
    },
    @{
        Source = Join-Path $sourceRoot "files\frontend\src\components\public\registration-form.tsx"
        Target = Join-Path $projectRoot "frontend\src\components\public\registration-form.tsx"
        Name = "frontend/src/components/public/registration-form.tsx"
    }
)

foreach ($file in $files) {
    if (-not (Test-Path -LiteralPath $file.Source)) {
        throw "File sumber paket tidak ditemukan: $($file.Source)"
    }
    if (-not (Test-Path -LiteralPath $file.Target)) {
        throw "File project tidak ditemukan: $($file.Target). Pastikan PowerShell dibuka di folder utama klinik-fenida-repair."
    }
}

$stamp = Get-Date -Format "yyyyMMdd-HHmmss"
$backups = @()

try {
    foreach ($file in $files) {
        $backup = "$($file.Target).backup-$stamp"
        Copy-Item -LiteralPath $file.Target -Destination $backup -Force
        $backups += @{ Target = $file.Target; Backup = $backup; Name = $file.Name }
    }

    foreach ($file in $files) {
        Copy-Item -LiteralPath $file.Source -Destination $file.Target -Force
    }


$dashboard = [System.IO.File]::ReadAllText($files[1].Target)

$backend = [System.IO.File]::ReadAllText($files[0].Target)

$registration = [System.IO.File]::ReadAllText($files[2].Target)


    if ($dashboard -notmatch 'role === "ADMIN" \? "/queues\?range=upcoming"') {
        throw "Dashboard Admin belum meminta antrean hari ini dan tanggal mendatang."
    }
    if ($dashboard -notmatch 'parseQueue\(value: unknown\)' -or $dashboard -notmatch 'Tanggal kunjungan') {
        throw "Pengurutan nomor atau kolom tanggal antrean belum terpasang."
    }
    if ($backend -notmatch 'conditions\.push\("r\.doctor_id = \?"\)' -or $backend -notmatch 'CAST\(SUBSTRING_INDEX\(q\.queue_number') {
        throw "Filter dokter atau pengurutan antrean backend belum terpasang."
    }
    if ($registration -notmatch 'createQueueTicketPdf' -or $registration -notmatch 'Unduh Nomor Antrean \(PDF\)') {
        throw "Fitur unduh tiket PDF belum terpasang pada formulir pendaftaran."
    }

    Write-Host ""
    Write-Host "BERHASIL: perbaikan antrean dan PDF telah dipasang." -ForegroundColor Green
    Write-Host "- Dashboard Admin menampilkan antrean hari ini dan mendatang."
    Write-Host "- Urutan tabel: tanggal, prefix antrean, lalu nomor angka (A-001, A-002, A-010)."
    Write-Host "- Tanggal kunjungan ditampilkan pada tabel antrean Admin."
    Write-Host "- Dokter hanya menerima antrean pasien yang ditujukan kepadanya."
    Write-Host "- Pasien dapat mengunduh tiket antrean sebagai PDF setelah pendaftaran berhasil."
    Write-Host "- Backup file lama dibuat dengan akhiran .backup-$stamp"
}
catch {
    Write-Host "Pemasangan gagal: $($_.Exception.Message)" -ForegroundColor Red
    Write-Host "Memulihkan file dari backup..." -ForegroundColor Yellow
    foreach ($backup in $backups) {
        if (Test-Path -LiteralPath $backup.Backup) {
            Copy-Item -LiteralPath $backup.Backup -Destination $backup.Target -Force
        }
    }
    throw
}
