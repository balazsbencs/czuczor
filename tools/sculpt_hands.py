# First-person gloved forearm and hand. Wrist at the origin, fingers towards -z, back of the hand up.
import numpy as np

from sculpt_field import *
from sculpt_field import BLK, GLV, HOSE, LENS, MET, PALM, POUCH, STRIP, TINT, WEB, WORK

HAND_TRIS = 22000
KNUCKLE = [0.92, 1.05, 1.0, 0.8]


def finger(f: Field, x: float, l: float, kind: str, i: int) -> None:
    if kind == "grip":
        a, b, c, d = (x, 0.004, -0.050), (x, -0.003, -0.050 - 0.036 * l), (x, -0.034, -0.050 - 0.041 * l), (x, -0.050, -0.050 - 0.018 * l)
    else:
        a, b, c, d = (x, 0.004, -0.050), (x, 0.012, -0.050 - 0.036 * l), (x, -0.002, -0.050 - 0.066 * l), (x, -0.026, -0.050 - 0.078 * l)
    f.cap(a, b, 0.0122, GLV, 0.004, 0.0114)
    f.cap(b, c, 0.0113, GLV, 0.0015, 0.0104)
    f.cap(c, d, 0.0105, GLV, 0.0015, 0.0094)
    mid = lambda p, q, t: tuple(u + (v - u) * t for u, v in zip(p, q))
    for p, q, r in ((a, b, 0.0128), (b, c, 0.0117), (c, d, 0.0108)):  # stitched rings between the joints
        for t in (0.30, 0.72):
            m, n = mid(p, q, t - 0.025), mid(p, q, t + 0.025)
            f.cap(m, n, r - 0.0008, GLV, 0.0008)
    f.ell((b[0], b[1] + 0.0060, b[2]), (0.0100, 0.0078, 0.0125), BLK, 0.001)
    f.ell((a[0], a[1] + 0.0110, a[2] - 0.002), (0.0112, 0.0090, 0.0140), BLK, 0.002)
    f.box((b[0], b[1] + 0.0125, b[2]), (0.011, 0.003, 0.003), HOSE, 0.001, 0)
    f.cap(mid(c, d, 0.45), (d[0], d[1], d[2]), 0.0108, PALM, 0, 0.0098)  # leather fingertips


def hand(kind: str) -> dict:
    f = Field((-0.078, -0.095, -0.175), (0.082, 0.080, 0.400), 0.0020)
    axis = ((0, -0.004, 0.09), (0, -0.02, 0.42))

    def sleeve(P: np.ndarray) -> np.ndarray:
        q = P[..., [0, 2, 1]]
        return cap(P, *axis, 0.045, 0.062) - creases(q, 0.010, 88, 2.0) * np.clip((P[..., 2] - 0.06) * 9, 0.2, 1)

    along = lambda P, z, w: np.abs(P[..., 2] - z) - w / 2
    f.put(lambda P: np.maximum(sleeve(P), 0.098 - P[..., 2]), WORK, 0.003)
    f.put(lambda P: both(cap(P, *axis, 0.0485, 0.064), along(P, 0.108, 0.022), 0.003), WORK, 0.002)  # cuff
    f.put(lambda P: both(sleeve(P) - 0.0030, along(P, 0.182, 0.050), 0.002), TINT, 0)  # team band, stitched
    for z in (0.160, 0.204):
        f.put(lambda P: both(sleeve(P) - 0.0042, along(P, z, 0.0035), 0.001), STRIP, 0)
    f.cap((0, 0, 0.036), (0, -0.004, 0.102), 0.0355, GLV, 0.008, 0.0385)  # glove cuff with a strap
    f.put(lambda P: both(cap(P, (0, 0, 0.04), (0, -0.004, 0.10), 0.0385, 0.041), along(P, 0.072, 0.024), 0.002), BLK, 0)
    f.box((0.004, 0.037, 0.072), (0.030, 0.009, 0.030), WEB, 0.003, 0)
    f.box((0.022, 0.037, 0.072), (0.008, 0.011, 0.032), HOSE, 0.003, 0)
    f.put(lambda P: np.abs(cap(P, (0, 0, 0.04), (0, -0.004, 0.10), 0.0385, 0.0405)) - 0.0012 + np.maximum(np.abs(P[..., 2] - 0.093) - 0.0012, 0) * 4, WEB, 0)
    f.box((0, 0.001, -0.006), (0.086, 0.036, 0.100), GLV, 0.016, 0.014)
    f.box((0, -0.014, -0.008), (0.070, 0.010, 0.078), PALM, 0.004, 0.003)
    f.put(lambda P: box(P, (0, 0.0215, -0.036), (0.080, 0.015, 0.030), 0.007, rx=0.06), BLK, 0.002, ((0, 0.0215, -0.036), 0.06))  # hard knuckle guard
    for i in range(3):
        f.box((0, 0.0215, -0.004 + i * 0.012), (0.052 - i * 0.006, 0.010, 0.0065), BLK, 0.003, 0)
    f.box((0, 0.0285, -0.036), (0.034, 0.004, 0.010), HOSE, 0.001, 0)
    for s in (-1, 1):
        f.cap((s * 0.036, 0.016, -0.020), (s * 0.026, 0.020, 0.030), 0.0016, WEB, 0)
    for i in range(4):
        finger(f, -0.031 + i * 0.0208, KNUCKLE[i], kind, i)
    t = (0.050, -0.012, -0.030)
    tip = (0.040, -0.030, -0.066) if kind == "grip" else (0.052, -0.004, -0.072)
    f.cap((0.028, -0.004, 0.020), t, 0.0175, GLV, 0.012, 0.0140)
    f.cap(t, tip, 0.0134, GLV, 0.002, 0.0112)
    f.ell((0.056, -0.004, -0.032), (0.0095, 0.0100, 0.0135), BLK, 0.001)
    f.cap(tuple(u + (v - u) * 0.55 for u, v in zip(t, tip)), tip, 0.0130, PALM, 0, 0.0117)
    if kind == "hold":  # field watch over the sleeve
        f.put(lambda P: both(sleeve(P) - 0.0030, along(P, 0.136, 0.022), 0.002), HOSE, 0)
        c = (0, 0.049, 0.136)
        f.cyl(c, 0.0215, 0.013, 1, BLK, rd=0.003)
        f.cyl((0, 0.0545, 0.136), 0.0170, 0.004, 1, LENS, rd=0.001)
        f.ring((0, 0.0560, 0.136), 0.0188, 0.0022, 1, MET)
        f.cyl((0.024, 0.049, 0.136), 0.0032, 0.007, 0, MET)
    return finish(f, [HAND_TRIS], (0, 0, 0))[0]
