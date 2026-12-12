# Brahmāṇḍa: system architecture

A cited knowledge graph of Hindu figures, built by a reproducible data pipeline and served as a single static web app, with a grounded AI guide that can only answer from cited graph edges.

## 1. One-screen view

```mermaid
flowchart LR
  subgraph SRC[1 · Sources: curated, human-authored]
    F[figures.psv]:::s
    R[relations.psv]:::s
    J[journeys.json]:::s
    V[verses.json]:::s
    H[realms.json]:::s
  end
  subgraph PIPE[2–6 · Python pipeline · make build]
    X[extract.py<br/>parse → typed records<br/>pydantic models]
    Q{validate.py<br/>quality gate<br/>14 checks}
    T[transform.py<br/>normalise · enrich · realm<br/>degree · betweenness · components]
    L[layout.py<br/>seeded force layout<br/>constrained to kuṇḍalī houses]
    I[index.py<br/>diacritic-folded search index]
    B[build.py<br/>graph.json · report.json<br/>inline into one HTML]
  end
  subgraph APP[7 · Static web app · claude.ai artifact]
    UI[Canvas cosmos · cards · Connect<br/>Journeys · Quizzes]
    AG[AI guide agent loop<br/>tools run in the browser]
    REC[#atelier recruiter console<br/>unlinked]
  end
  subgraph PLAT[8 · Platform capabilities]
    S[(sample: Claude)]
    TT[(tts: narration)]
  end
  SRC --> X --> Q
  Q -- fail: build stops --> X
  Q -- pass --> T --> L --> I --> B --> APP
  AG <--> S
  UI --> TT
  classDef s fill:#1b1840,stroke:#e7b54a,color:#f4e9cf
```

## 2. Layers

| # | Layer | What it does | Where |
|---|---|---|---|
| 1 | **Sources** | Hand-curated pipe-separated files and JSON. Every relation row carries `citation` and `basis` (`text` = a named scripture or work, `tradition` = regional, sectarian or hagiographic). | `data/raw/` |
| 2 | **Extract** | Parses the files into typed records (`Figure`, `Relation`, `Journey`, `Verse`, `Realm`) with pydantic. Unicode is normalised to NFC. | `pipeline/extract.py`, `pipeline/schema.py` |
| 3 | **Validate** (quality gate) | 14 checks, each a pure function that returns findings. Errors stop the build. Warnings go into the report. | `pipeline/validate.py` |
| 4 | **Transform / enrich** | Assigns each figure to a realm (one of 12 houses), computes degree and betweenness centrality (Brandes, stdlib only), finds connected components and "keystone" figures, and folds diacritics into search keys. | `pipeline/transform.py` |
| 5 | **Layout** | A deterministic seeded force simulation. Each figure is held inside its house polygon of the North-Indian chart, so the same input always gives the same map. | `pipeline/layout.py` |
| 6 | **Index + publish** | Builds the search index, writes `dist/graph.json` and `dist/report.json`, and inlines everything into `site/index.html` to make `dist/index.html`. Content-hashed version. | `pipeline/index.py`, `pipeline/build.py` |
| 7 | **App** | Vanilla JS and Canvas 2D, no framework. Hash routes: `#explore`, `#connect`, `#journeys`, plus `#atelier` for recruiters (not linked anywhere). | `site/` |
| 8 | **AI guide** | A tool-using agent: Claude gets four tools (`search_figures`, `get_figure`, `find_path`, `list_journeys`) that run in the browser over the graph. The answer must cite edge ids, and a post-check removes any citation that isn't in the graph. Falls back to a deterministic offline answer. | `site/index.html` (Ask section) |

## 3. Data model

```
Figure   { id, name, devanagari, category, realm, epithet, description, degree, betweenness, x, y, search_key }
Relation { id, source, target, relation, citation, basis: text|tradition }
Journey  { id, title, subtitle, steps: [{figure, narration}], quiz: [{q, options[4], answer}] }
Verse    { figure, devanagari, iast, translation, ref }
Realm    { id, name, devanagari, house (1–12), categories|members }
```

