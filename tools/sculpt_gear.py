# Extra shapes for the detailed players that only desktop browsers show: a second head for each team, folds, straps and small kit.
# The light mesh (phones, and far away) never uses this file, apart from the second heads. Keep everything inside the outline of
# sculpt_people.py: an edge that is visible but cannot be hit is unfair.
import numpy as np
from sculpt_field import *
from sculpt_field import BLK, HAIR, HOSE, LED, LENS, LIP, MET, PACK, PLA, POUCH, SKIN, STRIP, TINT, TINTP, VEST, WEB

SIDES = (-1, 1)


# ---------- cloth ----------
def fine_folds(P: np.ndarray, amp: float, seed: int) -> np.ndarray:  # broad folds with thinner ones between them
    return creases(P, amp, 105, seed) + creases(P, amp * 0.45, 230, seed + 5)


def fine_gaiter(f: Field, col: int) -> None:  # a long scarf wound round the neck: many thin turns that cross each other
    turns = [(1.462 + i * 0.0145, 0.083 - i * 0.0028, 0.0125 - i * 0.0004, 0.17 * np.sin(i * 2.3 + 0.6), 0.15 * np.sin(i * 1.7)) for i in range(7)]

    def g(P: np.ndarray) -> np.ndarray:
        d = cap(P, (0, 1.44, 0.014), (0, 1.57, 0.004), 0.068, 0.060)
        for y, R, r, t, z in turns:
            d = smin(d, ring(P, (0, y, 0.006), R, r, 1, rx=t, rz=z), 0.003)
        return d - fine_folds(P, 0.0065, 4)

    f.put(g, col, at=((0, 1.50, 0.01), (0.13, 0.10, 0.13)))


def face_scarf(f: Field) -> None:  # pulled over the nose: tight on the bridge, loose under the chin, with a rolled hem
    base = lambda P: smin(ell(P, (0, 1.605, -0.034), (0.074, 0.062, 0.081)), ell(P, (0, 1.636, -0.100), (0.017, 0.024, 0.019)), 0.024)
    edge = lambda P: P[..., 1] - 1.650 + P[..., 2] * 0.10
    cloth = lambda P: base(P) - fine_folds(P, 0.0075, 3) * np.clip(1.665 - P[..., 1], 0.015, 0.08) * 12
    at = ((0, 1.60, -0.03), 0.11)
    f.put(lambda P: np.maximum(cloth(P), edge(P)), TINT, 0.004, at)
    f.put(lambda P: np.hypot(np.maximum(np.abs(base(P) - 0.001) - 0.001, 0), edge(P) + 0.003) - 0.0032, TINT, 0.002, at)


# ---------- faces ----------
SKULL = lambda P: smin(ell(P, (0, 1.676, 0.002), (0.079, 0.106, 0.097)), ell(P, (0, 1.608, -0.034), (0.056, 0.058, 0.063)), 0.045)


def face(f: Field) -> None:
    at = ((0, 1.64, -0.08), 0.09)
    f.put(SKULL, SKIN, 0.01)
    f.put(lambda P: cap(P, (0, 1.485, 0.016), (0, 1.60, 0.004), 0.054, 0.053), SKIN, 0.03, ((0, 1.54, 0), 0.11))
    f.cap((0, 1.672, -0.093), (0, 1.643, -0.108), 0.0075, SKIN, 0.010, 0.0105)  # nose
    for s in SIDES:
        f.ell((s * 0.0105, 1.6405, -0.1010), (0.0070, 0.0065, 0.0085), SKIN, 0.004)
        f.ell((s * 0.0055, 1.6335, -0.1085), (0.0026, 0.0022, 0.0040), SKIN, 0.001, cut=True)  # nostrils
        f.ell((s * 0.044, 1.652, -0.066), (0.024, 0.017, 0.020), SKIN, 0.018)  # cheekbone
        f.cap((s * 0.010, 1.698, -0.092), (s * 0.044, 1.698, -0.076), 0.0080, SKIN, 0.010)  # brow
        f.cap((s * 0.0165, 1.6375, -0.0965), (s * 0.0290, 1.6120, -0.0880), 0.0016, SKIN, 0.004, cut=True)  # fold beside the mouth
    f.put(lambda P: ell(P, (0, 1.6160, -0.0965), (0.0215, 0.0046, 0.0092)), LIP, 0, at)
    f.put(lambda P: ell(P, (0, 1.6068, -0.0955), (0.0190, 0.0054, 0.0096)), LIP, 0, at)
    for col in (SKIN, LIP):
        f.cap((-0.0215, 1.6116, -0.1050), (0.0215, 1.6116, -0.1050), 0.0014, col, 0, cut=True)
    f.ell((0, 1.580, -0.084), (0.021, 0.016, 0.016), SKIN, 0.014)  # chin


