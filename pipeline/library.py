"""Library stage: text packs (data/canon/*.json) -> shelves + lazily loaded books.

Each pack is split into one JSON file per book (dist/lib/<id>-<n>.json) so the
page downloads only what a reader opens. While splitting, every verse is tagged
with the figures it names (matched on diacritic-free spellings), which feeds the
reader's tap-a-name links and each card's "named in N verses" count.
"""
from __future__ import annotations

import json
import re
import unicodedata
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CANON = ROOT / "data" / "canon"

# shelf, Hindi title, cover (deity portrait "d:<name>" or painting "a:<slug>"), one-line blurb
SHELVES = [("veda", "Śruti · The Vedas", "श्रुति · वेद"), ("upanishad", "Śruti · The Upaniṣads", "श्रुति · उपनिषद्"),
           ("itihasa", "Itihāsa · The Epics", "इतिहास · महाकाव्य"), ("gita", "Gītās · Songs of wisdom", "गीता"),
           ("purana", "Purāṇa · The old stories", "पुराण"), ("darshana", "Darśana & Tantra · Paths of practice", "दर्शन एवं तन्त्र")]
META = {
    "rv": ("veda", "ऋग्वेद", "d:agni", "rigveda", "The oldest hymns: to Agni, Indra, Soma, Uṣas and the One beyond them."),
    "sv": ("veda", "सामवेद", "d:saraswati-veena", None, "The Veda of melody: Ṛg verses set to chant for the soma rite."),
    "yv": ("veda", "शुक्ल यजुर्वेद", "d:brahma-faces", None, "Formulas of the sacrifice. Its fortieth chapter is the Īśa Upaniṣad."),
    "av": ("veda", "अथर्ववेद", "d:brahma-lotus", None, "Hymns for healing, home and kingship, and the great hymn to the Earth."),
    "up": ("upanishad", "मुख्य उपनिषद्", "a:vishvarupa-jaipur", "upanishads", "The end of the Veda: twelve teachings on the Self and Brahman."),
    "mbh": ("itihasa", "महाभारत", "a:krishna-envoy", "mahabharata", "Eighteen parvas of the Bhārata war, with the Gītā at its heart."),
    "vr": ("itihasa", "वाल्मीकि रामायण", "a:rama-panchayatana", "ramayana", "The first poem: Rāma's exile, Sītā's abduction, the war in Laṅkā."),
    "rcm": ("itihasa", "रामचरितमानस", "d:hanuman-saffron", "manas", "Tulsīdās's Awadhi retelling of the Rāma story, in chaupāīs and dohās."),
    "bg": ("gita", "भगवद्गीता", "a:vishvarupa-brooklyn", "gita", "Kṛṣṇa's seven hundred verses to Arjuna on the field of Kurukṣetra."),
    "ag": ("gita", "अष्टावक्र गीता", "a:dattatreya", "ashtavakragita", "Aṣṭāvakra shows King Janaka the free, ever-present witness."),
    "vp": ("purana", "विष्णु पुराण", "a:seshanarayana", None, "Creation, the ages of the world, the avatāras and the life of Kṛṣṇa."),
    "hv": ("purana", "हरिवंश", "d:krishna-cosmic", None, "The appendix to the Mahābhārata: the lineage and childhood of Kṛṣṇa."),
    "dm": ("purana", "देवी माहात्म्य", "d:durga", "devimahatmya", "Seven hundred verses of the Goddess's victories over Mahiṣa and Śumbha."),
    "ys": ("darshana", "योगसूत्र", "a:shankar", "yogasutra", "Patañjali's 195 threads on stilling the mind and the eight limbs."),
    "ks": ("darshana", "काश्मीर शैव · त्रिक", "d:nataraja", None, "Śiva Sūtras, Spanda Kārikā and the Vijñāna Bhairava: Śiva as pure awareness."),
}
BHI = {'rv': 'सबसे प्राचीन सूक्त: अग्नि, इन्द्र, सोम, उषा और उनसे परे उस एक के प्रति।', 'sv': 'स्वर का वेद: सोमयज्ञ में गाए जाने के लिए स्वरबद्ध ऋचाएँ।', 'yv': 'यज्ञ के मन्त्र। इसका चालीसवाँ अध्याय ईशोपनिषद् है।', 'av': 'आरोग्य, गृहस्थी और राजधर्म के सूक्त, और पृथ्वी का महान सूक्त।', 'up': 'वेद का अन्त: आत्मा और ब्रह्म पर बारह उपदेश।', 'mbh': 'भारत युद्ध के अठारह पर्व, जिनके हृदय में गीता है।', 'vr': 'आदिकाव्य: राम का वनवास, सीता-हरण और लंका का युद्ध।', 'rcm': 'तुलसीदास की अवधी रामकथा, चौपाइयों और दोहों में।', 'bg': 'कुरुक्षेत्र में अर्जुन से कहे गए श्रीकृष्ण के सात सौ श्लोक।', 'ag': 'अष्टावक्र राजा जनक को मुक्त, सदा उपस्थित साक्षी का बोध कराते हैं।', 'vp': 'सृष्टि, युगों का चक्र, अवतार और श्रीकृष्ण का जीवन।', 'hv': 'महाभारत का परिशिष्ट: श्रीकृष्ण का वंश और बाल्यकाल।', 'dm': 'महिषासुर और शुम्भ पर देवी की विजय के सात सौ श्लोक।', 'ys': 'मन को शान्त करने और अष्टांग योग पर पतञ्जलि के 195 सूत्र।', 'ks': 'शिवसूत्र, स्पन्दकारिका और विज्ञानभैरव: शिव शुद्ध चैतन्य के रूप में।'}
# names too ambiguous to tag in free text (a word, or shared by several beings)
SKIP = {"maya", "kali_demon", "bali", "rahu", "ketu", "chanda", "munda", "kama", "vac", "ratri", "buddhi", "siddhi",
        "nara", "narayana_rishi", "shanti", "tara", "bhuvaneshvari", "manu", "soma"}

