$ErrorActionPreference = "Stop"

$repo = (Resolve-Path (Join-Path $PSScriptRoot "..\")).Path
$package = "D:\Project\AI知识图谱_V0.9_展厅测试"
$buildRoot = Join-Path $repo ".field-test-build"
$python = Join-Path $repo ".venv\Scripts\python.exe"
$pyinstaller = Join-Path $repo ".venv\Scripts\pyinstaller.exe"

if (-not (Test-Path -LiteralPath $python)) { throw "找不到项目虚拟环境 Python：$python" }
if (-not (Test-Path -LiteralPath $pyinstaller)) { throw "找不到 PyInstaller：$pyinstaller" }

if (Test-Path -LiteralPath $buildRoot) { Remove-Item -LiteralPath $buildRoot -Recurse -Force }
if (Test-Path -LiteralPath $package) { Remove-Item -LiteralPath $package -Recurse -Force }
New-Item -ItemType Directory -Path $buildRoot | Out-Null

$pythonBase = (& $python -c "import sys; print(sys.base_prefix)").Trim()
$condaBin = Join-Path $pythonBase "Library\bin"
$extraBinaries = @(
  "libexpat.dll", "libcrypto-3-x64.dll", "libssl-3-x64.dll",
  "liblzma.dll", "libbz2.dll", "ffi.dll"
) | ForEach-Object {
  $source = Join-Path $condaBin $_
  if (-not (Test-Path -LiteralPath $source)) { throw "找不到运行时 DLL：$source" }
  @("--add-binary", "$source;.")
}

$backendDist = Join-Path $buildRoot "backend-dist"
$backendWork = Join-Path $buildRoot "backend-work"
$backendSpec = Join-Path $buildRoot "backend-spec"
& $pyinstaller --noconfirm --clean --onedir --name "AI知识图谱后端" `
  --distpath $backendDist --workpath $backendWork --specpath $backendSpec `
  @extraBinaries (Join-Path $repo "backend\app.py")

$launcherDist = Join-Path $buildRoot "launcher-dist"
$launcherWork = Join-Path $buildRoot "launcher-work"
$launcherSpec = Join-Path $buildRoot "launcher-spec"
& $pyinstaller --noconfirm --clean --onefile --name "AI知识图谱启动器" `
  --distpath $launcherDist --workpath $launcherWork --specpath $launcherSpec `
  (Join-Path $repo "tools\portable_field_launcher.py")

$web = Join-Path $package "web"
$data = Join-Path $package "data\terminology"
New-Item -ItemType Directory -Path $package, $web, $data | Out-Null
Copy-Item (Join-Path $backendDist "AI知识图谱后端") (Join-Path $package "backend_runtime") -Recurse -Force
Copy-Item (Join-Path $launcherDist "AI知识图谱启动器.exe") $package -Force
Copy-Item (Join-Path $repo "index.html") (Join-Path $web "index.html") -Force
Copy-Item (Join-Path $repo "style.css") (Join-Path $web "style.css") -Force
Copy-Item (Join-Path $repo "app.js") (Join-Path $web "app.js") -Force
Copy-Item (Join-Path $repo "vendor") (Join-Path $web "vendor") -Recurse -Force
Copy-Item (Join-Path $repo "assets") (Join-Path $web "assets") -Recurse -Force
Copy-Item (Join-Path $repo "web\diagnostics.html") (Join-Path $web "diagnostics.html") -Force
Copy-Item (Join-Path $repo "data\terminology\*") $data -Recurse -Force

@"
@echo off
start "" "http://127.0.0.1:5000/diagnostics.html"
"@ | Set-Content (Join-Path $package "查看设备参数.cmd") -Encoding ASCII

@"
AI知识图谱 V0.9 展厅测试包

1. 双击“AI知识图谱启动器.exe”
2. 浏览器会自动打开知识图谱
3. 实机检查时如需查看设备参数，双击“查看设备参数.cmd”
4. 测试结束后关闭启动器控制台窗口
"@ | Set-Content (Join-Path $package "展厅测试说明.txt") -Encoding UTF8

Remove-Item -LiteralPath $buildRoot -Recurse -Force
Write-Host "展厅测试包已生成：$package"