def hair(f: Field, beard: bool) -> None:
    rough = lambda P: creases(P, 0.0022, 260, 2) + creases(P, 0.0014, 480, 7)
    f.put(lambda P: np.maximum(SKULL(P) - 0.0035 - rough(P), np.maximum(0.012 - P[..., 2], 1.606 + P[..., 2] * 0.10 - P[..., 1])), HAIR, 0)  # nape
    if beard:
        mouth = lambda P: ell(P, (0, 1.6115, -0.100), (0.0245, 0.0100, 0.030))
        line = lambda P: P[..., 1] - 1.630 - np.clip(np.abs(P[..., 0]) - 0.040, 0, 0.05) * 1.5 - np.clip(0.012 - np.abs(P[..., 0]), 0, 1) * 0.1
        jaw = lambda P: smin(SKULL(P), ell(P, (0, 1.580, -0.084), (0.021, 0.016, 0.016)), 0.014)
        f.put(
            lambda P: np.maximum(np.maximum(jaw(P) - 0.0055 - rough(P), line(P)), np.maximum(P[..., 2] - 0.014, -mouth(P))), HAIR, 0, ((0, 1.60, -0.04), 0.10)
        )


def glasses(f: Field, frame: int) -> None:  # one wrap-round lens
    at = ((0, 1.68, -0.08), 0.10)
    tall = (
        lambda P: 0.0215 - np.clip(np.abs(P[..., 0]) - 0.030, 0, 1) ** 2 * 6.5 - 0.0125 * np.exp(-((P[..., 0] / 0.0115) ** 2))
    )  # lower towards the temples, cut out over the nose
    wrap = lambda P: np.abs(P[..., 2] + 0.1025 - 5.6 * P[..., 0] ** 2)
    edge = lambda P: np.maximum(np.abs(P[..., 0]) - 0.0720, np.maximum(1.6985 - 2 * 0.0105 - tall(P) - P[..., 1], P[..., 1] - 1.6985))
    f.put(lambda P: np.maximum(wrap(P) - 0.0022, edge(P)), LENS, 0, at)
    f.put(lambda P: box(P, (0, 1.7005, -0.1030), (0.150, 0.0062, 0.0105), 0.0030, bend=5.6), frame, 0, at)
    f.put(lambda P: np.maximum(np.maximum(wrap(P) - 0.0034, np.abs(edge(P) + 0.0002) - 0.0016), P[..., 1] - 1.6985), frame, 0, at)  # thin rim
    for s in SIDES:
        f.cap((s * 0.0085, 1.6780, -0.1020), (s * 0.0100, 1.6660, -0.0980), 0.0026, frame, 0.001)
    for s in SIDES:
        f.line(((s * 0.074, 1.6990, -0.0705), (s * 0.084, 1.6900, -0.0300), (s * 0.086, 1.6820, 0.0050)), 0.0034, frame)