Relations are stored directed (`source relation target` reads as a sentence) and traversed undirected. When the object belongs mid-phrase, `~` marks its place: `bears ~ on his navel lotus` renders as "Viṣṇu bears Brahmā on his navel lotus".

## 4. Quality gate: the 14 checks

| Check | Fails when |
|---|---|
| `unique_ids` | Two figures share an id |
| `required_fields` | A figure lacks a name, Devanagari, epithet or description |
| `devanagari_script` | The Devanagari field has no Devanagari characters |
| `known_category` | The category is outside the enum |
| `edge_endpoints` | A relation points to a missing figure |
| `no_self_loops` | A figure is related to itself |
| `no_duplicate_edges` | The same source, relation and target appears twice |
| `citation_present` | A relation has no citation, or its basis isn't `text` or `tradition` |
| `no_orphans` | A figure has no relations |
| `single_component` | The graph splits into islands, so some figures can't be connected |
| `journey_integrity` | A journey step is unknown, or a quiz answer index is out of range |
| `realm_coverage` | A figure maps to no realm, or to more than one |
| `aura_refs` | A visual aura names a missing figure, or gives one figure two auras |
| `relation_grammar` | A relation has two `~` object markers, stray spaces, or starts with a capital (it must read as a sentence between two names) |

## 5. AI guide (GraphRAG agent)

```
question ─► Claude (system: "answer only from tool results; cite [e###]")
             │  tool calls (browser-side, deterministic)
             ├─ search_figures(q)  → top figures from the folded index
             ├─ get_figure(id)     → card + cited neighbours
             ├─ find_path(a,b)     → shortest cited chain (BFS)
             └─ list_journeys()
          ◄─ answer text ─► citation post-check (drop unknown ids, show sources inline)
```

Guardrails: tool outputs only contain graph data; every cited id is verified; sentences with no citation are labelled "not from the graph". When `sample` isn't granted, an offline answer is built from `find_path` and templates.

## 6. Moment map (the opening of each feature)

| Feature | Opening moment |
|---|---|
| Landing | The golden cosmic egg cracks into stars. The camera zooms in as the kuṇḍalī draws itself and stars fly to their houses. |
| Figure card | A glass seal with particles chosen by the figure: fire, wind, water, petals, ash, feathers, rays, lightning, smoke. |
| Journeys | A saffron fire swirl behind a giant title |
| Connect | The two figures face inward under a slashed split title, then the red cord lights hop by hop |
| Quiz result | Flames rise in proportion to the score |
| Ask | Vīṇā strings ripple as the answer writes itself in |
| Recruiter view | Zooms into a glowing screen that becomes the console |

## 7. Testing and QA

- `pytest` (16 tests): the shipped data passes the gate; bad fixtures trip each check; path finder (shortest and avoid-set); betweenness on a star graph; diacritic folding; layout determinism and containment inside each house.
- `make all` runs validate → test → build. It's CI-ready (see `.github/workflows/ci.yml`).
- Browser QA: desktop (1440×900) and phone (375×812), every mode, no console errors, no horizontal overflow.
- Rendering: the star map draws its static layer (sky, chart, edges, stars, labels) to an offscreen canvas that redraws only when the camera, selection or path changes. At rest each frame is one `drawImage` plus a few animated overlays.

## 8. Honest limits

- About 260 curated figures and 450 cited relations, not thousands. The pipeline is built so more rows can be added.
- Citations are at text, book or chapter level. Verse numbers appear only where they're well established.
- Where traditions disagree, the edge says so (`basis: tradition`).


## v2: Viśvarūpa cross-reference, 3D cosmos, sound

