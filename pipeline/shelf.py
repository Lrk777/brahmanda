"""Shelf: the rest of the library, from open sources, as reading packs (same format as canon.py).

    python -m pipeline.shelf            # fetch (cached under data/sources/) and write data/canon/<id>.json

Sources, all redistributable:
  * Project Gutenberg public-domain translations (19th century):
      Mahābhārata, tr. K. M. Ganguli (1883-96)       Rāmāyaṇa, tr. R. T. H. Griffith (1870-74)
      Viṣṇu Purāṇa, tr. M. N. Dutt (1896)             Harivaṃśa, tr. M. N. Dutt (1897)
    The Project Gutenberg header and licence are stripped; the text itself is public domain.
  * DharmicData (github.com/bhavykhatri/DharmicData, ODbL 1.0): Sanskrit of the Sāma, Yajur
    (Vājasaneyi Mādhyandina) and Atharva Vedas, and Tulsīdās's Rāmacaritamānasa (Avadhī).
    Only the ancient texts are taken, never the modern commentaries some files carry.
"""
from __future__ import annotations

import json
import re
import ssl
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "data" / "sources"
OUT = ROOT / "data" / "canon"
try:
    import certifi
    _CTX = ssl.create_default_context(cafile=certifi.where())
except ImportError:  # pragma: no cover
    _CTX = ssl.create_default_context()


def fetch(url: str, name: str) -> str:
    p = SRC / name
    if not p.exists():
        p.parent.mkdir(parents=True, exist_ok=True)
        req = urllib.request.Request(url, headers={"user-agent": "brahmanda-shelf/1.0"})
        with urllib.request.urlopen(req, timeout=120, context=_CTX) as r:
            p.write_bytes(r.read())
        time.sleep(1)
    return p.read_text(encoding="utf-8")


def roman(s: str) -> int:
    v, total, prev = {"I": 1, "V": 5, "X": 10, "L": 50, "C": 100, "D": 500, "M": 1000}, 0, 0
    for ch in reversed(s.upper()):
        n = v[ch]
        total, prev = (total - n, prev) if n < prev else (total + n, n)
    return total


def body(txt: str) -> list[str]:
    a = re.search(r"\*\*\* ?START OF.*?\*\*\*", txt)
    b = re.search(r"\*\*\* ?END OF", txt)
    return txt[a.end() if a else 0: b.start() if b else len(txt)].splitlines()


NOTE = re.compile(r"\s*(\(\d+\)|\[\d+\])")


def paragraphs(lines: list[str], verse: bool) -> list[str]:
    """Blank-line separated blocks; verse keeps its line breaks, prose is joined."""
    out, cur = [], []
    for ln in lines + [""]:
        if ln.strip():
            cur.append(NOTE.sub("", ln.rstrip()).strip() if not verse else NOTE.sub("", ln.rstrip()))
        elif cur:
            out.append(("\n" if verse else " ").join(cur).strip())
            cur = []
    return [p for p in out if p and not re.fullmatch(r"[\W\d_]+", p)]


MBH_BOOKS = ["Ādi", "Sabhā", "Vana", "Virāṭa", "Udyoga", "Bhīṣma", "Droṇa", "Karṇa", "Śalya", "Sauptika", "Strī",
             "Śānti", "Anuśāsana", "Aśvamedhika", "Āśramavāsika", "Mausala", "Mahāprasthānika", "Svargārohaṇa"]


def mahabharata() -> dict:
    books = []
    for gid in (15474, 15475, 15476, 15477):
        lines = body(fetch(f"https://www.gutenberg.org/cache/epub/{gid}/pg{gid}.txt", f"gutenberg/{gid}.txt"))
        book = sec = None
        buf: list[str] = []

        def flush():
            if book is not None and sec is not None:
                ps = [p for p in paragraphs(buf, False) if not re.fullmatch(r"(END OF )?[A-Z ]+PARVA", p)]
                if ps:
                    books[-1]["chapters"].append({"path": f"{book}.{sec}", "name": f"Section {sec}", "verses": [[str(i + 1), "", "", p, ""] for i, p in enumerate(ps)]})
        for ln in lines:
            m = re.fullmatch(r"BOOK (\d+)", ln.strip())
            s = re.fullmatch(r"SECTION ([IVXLC]+)", ln.strip())
            d = re.fullmatch(r"(\d{1,3})", ln.strip())  # some books number sections with bare digits
            if not s and d and book is not None and int(d.group(1)) == (sec or 0) + 1:
                s = d
            if m:
                flush(); buf = []
                book, sec = int(m.group(1)), None
                books.append({"book": f"{book}. {MBH_BOOKS[book - 1]} Parva", "chapters": []})
            elif s and book is not None:
                flush(); buf = []
                sec = int(s.group(1)) if s.group(1).isdigit() else roman(s.group(1))
            elif sec is not None:
                buf.append(ln)
        flush()
    return {"id": "mbh", "title": "Mahābhārata", "translators": ["K. M. Ganguli (1883–96), public domain"],
            "source": "Project Gutenberg ebooks 15474–15477", "books": books}


