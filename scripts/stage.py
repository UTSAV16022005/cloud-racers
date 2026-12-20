"""Build a source-only Lambda package without .git, credentials, local state or tests."""
from pathlib import Path
from shutil import copyfile

ROOT = Path(__file__).resolve().parents[1]
STAGE = ROOT / "infrastructure" / "package"


def stage():
    files = [ROOT / "backend" / name for name in
             ("__init__.py", "api.py", "domain.py", "providers.py", "storage.py", "sessions.py", "index.html")]
    for package in ("optimization", "intelligence"):
        folder = ROOT / package
        if folder.is_dir():
            files.extend(p for p in folder.rglob("*") if p.suffix in (".py", ".json"))
    allowed = {STAGE / f.relative_to(ROOT) for f in files}
    for old in STAGE.rglob("*"):
        if old.is_file() and old not in allowed:
            raise RuntimeError(f"Unexpected file in staging area: {old}. Use a clean checkout.")
    for source in files:
        target = STAGE / source.relative_to(ROOT)
        target.parent.mkdir(parents=True, exist_ok=True)
        copyfile(source, target)


if __name__ == "__main__":
    stage()
