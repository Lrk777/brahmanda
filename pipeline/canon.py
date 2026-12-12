"""Canon: copy whole Sacred Texts from Viśvarūpa, verse by verse, into reading packs.

    python -m pipeline.canon [corpus ...]     # default: every corpus below

For each corpus it walks the chapters (get_verse tells how many verses a chapter
has; a missing chapter means move up a level), fetches every verse through the
cached ingest.call(), and writes data/canon/<corpus>.json:

    {"id", "title", "books": [{"book", "chapters": [{"path", "name", "verses": [[n, dev, iast, en], ...]}]}],
     "translators": [...], "source"}

Only what the server returns is kept: Sanskrit where it is redistributable,
English with its translator. Runs are resumable (the cache), parallel (a small
pool, polite to the server) and idempotent.
"""
from __future__ import annotations

import json
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from .ingest import call

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "data" / "canon"
WORKERS = 6

# corpus -> (title, first chapter of each book). Numeric paths advance on their own.
CORPORA = {
    "bg": ("Bhagavad Gītā", ["1"]),
    "ys": ("Yoga Sūtras of Patañjali", ["1"]),
    "ag": ("Aṣṭāvakra Gītā", ["1"]),
    "dm": ("Devī Māhātmya", ["1"]),
    "ks": ("Kashmir Śaivism: Trika texts", ["ss.1", "sk.1", "ph", "vbt", "bs"]),
    "up": ("The Principal Upaniṣads", ["isha", "kena.1", "katha.1.1", "prashna.1", "mundaka.1.1", "mandukya",
                                       "taittiriya.1.1", "aitareya.1.1", "chandogya.1.1", "brihadaranyaka.1.1",
                                       "shvetashvatara.1", "kaushitaki.1", "maitri.1"]),
    "rv": ("Ṛg Veda", ["1.1"]),
}


def verse(corpus: str, path: str, n: int) -> dict | None:
    d = call("get_verse", {"locus": f"{corpus}:{path}.{n}"})
    return d if d and not d.get("error") else None


def probe(corpus: str, path: str) -> dict | None:
    """The chapter record if `path` is a chapter. Tries a deeper start (x.1, x.1.1) for unknown depths."""
    for p in (path, path + ".1", path + ".1.1"):
        v = verse(corpus, p, 1)
        if v:
            return v["chapter"]
    return None


def walk(corpus: str, start: str):
    """Yield chapter records in order, starting at `start` and advancing numerically."""
    ch = probe(corpus, start)
    while ch:
        yield ch
        parts = ch["path"].split(".")
        nxt = None
        for depth in range(len(parts) - 1, -1, -1):
            if not parts[depth].isdigit():
                break
            cand = parts[:depth] + [str(int(parts[depth]) + 1)] + ["1"] * (len(parts) - depth - 1)
            nxt = probe(corpus, ".".join(cand)) if depth == len(parts) - 1 else (verse(corpus, ".".join(cand), 1) or {}).get("chapter")
            if nxt:
                break
        ch = nxt


def build(corpus: str) -> dict:
    title, starts = CORPORA[corpus]
    chapters = [c for s in starts for c in walk(corpus, s)]
    jobs = [(c["path"], n) for c in chapters for n in range(1, c["verses"] + 1)]
    with ThreadPoolExecutor(WORKERS) as pool:
        got = dict(zip(jobs, pool.map(lambda j: verse(corpus, *j), jobs)))
    books, translators = {}, set()
    for c in chapters:
        rows = []
        for n in range(1, c["verses"] + 1):
            v = got.get((c["path"], n))
            if not v:
                continue
            sa, en = v.get("sanskrit") or {}, v.get("english") or {}
            if en.get("translator"):
                translators.add(en["translator"])
            rows.append([v.get("verse") or str(n), sa.get("devanagari", ""), sa.get("iast", ""), en.get("text", ""), (v.get("speaker") or {}).get("speaker") or ""])
        books.setdefault(c["book"], []).append({"path": c["path"], "name": c.get("name"), "verses": rows})
    pack = {"id": corpus, "title": title, "source": "Viśvarūpa (visvarupa.vercel.app)",
            "translators": sorted(translators),
            "books": [{"book": b, "chapters": chs} for b, chs in books.items()]}
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / f"{corpus}.json").write_text(json.dumps(pack, ensure_ascii=False), encoding="utf-8")
    print(f"  {corpus}: {len(chapters)} chapters, {len(jobs)} verses, translators {sorted(translators)}", flush=True)
    return pack


def main(argv: list[str]) -> int:
    for c in argv or list(CORPORA):
        build(c)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
