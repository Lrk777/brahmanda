"""Extract: read raw source files into typed records."""
from __future__ import annotations

import json
from pathlib import Path

from .schema import Figure, Journey, Realm, Relation, Sources, Verse


def read_psv(path: Path) -> list[dict[str, str]]:
    lines = [l for l in path.read_text(encoding="utf-8").splitlines() if l.strip()]
    header = lines[0].split("|")
    rows = []
    for n, line in enumerate(lines[1:], start=2):
        cells = line.split("|")
        if len(cells) != len(header):
            raise ValueError(f"{path.name}:{n}: expected {len(header)} fields, got {len(cells)}")
        rows.append(dict(zip(header, cells)))
    return rows


def load(raw: Path) -> Sources:
    aura = json.loads((raw / "auras.json").read_text(encoding="utf-8"))
    return Sources(
        # sources are sharded: figures.psv, figures_more.psv, ... (each shard has its own header)
        figures=[Figure(**r) for f in sorted(raw.glob("figures*.psv")) for r in read_psv(f)],
        relations=[Relation(**r) for f in sorted(raw.glob("relations*.psv")) for r in read_psv(f)],
        journeys=[Journey(**j) for j in json.loads((raw / "journeys.json").read_text(encoding="utf-8"))["journeys"]],
        verses=[Verse(**v) for v in json.loads((raw / "verses.json").read_text(encoding="utf-8"))["verses"]],
        realms=[Realm(**r) for r in json.loads((raw / "realms.json").read_text(encoding="utf-8"))["realms"]],
        aura_defaults=aura["defaults"],
        auras=aura["auras"],
    )
