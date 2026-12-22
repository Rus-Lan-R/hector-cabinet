#!/usr/bin/env python3
"""Forced SSH command. Receive a tested Next.js standalone bundle on stdin."""
import fcntl
import os
import re
import shutil
import subprocess
import sys
import tarfile
import tempfile
import time
from pathlib import Path
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parent
RELEASES = ROOT / 'releases'
CURRENT = ROOT / 'current'
REPO = 'https://github.com/Rus-Lan-R/hector-cabinet.git'
SITE = 'https://hector.warnify.org'
SHA = re.compile('[0-9a-f]{40}')


def unpack(target):
    size = 0
    with tarfile.open(fileobj=sys.stdin.buffer, mode='r|gz') as archive:
        for index, member in enumerate(archive):
            size += member.size
            if index > 15000 or size > 150 * 1024 * 1024:
                raise ValueError('Release too large')
            if not (member.isfile() or member.isdir()):
                raise ValueError('Only regular files and directories are allowed')
            archive.extract(member, path=target, filter='data')


def start(revision):
    env = dict(os.environ, APP_USER=f'{os.getuid()}:{os.getgid()}', REVISION=revision)
    subprocess.run(['docker', 'compose', 'up', '-d', '--wait', '--wait-timeout', '75'],
                   cwd=ROOT, env=env, check=True, timeout=150)


def verify(revision):
    pdf = (RELEASES / revision / 'src/server/invoice-demo.pdf').read_bytes()
    headers = {'User-Agent': 'HectorCabinetDeploy/1.0'}
    version = Request(f'{SITE}/revision.txt?check={revision}', headers=headers)
    invoice = Request(f'{SITE}/api/orders/853933/invoice?download=1', headers=headers)
    for _ in range(12):
        try:
            with urlopen(version, timeout=6) as response:
                current = response.read(64).decode().strip()
            with urlopen(invoice, timeout=8) as response:
                if current == revision and response.read(len(pdf) + 1) == pdf:
                    return
        except (OSError, UnicodeError) as error:
            print('Public check:', type(error).__name__, getattr(error, 'code', ''), flush=True)
        time.sleep(3)
    raise RuntimeError('Public revision or invoice check failed')


def publish():
    revision = os.environ.get('SSH_ORIGINAL_COMMAND', '')
    if not SHA.fullmatch(revision):
        raise SystemExit('Expected a full commit ID')
    os.umask(0o077)
    RELEASES.mkdir(exist_ok=True)
    with (ROOT / '.publish.lock').open('a') as lock, tempfile.TemporaryDirectory(dir=ROOT) as tmp:
        fcntl.flock(lock, fcntl.LOCK_EX)
        bundle = Path(tmp) / 'bundle'
        bundle.mkdir()
        unpack(bundle)
        if (bundle / 'public/revision.txt').read_text().strip() != revision:
            raise ValueError('Unexpected bundle revision')
        for path in ['server.js', '.next/BUILD_ID', 'src/server/invoice-demo.pdf']:
            if not (bundle / path).is_file():
                raise ValueError('Missing ' + path)
        head = subprocess.check_output(['git', 'ls-remote', '--exit-code', REPO, 'refs/heads/main'],
                                       text=True, timeout=25).split()[0]
        if head != revision:
            raise SystemExit('Refusing a stale revision')
        dest = RELEASES / revision
        if not dest.exists():
            bundle.rename(dest)
        previous = CURRENT.read_text().strip() if CURRENT.exists() else ''
        try:
            start(revision)
            verify(revision)
        except Exception:
            if previous != revision and (SHA.fullmatch(previous) or previous == 'preview'):
                start(previous)
                print('Restored', previous, flush=True)
            raise
        state = Path(tmp) / 'current'
        state.write_text(revision + '\n')
        state.replace(CURRENT)
        print('Published', revision, flush=True)
        for path in RELEASES.iterdir():
            if SHA.fullmatch(path.name) and path.name not in (revision, previous):
                shutil.rmtree(path)


if __name__ == '__main__':
    publish()
