"""Writes art-sums.json: a fingerprint of every picture the game keeps on the phone (sw.js). Run it after any change in art/ (tests/art.py checks it).

A new version of the game reads this list and fetches only the pictures whose fingerprint changed.
"""
import hashlib, json, re
from pathlib import Path

ROOT = Path(__file__).parent.parent


def sums():
    names = re.findall(r"'\./((?:art|fonts)/[^']+)'", (ROOT / 'sw.js').read_text('utf-8'))
    return {n: hashlib.sha256((ROOT / n).read_bytes()).hexdigest()[:16] for n in sorted(set(names))}


if __name__ == '__main__':
    (ROOT / 'art-sums.json').write_bytes((json.dumps(sums(), indent=0) + '\n').encode())
