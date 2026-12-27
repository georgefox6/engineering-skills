# Requires WSL with the optional WSL 1 component already enabled.
# This only provisions the dedicated distro. Run npm ci separately.
$ErrorActionPreference = 'Stop'
$target = Join-Path $env:LOCALAPPDATA 'EngineeringSkills\BombadilWSL'
$distros = (wsl.exe --list --quiet | Out-String) -replace '\x00', ''
if ($LASTEXITCODE -ne 0) { throw 'Cannot query WSL' }
if ($distros -notmatch '(?m)^BombadilLab\s*$') {
    if (Test-Path -LiteralPath $target) { throw "Unexpected existing directory at $target" }
    $url = 'https://cdimage.ubuntu.com/ubuntu-base/releases/24.04/release/ubuntu-base-24.04.5-base-amd64.tar.gz'
    $checksum = 'e77b6f10c2590cef872b33ee9f635a0e3fd1f57fb074c0e52b5c7f56147a0c86'
    $archive = New-TemporaryFile
    try {
        curl.exe -fsSL --max-time 180 $url -o $archive.FullName
        if ($LASTEXITCODE -ne 0 -or (Get-FileHash -LiteralPath $archive.FullName -Algorithm SHA256).Hash -ne $checksum) {
            throw 'Could not verify the Ubuntu Base archive'
        }
        New-Item -ItemType Directory -Path $target -Force | Out-Null
        wsl.exe --import BombadilLab $target $archive.FullName --version 1
        if ($LASTEXITCODE -ne 0) { throw 'Failed to import the WSL 1 distribution' }
        wsl.exe -d BombadilLab --exec useradd -m -s /bin/bash auditor
        if ($LASTEXITCODE -ne 0) { throw 'Could not create a non-root account in BombadilLab' }
    } finally {
        Remove-Item -LiteralPath $archive.FullName
    }
}
wsl.exe -d BombadilLab -u auditor --exec id
if ($LASTEXITCODE -ne 0) { throw 'Check the existing BombadilLab distribution and auditor user' }
