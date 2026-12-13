from pathlib import Path

import pytest

from pipeline import extract, layout, transform, validate
from pipeline.schema import Figure, Relation

RAW = Path(__file__).resolve().parents[1] / "data" / "raw"


@pytest.fixture(scope="module")
def src():
    return extract.load(RAW)


def fig(i, cat="deva", dev="देव"):
    return Figure(id=i, name=i.title(), devanagari=dev, category=cat, epithet="e", description="d")


def rel(a, b, cite="Text 1", basis="text", r="knows"):
    return Relation(source=a, target=b, relation=r, citation=cite, basis=basis)


# --- the real dataset passes every gate ---------------------------------------
def test_shipped_data_passes_gate(src):
    failed = {r.name: r.findings for r in validate.run(src) if not r.passed}
    assert failed == {}


# --- each check catches what it should ----------------------------------------
def test_duplicate_ids(src):
    s = src.model_copy(update={"figures": src.figures + [src.figures[0]]})
    assert validate.unique_ids(s)


def test_devanagari_script_rejects_latin(src):
    s = src.model_copy(update={"figures": [fig("x", dev="deva")]})
    assert validate.devanagari_script(s)


def test_missing_endpoint(src):
    s = src.model_copy(update={"relations": src.relations + [rel("shiva", "nobody")]})
    assert validate.edge_endpoints(s)


def test_self_loop_and_duplicate(src):
    s = src.model_copy(update={"relations": [rel("shiva", "shiva"), rel("a", "b"), rel("a", "b")]})
    assert validate.no_self_loops(s) and validate.no_duplicate_edges(s)


def test_citation_and_basis_required(src):
    s = src.model_copy(update={"relations": [rel("a", "b", cite=""), rel("a", "c", basis="vibes")]})
    assert len(validate.citation_present(s)) == 2


def test_islands_detected(src):
    figs = [fig("a"), fig("b"), fig("c")]
    s = src.model_copy(update={"figures": figs, "relations": [rel("a", "b")]})
    assert validate.single_component(s) and validate.no_orphans(s)


def test_quiz_answer_range(src):
    j = src.journeys[0].model_copy(deep=True)
    j.quiz[0].answer = 9
    s = src.model_copy(update={"journeys": [j]})
    assert validate.journey_integrity(s)


def test_realm_unknown_member_and_shared_house(src):
    r = src.realms[4].model_copy(update={"members": src.realms[4].members + ["ghost"]})
    s = src.model_copy(update={"realms": src.realms[:4] + [r] + src.realms[5:]})
    assert any("ghost" in f for f in validate.realm_coverage(s))
    r2 = src.realms[1].model_copy(update={"house": 1})
    s2 = src.model_copy(update={"realms": [src.realms[0], r2] + src.realms[2:]})
    assert any("house 1" in f for f in validate.realm_coverage(s2))


def test_unknown_aura_figure(src):
    s = src.model_copy(update={"auras": {"fire": ["agni", "nobody"]}})
    assert validate.aura_refs(s)


# --- transforms ---------------------------------------------------------------
def test_fold_strips_diacritics():
    assert transform.fold("Brahmāṇḍa Śiva Kṛṣṇa") == "brahmanda siva krsna"


def test_bfs_shortest_and_avoid():
    adj = transform.adjacency(list("abcd"), [("a", "b"), ("b", "c"), ("a", "d"), ("d", "c")])
    assert len(transform.bfs_path(adj, "a", "c")) == 3
    assert transform.bfs_path(adj, "a", "c", avoid={"b"}) == ["a", "d", "c"]
    assert transform.bfs_path(adj, "a", "c", avoid={"b", "d"}) is None


def test_betweenness_star():
    adj = transform.adjacency(list("habc"), [("h", "a"), ("h", "b"), ("h", "c")])
    b = transform.betweenness(adj)
    assert b["h"] == pytest.approx(1.0) and b["a"] == 0


def test_hanuman_bhima_are_brothers_in_one_hop(src):
    ids = [f.id for f in src.figures]
    adj = transform.adjacency(ids, [(r.source, r.target) for r in src.relations])
    assert transform.bfs_path(adj, "hanuman", "bhima") == ["hanuman", "bhima"]