def dust_mask(f: Field) -> None:  # moulded cup with a valve and two straps
    at = ((0, 1.60, -0.08), 0.09)
    cup = lambda P, o=0.0: smin(
        ell(P, (0, 1.603, -0.074), (0.048 + o, 0.043 + o, 0.050 + o)), ell(P, (0, 1.632, -0.092), (0.020 + o, 0.024 + o, 0.024 + o)), 0.02
    )
    f.put(cup, TINTP, 0.004, at)
    f.put(lambda P: np.maximum(cup(P, 0.0035), np.abs(P[..., 2] + 0.066) - 0.0035), STRIP, 0, at)  # seal
    for y in (1.588, 1.602, 1.616):
        f.put(lambda P: np.maximum(cup(P, 0.0016), np.abs(P[..., 1] - y - P[..., 0] ** 2 * 5) - 0.0014), TINTP, 0.001, at)
    f.cyl((0.020, 1.594, -0.1195), 0.0125, 0.008, 2, BLK, ry=-0.35)
    for i in range(3):
        f.box((0.0215, 1.588 + i * 0.006, -0.1245), (0.018, 0.0022, 0.003), PLA, 0.001, 0, ry=-0.35)
    f.box((0, 1.6505, -0.1080), (0.034, 0.005, 0.004), MET, 0.001, 0, bend=12)  # nose clip
    for y, slope in ((1.613, 0.42), (1.590, 0.10)):  # straps lie on the skin all the way round
        f.put(lambda P: np.maximum(both(SKULL(P) - 0.0068, np.abs(P[..., 1] - y - (P[..., 2] + 0.066) * slope) - 0.0032, 0.0012), -0.062 - P[..., 2]), WEB, 0)


def chin_scarf(f: Field) -> None:  # the scarf of the second on-call head, pulled down below the chin
    turns = ((1.566, 0.066, 0.0150, 0.20), (1.548, 0.070, 0.0150, -0.10))

    def g(P: np.ndarray) -> np.ndarray:
        d = np.minimum.reduce([ring(P, (0, y, -0.014), R, r, 1, rx=t) for y, R, r, t in turns])
        return smin(d, ell(P, (0, 1.560, -0.074), (0.050, 0.031, 0.021)), 0.012) - fine_folds(P, 0.0065, 6)

    f.put(g, TINT, 0.004, ((0, 1.555, -0.01), 0.12))


# ---------- the back of the head ----------
def helmet_harness(f: Field) -> None:  # nape pad, dial and the straps that hold the helmet
    f.put(lambda P: box(P, (0, 1.640, 0.099), (0.082, 0.034, 0.016), 0.008, bend=-4.5), PACK, 0.002, ((0, 1.64, 0.09), 0.07))
    f.put(lambda P: box(P, (0, 1.640, 0.107), (0.050, 0.020, 0.008), 0.004, bend=-4.5), BLK, 0, ((0, 1.64, 0.09), 0.06))
    f.cyl((0, 1.640, 0.113), 0.0125, 0.008, 2, BLK)
    for i in range(8):
        a = i * np.pi / 4
        f.box((np.cos(a) * 0.0125, 1.640 + np.sin(a) * 0.0125, 0.113), (0.0035, 0.0035, 0.008), BLK, 0.001, 0, rz=a)
    for s in SIDES:
        f.line(((s * 0.036, 1.646, 0.096), (s * 0.052, 1.672, 0.092), (s * 0.062, 1.700, 0.088)), 0.0050, WEB)
        f.line(((s * 0.038, 1.636, 0.094), (s * 0.070, 1.628, 0.052), (s * 0.084, 1.622, -0.030)), 0.0042, WEB)
        f.box((s * 0.070, 1.628, 0.052), (0.007, 0.014, 0.016), BLK, 0.002, 0, ry=s * 0.7)


