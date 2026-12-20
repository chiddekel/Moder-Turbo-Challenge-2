"""Build the source archive of the Steam (desktop) edition.

This is the "complete corresponding source" offered in section 17 of the
EULA: the game, the Rust desktop app, asset generators, tests, build and
packaging scripts and the legal notices. Run it for every Steam release and
keep the archive for at least three years:

    python3 tools/release.py      ->  desktop/out/source/ModernTurboChallenge-<version>-source.zip

Only files tracked by git are included, so no local profiles, captures,
credentials or build output can enter the archive. The CEF/Chromium source
is not bundled; legal/OPEN-QUESTIONS.md item 40 says how to keep it.
"""
from hashlib import sha256
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED, ZIP_STORED
import os
import re
import subprocess

ROOT = Path(__file__).resolve().parents[1]
STORED = ('.png', '.webp', '.blend', '.bin', '.car')
# Folders and files of the shipped product and its sources.
INCLUDE = ('src/', 'tests/', 'art/', 'tools/', 'brand/', 'public/', 'desktop/', 'legal/',
           'index.html', 'inspection.html', 'smoke.mjs', 'package.json', 'package-lock.json',
           'README.md', 'TURBO.md', 'LICENSE', 'THREE-LICENSE.txt', '.gitattributes', '.gitignore')


def version():
    text = (ROOT / 'desktop' / 'Cargo.toml').read_text()
    return re.search(r'^version = "([^"]+)"', text, re.M).group(1)


def inputs():
    listed = subprocess.run(['git', 'ls-files', '-z'], cwd=ROOT, check=True, capture_output=True).stdout
    for rel in sorted(p for p in listed.decode().split('\0') if p):
        if not any(rel == i or (i.endswith('/') and rel.startswith(i)) for i in INCLUDE):
            continue
        path = ROOT / rel
        if path.is_symlink() or not path.is_file():
            continue
        assert ROOT in path.resolve().parents
        yield rel, path


def main():
    name = 'ModernTurboChallenge-%s-source' % version()
    out = ROOT / 'desktop' / 'out' / 'source'
    out.mkdir(parents=True, exist_ok=True)
    target = out / (name + '.zip')
    tmp = target.with_suffix('.partial')
    checksums = {}
    with ZipFile(tmp, 'w', compression=ZIP_DEFLATED, compresslevel=6) as archive:
        for rel, path in inputs():
            data = path.read_bytes()
            entry = name + '/' + rel
            checksums[entry] = sha256(data).hexdigest()
            archive.writestr(entry, data, compress_type=ZIP_STORED if path.suffix.lower() in STORED else ZIP_DEFLATED)
        manifest = ''.join(v + '  ' + k[len(name) + 1:] + '\n' for k, v in sorted(checksums.items()))
        archive.writestr(name + '/SHA256SUMS', manifest)
    with ZipFile(tmp, 'r') as archive:
        assert len(archive.namelist()) == len(checksums) + 1
        for entry, digest in checksums.items():
            assert sha256(archive.read(entry)).hexdigest() == digest
        for required in ('desktop/Cargo.lock', 'desktop/app/src/main.rs', 'desktop/steam/build.sh',
                         'src/turbo/game.js', 'LICENSE', 'legal/EULA.md'):
            assert name + '/' + required in checksums, required
    os.replace(tmp, target)
    print(target.relative_to(ROOT), len(checksums), 'verified files,', target.stat().st_size, 'bytes')


if __name__ == '__main__':
    main()
