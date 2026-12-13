"""Hindi for every string the site generates, so Hindi works with no AI service.

    data/raw/hi/figures.psv    id|epithet|description   (every figure)
    data/raw/hi/relations.tsv  phrase<TAB>template      ({a} and {b} become Devanāgarī names)
    data/raw/hi/strings.tsv    english<TAB>hindi        (journeys, quizzes, verse translations)

build() writes dist/lib/hi.json: one map from the exact English the page shows to its Hindi.
missing() lists anything the page can show that has no Hindi; the quality gate fails on it.
"""
from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
HI = ROOT / "data" / "raw" / "hi"


def _rows(name: str, sep: str) -> list[list[str]]:
    lines = (HI / name).read_text(encoding="utf-8").splitlines()
    return [l.split(sep) for l in lines if l.strip()]


def phrase(rel: str, a: str, b: str) -> str:
    """Same as the page's phrase(): '~' marks where the second name goes."""
    return f"{a} {rel.replace('~', b)}" if "~" in rel else f"{a} {rel} {b}"


def page_strings(graph: dict) -> set[str]:
    """Every English string the page may ask to see in Hindi."""
    N = graph["nodes"]
    s = {n["e"] for n in N} | {n["t"] for n in N} | {n["n"] for n in N}
    s |= {phrase(e[2], N[e[0]]["n"], N[e[1]]["n"]) for e in graph["edges"]}
    for j in graph["journeys"]:
        s |= {j["title"], j["subtitle"]} | {st["narration"] for st in j["steps"]}
        for q in j["quiz"]:
            s |= {q["q"], *q["options"]}
    s |= {v["translation"] for v in graph["verses"].values()}
    s |= {a["en"] for n in N for a in n.get("vx", []) if a.get("en")}
    return s


def dictionary(graph: dict) -> dict[str, str]:
    N = graph["nodes"]
    out = {n["n"]: n["d"] for n in N}
    fig = {r[0]: r for r in _rows("figures.psv", "|")[1:]}
    for n in N:
        if n["id"] in fig:
            out[n["e"]] = fig[n["id"]][1]
            out[n["t"]] = fig[n["id"]][2]
    # an optional third column is the wording when the second figure is a text, not a person
    tpl = {r[0]: r[1:] for r in _rows("relations.tsv", "\t")}
    for e in graph["edges"]:
        a, b, rel = N[e[0]], N[e[1]], e[2]
        if rel in tpl:
            forms = tpl[rel]
            form = forms[1] if len(forms) > 1 and b["c"] == "grantha" else forms[0]
            out[phrase(rel, a["n"], b["n"])] = form.replace("{a}", a["d"]).replace("{b}", b["d"])
    out.update(dict(_rows("strings.tsv", "\t")))
    return out


def missing(graph: dict) -> list[str]:
    d = dictionary(graph)
    return sorted(s for s in page_strings(graph) if s not in d)


def build(graph: dict, out: Path) -> int:
    d = dictionary(graph)
    out.mkdir(parents=True, exist_ok=True)
    (out / "hi.json").write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    return len(d)
