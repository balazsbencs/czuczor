# Distance fields on a grid, one field per material, and the way back to a small mesh.
# Every material is meshed on its own, so colours meet in a clean line instead of smearing across a triangle.
from __future__ import annotations

import base64
from typing import Callable, Sequence

import fast_simplification as fs
import numpy as np
from scipy.ndimage import map_coordinates
from skimage.measure import marching_cubes

Vec = Sequence[float]
Mesh = tuple  # points, triangles and what belongs to them
FAR = 9.0
V = lambda *a: np.array(a, np.float32)

# palette: colour, material (15 cloth, 16 gun metal, 17 camouflage, 8 fabric, 5 plastic, 14 glass, 4 glow, 18 skin); 100 + n takes the team tint
_P = dict(
    CAMO=([0.150, 0.142, 0.118], 17),
    WORK=([0.105, 0.098, 0.085], 15),
    VEST=([0.066, 0.068, 0.062], 15),
    WEB=([0.105, 0.100, 0.082], 8),
    BLK=([0.030, 0.031, 0.034], 5),
    GLV=([0.070, 0.064, 0.054], 15),
    PALM=([0.150, 0.112, 0.072], 15),
    LENS=([0.030, 0.016, 0.004], 14),
    PLA=([0.50, 0.48, 0.43], 5),
    TINT=([1.0, 1.0, 1.0], 115),
    TINTP=([0.92, 0.92, 0.92], 105),
    STRIP=([0.74, 0.73, 0.68], 5),
    BOOT=([0.095, 0.070, 0.046], 15),
    SOLE=([0.020, 0.020, 0.021], 5),
    MET=([0.23, 0.23, 0.24], 16),
    PACK=([0.128, 0.112, 0.082], 15),
    POUCH=([0.098, 0.094, 0.076], 15),
    LED=([1.0, 0.86, 0.62], 4),
    HOSE=([0.020, 0.021, 0.023], 5),
    LEATHER=([0.200, 0.105, 0.048], 15),
    SKIN=([0.36, 0.215, 0.150], 18),
    HAIR=([0.060, 0.038, 0.024], 18),
    LIP=([0.270, 0.125, 0.095], 18),
)
NAMES = list(_P)
PAL = list(_P.values())
for _i, _n in enumerate(NAMES):
    globals()[_n] = _i


def smin(a: np.ndarray, b: np.ndarray, k: float) -> np.ndarray:
    if k <= 0:
        return np.minimum(a, b)
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b * (1 - h) + a * h - k * h * (1 - h)


# ---------- shapes ----------
def rot(P: np.ndarray, c: Vec, rx: float = 0, ry: float = 0, rz: float = 0) -> np.ndarray:
    q = P - V(*c)
    for ax, a in ((1, ry), (0, rx), (2, rz)):
        if a:
            i, j = [(1, 2), (2, 0), (0, 1)][ax]
            ca, sa = np.cos(-a), np.sin(-a)
            u, v = q[..., i] * ca - q[..., j] * sa, q[..., i] * sa + q[..., j] * ca
            q = q.copy()
            q[..., i] = u
            q[..., j] = v
    return q


def cap(P: np.ndarray, a: Vec, b: Vec, r: float, r2: float | None = None) -> np.ndarray:
    a, b = V(*a), V(*b)
    pa = P - a
    ba = b - a
    h = np.clip((pa @ ba) / max(float(ba @ ba), 1e-9), 0, 1)
    return np.linalg.norm(pa - h[..., None] * ba, axis=-1) - (r if r2 is None else r + (r2 - r) * h)


def ell(P: np.ndarray, c: Vec, r: Vec) -> np.ndarray:
    q = (P - V(*c)) / V(*r)
    k = np.linalg.norm(q, axis=-1)
    k2 = np.linalg.norm(q / V(*r), axis=-1) + 1e-6
    return k * (k - 1) / k2


def box(
    P: np.ndarray, c: Vec, s: Vec, r: float = 0.01, bend: float = 0, **k: float
) -> np.ndarray:  # bend: the sides fall back as x grows, to wrap a flat thing round a body
    q = rot(P, c, **k)
    if bend:
        q = q.copy()
        q[..., 2] -= bend * q[..., 0] ** 2
    q = np.abs(q) - V(*s) / 2 + r
    return np.linalg.norm(np.maximum(q, 0), axis=-1) + np.minimum(q.max(-1), 0) - r


def cyl(P: np.ndarray, c: Vec, r: float, h: float, ax: int = 2, rd: float = 0.004, **k: float) -> np.ndarray:
    q = rot(P, c, **k)
    o = [i for i in range(3) if i != ax]
    d = np.stack([np.linalg.norm(q[..., o], axis=-1) - r + rd, np.abs(q[..., ax]) - h / 2 + rd], -1)
    return np.linalg.norm(np.maximum(d, 0), axis=-1) + np.minimum(d.max(-1), 0) - rd