# --- layout -------------------------------------------------------------------
def test_layout_deterministic_and_contained():
    nodes = {f"n{i}": (i % 12) + 1 for i in range(48)}
    a = layout.layout(nodes, [], iters=60)
    b = layout.layout(nodes, [], iters=60)
    assert a == b
    for nid, h in nodes.items():
        assert layout.inside(a[nid], layout.shrink(layout.polygon(h), 0.81)), nid


def test_relation_grammar_flags_two_placeholders(src):
    bad = src.relations[0].model_copy(update={"relation": "gives ~ to ~"})
    src = src.model_copy(update={"relations": [bad, *src.relations[1:]]})
    assert validate.relation_grammar(src)


# --- Ask fallback: whole-word figure matching (mirrored in site/index.html) ---
@pytest.fixture(scope="module")
def keys(src):
    return {f.id: [transform.words(f.name), f" {f.id} "] for f in src.figures}


@pytest.mark.parametrize("question, expected", [
    ("Is this from tradition or drama?", []),               # no 'Diti' in 'tradition', no 'Rāma' in 'drama'
    ("Who is Shiva?", ["shiva"]),                          # plain-ASCII id works
    ("Who is Śiva?", ["shiva"]),                           # name with diacritics works
    ("What was Hanumān's task?", ["hanuman"]),             # possessive does not glue words together
    ("How is Bhīma connected to Hanumān?", ["bhima", "hanuman"]),  # question order kept
    ("Tell me about Balarāma", ["balarama"]),              # 'Rāma' alone is not picked up inside it
])
def test_ask_matches_whole_words(keys, question, expected):
    assert transform.mentions(question, keys) == expected


def test_relation_placeholder_renders_once(src):
    # the page fills '~' with the target's name; more than one would repeat it
    assert all(r.relation.count("~") <= 1 for r in src.relations)


def test_public_template_hides_the_engineering():
    # recruiters get dist/atelier.html; the public page must not hint at it
    site = RAW.parents[1] / "site"
    page = " ".join(f.read_text(encoding="utf-8") for f in [site / "index.html", *sorted((site / "js").glob("*.js"))]).lower()
    for word in ("atelier", "pipeline", "pydantic", "pytest", "quality gate"):
        assert word not in page, word


# --- Viśvarūpa cross-reference ---------------------------------------------------
from pipeline import xref  # noqa: E402
import json  # noqa: E402


@pytest.fixture(scope="module")
def snap():
    return xref.load()


def test_homonym_overrides_hold(snap):
    overrides = json.loads((RAW / "xref_overrides.json").read_text(encoding="utf-8"))
    for fid, forced in overrides.items():
        if fid.startswith("_"):
            continue
        got = snap["figures"].get(fid, {}).get("match", {}).get("id")
        assert got == forced, (fid, got, forced)


def test_imported_relations_are_clean(src, snap):
    ids = {f.id for f in src.figures}
    curated = {frozenset((r.source, r.target)) for r in src.relations}
    rels = xref.relations(snap, curated)
    pairs = [frozenset((r.source, r.target)) for r in rels]
    assert rels, "expected some verse-cited relations"
    assert all(r.source in ids and r.target in ids and r.source != r.target for r in rels)
    assert all(r.relation in xref.PHRASE.values() and r.basis == "text" for r in rels)
    assert len(pairs) == len(set(pairs)) and not set(pairs) & curated


def test_library_ships_only_redistributable_sanskrit(snap):
    for passage in xref.library(snap, xref.idmap(snap)):
        for v in passage["verses"]:
            assert v["dev"] and v["lic"], v["locus"]


def test_every_painting_is_credited_public_domain():
    root = RAW.parents[1]
    art = {k: v for k, v in json.loads((RAW / "art.json").read_text(encoding="utf-8")).items() if not k.startswith("_")}
    credits = json.loads((root / "assets" / "art" / "credits.json").read_text(encoding="utf-8"))
    figs = {l.split("|")[0] for f in RAW.glob("figures*.psv") for l in f.read_text(encoding="utf-8").splitlines()[1:]}
    for fid, name in art.items():
        assert fid in figs, fid
        assert (root / "assets" / "art" / f"{name}.jpg").exists(), name
        assert credits[name]["licence"].lower().startswith("public domain"), name


