"""Orchestrator: extract -> validate (gate) -> transform -> layout -> publish.

    python -m pipeline.build            # full build into dist/
    python -m pipeline.build --check    # quality gate only

Writes two pages: dist/index.html (the public product) and dist/atelier.html
(the recruiter-only engineering console). They share no code, so the public
page carries nothing of the console. Set BRAHMANDA_URL to the public page's
address to give the console a link to it.
"""
from __future__ import annotations

import re
import shutil
import argparse
import hashlib
import json
import os
import sys
import time
from collections import Counter
from pathlib import Path

from . import extract, hindi, layout, library, transform, validate, xref

ROOT = Path(__file__).resolve().parents[1]
RAW, SITE, DIST, ART = ROOT / "data" / "raw", ROOT / "site", ROOT / "dist", ROOT / "assets" / "art"
PLACEHOLDER = "window.__GRAPH__=null;"
REPORT_PLACEHOLDER = "window.__REPORT__=null;"


def includes(template: str) -> str:
    """Expand /*@include js/x.js*/ markers with the file's text (keeps the page one file)."""
    return re.sub(r"/\*@include ([\w./-]+)\*/", lambda m: (SITE / m.group(1)).read_text(encoding="utf-8"), template)


def inline(template: str, placeholder: str, name: str, obj) -> str:
    """Put a JSON object into a page template, safe inside a <script> tag."""
    if placeholder not in template:
        raise SystemExit(f"template is missing the {placeholder} placeholder")
    data = json.dumps(obj, ensure_ascii=False, separators=(",", ":"))
    data = data.replace("<", "\\u003c").replace("\u2028", "\\u2028").replace("\u2029", "\\u2029")
    return template.replace(placeholder, f"window.{name}={data};")


def load_art() -> tuple[dict, dict]:
    art = {k: v for k, v in json.loads((RAW / "art.json").read_text(encoding="utf-8")).items() if not k.startswith("_")}
    credits = json.loads((ART / "credits.json").read_text(encoding="utf-8"))
    return art, credits


DEITIES = ROOT / "assets" / "deities"


def load_deities() -> dict:
    """Cosmic portraits: credits, each deity's colours, and which figure/scene uses which image."""
    meta = json.loads((RAW / "deities.json").read_text(encoding="utf-8"))
    imgs = meta["images"]
    for name in imgs:
        assert (DEITIES / f"{name}.webp").exists(), f"run `python -m pipeline.deities`: {name}.webp missing"
    return {"images": {k: {x: v[x] for x in ("title", "user", "page", "licence", "tone")} for k, v in imgs.items()},
            "tones": meta["tones"], "figures": meta["figures"], "saga": meta["saga"]}