def helmet_kit(f: Field) -> None:  # screws, patches and a cable clip on the shell
    dome = lambda P, o=0.0: ell(P, (0, 1.695, 0.010), (0.113 + o, 0.118 + o, 0.131 + o))
    for s in SIDES:
        for z in (-0.052, 0.062):
            f.put(lambda P: np.maximum(dome(P, 0.0042), np.hypot(P[..., 1] - 1.735, P[..., 2] - z) - 0.0055), MET, 0, ((s * 0.10, 1.735, z), 0.03))
        f.put(
            lambda P: np.maximum(dome(P, 0.0040), np.maximum(np.abs(P[..., 1] - 1.778) - 0.011, np.abs(P[..., 2] - 0.030) - 0.021)),
            POUCH,
            0,
            ((s * 0.085, 1.778, 0.030), 0.05),
        )
    for x in (-0.012, 0.012):
        f.cyl((x, 1.786, -0.108), 0.0030, 0.010, 2, MET, rx=-0.62)
    f.line(((0.118, 1.690, 0.030), (0.110, 1.716, 0.074), (0.050, 1.742, 0.128)), 0.0026, HOSE)


def hat_kit(f: Field) -> None:  # cradle band, sweat pad and stickers of the hard hat
    f.put(
        lambda P: both(ell(P, (0, 1.68, 0.004), (0.0895, 0.128, 0.108)), band(P, 1.700, 0.018), 0.002) + (P[..., 2] < -0.02) * FAR,
        BLK,
        0,
        ((0, 1.70, 0.03), 0.14),
    )
    dome = lambda P, o: ell(P, (0, 1.712, 0.008), (0.119 + o, 0.112 + o, 0.136 + o))
    for y, z, w, h, col in ((1.768, 0.052, 0.017, 0.010, STRIP), (1.766, 0.052, 0.012, 0.0035, BLK), (1.774, -0.052, 0.013, 0.008, BLK)):
        f.put(lambda P: np.maximum(dome(P, 0.0016 if col == STRIP else 0.0024), np.maximum(np.abs(P[..., 1] - y) - h, np.abs(P[..., 2] - z) - w)), col, 0)


# ---------- torso ----------
def zip_line(f: Field, a: Vec, b: Vec) -> None:  # tape, teeth and a puller
    f.cap(a, b, 0.0042, BLK, 0)
    n = int(np.linalg.norm(V(*b) - V(*a)) / 0.0085)
    for i in range(n):
        p = V(*a) + (V(*b) - V(*a)) * (i + 0.5) / n
        f.ell(tuple(p + V(0, 0, 0.0035)), (0.0024, 0.0024, 0.0024), MET, 0)
    f.box((a[0], a[1] - 0.012, a[2] + 0.004), (0.006, 0.022, 0.003), TINT, 0.001, 0)


def pack_oncall(f: Field) -> None:  # the backpack: zips, webbing, side straps, a coil of network cable, a pager
    zip_line(f, (-0.070, 1.336, 0.2400), (0.070, 1.336, 0.2400))
    for y in (1.190, 1.215, 1.240, 1.265):  # rows on the pocket, sewn down
        for x in np.arange(-0.0665, 0.07, 0.019):
            f.box((x, y, 0.2635), (0.0165, 0.0125, 0.0035), WEB, 0.001, 0)
    for s in SIDES:
        for y in (1.185, 1.255, 1.395):
            f.box((s * 0.117, y, 0.200), (0.007, 0.016, 0.074), WEB, 0.002, 0)
            f.box((s * 0.121, y, 0.216), (0.006, 0.022, 0.018), BLK, 0.002, 0)
        f.ring((s * 0.088, 1.418, 0.236), 0.0095, 0.0024, 2, MET)
    for r, z in ((0.027, 0.2660), (0.032, 0.2640), (0.029, 0.2685)):
        f.ring((-0.046, 1.222, z), r, 0.0030, 2, HOSE)
    f.box((-0.046, 1.250, 0.266), (0.011, 0.016, 0.012), TINT, 0.002, 0)
    f.box((0.045, 1.225, 0.2640), (0.044, 0.030, 0.012), BLK, 0.004, 0)
    f.box((0.041, 1.228, 0.2705), (0.028, 0.014, 0.003), PLA, 0.001, 0)
    f.ell((0.062, 1.228, 0.2705), (0.0026, 0.0026, 0.0026), LED, 0)


