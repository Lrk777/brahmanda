"""Layout: a seeded force simulation where every figure is held inside its house
of a North-Indian kuṇḍalī. Same input -> same coordinates (deterministic)."""
from __future__ import annotations

import math
import random

S = 1000.0  # half-side of the chart square, in world units
P = {
    "TL": (-S, -S), "TR": (S, -S), "BR": (S, S), "BL": (-S, S),
    "T": (0, -S), "R": (S, 0), "B": (0, S), "L": (-S, 0), "C": (0, 0),
    "q1": (-S / 2, -S / 2), "q2": (S / 2, -S / 2), "q3": (S / 2, S / 2), "q4": (-S / 2, S / 2),
}
# Houses run counter-clockwise from the top kite (house 1, the lagna).
HOUSES = {
    1: ["T", "q2", "C", "q1"], 2: ["TL", "T", "q1"], 3: ["TL", "q1", "L"],
    4: ["L", "q1", "C", "q4"], 5: ["L", "q4", "BL"], 6: ["BL", "q4", "B"],
    7: ["B", "q4", "C", "q3"], 8: ["B", "q3", "BR"], 9: ["BR", "q3", "R"],
    10: ["R", "q3", "C", "q2"], 11: ["R", "q2", "TR"], 12: ["TR", "q2", "T"],
}


def polygon(house: int) -> list[tuple[float, float]]:
    return [P[k] for k in HOUSES[house]]


def centroid(poly):
    return (sum(p[0] for p in poly) / len(poly), sum(p[1] for p in poly) / len(poly))


def shrink(poly, k: float):
    cx, cy = centroid(poly)
    return [(cx + (x - cx) * k, cy + (y - cy) * k) for x, y in poly]


def inside(pt, poly) -> bool:
    x, y = pt
    hit = False
    for i in range(len(poly)):
        (x1, y1), (x2, y2) = poly[i], poly[(i + 1) % len(poly)]
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
            hit = not hit
    return hit


def clamp(pt, poly):
    if inside(pt, poly):
        return pt
    best, bd = pt, math.inf
    for i in range(len(poly)):
        (x1, y1), (x2, y2) = poly[i], poly[(i + 1) % len(poly)]
        dx, dy = x2 - x1, y2 - y1
        t = max(0.0, min(1.0, ((pt[0] - x1) * dx + (pt[1] - y1) * dy) / (dx * dx + dy * dy)))
        q = (x1 + t * dx, y1 + t * dy)
        d = (q[0] - pt[0]) ** 2 + (q[1] - pt[1]) ** 2
        if d < bd:
            best, bd = q, d
    return best


def layout(nodes: dict[str, int], edges: list[tuple[str, str]], seed: int = 108, iters: int = 360) -> dict[str, tuple[float, float]]:
    """nodes: id -> house (0 = centre). Returns id -> (x, y)."""
    rnd = random.Random(seed)
    polys = {h: shrink(polygon(h), 0.80) for h in HOUSES}
    pos: dict[str, list[float]] = {}
    for nid in sorted(nodes):
        h = nodes[nid]
        if h == 0:
            pos[nid] = [0.0, 0.0]
            continue
        poly = polys[h]
        xs, ys = [p[0] for p in poly], [p[1] for p in poly]
        while True:
            pt = (rnd.uniform(min(xs), max(xs)), rnd.uniform(min(ys), max(ys)))
            if inside(pt, poly):
                pos[nid] = list(pt)
                break
    ids = sorted(pos)
    for it in range(iters):
        t = 1 - it / iters
        disp = {i: [0.0, 0.0] for i in ids}
        for a_i, a in enumerate(ids):
            ax, ay = pos[a]
            for b in ids[a_i + 1:]:
                dx, dy = ax - pos[b][0], ay - pos[b][1]
                d2 = dx * dx + dy * dy + 1e-6
                if d2 < 200 * 200:
                    f = 5200.0 / d2
                    disp[a][0] += dx * f; disp[a][1] += dy * f
                    disp[b][0] -= dx * f; disp[b][1] -= dy * f
        for a, b in edges:
            if nodes[a] != nodes[b]:
                continue
            dx, dy = pos[b][0] - pos[a][0], pos[b][1] - pos[a][1]
            d = math.hypot(dx, dy) + 1e-6
            f = (d - 110) * 0.03 / d
            disp[a][0] += dx * f; disp[a][1] += dy * f
            disp[b][0] -= dx * f; disp[b][1] -= dy * f
        for i in ids:
            h = nodes[i]
            if h == 0:
                continue
            cx, cy = centroid(polys[h])
            disp[i][0] += (cx - pos[i][0]) * 0.012
            disp[i][1] += (cy - pos[i][1]) * 0.012
            step = 18 * t + 1
            m = math.hypot(*disp[i])
            if m > step:
                disp[i] = [disp[i][0] / m * step, disp[i][1] / m * step]
            p = clamp((pos[i][0] + disp[i][0], pos[i][1] + disp[i][1]), polys[h])
            pos[i] = [p[0], p[1]]
    return {i: (round(p[0], 1), round(p[1], 1)) for i, p in pos.items()}
