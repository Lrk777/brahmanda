# Brahmāṇḍa · ब्रह्माण्ड

An interactive cosmos of Hindu figures: gods, goddesses, avatāras, asuras, ṛṣis, saints, heroes, celestial beings and the scriptures that tell their stories. Every figure is a star inside a giant kuṇḍalī (birth-chart) diagram, and every line between two stars names the text it comes from.

**For visitors:** wander and zoom, open any figure's card, connect any two figures by the shortest chain of cited links, take a guided journey that ends in a quiz, or ask the guide a question.

**For engineers:** this is a small data product. Curated source files go through a validated Python pipeline into a graph artifact. A static web app and a grounded AI agent then consume it.

```
data/raw/*.psv|json ─► extract (pydantic) ─► quality gate (14 checks) ─► transform (centrality, realms)
                    ─► layout (seeded, house-constrained) ─► build ─► dist/index.html  (graph inlined)
                                                                         └─► Claude tool-use agent (GraphRAG)
```

## Live

- Site: https://lrk777.github.io/brahmanda/
- Every push to `main` runs the quality gate and tests, rebuilds `dist/` and deploys it to GitHub Pages (`.github/workflows/ci.yml`).

## Run it

```bash
pip install -r requirements.txt
make all        # quality gate → tests → build
open dist/index.html
```

`make check` runs only the gate. `dist/report.json` holds the check results and graph statistics for each build.

## Repository

| Path | What it is |
|---|---|
| `data/raw/figures*.psv` | 526 figures in shards: id, name, Devanagari, category, epithet, description |
| `data/raw/relations*.psv` | 1,030 curated relations (plus 63 imported from Viśvarūpa) with citation and basis |
| `data/canon/*.json` | 15 full texts, 49,084 verses: 4 Vedas, 12 Upaniṣads, both epics, Rāmacaritamānasa, Gītās, Purāṇas, Yoga Sūtras, Trika |
| `data/raw/deities.json` | 36 cosmic portraits (Pixabay licence) with each deity's colour tone |
| `data/raw/realms.json` | The 12 houses of the chart, plus Brahman at the centre |
| `data/raw/journeys.json` | 6 guided journeys with narration and quizzes |
| `data/raw/verses.json` | 20 key verses (Devanagari, IAST, an original translation, reference) |
| `data/raw/auras.json` | Which particle effect each figure's card uses |
| `pipeline/` | `ingest`/`canon`/`shelf` (sources) → `extract` → `xref` → `validate` → `transform` → `layout` → `library` → `build` |
| `tests/` | 32 pytest tests |
| `site/index.html` | The app template (canvas, no framework) |
| `ARCHITECTURE.md` | Layers, data model, quality gate, agent design, honest limits |

## Data notes

- Citations are at text, book or chapter level; verse numbers appear only where they're well established.
- 912 relations rest on a named text and 181 on living tradition. The UI tags each one.
- Translations of verses are original paraphrases written for this project.


## v2 additions

- `make ingest` refreshes the Viśvarūpa snapshot (cached; builds work offline).
- Pages: `dist/index.html` + `dist/art/` is the public product; `dist/atelier.html` is the recruiter console, published separately.
- Paintings are public domain; credits in `assets/art/credits.json` and on every card.
- Cosmic portraits come from Pixabay (Pixabay Content License). Only the processed `assets/deities/*.webp` are in this repo; the originals in `assets/deities/raw/` are not redistributed, so `python -m pipeline.deities` needs them downloaded again (sources in `data/raw/deities.json`).
- DharmicData texts are under the Open Database License (ODbL); Project Gutenberg texts are public domain; Viśvarūpa data is the author's own.

## v3 additions: the full library

- `python -m pipeline.canon` copies whole texts from Viśvarūpa (Gītā, Upaniṣads, Ṛg Veda, Devī Māhātmya, Yoga Sūtras, Trika, Aṣṭāvakra Gītā).
- `python -m pipeline.shelf` builds open packs: Project Gutenberg public-domain English (Ganguli's Mahābhārata, Griffith's Rāmāyaṇa, Dutt's Viṣṇu Purāṇa and Harivaṃśa) and DharmicData (ODbL) Sanskrit for the Atharva, Śukla Yajur and Sāma Vedas and the Rāmacaritamānasa. The BORI Mahābhārata and Kanpur Rāmāyaṇa Sanskrit are not redistributable, so they are left out (a test enforces it).
- The `library` stage splits each text into one file per book (`dist/lib/`, loaded only when opened) and tags every verse with the figures it names, so cards show "named in N verses" and the reader links names back to the cosmos. It also writes `dist/lib/who/<0-15>.json` (where each figure is named, as book/chapter/verse, in 16 shards by id), so Connect can show the verses that name two figures at once without downloading whole texts.
- The **Cosmos** story (`site/js/saga.js`) is seven scroll scenes: Sadāśiva and the tāṇḍava, the fourteen Māheśvara Sūtras, Brahmā and the Vedas, a day of Brahmā (Gītā 8.17), Viṣṇu the keeper (Gītā 4.7), the Viśvarūpa (Gītā 11.12) and the Trimūrti (Maitrī Upaniṣad 5.2). It eases between scenes, can play itself, and reopens from the Cosmos door.
- Hindi: the interface, shelves and blurbs are written in Hindi; card text, journeys, quizzes and verse translations are translated on request through the page's Claude access, when the host offers it.

## v4 additions: every feature works offline

- **Hindi without an AI service.** `pipeline/hindi.py` builds `dist/lib/hi.json` from `data/raw/hi/` (figure epithets and descriptions, 546 relation templates with `{a}`/`{b}` slots and an optional text-object form, journey and quiz strings, key-verse translations). The build fails if any string the page can show has no Hindi. The page uses the dictionary first, then the browser's on-device translator, then Claude where available.
- **Ask offline.** A deterministic answerer resolves names in Latin or Devanāgarī, detects the question type (teacher, slayer, parent, spouse, curse, weapon, avatāra, where-named) and answers only from matching cited edges.
- **Narration offline** through the Web Speech API when Claude's voice is not available.
- **Deep entries** (`data/raw/deep.json`): Story, Meaning, Form and Worship tabs, cited, in English and Hindi, for 16 central figures.
- **Wonders** (`site/js/wonders.js`): the Daśāvatāra scroll with particle-formed names, a live Kāla clock placing today in Brahmā's life (Viṣṇu Purāṇa 1.3, Sūrya Siddhānta 1.13–23), and the 44-term Kośa glossary (`data/raw/kosha.tsv`).
- **One portrait frame** for cosmic art, paintings and drawn seals, tinted in each deity's colours.