def front_oncall(f: Field) -> None:  # chest: stitched pouches, bungee, a pass on a cord, side release buckles
    for i in range(3):
        x = -0.066 + i * 0.066
        for e in SIDES:
            f.cap((x + e * 0.0255, 1.104, -0.1965), (x + e * 0.0255, 1.188, -0.1965), 0.0014, WEB, 0)
        f.box((x, 1.116, -0.1970), (0.050, 0.010, 0.0035), WEB, 0.001, 0)
    for s in SIDES:
        f.box((s * 0.126, 1.300, -0.150), (0.022, 0.034, 0.012), BLK, 0.004, 0, ry=-s * 0.35)
        f.box((s * 0.126, 1.300, -0.157), (0.012, 0.022, 0.005), POUCH, 0.002, 0, ry=-s * 0.35)
    f.line(((0.046, 1.384, -0.166), (0.052, 1.340, -0.184), (0.058, 1.322, -0.186)), 0.0017, TINT)
    f.box((0.060, 1.302, -0.1865), (0.034, 0.046, 0.0035), PLA, 0.002, 0)
    f.box((0.060, 1.310, -0.1890), (0.020, 0.018, 0.0020), BLK, 0.001, 0)
    for x in (0.104, 0.112):
        f.cyl((x, 1.392, -0.170), 0.0036, 0.040, 1, BLK if x > 0.11 else MET, rd=0.001)


def pack_contractor(f: Field) -> None:  # the rucksack: buckled lid, zip, side pockets with a level and rolled drawings
    f.box((0, 1.392, 0.2310), (0.190, 0.010, 0.008), WEB, 0.002, 0)
    for s in SIDES:
        f.box((s * 0.052, 1.386, 0.2350), (0.018, 0.050, 0.006), WEB, 0.002, 0)
        f.box((s * 0.052, 1.366, 0.2390), (0.026, 0.020, 0.008), BLK, 0.003, 0)
        f.box((s * 0.122, 1.205, 0.190), (0.016, 0.110, 0.070), POUCH, 0.006, 0.001)
        f.box((s * 0.125, 1.262, 0.190), (0.016, 0.010, 0.074), WEB, 0.002, 0)
    f.cyl((-0.121, 1.290, 0.176), 0.0125, 0.200, 1, PLA, rd=0.002)
    f.cyl((-0.121, 1.391, 0.176), 0.0085, 0.004, 1, BLK)
    f.cyl((-0.121, 1.330, 0.176), 0.0135, 0.006, 1, TINTP)
    f.box((0.122, 1.290, 0.180), (0.012, 0.190, 0.026), TINTP, 0.002, 0)
    for y in (1.315, 1.370):
        f.cyl((0.1285, y, 0.180), 0.0075, 0.003, 0, MET)
    zip_line(f, (-0.080, 1.168, 0.2310), (0.080, 1.168, 0.2310))
    f.box((0, 1.352, 0.2340), (0.070, 0.022, 0.004), STRIP, 0.001, 0)


def front_contractor(f: Field) -> None:  # waistcoat: bound edges, lower pockets with flaps, marker pens and cable ties
    for s in SIDES:
        f.box((s * 0.100, 1.196, -0.1490), (0.086, 0.058, 0.014), TINT, 0.004, 0.001, ry=-s * 0.42)
        f.box((s * 0.101, 1.220, -0.1540), (0.090, 0.017, 0.013), VEST, 0.003, 0, ry=-s * 0.42)
        f.box((s * 0.103, 1.214, -0.1620), (0.012, 0.012, 0.004), BLK, 0.001, 0, ry=-s * 0.42)
    for i, x in enumerate((-0.128, -0.121, -0.115)):
        f.cap((x, 1.205, -0.136), (x - 0.004, 1.272 + i * 0.006, -0.140), 0.0017, PLA, 0)
    f.cap((-0.052, 1.386, -0.163), (-0.052, 1.424, -0.163), 0.0040, TINTP, 0)