def ramayana() -> dict:
    lines = body(fetch("https://www.gutenberg.org/cache/epub/24869/pg24869.txt", "gutenberg/24869.txt"))
    names = {1: "Bāla Kāṇḍa", 2: "Ayodhyā Kāṇḍa", 3: "Araṇya Kāṇḍa", 4: "Kiṣkindhā Kāṇḍa", 5: "Sundara Kāṇḍa", 6: "Yuddha Kāṇḍa"}
    books, book, canto, title, buf = [], None, None, "", []
    start = next(i for i, l in enumerate(lines) if l.startswith("Canto I."))  # skip the contents pages
    book = 1; books.append({"book": names[1], "chapters": []})

    def flush():
        if canto is not None:
            ps = paragraphs(buf, True)
            if ps:
                books[-1]["chapters"].append({"path": f"{book}.{canto}", "name": f"Canto {canto}. {title}".strip(), "verses": [[str(i + 1), "", "", p, ""] for i, p in enumerate(ps)]})
    for ln in lines[start:]:
        b = re.match(r"BOOK ([IVX]+)\.", ln.strip())
        c = re.match(r"Canto ([IVXLC]+)\.\s*(.*)", ln.strip())
        if b and roman(b.group(1)) in names and roman(b.group(1)) != book:
            flush(); buf = []; canto = None
            book = roman(b.group(1)); books.append({"book": names[book], "chapters": []})
        elif c:
            flush(); buf = []
            canto, title = roman(c.group(1)), NOTE.sub("", c.group(2)).strip(" .")
        elif re.match(r"^(FOOTNOTES|INDEX|ADDITIONAL NOTES)", ln.strip()):
            flush(); canto = None; break
        elif canto is not None:
            buf.append(ln)
    flush()
    return {"id": "vr", "title": "Vālmīki Rāmāyaṇa", "translators": ["R. T. H. Griffith (1870–74), public domain"],
            "source": "Project Gutenberg ebook 24869", "books": [b for b in books if b["chapters"]]}


def dutt(gid: int, pid: str, title: str, part_re: str, ch_re: str) -> dict:
    lines = body(fetch(f"https://www.gutenberg.org/cache/epub/{gid}/pg{gid}.txt", f"gutenberg/{gid}.txt"))
    starts = [i for i, l in enumerate(lines) if re.match(ch_re, l.strip())]
    # the real text starts at the second run of chapter I (the first is the contents)
    # the real text starts at the first chapter heading followed by real prose (the contents are dense)
    # the text starts at the last "Part I" (or "Chapter I") heading: everything before it is contents
    first = part_re or ch_re
    cands = [i for i, l in enumerate(lines) if not l.startswith(" ") and (m := re.match(first, l.strip())) and roman(m.group(1)) == 1]
    i0 = cands[-1] if part_re else cands[0]
    books, part, ch, name, buf = [{"book": "Harivaṃśa and Viṣṇu Parvas" if not part_re else "Part I", "chapters": []}], 1, None, "", []

    def flush():
        if ch is not None:
            ps = paragraphs(buf, False)
            if ps:
                books[-1]["chapters"].append({"path": f"{part}.{ch}", "name": name, "verses": [[str(i + 1), "", "", p, ""] for i, p in enumerate(ps)]})
    for ln in lines[i0:]:
        s = ln.strip()
        p = part_re and re.fullmatch(part_re, s)
        c = re.match(ch_re, s)
        if p and roman(p.group(1)) != part:
            flush(); buf = []; ch = None
            part = roman(p.group(1)); books.append({"book": f"Part {p.group(1)}", "chapters": []})
        elif c:
            flush(); buf = []
            if not part_re and ch and roman(c.group(1)) == 1:  # numbering restarts: a new book
                books.append({"book": "Bhaviṣya Parva", "chapters": []}); part += 1
            ch = roman(c.group(1)); name = s.rstrip(".").title()
        elif re.match(r"^(FOOTNOTES|INDEX)\b", s):
            break
        elif ch is not None:
            buf.append(ln)
    flush()
    return {"id": pid, "title": title, "translators": [f"M. N. Dutt ({'1896' if gid == 66208 else '1897'}), public domain"],
            "source": f"Project Gutenberg ebook {gid}", "books": [b for b in books if b["chapters"]]}


DD = "https://raw.githubusercontent.com/bhavykhatri/DharmicData/main/"


def dd(path: str) -> object:
    return json.loads(fetch(DD + urllib.parse.quote(path), "dharmic/" + path))


