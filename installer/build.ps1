$ErrorActionPreference = "Stop"

$srcSkill = "C:\Users\HarrizDevis\.gemini\config\skills\MusicGravity"
$workDir  = "C:\Users\HarrizDevis\.gemini\antigravity\scratch\musicgravity-installer"
$stageDir = Join-Path $workDir "stage"
$zipPath  = Join-Path $workDir "payload.zip"
$outExe   = Join-Path $workDir "MusicGravity-Setup.exe"
$csc      = "C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe"

if (-not (Test-Path $csc)) { throw "csc.exe not found at $csc" }

if (Test-Path $stageDir) { Remove-Item $stageDir -Recurse -Force }
if (Test-Path $zipPath)  { Remove-Item $zipPath -Force }
if (Test-Path $outExe)   { Remove-Item $outExe -Force }

New-Item -ItemType Directory -Path $stageDir | Out-Null
Copy-Item (Join-Path $srcSkill "SKILL.md") $stageDir
Copy-Item (Join-Path $srcSkill "README.md") $stageDir
Copy-Item (Join-Path $srcSkill "README.zh-CN.md") $stageDir
Copy-Item (Join-Path $srcSkill "scripts") (Join-Path $stageDir "scripts") -Recurse

Add-Type -AssemblyName System.IO.Compression.FileSystem
[System.IO.Compression.ZipFile]::CreateFromDirectory(
    $stageDir,
    $zipPath,
    [System.IO.Compression.CompressionLevel]::Optimal,
    $false
)

$csFile = Join-Path $workDir "Installer.cs"
$refDir = "C:\Windows\Microsoft.NET\Framework64\v4.0.30319"
& $csc `
    /nologo `
    /codepage:65001 `
    /target:winexe `
    /optimize+ `
    /out:$outExe `
    /resource:"$zipPath,payload.zip" `
    /reference:"$refDir\System.dll" `
    /reference:"$refDir\System.Drawing.dll" `
    /reference:"$refDir\System.Windows.Forms.dll" `
    /reference:"$refDir\System.IO.Compression.dll" `
    /reference:"$refDir\System.IO.Compression.FileSystem.dll" `
    $csFile

if ($LASTEXITCODE -ne 0) { throw "csc.exe failed with exit code $LASTEXITCODE" }

$sizeKB = [math]::Round((Get-Item $outExe).Length / 1KB, 1)
Write-Host "Built successfully: $outExe ($sizeKB KB)"
