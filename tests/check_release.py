"""Check AiRon release identifiers and optionally compare a release ZIP to this checkout."""
from pathlib import Path
from zipfile import ZipFile
import csv
import hashlib
import json
import sys

root = Path(__file__).resolve().parents[1]
runtime = root / 'extension'
manifest = json.loads((runtime / 'manifest.json').read_text())
tag = 'v' + manifest['version']
asset = f'AiRon-{tag}.zip'
local_asset = f'AiRon-{tag}-Extension.zip'
assert manifest.get('version_name') == tag
assert tag in manifest['action']['default_title']
assert all(tag in c['description'] for c in manifest['commands'].values())
for name in ['README.md', 'RELEASE.md', 'PRIVACY.md', 'QA.html', 'docs/index.html',
             'docs/notices.txt', 'extension/THIRD-PARTY-NOTICES.txt',
             'extension/app.js', 'extension/background.js',
             'extension/dashboard.html', 'extension/popup.html',
             'extension/sidepanel.html', 'extension/settings.html']:
    assert tag in (root / name).read_text(encoding='utf-8'), name
for name in ['README.md', 'RELEASE.md', 'docs/index.html']:
    assert asset in (root / name).read_text(encoding='utf-8'), name
site = (root / 'docs/site.js').read_text(encoding='utf-8')
assert f'/releases/download/{tag}/{asset}' in site and f'/releases/tag/{tag}' in site
website = (root / 'docs/index.html').read_text(encoding='utf-8')
published_url = f'https://github.com/Socialmania99/ai-ron/releases/download/{tag}/{asset}'
assert website.count(f'href="{published_url}"') >= 3
assert 'window.aironProject = "Socialmania99/ai-ron";' in (root / 'docs/release.js').read_text(encoding='utf-8')
with (root / 'tests/qa-summary.csv').open(encoding='utf-8', newline='') as stream:
    rows = list(csv.DictReader(stream))
assert [int(r['ID']) for r in rows] == list(range(1, 121))
assert all(r['Release'] == tag for r in rows)
print(f'{tag} matches the manifest, extension UI, website, release links and 120 QA rows.')
if len(sys.argv) == 2:
    path = Path(sys.argv[1])
    assert path.name in (asset, local_asset)
    digest = hashlib.sha256()
    with path.open('rb') as file:
        for chunk in iter(lambda: file.read(1024 * 1024), b''):
            digest.update(chunk)
    for name in ['RELEASE.md', 'QA.html']:
        assert digest.hexdigest() in (root / name).read_text(encoding='utf-8'), name
    with ZipFile(path) as archive:
        files = {p.relative_to(runtime).as_posix() for p in runtime.rglob('*') if p.is_file()}
        assert sorted(archive.namelist()) == sorted(files)
        for name in files:
            assert archive.read(name) == (runtime / name).read_bytes(), name
    print(f'Verified {len(files)} packaged files and the published checksum.')
