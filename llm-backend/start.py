"""Bootstrap the downloaded agent without installing packages into system Python."""

import hashlib
import os
from pathlib import Path
import shutil
import subprocess
import sys
import venv


def start():
    if sys.version_info < (3, 11):
        sys.exit("Install Python 3.11 or later and try again.")
    for command, package in [("git", "Git"), ("dot", "Graphviz")]:
        if not shutil.which(command):
            sys.exit(f"Install {package} and make sure {command} is on your PATH.")
    root = Path(__file__).resolve().parent
    requirements = root / "requirements.txt"
    env = root / ".venv"
    python = env / ("Scripts/python.exe" if os.name == "nt" else "bin/python")
    marker = env / ".archlens-deps"
    digest = hashlib.sha256(requirements.read_bytes()).hexdigest()
    if not python.exists():
        print("Creating a local Python environment…", flush=True)
        venv.create(env, with_pip=True)
    if not marker.exists() or marker.read_text() != digest:
        print("Installing ArchLens dependencies…", flush=True)
        subprocess.run([str(python), "-m", "pip", "install", "-r", str(requirements)], check=True)
        marker.write_text(digest)
    os.execv(python, [str(python), str(root / "agent.py"), *sys.argv[1:]])


if __name__ == "__main__":
    start()
