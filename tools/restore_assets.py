"""Restore the model and vendor trees from the verified AiRon v1.0.0 ZIP offline."""
import argparse
import hashlib
import json
import shutil
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile

HERE = Path(__file__).resolve().parent
RUNTIME = HERE.parent / 'extension'
EXPECTED = '703a15463c4beb9dc88bd3d28f565bdc75bf740f40024e88f56a1dfdfa04b4b8'
ASSETS = json.loads((HERE / 'assets.json').read_text(encoding='utf-8'))


def sha256(path):
    digest = hashlib.sha256()
    with path.open('rb') as source:
        for block in iter(lambda: source.read(1024 * 1024), b''):
            digest.update(block)
    return digest.hexdigest()


def destination(name):
    parts = name.split('/')
    if parts[0] not in ('models', 'vendor') or any(
        p in ('', '.', '..') or '\\' in p or ':' in p for p in parts
    ):
        raise SystemExit(f'Invalid asset path {name!r}')
    target = RUNTIME
    if target.is_symlink():
        raise SystemExit('Expected an ordinary extension folder.')
    for part in parts:
        target = target / part
        if target.is_symlink() or not target.resolve().is_relative_to(RUNTIME.resolve()):
            raise SystemExit(f'Unsafe destination for {name}')
    return target


def missing_assets():
    missing = []
    for name, expected in ASSETS.items():
        path = destination(name)
        if not path.exists():
            missing.append(name)
        elif not path.is_file() or sha256(path) != expected:
            raise SystemExit(f'Existing file differs from v1.0.0. No overwrite attempted for {name}.')
    return missing


def check_assets():
    missing = missing_assets()
    if missing:
        raise SystemExit(f'Missing {len(missing)} files. Run python tools/restore_assets.py '
                         'PATH/TO/AiRon-v1.0.0-Extension.zip before building.')
    print(f'All {len(ASSETS)} local model and vendor files verified.')


def restore(archive):
    if not archive.is_file() or sha256(archive) != EXPECTED:
        raise SystemExit('Select the original, intact AiRon v1.0.0 extension release ZIP. No files changed.')
    missing = missing_assets()
    if not missing:
        print('All local assets are already present and verified.')
        return
    with TemporaryDirectory(dir=HERE.parent) as tmp, ZipFile(archive) as source:
        for name in missing:
            stage = Path(tmp) / name
            stage.parent.mkdir(parents=True, exist_ok=True)
            with source.open(name) as inp, stage.open('xb') as out:
                shutil.copyfileobj(inp, out, 1024 * 1024)
            if sha256(stage) != ASSETS[name]:
                raise SystemExit(f'Asset digest mismatch for {name}')
        for name in missing:
            target = destination(name)
            target.parent.mkdir(parents=True, exist_ok=True)
            with (Path(tmp) / name).open('rb') as inp, target.open('xb') as out:
                shutil.copyfileobj(inp, out, 1024 * 1024)
    check_assets()
    print(f'Restored {len(missing)} files. Open the extension folder in Chrome using Load unpacked.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('archive', type=Path, nargs='?', help='Original, unmodified release ZIP')
    parser.add_argument('--check', action='store_true', help='Check assets without changing anything')
    options = parser.parse_args()
    if options.check and options.archive is not None:
        parser.error('Use the archive path or --check separately.')
    if options.check:
        check_assets()
    elif options.archive:
        restore(options.archive)
    else:
        parser.error('Provide the original extension ZIP path or --check.')