def ring(P: np.ndarray, c: Vec, R: float, r: float, ax: int = 2, **k: float) -> np.ndarray:  # torus
    q = rot(P, c, **k)
    o = [i for i in range(3) if i != ax]
    return np.hypot(np.linalg.norm(q[..., o], axis=-1) - R, q[..., ax]) - r


def tube(P: np.ndarray, c: Vec, rx: float, rz: float) -> np.ndarray:  # endless upright oval
    u, w = (P[..., 0] - c[0]) / rx, (P[..., 2] - c[2]) / rz  # the radii may change with height
    k, k2 = np.hypot(u, w), np.hypot(u / rx, w / rz) + 1e-6
    return k * (k - 1) / k2


def ribbon(
    P: np.ndarray, pts: list[Vec], x: float, w: float, t: float, r: float = 0.002
) -> np.ndarray:  # strap of width w along x that follows a path in the (y, z) plane
    q = P[..., 1:]
    d = None
    for a, b in zip(pts, pts[1:]):
        a, b = V(*a), V(*b)
        pa = q - a
        ba = b - a
        h = np.clip((pa @ ba) / float(ba @ ba), 0, 1)
        e = np.linalg.norm(pa - h[..., None] * ba, axis=-1)
        d = e if d is None else np.minimum(d, e)
    return both(d - t / 2, np.abs(P[..., 0] - x) - w / 2, r)


def both(a: np.ndarray, b: np.ndarray, r: float = 0.002) -> np.ndarray:  # intersection with a softened edge
    a, b = a + r, b + r
    return np.hypot(np.maximum(a, 0), np.maximum(b, 0)) + np.minimum(np.maximum(a, b), 0) - r


band = lambda P, y, h: np.abs(P[..., 1] - y) - h / 2


def creases(
    P: np.ndarray, amp: float, fy: float, seed: int = 0, c: tuple[float, float] = (0, 0)
) -> np.ndarray:  # folds that run round a limb and break up as they go
    th = np.arctan2(P[..., 0] - c[0], P[..., 2] - c[1])
    y = P[..., 1]
    o = 0
    for i, (f, m, w) in enumerate(((1.0, 1, 0.55), (0.62, 2, 0.30), (1.7, 1, 0.22))):
        a = f * fy * y + (m if i % 2 else -m) * th + 1.5 * np.sin(th + seed + i) + 1.1 * np.sin(2 * th - 1.7 * seed + 7 * y + i * 2.1)
        o = o + w * (1 - np.abs(np.sin(a * 0.5))) ** 2
    return amp * o


class Field:
    def __init__(s, lo: Vec, hi: Vec, h: float, fine: bool = False) -> None:  # fine: the detailed mesh, for desktop browsers only
        s.h, s.lo, s.fine = h, V(*lo), fine
        n = np.ceil((V(*hi) - s.lo) / h).astype(int) + 1
        s.n = n
        s.P = np.stack(np.meshgrid(*[s.lo[i] + np.arange(n[i]) * h for i in range(3)], indexing="ij"), -1).astype(np.float32)
        s.L = {}

    def layer(s, col: int) -> np.ndarray:
        return s.L.setdefault(col, np.full(tuple(s.n), FAR, np.float32))

    def put(
        s, f: Callable[[np.ndarray], np.ndarray], col: int, k: float = 0.004, at: tuple[Vec, float] | None = None, cut: bool = False
    ) -> None:  # f(P) -> distance; at = (centre, reach) limits the work to a small block
        sl = (slice(None),) * 3
        if at is not None:
            c, r = V(*at[0]), V(*np.broadcast_to(at[1], 3)) + 0.03
            a = np.clip(((c - r - s.lo) / s.h).astype(int), 0, s.n)
            b = np.clip(((c + r - s.lo) / s.h).astype(int) + 2, 0, s.n)
            if (b <= a).any():
                return s
            sl = tuple(slice(int(i), int(j)) for i, j in zip(a, b))
        L = s.layer(col)
        d = f(s.P[sl]).astype(np.float32)
        L[sl] = np.maximum(L[sl], -d) if cut else smin(L[sl], d, k)
        return s

    def box(s, c: Vec, size: Vec, col: int, r: float = 0.006, k: float = 0.003, cut: bool = False, **o: float) -> None:
        return s.put(lambda P: box(P, c, size, r, **o), col, k, (c, float(np.linalg.norm(size)) / 2 + 0.01), cut)

    def ell(s, c: Vec, r: Vec, col: int, k: float = 0.004, cut: bool = False) -> None:
        return s.put(lambda P: ell(P, c, r), col, k, (c, max(r)), cut)

    def cyl(s, c: Vec, r: float, h: float, ax: int, col: int, k: float = 0.002, rd: float = 0.002, cut: bool = False, **o: float) -> None:
        return s.put(lambda P: cyl(P, c, r, h, ax, rd, **o), col, k, (c, float(np.hypot(r, h / 2)) + 0.005), cut)

    def ring(s, c: Vec, R: float, r: float, ax: int, col: int, k: float = 0.002, **o: float) -> None:
        return s.put(lambda P: ring(P, c, R, r, ax, **o), col, k, (c, R + r))

    def cap(s, a: Vec, b: Vec, r: float, col: int, k: float = 0.003, r2: float | None = None, cut: bool = False) -> None:
        c = [(x + y) / 2 for x, y in zip(a, b)]
        reach = [abs(x - y) / 2 + max(r, r2 or 0) for x, y in zip(a, b)]
        return s.put(lambda P: cap(P, a, b, r, r2), col, k, (c, reach), cut)

    def line(s, pts: list[Vec], r: float, col: int, k: float = 0.001) -> None:
        for a, b in zip(pts, pts[1:]):
            s.cap(a, b, r, col, k)
        return s