def build_graph(src, snap=None) -> dict:
    ids = [f.id for f in src.figures]
    snap = snap or {"figures": {}}
    vx = xref.presence(snap)
    art, credits = load_art()
    dei = load_deities()
    index = {i: k for k, i in enumerate(ids)}
    pairs = [(r.source, r.target) for r in src.relations]
    adj = transform.adjacency(ids, pairs)
    btw = transform.betweenness(adj)
    diameter, mean_path = transform.eccentricity_stats(adj)
    realm = transform.realm_of(src)
    aura = transform.aura_of(src)
    house = {r.id: r.house for r in src.realms}
    coords = layout.layout({i: house[realm[i]] for i in ids}, pairs)

    nodes = []
    for f in src.figures:
        nodes.append({
            "id": f.id, "n": f.name, "d": f.devanagari, "c": f.category.value, "r": realm[f.id],
            "e": f.epithet, "t": f.description, "x": coords[f.id][0], "y": coords[f.id][1],
            "k": len(adj[f.id]), "b": round(btw[f.id], 5), "a": aura[f.id],
            "s": transform.fold(f"{f.name} {f.epithet} {f.id}"),
            "m": [transform.words(f.name), f" {f.id} "],
            "vx": vx.get(f.id, []), "art": art.get(f.id), "da": dei["figures"].get(f.id),
        })
    edges = [[index[r.source], index[r.target], r.relation, r.citation, 1 if r.basis == "text" else 0] for r in src.relations]

    realms = []
    for r in src.realms:
        if r.house == 0:
            realms.append({"id": r.id, "h": 0, "n": r.name, "d": r.devanagari, "poly": [], "cx": 0, "cy": 0})
            continue
        poly = layout.polygon(r.house)
        cx, cy = layout.centroid(poly)
        realms.append({"id": r.id, "h": r.house, "n": r.name, "d": r.devanagari, "poly": poly, "cx": cx, "cy": cy})

    journeys = []
    for j in src.journeys:
        hops = []
        for a, b in zip(j.steps, j.steps[1:]):
            p = transform.bfs_path(adj, a.figure, b.figure) if a.figure != b.figure else [a.figure]
            hops.append(len(p) - 1 if p else -1)
        journeys.append({**j.model_dump(), "hops": hops})

    keystones = sorted(nodes, key=lambda n: -n["b"])[:10]
    by_cat = Counter(n["c"] for n in nodes)
    stats = {
        "figures": len(nodes), "relations": len(edges),
        "text_relations": sum(e[4] for e in edges), "tradition_relations": sum(1 - e[4] for e in edges),
        "scriptures": by_cat["grantha"], "journeys": len(journeys), "quiz_items": sum(len(j["quiz"]) for j in journeys),
        "verses": len(src.verses), "realms": len([r for r in realms if r["h"]]),
        "diameter": diameter, "mean_path": round(mean_path, 2),
        "mean_degree": round(2 * len(edges) / len(nodes), 2),
        "by_category": dict(by_cat), "keystones": [[n["id"], n["n"], n["b"]] for n in keystones],
        "most_connected": [[n["id"], n["n"], n["k"]] for n in sorted(nodes, key=lambda n: -n["k"])[:10]],
        "visvarupa_matched": len(vx), "texts": len({r["text"] for rows in vx.values() for r in rows}),
        "paintings": len(set(art.values())), "cosmic_portraits": len(dei["images"]),
        "citation_sources": len({e[3] for e in edges}),
    }
    lib = xref.library(snap, xref.idmap(snap)) if snap.get("library") else []
    return {"nodes": nodes, "edges": edges, "realms": realms, "journeys": journeys,
            "library": lib, "concepts": xref.concepts(snap), "credits": credits, "deities": dei,
            "verses": {v.figure: v.model_dump() for v in src.verses}, "stats": stats}


