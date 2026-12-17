"""Bundle only the files required by visitors. Never package a working directory."""

from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parent
OUTPUT = ROOT.parent / "llm-frontend" / "public" / "archlens-agent.zip"
FILES = (
    "start.py", "agent.py", "main.py", "requirements.txt", "schema.py", "AGENT.md",
    "service/__init__.py", "service/github_analyzer.py", "service/graph_builder.py",
    "service/llm_client.py", "service/subscription.py",
)


def build(output=OUTPUT):
    with ZipFile(output, "w", ZIP_DEFLATED) as package:
        for name in FILES:
            package.write(ROOT / name, f"archlens-agent/{name}")


if __name__ == "__main__":
    build()
    print(f"Built {OUTPUT}")
