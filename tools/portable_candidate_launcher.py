"""Launch the external-resource V0.9 exhibition candidate package."""

from __future__ import annotations

import os
import subprocess
import sys
import time
import urllib.error
import urllib.request
import webbrowser
from pathlib import Path


PORT = 5000
HEALTH_URL = f"http://127.0.0.1:{PORT}/api/health"
HOME_URL = f"http://127.0.0.1:{PORT}/"


def package_root() -> Path:
    if getattr(sys, "frozen", False):
        return Path(sys.executable).resolve().parent
    return Path(__file__).resolve().parents[1]


def service_is_ready() -> bool:
    try:
        with urllib.request.urlopen(HEALTH_URL, timeout=0.6) as response:
            return response.status == 200
    except (OSError, urllib.error.URLError):
        return False


def wait_for_service(process: subprocess.Popen[bytes], timeout: float = 20.0) -> bool:
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        if process.poll() is not None:
            return False
        if service_is_ready():
            return True
        time.sleep(0.25)
    return False


def stop_backend(process: subprocess.Popen[bytes]) -> None:
    if process.poll() is None:
        process.terminate()
        try:
            process.wait(timeout=5)
        except subprocess.TimeoutExpired:
            process.kill()


def main() -> int:
    root = package_root()
    backend = root / "backend_runtime" / "AI知识图谱后端.exe"
    if not backend.is_file():
        print(f"找不到后端程序：{backend}")
        return 2
    if service_is_ready():
        print(f"端口 {PORT} 已被其他服务占用，请先关闭后再启动。")
        return 3

    print("正在启动 AI知识图谱本地服务……")
    runtime_env = os.environ.copy()
    runtime_env["AI_KG_RUNTIME_ROOT"] = str(root)
    runtime_env["AI_KG_CONFIG_ROOT"] = str(root / "config")
    process = subprocess.Popen([str(backend)], cwd=root, env=runtime_env)
    try:
        if not wait_for_service(process):
            print("后端服务未能在规定时间内启动，请检查后端运行库。")
            return 4
        print(f"服务已启动：{HOME_URL}")
        print("浏览器即将打开；测试结束后请关闭本窗口。")
        webbrowser.open(HOME_URL, new=2)
        return process.wait()
    except KeyboardInterrupt:
        print("正在停止服务……")
        return 0
    finally:
        stop_backend(process)


if __name__ == "__main__":
    raise SystemExit(main())
