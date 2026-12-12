"""Validate: the data-quality gate. Each check is a pure function returning a
list of human-readable findings; an empty list means the check passed."""
from __future__ import annotations

import re
from collections import Counter, defaultdict
from dataclasses import dataclass
from typing import Callable

from .schema import Category, Sources

DEVANAGARI = re.compile(r"[ऀ-ॿ]")


@dataclass
class CheckResult:
    name: str
    description: str
    findings: list[str]
    severity: str = "error"

    @property
    def passed(self) -> bool:
        return not self.findings


def unique_ids(s: Sources) -> list[str]:
    return [f"duplicate figure id '{i}'" for i, c in Counter(f.id for f in s.figures).items() if c > 1]


def required_fields(s: Sources) -> list[str]:
    out = []
    for f in s.figures:
        for field in ("name", "devanagari", "epithet", "description"):
            if not getattr(f, field):
                out.append(f"{f.id}: empty {field}")
    return out


def devanagari_script(s: Sources) -> list[str]:
    return [f"{f.id}: '{f.devanagari}' has no Devanagari" for f in s.figures if not DEVANAGARI.search(f.devanagari)]


def known_category(s: Sources) -> list[str]:
    allowed = {c.value for c in Category}
    return [f"{f.id}: unknown category {f.category}" for f in s.figures if f.category.value not in allowed]


def edge_endpoints(s: Sources) -> list[str]:
    ids = {f.id for f in s.figures}
    return [f"relation {r.source} → {r.target}: missing endpoint" for r in s.relations if r.source not in ids or r.target not in ids]


def no_self_loops(s: Sources) -> list[str]:
    return [f"{r.source} relates to itself" for r in s.relations if r.source == r.target]


def no_duplicate_edges(s: Sources) -> list[str]:
    c = Counter((r.source, r.relation, r.target) for r in s.relations)
    return [f"duplicate: {a} {rel} {b}" for (a, rel, b), n in c.items() if n > 1]


def citation_present(s: Sources) -> list[str]:
    out = []
    for r in s.relations:
        if not r.citation:
            out.append(f"{r.source} → {r.target}: no citation")
        if r.basis not in ("text", "tradition"):
            out.append(f"{r.source} → {r.target}: basis '{r.basis}' must be text or tradition")
    return out


def no_orphans(s: Sources) -> list[str]:
    touched = {r.source for r in s.relations} | {r.target for r in s.relations}
    return [f"{f.id} has no relations" for f in s.figures if f.id not in touched]


def single_component(s: Sources) -> list[str]:
    adj = defaultdict(set)
    for r in s.relations:
        adj[r.source].add(r.target)
        adj[r.target].add(r.source)
    ids = [f.id for f in s.figures]
    if not ids:
        return []
    seen, stack = {ids[0]}, [ids[0]]
    while stack:
        for n in adj[stack.pop()]:
            if n not in seen:
                seen.add(n)
                stack.append(n)
    cut = [i for i in ids if i not in seen]
    return [f"{len(cut)} figures unreachable from '{ids[0]}': {', '.join(cut[:12])}"] if cut else []


def journey_integrity(s: Sources) -> list[str]:
    ids = {f.id for f in s.figures}
    out = []
    for j in s.journeys:
        for st in j.steps:
            if st.figure not in ids:
                out.append(f"journey {j.id}: unknown step figure '{st.figure}'")
        for k, q in enumerate(j.quiz):
            if len(q.options) != 4:
                out.append(f"journey {j.id} quiz {k}: needs 4 options")
            if not 0 <= q.answer < len(q.options):
                out.append(f"journey {j.id} quiz {k}: answer index out of range")
            if len(set(q.options)) != len(q.options):
                out.append(f"journey {j.id} quiz {k}: duplicate options")
    for v in s.verses:
        if v.figure not in ids:
            out.append(f"verse for unknown figure '{v.figure}'")
    return out


def realm_coverage(s: Sources) -> list[str]:
    hits: dict[str, list[str]] = defaultdict(list)
    member_of = {m: r.id for r in s.realms for m in r.members}
    for f in s.figures:
        if f.id in member_of:
            hits[f.id].append(member_of[f.id])
            continue
        for r in s.realms:
            if f.category.value in r.categories:
                hits[f.id].append(r.id)
    out = [f"{f.id}: in no realm" for f in s.figures if not hits[f.id]]
    out += [f"{i}: in several realms {v}" for i, v in hits.items() if len(v) > 1]
    ids = {f.id for f in s.figures}
    out += [f"realm {r.id}: unknown member '{m}'" for r in s.realms for m in r.members if m not in ids]
    houses = Counter(r.house for r in s.realms)
    out += [f"house {h} used by {n} realms" for h, n in houses.items() if n > 1]
    return out


def aura_refs(s: Sources) -> list[str]:
    ids = {f.id for f in s.figures}
    out = [f"aura '{a}': unknown figure '{i}'" for a, lst in s.auras.items() for i in lst if i not in ids]
    seen = Counter(i for lst in s.auras.values() for i in lst)
    out += [f"figure '{i}' has {n} auras" for i, n in seen.items() if n > 1]
    return out


def relation_grammar(s: Sources) -> list[str]:
    """A relation reads as 'source <relation> target'; '~' marks where the target goes mid-phrase."""
    out = []
    for r in s.relations:
        rel = r.relation
        if rel.count("~") > 1:
            out.append(f"{r.source} → {r.target}: more than one '~' placeholder")
        if rel != rel.strip() or "  " in rel:
            out.append(f"{r.source} → {r.target}: stray whitespace in relation")
        if rel[:1].isupper():
            out.append(f"{r.source} → {r.target}: relation should start lower-case (it follows a name)")
    return out


CHECKS: list[tuple[Callable[[Sources], list[str]], str]] = [
    (unique_ids, "Every figure id is unique"),
    (required_fields, "Name, Devanagari, epithet and description are filled"),
    (devanagari_script, "Devanagari field contains Devanagari script"),
    (known_category, "Category is one of the ten known categories"),
    (edge_endpoints, "Every relation points at existing figures"),
    (no_self_loops, "No figure relates to itself"),
    (no_duplicate_edges, "No relation is listed twice"),
    (citation_present, "Every relation has a citation and a basis"),
    (no_orphans, "Every figure has at least one relation"),
    (single_component, "Every figure can reach every other"),
    (journey_integrity, "Journeys, quizzes and verses reference real figures"),
    (realm_coverage, "Every figure sits in exactly one house"),
    (aura_refs, "Visual auras reference real figures, once each"),
    (relation_grammar, "Relations read as a sentence between two names"),
]


def run(s: Sources) -> list[CheckResult]:
    return [CheckResult(fn.__name__, desc, fn(s)) for fn, desc in CHECKS]
