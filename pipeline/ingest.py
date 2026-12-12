"""Ingest: pull Viśvarūpa's verse-cited data into a local snapshot.

    python -m pipeline.ingest            # refresh data/visvarupa/snapshot.json

Viśvarūpa (visvarupa.vercel.app) exposes its compiled graph of nine Sacred
Texts over MCP (JSON-RPC on /api/mcp). It has no bulk export, so this step
walks it figure by figure:

  1. resolve   search_canon(name)      -> the cross-text hub (or entity) for each figure
  2. expand    get_entity_network(hub) -> per-text appearances, anchor verse, verse-cited ties
  3. library   get_verse(locus)        -> full verse records for the curated reading shelf

Every response is cached under data/visvarupa/cache/ (keyed by request), so a
rerun only asks for what is missing and the build never touches the network.
Only Sanskrit the server marks redistributable is kept (it omits the rest).
"""
from __future__ import annotations

import hashlib
import json
import re
import ssl
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

from . import extract, transform

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "data" / "visvarupa"
CACHE = OUT / "cache"
ENDPOINT = "https://visvarupa.vercel.app/api/mcp"
PACE_S = 0.3  # pause between uncached calls

# Reading shelf: whole short passages, verse by verse.
LIBRARY = {
    "bg": [("11", 55)],                      # Gītā 11, the Viśvarūpa vision
    "ys": [("1", 51)],                       # Yoga Sūtras, Samādhi Pāda
    "ks": [("ss.1", 22)],                    # Śiva Sūtras, first awakening
    "ag": [("1", 20)],                       # Aṣṭāvakra Gītā 1
    "up": [("isha", 18)],                    # Īśa Upaniṣad
    "rv": [("10.129", 7)],                   # Nāsadīya Sūkta
    "dm": [("1", 20)],                       # Devī Māhātmya 1 (opening)
}
CONCEPTS = ["Brahman", "Ātman", "Māyā", "Śakti", "Dharma", "Yoga", "Puruṣa"]

try:
    import certifi
    _CTX = ssl.create_default_context(cafile=certifi.where())
except ImportError:  # pragma: no cover
    _CTX = ssl.create_default_context()


def call(tool: str, args: dict) -> dict | None:
    """One tool call, cached. Returns structured content, or None on a tool error."""
    key = hashlib.sha256(json.dumps([tool, args], sort_keys=True).encode()).hexdigest()[:20]
    path = CACHE / f"{key}.json"
    if path.exists():
        return json.loads(path.read_text(encoding="utf-8"))
    body = json.dumps({"jsonrpc": "2.0", "id": 1, "method": "tools/call",
                       "params": {"name": tool, "arguments": args}}).encode()
    req = urllib.request.Request(ENDPOINT, data=body, headers={
        "content-type": "application/json", "accept": "application/json, text/event-stream",
        "user-agent": "brahmanda-ingest/1.0"})
    for attempt in range(5):
        try:
            with urllib.request.urlopen(req, timeout=40, context=_CTX) as r:
                raw = r.read().decode()
            break
        except urllib.error.HTTPError as e:
            if e.code in (429, 500, 502, 503, 504) and attempt < 4:
                time.sleep(2 ** attempt * 2)
                continue
            raise
    time.sleep(PACE_S)
    if raw.startswith("event:") or "\ndata:" in raw:  # streamed response
        raw = next(l[5:] for l in raw.splitlines() if l.startswith("data:"))
    res = json.loads(raw).get("result", {})
    data = None if res.get("isError") else (res.get("structuredContent") or json.loads(res["content"][0]["text"]))
    CACHE.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")
    return data


def stem(label: str) -> str:
    """Spelling-tolerant key: Aśvatthāman ~ Aśvatthāmā, Śaṃtanu ~ Śantanu, Vālin ~ Vāli."""
    out = []
    for w in transform.words(label).split():
        w = re.sub(r"m(?=[tdkgcjpb])", "n", w).replace("sh", "s")
        out.append(re.sub(r"(an|in|at|[nmh])$", "", w).rstrip("aiu") or w)
    return " ".join(out)


def resolve(fig) -> dict | None:
    """Best Viśvarūpa match for one of our figures: a hub if one shares the name, else an entity.
    Exact name first; then a spelling-tolerant pass over searches by name and by id."""
    def pick(results, same):
        hits = [r for r in results if same(r.get("label", "")) and r.get("kind") in (None, "person", "group")]
        for kind in ("hub", "entity"):
            typed = [r for r in hits if r["type"] == kind]
            if typed:
                return max(typed, key=lambda r: r.get("score", 0))
        return None
    by_name = (call("search_canon", {"query": fig.name, "limit": 8}) or {}).get("results", [])
    exact = pick(by_name, lambda l: transform.words(l) == transform.words(fig.name))
    if exact:
        return exact
    by_id = (call("search_canon", {"query": fig.id.split("_")[0], "limit": 8}) or {}).get("results", [])
    return pick(by_name + by_id, lambda l: stem(l) == stem(fig.name))


def main() -> int:
    src = extract.load(ROOT / "data" / "raw")
    figures, misses = {}, []
    overrides = {k: v for k, v in json.loads((ROOT / "data" / "raw" / "xref_overrides.json").read_text(encoding="utf-8")).items() if not k.startswith("_")}
    for i, f in enumerate(src.figures, 1):
        if f.category.value in ("brahman", "grantha"):
            continue
        if f.id in overrides:
            m = overrides[f.id] and {"type": "hub" if overrides[f.id].startswith("canon:") else "entity", "id": overrides[f.id], "label": f.name}
        else:
            m = resolve(f)
        if not m:
            misses.append(f.id)
            continue
        net = call("get_entity_network", {"entity_id": m["id"], "limit": 12})
        figures[f.id] = {"match": {k: m.get(k) for k in ("type", "id", "label", "texts", "text", "url")}, "network": net}
        if i % 25 == 0:
            print(f"  resolved {i}/{len(src.figures)}")
    concepts = {c: call("compare_concept", {"concept": c}) for c in CONCEPTS}
    library = {}
    for corpus, passages in LIBRARY.items():
        for path, n in passages:
            library[f"{corpus}:{path}"] = [call("get_verse", {"locus": f"{corpus}:{path}.{v}"}) for v in range(1, n + 1)]
    OUT.mkdir(parents=True, exist_ok=True)
    # review list: every mapping a person should be able to audit
    rows = ["our_id\tour_name\tvisvarupa_id\tvisvarupa_label\ttype"] + [
        f"{fid}\t{next(x.name for x in src.figures if x.id == fid)}\t{v['match']['id']}\t{v['match']['label']}\t{v['match']['type']}" for fid, v in figures.items()]
    (OUT / "matches.tsv").write_text("\n".join(rows + [f"{m}\t\t\t\tunmatched" for m in misses]) + "\n", encoding="utf-8")
    snap = {"source": ENDPOINT, "fetched": time.strftime("%Y-%m-%d"), "figures": figures,
            "unmatched": misses, "concepts": concepts, "library": library}
    (OUT / "snapshot.json").write_text(json.dumps(snap, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"Snapshot: {len(figures)} figures matched, {len(misses)} unmatched, "
          f"{len(concepts)} concepts, {sum(len(v) for v in library.values())} library verses")
    return 0


if __name__ == "__main__":
    sys.exit(main())
