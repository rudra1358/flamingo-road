"""Writes offline_files.js: the names and fingerprints of all files that the game needs without internet.

Run it after every change and before every commit, in the folder of the game:

    python tools/make_offline.py

A fingerprint (SHA-256) is a number worked out from the contents of a file. Change one letter, and it is another number.
That is how sw.js finds out which files are new.
"""

import hashlib
from pathlib import Path

GAME = Path(__file__).resolve().parent.parent
KINDS = {'.js', '.css', '.html', '.json', '.webp', '.woff2', '.png'}
NOT_NEEDED = {'sw.js', 'offline_files.js'}  # the browser itself keeps these two
TEXT = {'.js', '.css', '.html', '.json'}


def fingerprint(path):
    data = path.read_bytes()
    if path.suffix in TEXT:
        data = data.replace(b'\r\n', b'\n')  # Windows may end lines in its own way, but GitHub gets the plain one
    return hashlib.sha256(data).hexdigest()[:16]


files = {}
for path in sorted(GAME.rglob('*')):
    name = path.relative_to(GAME).as_posix()
    hidden = any(part.startswith('.') for part in name.split('/'))
    if path.is_file() and path.suffix in KINDS and not hidden and name not in NOT_NEEDED:
        if name != 'flamingo-road.html' and not name.startswith(('screenshots/', 'android/')):  # the page does not use these
            files[name] = fingerprint(path)

lines = ''.join(f"  '{name}': '{mark}',\n" for name, mark in files.items())
text = f'// Written by tools/make_offline.py. Do not change it by hand\nconst FILES = {{\n{lines}}};\n'
(GAME / 'offline_files.js').write_bytes(text.encode())
print(len(files), 'files')