def main(argv=None) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--check", action="store_true", help="run the quality gate only")
    args = ap.parse_args(argv)
    t0 = time.perf_counter()

    src = extract.load(RAW)
    snap = xref.load()
    linked = {frozenset((r.source, r.target)) for r in src.relations}
    imported = xref.relations(snap, linked)
    src.relations.extend(imported)
    print(f"  merged {len(imported)} verse-cited relations from Viśvarūpa ({len(snap['figures'])} figures matched)")
    results = validate.run(src)
    for r in results:
        mark = "PASS" if r.passed else "FAIL"
        print(f"  [{mark}] {r.name:<20} {r.description}")
        for f in r.findings[:8]:
            print(f"         - {f}")
    failed = [r for r in results if not r.passed]
    if failed:
        print(f"\nQuality gate FAILED: {len(failed)} check(s). Build stopped.")
        return 1
    print(f"\nQuality gate passed: {len(results)}/{len(results)} checks.")
    if args.check:
        return 0

    graph = build_graph(src, snap)
    graph["stats"]["visvarupa_relations"] = len(imported)
    graph["shelves"], named = library.build(graph["nodes"], DIST / "lib")
    gaps = hindi.missing(graph)
    if gaps:
        print(f"\nQuality gate FAILED: {len(gaps)} strings have no Hindi, e.g. {gaps[:3]}")
        return 1
    graph["stats"]["hindi_strings"] = hindi.build(graph, DIST / "lib")
    deep = json.loads((ROOT / "data" / "raw" / "deep.json").read_text(encoding="utf-8"))
    ids = {n["id"] for n in graph["nodes"]}
    bad = [f"{i}.{t}" for i, tabs in deep.items() for t in ("story", "meaning", "form", "worship")
           if i not in ids or not all(tabs.get(t, {}).get(k) for k in ("en", "hi", "src"))]
    if bad:
        print(f"\nQuality gate FAILED: deep entries incomplete: {bad[:5]}")
        return 1
    graph["deep"] = deep
    kosha = [l.split("\t") for l in (ROOT / "data" / "raw" / "kosha.tsv").read_text(encoding="utf-8").splitlines() if l.strip()]
    if any(len(r) != 4 or not all(r) for r in kosha):
        print("\nQuality gate FAILED: a kośa row is incomplete")
        return 1
    graph["kosha"] = kosha
    for n in graph["nodes"]:
        if n["id"] in named:
            n["nv"] = named[n["id"]]
    texts = [t for s in graph["shelves"] for t in s["texts"]]
    graph["stats"]["library_texts"] = len(texts)
    graph["stats"]["library_verses"] = sum(t["verses"] for t in texts)
    graph["stats"]["figures_named_in_texts"] = len(named)
    payload = json.dumps(graph, ensure_ascii=False, separators=(",", ":"))
    version = hashlib.sha256(payload.encode()).hexdigest()[:10]
    graph["version"] = version
    graph["built"] = time.strftime("%Y-%m-%d")
    graph["checks"] = [{"name": r.name, "desc": r.description, "passed": r.passed} for r in results]
    tests = ROOT / "tests"
    graph["tests"] = sum(len(re.findall(r"^def test_", f.read_text(), re.M)) for f in tests.glob("test_*.py")) if tests.exists() else 0
    graph["build_ms"] = round((time.perf_counter() - t0) * 1000)
    payload = json.dumps(graph, ensure_ascii=False, separators=(",", ":"))

    DIST.mkdir(exist_ok=True)
    (DIST / "graph.json").write_text(payload, encoding="utf-8")
    report = {"version": version, "checks": graph["checks"], "stats": graph["stats"], "build_ms": graph["build_ms"]}
    (DIST / "report.json").write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")

    # the public page gets the cosmos only, nothing about how it was built
    public = {k: v for k, v in graph.items() if k not in ("checks", "tests", "build_ms", "built")}
    page = inline(includes((SITE / "index.html").read_text(encoding="utf-8")), PLACEHOLDER, "__GRAPH__", public)
    (DIST / "art").mkdir(exist_ok=True)
    for f in ART.glob("*.jpg"):
        shutil.copy2(f, DIST / "art" / f.name)
    (DIST / "deities").mkdir(exist_ok=True)
    for f in DEITIES.glob("*.webp"):
        shutil.copy2(f, DIST / "deities" / f.name)
    (DIST / "index.html").write_text(page, encoding="utf-8")
    console = {**report, "built": graph["built"], "tests": graph["tests"], "public_url": os.environ.get("BRAHMANDA_URL", "")}
    page = inline((SITE / "atelier.html").read_text(encoding="utf-8"), REPORT_PLACEHOLDER, "__REPORT__", console)
    (DIST / "atelier.html").write_text(page, encoding="utf-8")
    s = graph["stats"]
    print(f"Built v{version}: {s['figures']} figures, {s['relations']} relations "
          f"({s['text_relations']} text / {s['tradition_relations']} tradition), diameter {s['diameter']}, "
          f"{graph['build_ms']} ms → dist/index.html + dist/atelier.html")
    return 0


if __name__ == "__main__":
    sys.exit(main())