def lines_of(text: str) -> list[str]:
    return [l.strip() for l in re.split(r"\n\s*\n|\n", text) if l.strip()]


def vedas() -> list[dict]:
    packs = []
    # Atharva: 20 kāṇḍas of sūktas
    books = []
    for k in range(1, 21):
        chs = [{"path": f"{s['kaanda']}.{s['sukta']}", "name": f"Sūkta {s['sukta']}",
                "verses": [[str(i + 1), l, "", "", ""] for i, l in enumerate(lines_of(s["text"]))]} for s in dd(f"AtharvaVeda/atharvaveda_kaanda_{k}.json")]
        books.append({"book": f"Kāṇḍa {k}", "chapters": chs})
    packs.append({"id": "av", "title": "Atharva Veda (Śaunaka)", "translators": [], "books": books,
                  "source": "DharmicData (ODbL 1.0)"})
    sv = dd("Samaveda/Samaveda.json")["verses"]
    books: dict[str, dict] = {}
    for r in sv:
        bk = f"{r['part'].title()} · {r['book']}"
        ch = books.setdefault(bk, {})
        key = f"{r['chapter']} · {r['section']}"
        ch.setdefault(key, []).append([str(r["verse"]), "", "", r["text"].strip(), r.get("deity") or ""])
    packs.append({"id": "sv", "title": "Sāma Veda", "translators": ["R. T. H. Griffith (1893), public domain"], "source": "DharmicData (ODbL 1.0)",
                  "books": [{"book": b, "chapters": [{"path": f"{i}.{j}", "name": k, "verses": v} for j, (k, v) in enumerate(chs.items(), 1)]} for i, (b, chs) in enumerate(books.items(), 1)]})
    yv = dd("Yajurveda/vajasneyi_madhyadina_samhita.json")
    rows = yv if isinstance(yv, list) else next(v for v in yv.values() if isinstance(v, list))
    chs: dict[int, list] = {}
    for r in rows:
        chs.setdefault(int(r.get("chapter") or r.get("adhyaya") or 0), []).extend(
            t.strip() for t in re.findall(r".*?[।॥]\s?[०-९\d]+\s?[।॥]+", (r.get("text") or ""), re.S) if t.strip())
    packs.append({"id": "yv", "title": "Śukla Yajur Veda (Vājasaneyi Mādhyandina)", "translators": [], "source": "DharmicData (ODbL 1.0)",
                  "books": [{"book": "Saṃhitā", "chapters": [{"path": str(c), "name": f"Adhyāya {c}", "verses": [[str(i + 1), t, "", "", ""] for i, t in enumerate(ts) if t]} for c, ts in sorted(chs.items())]}]})
    return packs


MANAS = ["1_बाल_काण्ड", "2_अयोध्या_काण्ड", "3_अरण्य_काण्ड", "4_किष्किन्धा_काण्ड", "5_सुंदर_काण्ड", "6_लंका_काण्ड", "7_उत्तर_काण्ड"]


def manas() -> dict:
    books = []
    for f in MANAS:
        rows = dd(f"Ramcharitmanas/{f}_data.json")
        verses = []
        for r in rows:
            kind = r.get("type", "")
            for blk in re.split(r"\n\s*\n", (r.get("content") or "").strip()):
                pass
            text = re.sub(r"\n\s*\n", "\n", (r.get("content") or "").strip())
            if text:
                verses.append([kind, text, "", "", ""])
        # chunk the kāṇḍa into readable runs of 40 stanzas
        chs = [{"path": f"{f[0]}.{i // 40 + 1}", "name": f"{i + 1}–{min(i + 40, len(verses))}", "verses": verses[i:i + 40]} for i in range(0, len(verses), 40)]
        books.append({"book": f.split("_", 1)[1].replace("_", " "), "chapters": chs})
    return {"id": "rcm", "title": "Rāmacaritamānasa (Tulsīdās)", "translators": [], "source": "DharmicData (ODbL 1.0)", "books": books}


def main() -> int:
    OUT.mkdir(parents=True, exist_ok=True)
    packs = [mahabharata(), ramayana(),
             dutt(66208, "vp", "Viṣṇu Purāṇa", r"PART ([IVX]+)\.", r"SECTION ([IVXLC]+)\."),
             dutt(61937, "hv", "Harivaṃśa", "", r"CHAPTER ([IVXLC]+)\.")] + vedas() + [manas()]
    for p in packs:
        (OUT / f"{p['id']}.json").write_text(json.dumps(p, ensure_ascii=False), encoding="utf-8")
        n = sum(len(c["verses"]) for b in p["books"] for c in b["chapters"])
        print(f"  {p['id']}: {len(p['books'])} books, {sum(len(b['chapters']) for b in p['books'])} chapters, {n} units")
    return 0


if __name__ == "__main__":
    sys.exit(main())
