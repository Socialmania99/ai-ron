"""Create a Chrome-loadable runtime archive without developer or website files."""
from pathlib import Path
import hashlib
import json
from zipfile import ZipFile, ZIP_DEFLATED

from restore_assets import check_assets
check_assets()

root = Path(__file__).resolve().parents[1]
runtime = root / 'extension'
manifest = json.loads((runtime / 'manifest.json').read_text())
assert manifest['manifest_version'] == 3
assert not manifest.get('host_permissions')
index = json.loads((runtime / 'models/chunks.json').read_text())
for parts in index.values():
    for part in parts:
        assert (runtime / 'models' / part).is_file(), part
out = root / ('AiRon-v' + manifest['version'] + '-Extension.zip')
with ZipFile(out, 'w', ZIP_DEFLATED, compresslevel=5) as archive:
    for f in sorted(runtime.rglob('*')):
        if f.is_file() and not f.name.startswith('.'):
            archive.write(f, f.relative_to(runtime))
with ZipFile(out) as archive:
    assert archive.testzip() is None
digest = hashlib.sha256()
with out.open('rb') as stream:
    for chunk in iter(lambda: stream.read(1048576), b''):
        digest.update(chunk)
print(out.name, digest.hexdigest())
