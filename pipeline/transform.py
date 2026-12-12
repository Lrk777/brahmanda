"""Transform: enrich validated records with realm, graph metrics and search keys.
Standard library only, so the metrics are easy to read and test."""
from __future__ import annotations

import unicodedata
from collections import defaultdict, deque

from .schema import Sources


def fold(text: str) -> str:
    """Diacritic-insensitive search key: 'Brahmāṇḍa' -> 'brahmanda'."""
    d = unicodedata.normalize("NFD", text.lower())
    return "".join(c for c in d if not unicodedata.combining(c)).replace("'", "")


def words(text: str) -> str:
    """Whole-word match key: 'Who is Hanumān's guru?' -> ' who is hanuman s guru '.

    The page's Ask fallback runs the same steps on the question (lower case,
    drop accents, anything not a-z/0-9 becomes a space), then looks for
    ' <key> ' inside it, so 'Diti' never matches inside 'tradition'.
    """
    d = unicodedata.normalize("NFD", text.lower())
    plain = "".join(c if "a" <= c <= "z" or "0" <= c <= "9" else " " for c in d if not unicodedata.combining(c))
    return " " + " ".join(plain.split()) + " "


def mentions(question: str, keys: dict[str, list[str]]) -> list[str]:
    """Ids whose name or id appears as whole words, in question order, longest name first on overlap."""
    q = words(question)
    hits = []
    for fid, ks in keys.items():
        pos = [q.find(k) for k in ks if k.strip() and q.find(k) >= 0]
        if pos:
            hits.append((min(pos), -max(len(k) for k in ks if q.find(k) >= 0), fid))
    hits.sort()
    out, taken = [], []
    for at, neg, fid in hits:
        span = (at, at - neg)
        if any(a <= span[0] and span[1] <= b for a, b in taken):
            continue
        taken.append(span)
        out.append(fid)
    return out


def adjacency(ids: list[str], edges: list[tuple[str, str]]) -> dict[str, set[str]]:
    adj: dict[str, set[str]] = {i: set() for i in ids}
    for a, b in edges:
        adj[a].add(b)
        adj[b].add(a)
    return adj


def bfs_path(adj: dict[str, set[str]], a: str, b: str, avoid: set[str] | None = None) -> list[str] | None:
    """Shortest path a→b; nodes in `avoid` may be endpoints but never intermediates."""
    avoid = avoid or set()
    prev = {a: None}
    q = deque([a])
    while q:
        n = q.popleft()
        if n == b:
            path = [n]
            while prev[path[-1]] is not None:
                path.append(prev[path[-1]])
            return path[::-1]
        for m in sorted(adj[n]):
            if m not in prev and (m == b or m not in avoid):
                prev[m] = n
                q.append(m)
    return None


def betweenness(adj: dict[str, set[str]]) -> dict[str, float]:
    """Brandes (2001) for unweighted undirected graphs, normalised to 0..1."""
    cb = dict.fromkeys(adj, 0.0)
    for s in adj:
        stack, pred = [], {v: [] for v in adj}
        sigma = dict.fromkeys(adj, 0)
        sigma[s] = 1
        dist = dict.fromkeys(adj, -1)
        dist[s] = 0
        q = deque([s])
        while q:
            v = q.popleft()
            stack.append(v)
            for w in adj[v]:
                if dist[w] < 0:
                    dist[w] = dist[v] + 1
                    q.append(w)
                if dist[w] == dist[v] + 1:
                    sigma[w] += sigma[v]
                    pred[w].append(v)
        delta = dict.fromkeys(adj, 0.0)
        while stack:
            w = stack.pop()
            for v in pred[w]:
                delta[v] += sigma[v] / sigma[w] * (1 + delta[w])
            if w != s:
                cb[w] += delta[w]
    n = len(adj)
    scale = 1 / ((n - 1) * (n - 2)) if n > 2 else 1
    return {k: v * scale for k, v in cb.items()}  # undirected: /2 then *2/((n-1)(n-2))


def eccentricity_stats(adj: dict[str, set[str]]) -> tuple[int, float]:
    """Graph diameter and mean shortest-path length."""
    diameter, total, pairs = 0, 0, 0
    for s in adj:
        dist = {s: 0}
        q = deque([s])
        while q:
            v = q.popleft()
            for w in adj[v]:
                if w not in dist:
                    dist[w] = dist[v] + 1
                    q.append(w)
        diameter = max(diameter, max(dist.values()))
        total += sum(dist.values())
        pairs += len(dist) - 1
    return diameter, (total / pairs if pairs else 0.0)


def realm_of(s: Sources) -> dict[str, str]:
    member_of = {m: r.id for r in s.realms for m in r.members}
    by_cat = {c: r.id for r in s.realms for c in r.categories}
    return {f.id: member_of.get(f.id) or by_cat[f.category.value] for f in s.figures}


def aura_of(s: Sources) -> dict[str, str]:
    explicit = {i: a for a, lst in s.auras.items() for i in lst}
    return {f.id: explicit.get(f.id) or s.aura_defaults[f.category.value] for f in s.figures}