def sample(g: np.ndarray, v: np.ndarray, f: Field) -> np.ndarray:
    return map_coordinates(g, ((v - f.lo) / f.h).T, order=1, mode="nearest")


def buried(f: Field, col: int, v: np.ndarray) -> np.ndarray:  # deepest any other material covers these points
    o = [sample(d, v, f) for c, d in f.L.items() if c != col]
    return np.min(o, 0) if o else np.full(len(v), FAR)


def surface(f: Field) -> Mesh:
    V_, T_, n0 = [], [], 0
    for i, (col, d) in enumerate(f.L.items()):
        if d.min() >= 0:
            continue
        v, t, _, _ = marching_cubes(d, 0, spacing=(f.h,) * 3)
        v = v + f.lo
        t = t[:, ::-1]
        t = t[(buried(f, col, v) > -f.h * 1.3)[t].any(1)]  # nobody sees the cloth under a vest
        if not len(t):
            continue
        use, inv = np.unique(t, return_inverse=True)
        v = v[use]
        t = inv.reshape(-1, 3)
        v = v + V(col * 4.0, 0, 0)
        V_.append(v)
        T_.append(t + n0)
        n0 += len(v)  # materials are kept apart while the mesh is thinned out
    return np.concatenate(V_).astype(np.float32), np.concatenate(T_).astype(np.int32)


def thin(f: Field, mesh: Mesh, tris: int, pivot: Vec) -> Mesh:
    v, t = mesh
    if len(t) > tris:
        v, t = fs.simplify(v, t, target_reduction=1 - tris / len(t), agg=5)
    use, inv = np.unique(t, return_inverse=True)
    v = v[use]
    t = inv.reshape(-1, 3)
    c = np.rint((v[:, 0] - (f.lo[0] + f.n[0] * f.h / 2)) / 4.0).astype(int)
    v = v - np.stack([c * 4.0, c * 0, c * 0], 1)
    n = np.zeros_like(v)
    every = np.minimum.reduce(list(f.L.values()))
    for col in np.unique(c):
        m = c == col
        d = f.L[col]
        e = f.h * 0.8
        g = np.stack(
            [sample(d, v[m] + V(*(e * (i == j) for j in range(3))), f) - sample(d, v[m] - V(*(e * (i == j) for j in range(3))), f) for i in range(3)], 1
        )
        n[m] = g / (np.linalg.norm(g, axis=1, keepdims=True) + 1e-9)
    ao = np.ones(len(v))
    for s, w in ((0.007, 0.20), (0.018, 0.24), (0.04, 0.24), (0.08, 0.20)):
        ao -= np.clip(s - sample(every, v + n * s, f), 0, s) / s * w
    fn = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])
    flip = (fn * n[t].sum(1)).sum(1) < 0
    t = np.where(flip[:, None], t[:, ::-1], t)
    return dict(v=v - V(*pivot), n=n, t=t, c=c, ao=np.clip(ao, 0.16, 1))


def finish(f: Field, budgets: dict[int, int], pivot: Vec) -> dict:
    mesh = surface(f)
    return [thin(f, mesh, b, pivot) for b in budgets]


def enc(a: np.ndarray) -> str:
    return base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()


def pack(m: dict) -> dict:
    if len(m["v"]) >= 65536:
        raise ValueError("a part has too many points for 16-bit indices")
    if np.abs(m["v"]).max() >= 1.3:
        raise ValueError("a part reaches further than 1.3 m from its joint")
    return dict(
        nv=len(m["v"]),
        p=enc((m["v"] * 25000).astype(np.int16)),
        n=enc((m["n"] * 127).astype(np.int8)),
        i=enc(m["t"].astype(np.uint16)),
        c=enc(m["c"].astype(np.uint8)),
        a=enc((m["ao"] * 255).astype(np.uint8)),
    )