# in these texts the word is mostly an epithet or a look-alike: "O Bhārata", "the Kuru race", Vāsudeva/Vasudeva
EPITHET = {"bharata", "kuru", "vasudeva", "pandu", "partha"}
SKIP_IN = {"mbh": EPITHET, "hv": EPITHET, "bg": EPITHET, "vp": {"vasudeva"}}


def fold(s: str) -> str:
    s = s.lower().replace("ṛ", "ri").replace("ś", "sh").replace("ṣ", "sh").replace("ṅ", "n").replace("ñ", "n")
    s = unicodedata.normalize("NFD", s)
    return "".join(c for c in s if not unicodedata.combining(c)).replace("'", "")


def variants(name: str) -> set[str]:
    base = fold(name.split(" (")[0])
    out = {base, base.replace("sh", "s"), base.replace("ri", "r", 1) if base.startswith("kri") else base}
    out |= {v[:-1] for v in list(out) if v.endswith("a") and len(v) > 5}
    return {v for v in out if len(v) >= 4}


def matcher(nodes: list[dict]):
    """One regex over all figure spellings -> callable(text) -> sorted ids."""
    who: dict[str, str] = {}
    for n in nodes:
        if n["c"] in ("grantha", "brahman") or n["id"] in SKIP:
            continue
        for v in variants(n["n"]):
            who.setdefault(v, n["id"])
    alt = "|".join(sorted(map(re.escape, who), key=len, reverse=True))
    rx = re.compile(rf"\b({alt})(?:a|as|s)?\b")
    return lambda text: sorted({who[m.group(1)] for m in rx.finditer(fold(text))})


WHO_SHARDS = 16


def who_shard(fid: str) -> int:
    """Shard of a figure id; site/index.html computes the same sum of character codes."""
    return sum(map(ord, fid)) % WHO_SHARDS


def build(nodes: list[dict], out: Path) -> tuple[list[dict], dict]:
    """Write dist/lib/<id>-<n>.json; return (shelves index, figure id -> {text id: verse count})."""
    out.mkdir(parents=True, exist_ok=True)
    tag = matcher(nodes)
    named: dict[str, Counter] = defaultdict(Counter)
    where: dict[str, dict[str, list]] = defaultdict(lambda: defaultdict(list))   # figure -> text -> [[book, chapter, verse]]
    texts = []
    for pid, (shelf, hi, cover, node, blurb) in META.items():
        f = CANON / f"{pid}.json"
        if not f.exists():
            continue
        pack = json.loads(f.read_text(encoding="utf-8"))
        books = []
        for bi, b in enumerate(pack["books"]):
            chs = []
            for ci, c in enumerate(b["chapters"]):
                vs = []
                for vi, v in enumerate(c["verses"]):
                    ids = [i for i in tag(v[3] or v[2]) if i not in SKIP_IN.get(pid, ())] if (v[3] or v[2]) else []
                    for i in ids:
                        named[i][pid] += 1
                        where[i][pid].append([bi, ci, vi])
                    vs.append(v[:5] + [ids] if ids else v[:5])
                chs.append({"p": c["path"], "n": c.get("name") or c["path"], "v": vs})
            (out / f"{pid}-{bi}.json").write_text(json.dumps(chs, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
            books.append({"n": b["book"], "c": [[c["n"], len(c["v"])] for c in chs]})
        texts.append({"id": pid, "shelf": shelf, "t": pack["title"], "hi": hi, "cover": cover, "node": node, "blurb": blurb, "bhi": BHI.get(pid, ""),
                      "src": pack.get("source", ""), "tr": pack.get("translators", []), "books": books,
                      "verses": sum(n for b in books for _, n in b["c"])})
    # where each figure is named, in WHO_SHARDS files, so Connect can find verses naming two figures at once
    who = out / "who"
    who.mkdir(exist_ok=True)
    for old in who.glob("*.json"):
        old.unlink()   # generated output only
    shards: dict[int, dict] = defaultdict(dict)
    for i, by_text in where.items():
        shards[who_shard(i)][i] = by_text
    for k, data in shards.items():
        (who / f"{k}.json").write_text(json.dumps(data, separators=(",", ":")), encoding="utf-8")
    shelves = [{"id": s, "t": t, "hi": h, "texts": [x for x in texts if x["shelf"] == s]} for s, t, h in SHELVES]
    return [s for s in shelves if s["texts"]], {k: dict(v.most_common()) for k, v in named.items()}