def test_deity_art_is_credited_and_present():
    import json
    from pathlib import Path
    m = json.loads(Path("data/raw/deities.json").read_text())
    used = set(m["figures"].values()) | {x for v in m["saga"].values() for x in (v if isinstance(v, list) else [v])}
    for name in used:
        im = m["images"][name]
        assert Path(f"assets/deities/{name}.webp").exists(), name
        assert im["licence"] == "Pixabay Content License" and im["user"] and im["page"].startswith("https://pixabay.com/"), name
        assert im["tone"] in m["tones"], name


# --- the library: full texts, credited, only redistributable Sanskrit ---------------
import json as _json
from pipeline import library

CANON = Path(__file__).resolve().parents[1] / "data" / "canon"


def test_every_text_pack_names_its_source():
    for f in CANON.glob("*.json"):
        pack = _json.loads(f.read_text(encoding="utf-8"))
        assert pack["source"], f.name
        assert pack["books"] and all(b["chapters"] for b in pack["books"]), f.name
        assert f.stem in library.META, f"{f.stem} has no shelf"


def test_epics_ship_english_only():
    # BORI Mahābhārata and Kanpur Rāmāyaṇa Sanskrit are not redistributable: only public-domain English ships
    for pid in ("mbh", "vr"):
        pack = _json.loads((CANON / f"{pid}.json").read_text(encoding="utf-8"))
        assert all(not v[1] and not v[2] for b in pack["books"] for c in b["chapters"] for v in c["verses"]), pid


def test_name_tagger_finds_people_and_skips_epithets():
    nodes = [{"id": "hanuman", "n": "Hanumān", "c": "deva"}, {"id": "arjuna", "n": "Arjuna", "c": "raja"},
             {"id": "bharata", "n": "Bharata", "c": "raja"}, {"id": "maya", "n": "Maya", "c": "asura"}]
    tag = library.matcher(nodes)
    assert tag("Then Hanuman leapt, and Arjuna's banner shook.") == ["arjuna", "hanuman"]
    assert "maya" not in tag("The world is maya.")
    assert "bharata" in library.EPITHET   # "O Bhārata" in the Mahābhārata is an address, not the prince


def test_where_index_lets_connect_find_verses_naming_both(tmp_path, monkeypatch):
    nodes = [{"id": "hanuman", "n": "Hanumān", "c": "deva"}, {"id": "arjuna", "n": "Arjuna", "c": "raja"}]
    canon = tmp_path / "canon"; canon.mkdir()
    verses = [["1", "", "", "Hanuman met Arjuna by the lake.", ""], ["2", "", "", "Arjuna rode on alone.", ""]]
    pack = {"id": "ys", "title": "Test", "source": "test", "translators": [], "books": [{"book": "B", "chapters": [{"path": "1", "name": "C", "verses": verses}]}]}
    (canon / "ys.json").write_text(_json.dumps(pack), encoding="utf-8")
    monkeypatch.setattr(library, "CANON", canon)
    monkeypatch.setattr(library, "META", {"ys": library.META["ys"]})
    _, named = library.build(nodes, tmp_path / "out")
    who = lambda i: _json.loads((tmp_path / "out" / "who" / f"{library.who_shard(i)}.json").read_text())[i]
    assert who("arjuna") == {"ys": [[0, 0, 0], [0, 0, 1]]} and named["arjuna"]["ys"] == 2
    assert who("hanuman") == {"ys": [[0, 0, 0]]}   # the one verse naming both is book 0, chapter 0, verse 0


def test_hindi_covers_every_generated_string():
    """Hindi must work with no AI service: every card, link, journey, quiz and key verse has a dictionary entry."""
    import json
    from pipeline import hindi
    built = Path(__file__).resolve().parents[1] / "dist" / "graph.json"
    if not built.exists():
        pytest.skip("runs after a build; the build itself fails on any missing Hindi string")
    g = json.loads(built.read_text(encoding="utf-8"))
    assert hindi.missing(g) == []
    d = hindi.dictionary(g)
    N = g["nodes"]
    e = next(e for e in g["edges"] if "~" in e[2])
    hi = d[hindi.phrase(e[2], N[e[0]]["n"], N[e[1]]["n"])]
    assert N[e[0]]["d"] in hi and N[e[1]]["d"] in hi and "{" not in hi


def test_painting_credits_are_clean():
    """Credits are shown on cards: no raw Wikidata codes like 'date QS:P571'."""
    text = (Path(__file__).resolve().parents[1] / "assets" / "art" / "credits.json").read_text()
    assert "QS:" not in text
