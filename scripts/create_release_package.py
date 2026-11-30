from pathlib import Path
import hashlib
import zipfile

root = Path(__file__).resolve().parent.parent
dist = root / "dist"
plugin = dist / "MIX AURA.vst3"
archive = dist / "MIX AURA.zip"

if not plugin.is_dir():
    raise SystemExit("Missing dist/MIX AURA.vst3")
dlls = [p for p in plugin.rglob("*") if p.is_file() and p.suffix.lower() in (".dll", ".vst3")]
if not dlls:
    raise SystemExit("VST3 package contains no module binary")

if archive.exists():
    archive.unlink()
with zipfile.ZipFile(archive, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
    for path in sorted(plugin.rglob("*")):
        if path.is_file():
            z.write(path, "MIX AURA.vst3/" + path.relative_to(plugin).as_posix())

with zipfile.ZipFile(archive) as z:
    if z.testzip() is not None:
        raise SystemExit("ZIP CRC validation failed")
print("Validated archive:", archive)
print("Plugin files:", sum(1 for p in plugin.rglob("*") if p.is_file()))
print("ZIP SHA-256:", hashlib.sha256(archive.read_bytes()).hexdigest())
