"""Cross-reference: turn the Viśvarūpa snapshot into Brahmāṇḍa graph data.

  relations()  verse-cited ties between two of our figures  -> extra Relation rows (basis "text")
  presence()   which of the nine Sacred Texts each figure appears in, with its anchor verse
  library()    the reading shelf: passages verse by verse, entities mapped to our ids
  concepts()   cross-text ideas (Māyā, Śakti, …) and how each text names them

Only ties whose two ends are both figures of ours become edges, only for predicates
that read as a relationship (not "co-occurs with"), and never for a pair the curated
data already links. Ties Viśvarūpa flags for review are skipped.
"""
from __future__ import annotations

import json
from pathlib import Path

from .schema import Relation

ROOT = Path(__file__).resolve().parents[1]
SNAPSHOT = ROOT / "data" / "visvarupa" / "snapshot.json"
SITE = "https://visvarupa.vercel.app"

# predicate -> phrase in our "source <phrase> target" grammar
PHRASE = {
    "FATHER_OF": "is the father of", "MOTHER_OF": "is the mother of", "DIVINE_FATHER_OF": "is the divine father of",
    "FOSTER_PARENT_OF": "is the foster parent of", "SIBLING_OF": "is a sibling of", "SPOUSE_OF": "is married to",
    "BOON_GRANTED": "grants a boon to", "GRANTED_BY": "receives a boon from", "CURSED_BY": "is cursed by",
    "KILLS": "slays", "DEFEATS": "defeats", "ENEMY_OF": "is an enemy of", "ALLY_OF": "is an ally of",
    "SERVES": "serves", "MINISTER_OF": "is a minister of", "TEACHES": "teaches", "TEACHER_OF": "is the teacher of",
    "EMERGES_FROM": "emerges from", "MANIFESTS_AS": "manifests as", "IDENTIFIED_WITH": "is identified with",
}
SYMMETRIC = {"SIBLING_OF", "SPOUSE_OF", "ENEMY_OF", "ALLY_OF", "IDENTIFIED_WITH"}
TEXTS = {"mbh": "Mahābhārata", "ram": "Vālmīki Rāmāyaṇa", "gita": "Bhagavad Gītā", "upan": "The Principal Upaniṣads",
         "veda": "Vedic Saṃhitās", "devi": "Devī Māhātmya", "trika": "Kashmir Śaivism (Trika)", "ashta": "Aṣṭāvakra Gītā", "yoga": "Yoga Sūtras"}


def load() -> dict:
    return json.loads(SNAPSHOT.read_text(encoding="utf-8")) if SNAPSHOT.exists() else {"figures": {}, "library": {}, "concepts": {}}


def idmap(snap: dict) -> dict[str, str]:
    """Every Viśvarūpa id that stands for one of our figures -> our id."""
    out = {}
    for fid, v in snap["figures"].items():
        out[v["match"]["id"]] = fid
        net = v.get("network") or {}
        for ap in net.get("appearances", []):
            out[ap["entity"]["id"]] = fid
        hub = net.get("hub") if isinstance(net.get("hub"), dict) else None
        for m in (hub or {}).get("members", []):
            out[m["id"]] = fid
    return out


def cite(locus: str) -> str:
    corpus, _, path = locus.partition(":")
    names = {"mbh": "Mahābhārata", "vr": "Rāmāyaṇa", "bg": "Bhagavad Gītā", "up": "Upaniṣad", "rv": "Ṛgveda", "av": "Atharvaveda",
             "dm": "Devī Māhātmya", "ag": "Aṣṭāvakra Gītā", "ys": "Yoga Sūtras", "ks": "Kashmir Śaiva texts"}
    return f"{names.get(corpus, corpus)} {path}"


def _ties(snap: dict):
    """(subject_vr_id, predicate, object_vr_id, locus, reviewed) from every network in the snapshot."""
    for v in snap["figures"].values():
        net = v.get("network") or {}
        for ap in net.get("appearances", []):
            for c in ap.get("connections", []):
                yield c["subject"], c["predicate"], c["object"], c["locus"], c.get("review", False)
        me = net.get("id")
        for c in net.get("connections", []):
            a, b = (me, c["other"]["id"]) if c.get("direction") == "outgoing" else (c["other"]["id"], me)
            yield a, c["predicate"], b, c["locus"], c.get("review", False)


def relations(snap: dict, existing: set[frozenset]) -> list[Relation]:
    ids, seen, out = idmap(snap), set(existing), []
    for a, pred, b, locus, review in _ties(snap):
        if review or pred not in PHRASE:
            continue
        s, t = ids.get(a), ids.get(b)
        if not s or not t or s == t or frozenset((s, t)) in seen:
            continue
        seen.add(frozenset((s, t)))
        out.append(Relation(source=s, target=t, relation=PHRASE[pred], citation=cite(locus), basis="text"))
    return out


def presence(snap: dict) -> dict[str, list[dict]]:
    out = {}
    for fid, v in snap["figures"].items():
        net, rows = v.get("network") or {}, []
        for ap in net.get("appearances", []):
            verse = ap.get("verse") or {}
            rows.append({"text": ap["text"], "locus": ap.get("locus"), "label": ap.get("verse_label"), "url": ap.get("verse_url"),
                         "dev": verse.get("devanagari"), "iast": verse.get("iast"), "en": verse.get("english")})
        if not rows and net.get("first_cited"):
            fc = net["first_cited"]
            rows.append({"text": (net.get("text") or {}).get("title", ""), "locus": fc["locus"], "label": fc["label"], "url": fc["url"]})
        if rows:
            out[fid] = rows
    return out


def library(snap: dict, ids: dict[str, str]) -> list[dict]:
    shelf = []
    for key, verses in snap.get("library", {}).items():
        rows = []
        for v in verses:
            if not v or not v.get("sanskrit"):
                continue  # out of range, or Sanskrit the source may not redistribute
            en = v.get("english") or {}
            rows.append({"locus": v["locus"], "label": v["label"], "dev": v["sanskrit"]["devanagari"], "iast": v["sanskrit"]["iast"],
                         "en": en.get("text"), "tr": en.get("translator") or en.get("source_title"), "lic": v["sanskrit"].get("licence"),
                         "speaker": (v.get("speaker") or {}).get("speaker"),
                         "who": sorted({ids[e["id"]] for e in v.get("linked_entities", []) if e.get("id") in ids})})
        if rows:
            first = next(v for v in verses if v)
            shelf.append({"id": key, "text": first["text"]["title"], "chapter": (first.get("chapter") or {}).get("name") or key.split(":")[1],
                          "url": first.get("url", SITE), "verses": rows})
    return shelf


def concepts(snap: dict) -> list[dict]:
    out = []
    for name, c in snap.get("concepts", {}).items():
        if not c:
            continue
        apps = [{"text": a["text"], "label": a.get("verse_label"), "url": a.get("verse_url"),
                 "dev": (a.get("verse") or {}).get("devanagari"), "en": (a.get("verse") or {}).get("english"),
                 "ties": [x["statement"] for x in a.get("connections", [])[:3]]} for a in c.get("appearances", [])]
        out.append({"name": name, "url": c["hub"].get("concept_url") or c["hub"]["url"], "texts": apps})
    return out