**Ingest** (`pipeline/ingest.py`, `make ingest`). Viśvarūpa exposes its compiled graph of nine Sacred Texts over MCP (JSON-RPC at `/api/mcp`). There is no bulk export, so ingest walks it figure by figure: `search_canon` → `get_entity_network` for each curated figure, `compare_concept` for seven cross-text ideas, `get_verse` for the reading shelf (Gītā 11, Yoga Sūtras 1, Śiva Sūtras 1, Aṣṭāvakra Gītā 1, Īśa Upaniṣad, Nāsadīya Sūkta, Devī Māhātmya 1). Every response is cached by request hash in `data/visvarupa/cache/`, so reruns are incremental and builds never touch the network.

**Entity resolution.** Exact diacritic-folded name, then a spelling-tolerant stem over searches by name and by id. Every mapping goes to `data/visvarupa/matches.tsv` for review. Homonyms found in review are pinned in `data/raw/xref_overrides.json` (enforced by a test): Kali (the age's demon) vs Kālī, Kaśyapa vs Kāśyapa, Vasudeva vs Vāsudeva, King Matsya vs the avatāra, Karṇa's foster-mother Rādhā vs Rādhā, Rāvaṇa's spy Śuka vs the sage, and the earlier King Parikṣit.

**Cross-reference** (`pipeline/xref.py`). Verse-cited ties become relations only when both ends are curated figures, the predicate is a relationship (father of, slays, cursed by, grants a boon to…), the tie is not flagged for review, and the pair is not already linked. They are merged before the quality gate, so all 14 checks apply. Figures also carry their per-text appearances with the anchor verse. Library verses ship only when the source marks the Sanskrit redistributable.

**Art.** 16 public-domain paintings (Raja Ravi Varma, Ravi Varma Press 1910s, c.1820 miniatures) in `assets/art/` with `credits.json`; `data/raw/art.json` maps figures to paintings. A test requires every mapped painting to exist and be credited public domain.

**Front end.** `site/index.html` includes `site/js/sky.js` (one 3D scene drawn with Canvas 2D and a hand-rolled orbit camera: the kuṇḍalī is the floor, figures rise to their lokas, asuras sink to pātāla; chart view is the same scene seen from straight above) and `site/js/damaru.js` (the opening: Śiva's ḍamaru sounds the fourteen Māheśvara Sūtras; Web Audio synthesises the drum, a tānpurā drone and a temple bell). The build inlines both, so the page stays one file plus `art/`.

**Separation.** The recruiter console is `dist/atelier.html`, published as its own artifact. The public page carries no build metadata or pipeline names, and a test fails if they appear in its source.

## v3: the full library and Hindi

**Sources.** `pipeline/canon.py` walks Viśvarūpa chapter by chapter (`get_verse`, 6 threads, cached) for the texts it serves in full. `pipeline/shelf.py` parses Project Gutenberg public-domain translations (headers stripped, chapter headings detected per edition) and DharmicData's ODbL Sanskrit. Every pack records its source and translators; the epics ship English only, since their critical-edition Sanskrit is not redistributable.

**Library stage** (`pipeline/library.py`). 15 packs, 49,084 verses. Each pack becomes one JSON file per book (123 files, about 31 MB in all, fetched only when a reader opens that book). One compiled regex over diacritic-free spellings of every figure tags each verse with the figures it names. Ambiguous words (Māyā, Soma) are skipped everywhere, and epithets are skipped per text ("O Bhārata", "the Kuru race", Vāsudeva/Vasudeva in the Mahābhārata). The counts feed each card's "Named in the Sacred Texts".

**Hindi.** Static Hindi covers the interface, shelves, text titles and blurbs; IAST book and chapter names are transliterated to Devanāgarī in the browser. Generated English (card descriptions, link sentences, journeys, quizzes, verse translations) is marked `data-hi` and translated on demand through the host's Claude sampling, in batches of 25 and cached per session. Where the host offers no sampling (a plain static host), that text stays English.
