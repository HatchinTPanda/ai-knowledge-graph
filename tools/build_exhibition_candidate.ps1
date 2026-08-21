$ErrorActionPreference = "Stop"

$repo = (Resolve-Path (Join-Path $PSScriptRoot "..\")).Path
$package = "D:\Project\AI知识图谱_V0.9_展厅候选版"
$buildRoot = Join-Path $repo ".exhibition-candidate-build"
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
  --contents-directory "后端运行库" `
  --distpath $backendDist --workpath $backendWork --specpath $backendSpec `
  @extraBinaries (Join-Path $repo "backend\app.py")
if ($LASTEXITCODE -ne 0) { throw "后端 onedir 构建失败。" }

$launcherDist = Join-Path $buildRoot "launcher-dist"
$launcherWork = Join-Path $buildRoot "launcher-work"
$launcherSpec = Join-Path $buildRoot "launcher-spec"
& $pyinstaller --noconfirm --clean --onedir --name "AI知识图谱启动器" `
  --contents-directory "启动器运行库" `
  --distpath $launcherDist --workpath $launcherWork --specpath $launcherSpec `
  (Join-Path $repo "tools\portable_candidate_launcher.py")
if ($LASTEXITCODE -ne 0) { throw "启动器 onedir 构建失败。" }

$backendBundle = Join-Path $backendDist "AI知识图谱后端"
$launcherBundle = Join-Path $launcherDist "AI知识图谱启动器"
$web = Join-Path $package "web"
$data = Join-Path $package "data\terminology"
$config = Join-Path $package "config"
$logs = Join-Path $package "logs"
New-Item -ItemType Directory -Path $package, $web, $data, $config, $logs | Out-Null

Copy-Item $backendBundle (Join-Path $package "backend_runtime") -Recurse -Force
Copy-Item (Join-Path $launcherBundle "AI知识图谱启动器.exe") $package -Force
Copy-Item (Join-Path $launcherBundle "启动器运行库") (Join-Path $package "启动器运行库") -Recurse -Force
Copy-Item (Join-Path $repo "index.html") (Join-Path $web "index.html") -Force
Copy-Item (Join-Path $repo "style.css") (Join-Path $web "style.css") -Force
Copy-Item (Join-Path $repo "app.js") (Join-Path $web "app.js") -Force
Copy-Item (Join-Path $repo "vendor") (Join-Path $web "vendor") -Recurse -Force
Copy-Item (Join-Path $repo "assets") (Join-Path $web "assets") -Recurse -Force
Copy-Item (Join-Path $repo "data\terminology\*") $data -Recurse -Force

@"
AI知识图谱 V0.9 展厅候选版使用说明

1. 双击“AI知识图谱启动器.exe”。
2. 浏览器打开后，在左侧“API接入”中输入并保存 DeepSeek API Key。
3. 后续启动会自动读取本机配置并显示“API已连接”。
4. 测试结束后关闭启动器窗口。

本包的 web、data 和 config 均为外置资源；替换后重启启动器即可生效。
"@ | Set-Content (Join-Path $package "展厅使用说明.txt") -Encoding UTF8

Remove-Item -LiteralPath $buildRoot -Recurse -Force
Write-Host "展厅候选版已生成：$package"
