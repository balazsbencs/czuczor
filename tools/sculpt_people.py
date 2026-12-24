# The two teams. On-call (0): plate carrier, high-cut helmet, headset. Contractors (1): hi-vis waistcoat, hard hat, tool belt.
# x = right, y = up, -z = forward. Limbs hang straight down from their joint at the origin and are mirrored for the left side.
import numpy as np
from sculpt_field import *
from sculpt_field import (
    BLK,
    BOOT,
    CAMO,
    GLV,
    HOSE,
    LEATHER,
    LED,
    LENS,
    MET,
    PACK,
    PALM,
    PLA,
    POUCH,
    SOLE,
    STRIP,
    TINT,
    TINTP,
    VEST,
    WEB,
    WORK,
)
from sculpt_gear import (
    chin_scarf,
    dust_mask,
    face,
    face_scarf,
    fine_gaiter,
    front_contractor,
    front_oncall,
    glasses,
    hair,
    hat_kit,
    helmet_harness,
    helmet_kit,
    pack_contractor,
    pack_oncall,
)

PARTS = ("torso", "head", "head2", "uarm", "farm", "thigh", "shin")  # head2: every second player of a team, on desktop
BUDGET = dict(
    torso=(27000, 3400), head=(20000, 2600), head2=(22000, 2600), uarm=(3200, 1000), farm=(5600, 950), thigh=(3600, 620), shin=(5600, 900)
)  # triangles near, far
SIDES = (-1, 1)


# ---------- torso ----------
def trunk(f: Field, col: int) -> None:
    def body(P: np.ndarray) -> np.ndarray:
        cr = creases(P, 0.010, 46, 1.0) * np.clip((1.30 - P[..., 1]) * 6, 0.35, 1)
        d = ell(P, (0, 1.00, 0.004), (0.172, 0.135, 0.122))
        d = smin(d, ell(P, (0, 1.17, 0.0), (0.166, 0.19, 0.116)), 0.05)
        d = smin(d, ell(P, (0, 1.345, 0.006), (0.198, 0.135, 0.122)), 0.05)
        for s in SIDES:
            d = smin(d, ell(P, (s * 0.178, 1.405, 0.006), (0.080, 0.072, 0.080)), 0.045)
            d = smin(d, cap(P, (s * 0.02, 1.505, 0.022), (s * 0.165, 1.440, 0.010), 0.050, 0.046), 0.04)
        return d - cr

    f.put(body, col)


def gaiter(f: Field, col: int) -> None:  # scarf bunched round the neck
    if f.fine:
        return fine_gaiter(f, col)

    def g(P: np.ndarray) -> np.ndarray:
        d = cap(P, (0, 1.44, 0.014), (0, 1.57, 0.004), 0.066, 0.060)
        for y, R, r, t, z in (
            (1.470, 0.080, 0.022, 0.20, 0.02),
            (1.496, 0.077, 0.019, -0.16, -0.10),
            (1.522, 0.070, 0.017, 0.14, 0.13),
            (1.546, 0.063, 0.014, -0.08, -0.06),
        ):
            d = smin(d, ring(P, (0, y, 0.006), R, r, 1, rx=t, rz=z), 0.005)
        return d - creases(P, 0.012, 95, 4.0, (0, 0.008))

    f.put(g, col, at=((0, 1.50, 0.01), (0.13, 0.10, 0.13)))


def belt(f: Field, y: float = 0.975) -> None:
    f.put(lambda P: both(tube(P, (0, 0, 0.004), 0.190, 0.139), band(P, y, 0.046), 0.004), BLK, 0)
    f.put(lambda P: both(tube(P, (0, 0, 0.004), 0.1925, 0.1415), band(P, y, 0.020), 0.001), WEB, 0)
    f.box((0, y, -0.142), (0.056, 0.040, 0.012), MET, 0.003)
    f.box((0, y, -0.149), (0.030, 0.022, 0.006), BLK, 0.002)


def pouch(
    f: Field, c: Vec, s: Vec, col: int = POUCH, ry: float = 0, lid: float = 0.36
) -> None:  # bag with an overhanging flap, a webbing tab and a stitched seam
    x, y, z = c
    w, h, d = s
    f.box(c, s, col, 0.009, 0.002, ry=ry)
    f.box((x, y + h * (0.5 - lid / 2) + 0.004, z), (w + 0.007, h * lid, d + 0.010), col, 0.006, 0, ry=ry)
    out = lambda r: (x + np.sin(ry) * -r, y + h * (0.5 - lid), z - np.cos(ry) * r)
    f.box(out(d / 2 + 0.006), (0.020, 0.034, 0.004), WEB, 0.001, 0, ry=ry)
    f.box(out(d / 2 + 0.009), (0.013, 0.010, 0.005), BLK, 0.002, 0, ry=ry)


def magazine(f: Field, x: float, y: float, z: float) -> None:
    f.box((x, y, z), (0.056, 0.13, 0.026), BLK, 0.005, 0, rx=0.06)
    for i in range(3):
        f.box((x, y + 0.030 + i * 0.012, z), (0.059, 0.004, 0.029), BLK, 0.001, 0, rx=0.06)
    f.box((x, y + 0.064, z + 0.004), (0.050, 0.010, 0.022), MET, 0.002, 0)


def molle(f: Field, front: float, y0: float, y1: float, step: float = 0.025) -> None:  # rows of webbing, sewn down every 38 mm
    sew = lambda P: -(np.abs((np.abs(P[..., 0]) + 0.019) % 0.038 - 0.019) - 0.0014)
    for y in np.arange(y0, y1, step):
        f.put(lambda P: np.maximum(both(front(P) - 0.0036, band(P, y, 0.0145), 0.001), sew(P) - 0.001), WEB, 0, ((0, y, 0), (0.26, 0.02, 0.26)))


def torso_oncall(f: Field) -> None:
    trunk(f, CAMO)
    gaiter(f, TINT)
    belt(f)
    front = lambda P: box(P, (0, 1.262, -0.128), (0.285, 0.330, 0.050), 0.020, bend=1.5)
    back = lambda P: box(P, (0, 1.275, 0.134), (0.290, 0.350, 0.050), 0.020, bend=-1.5)
    side = lambda P: both(tube(P, (0, 0, 0.004), 0.196, 0.150), band(P, 1.165, 0.145), 0.006)
    f.put(front, VEST, 0.006)
    f.put(back, VEST, 0.006)
    f.put(side, VEST, 0.008)
    molle(f, front, 1.115, 1.30)
    molle(f, back, 1.12, 1.20)
    molle(f, side, 1.115, 1.22)
    for s in SIDES:  # padded shoulder straps with a buckle and a cable clip
        path = ((1.40, -0.140), (1.452, -0.110), (1.490, -0.045), (1.496, 0.030), (1.462, 0.100), (1.40, 0.142))
        f.put(lambda P: ribbon(P, path, s * 0.098, 0.060, 0.020, 0.006), VEST, 0.006)
        f.put(lambda P: ribbon(P, path, s * 0.098, 0.026, 0.0265, 0.001), WEB, 0)
        f.box((s * 0.098, 1.418, -0.150), (0.040, 0.024, 0.012), BLK, 0.003, 0, rx=0.5)
        f.box((s * 0.200, 1.165, -0.010), (0.018, 0.040, 0.052), BLK, 0.004, 0)
        f.box((s * 0.211, 1.165, -0.010), (0.006, 0.024, 0.030), MET, 0.002, 0)
    for i in range(3):  # three rifle magazines with pull tabs
        x = -0.066 + i * 0.066
        magazine(f, x, 1.190, -0.176)
        f.box((x, 1.148, -0.177), (0.061, 0.105, 0.038), POUCH, 0.007, 0.001)
        f.box((x, 1.196, -0.197), (0.058, 0.012, 0.005), WEB, 0.001, 0)
        f.cap((x, 1.200, -0.197), (x, 1.258, -0.186), 0.0028, HOSE, 0)
        f.box((x, 1.262, -0.186), (0.016, 0.020, 0.005), TINT, 0.001, 0)
    pouch(f, (0.076, 1.345, -0.166), (0.110, 0.078, 0.030), lid=0.4)  # admin pouch, name tape, flag
    f.box((0.076, 1.395, -0.158), (0.104, 0.018, 0.010), BLK, 0.002, 0)
    f.box((-0.040, 1.392, -0.160), (0.074, 0.030, 0.008), TINT, 0.002, 0)
    f.box((-0.106, 1.322, -0.166), (0.056, 0.108, 0.040), POUCH, 0.007)
    f.box((-0.106, 1.368, -0.166), (0.046, 0.074, 0.030), BLK, 0.005, 0)  # radio
    f.cyl((-0.120, 1.412, -0.166), 0.0075, 0.020, 1, BLK)
    f.line(((-0.120, 1.415, -0.166), (-0.124, 1.500, -0.158), (-0.140, 1.560, -0.130)), 0.0034, HOSE)
    f.cyl((-0.094, 1.410, -0.166), 0.0065, 0.014, 1, MET)
    f.box((-0.106, 1.372, -0.183), (0.030, 0.018, 0.004), PLA, 0.001, 0)
    f.line(((-0.092, 1.405, -0.160), (-0.060, 1.430, -0.150), (-0.074, 1.470, -0.110), (-0.080, 1.500, -0.040), (-0.070, 1.520, 0.020)), 0.0032, HOSE)
    f.box((0, 1.290, 0.196), (0.236, 0.300, 0.078), PACK, 0.030, bend=-0.8)
    f.box((0, 1.225, 0.244), (0.176, 0.130, 0.036), PACK, 0.014)  # backpack
    f.box((0, 1.288, 0.247), (0.182, 0.014, 0.036), WEB, 0.004, 0)
    f.box((0, 1.372, 0.238), (0.128, 0.056, 0.010), TINT, 0.003, 0)
    for s in SIDES:
        f.box((s * 0.088, 1.290, 0.222), (0.020, 0.306, 0.034), WEB, 0.003, 0)
        f.box((s * 0.088, 1.340, 0.244), (0.026, 0.020, 0.008), BLK, 0.003, 0)
    f.put(lambda P: ribbon(P, ((1.44, 0.16), (1.475, 0.185), (1.44, 0.205)), 0, 0.024, 0.008, 0.002), WEB, 0, ((0, 1.45, 0.18), 0.06))
    f.line(((0.075, 1.43, 0.200), (0.084, 1.492, 0.110), (0.078, 1.512, 0.030), (0.080, 1.480, -0.080), (0.070, 1.415, -0.155)), 0.0065, HOSE)  # drinking tube
    for a, w, h in ((-1.05, 0.070, 0.100), (1.05, 0.070, 0.100), (-2.05, 0.085, 0.120), (2.05, 0.085, 0.120)):  # belt pouches
        pouch(f, (np.sin(a) * 0.208, 0.955, 0.004 - np.cos(a) * 0.158), (w, h, 0.050), ry=-a)
    pouch(f, (0, 0.960, 0.165), (0.130, 0.095, 0.055), PACK, ry=np.pi)
    if f.fine:
        pack_oncall(f)
        front_oncall(f)


def torso_contractor(f: Field) -> None:
    trunk(f, WORK)
    belt(f)
    gaiter(f, VEST)
    f.put(
        lambda P: smin(ell(P, (0, 1.468, 0.078), (0.120, 0.056, 0.066)), ring(P, (0, 1.472, 0.020), 0.092, 0.030, 1, rx=0.22), 0.03)
        - creases(P, 0.008, 40, 2.0),
        WORK,
        0.012,
        ((0, 1.47, 0.04), (0.15, 0.10, 0.14)),
    )  # hood of the work jacket
    for s in SIDES:
        f.line(((s * 0.034, 1.462, -0.090), (s * 0.040, 1.41, -0.138), (s * 0.038, 1.372, -0.158)), 0.0026, STRIP)
        f.cap((s * 0.038, 1.372, -0.158), (s * 0.038, 1.358, -0.160), 0.0036, BLK)
    slit = lambda P: -(np.abs(P[..., 0]) - 0.010 + (P[..., 2] > 0) * FAR)
    base = lambda P: smin(ell(P, (0, 1.235, 0.002), (0.212, 0.290, 0.150)), ell(P, (0, 1.36, 0.004), (0.216, 0.130, 0.144)), 0.05)
    over = lambda P: np.minimum(
        cap(P, (0.02, 1.490, 0.016), (0.170, 1.448, 0.008), 0.062, 0.058), cap(P, (-0.02, 1.490, 0.016), (-0.170, 1.448, 0.008), 0.062, 0.058)
    )
    bare, base = base, lambda P: smin(bare(P), over(P), 0.04) - creases(P, 0.009, 34, 3.0)
    holes = lambda P: np.maximum(
        np.maximum(1.075 - P[..., 1], np.abs(P[..., 0]) - 0.192 - np.clip(1.33 - P[..., 1], 0, 0.05)),
        0.094 - np.hypot(P[..., 0], (P[..., 2] + 0.016) * 0.9) - (P[..., 1] < 1.40) * FAR,
    )
    shell = lambda P, o: np.maximum(np.maximum(base(P) - o, slit(P)), holes(P))
    f.put(lambda P: shell(P, 0.004), TINT, 0)
    f.put(lambda P: np.maximum(both(np.maximum(base(P) - 0.007, slit(P)), band(P, 1.088, 0.020), 0.002), -FAR), VEST, 0)
    for y in (1.142, 1.262):
        f.put(lambda P: both(shell(P, 0.0072), band(P, y, 0.046), 0.001), STRIP, 0)
    for s in SIDES:
        f.put(lambda P: np.maximum(both(shell(P, 0.0072), np.abs(P[..., 0] - s * 0.108) - 0.023, 0.001), 1.262 - P[..., 1]), STRIP, 0)
    f.put(
        lambda P: np.maximum(both(np.maximum(base(P) - 0.008, -(np.abs(P[..., 0]) - 0.010)), np.abs(np.abs(P[..., 0]) - 0.014) - 0.005, 0.001), P[..., 2])
        + (np.abs(P[..., 1] - 1.265) > 0.185) * FAR,
        BLK,
        0,
    )  # zip
    f.box((-0.070, 1.352, -0.150), (0.078, 0.092, 0.020), TINT, 0.005, 0.002, bend=1.4)
    f.box((-0.070, 1.396, -0.156), (0.082, 0.020, 0.018), VEST, 0.003, 0, bend=1.4)  # chest pocket and pens
    for x, c in ((-0.092, PLA), (-0.080, BLK), (-0.066, LEATHER)):
        f.cyl((x, 1.410, -0.153), 0.0045, 0.060, 1, c, rd=0.0015)
    f.box((0.074, 1.348, -0.158), (0.064, 0.092, 0.004), PLA, 0.002, 0, bend=1.2)
    f.box((0.074, 1.372, -0.161), (0.050, 0.024, 0.003), BLK, 0.001, 0)  # site pass on a clip
    f.box((0.074, 1.402, -0.157), (0.014, 0.020, 0.009), MET, 0.003, 0)
    f.box((0.150, 1.420, -0.098), (0.046, 0.072, 0.034), BLK, 0.008, 0, rx=-0.45, ry=-0.5)
    f.cyl((0.152, 1.408, -0.120), 0.012, 0.006, 2, MET, rx=-0.45, ry=-0.5)  # shoulder radio
    f.line(((0.150, 1.385, -0.105), (0.186, 1.30, -0.112), (0.200, 1.18, -0.090), (0.196, 1.02, -0.075)), 0.0036, HOSE)
    for s in SIDES:  # harness for the pack
        path = ((1.290, -0.168), (1.420, -0.148), (1.478, -0.080), (1.494, 0.010), (1.470, 0.090), (1.400, 0.150))
        f.put(lambda P: ribbon(P, path, s * 0.140, 0.036, 0.010, 0.003), WEB, 0)
        f.box((s * 0.140, 1.330, -0.166), (0.044, 0.022, 0.010), BLK, 0.003, 0)
    f.box((0, 1.285, 0.185), (0.250, 0.285, 0.090), PACK, 0.032, bend=-0.7)
    f.box((0, 1.418, 0.180), (0.236, 0.050, 0.098), VEST, 0.022)  # rucksack with a cable drum
    for s in SIDES:
        f.box((s * 0.100, 1.285, 0.200), (0.020, 0.290, 0.078), WEB, 0.004, 0)
        f.box((s * 0.100, 1.370, 0.240), (0.027, 0.020, 0.008), MET, 0.002, 0)
    for r, z in ((0.058, 0.238), (0.070, 0.240), (0.082, 0.239), (0.064, 0.252), (0.076, 0.253)):
        f.ring((0, 1.262, z), r, 0.0068, 2, TINTP)
    for a in (0.5, 2.6, 4.7):
        f.box((np.cos(a) * 0.070, 1.262 + np.sin(a) * 0.070, 0.246), (0.040, 0.012, 0.030), BLK, 0.003, 0, rz=a)
    f.cap((0, 1.45, 0.17), (0, 1.45, 0.215), 0.010, HOSE)
    for x, w in ((-0.138, 0.098), (0.138, 0.098)):  # tool belt
        a = np.arctan2(x, 0.12)
        c = (x, 0.940, -0.112)
        f.box(c, (w, 0.150, 0.062), LEATHER, 0.014, 0.003, ry=-a)
        f.box((x * 1.12, 0.915, -0.146), (w * 0.72, 0.090, 0.030), LEATHER, 0.008, 0.002, ry=-a)
        for d in (-0.032, 0.032):
            f.ell((x * 1.12 + d * np.cos(a), 0.952, -0.163 + abs(d) * 0.1), (0.004, 0.004, 0.004), MET, 0)
    f.cap((-0.176, 0.985, -0.122), (-0.176, 1.050, -0.128), 0.0105, TINTP)
    f.cap((-0.176, 0.93, -0.12), (-0.176, 1.0, -0.124), 0.004, MET)  # screwdrivers
    f.cap((-0.150, 0.985, -0.140), (-0.150, 1.036, -0.146), 0.0095, BLK)
    f.cap((-0.118, 0.985, -0.146), (-0.114, 1.040, -0.156), 0.006, MET)
    f.cyl((0.205, 0.900, -0.010), 0.013, 0.260, 1, LEATHER, rd=0.006)
    f.box((0.205, 1.040, -0.018), (0.030, 0.030, 0.110), MET, 0.006, 0.002)
    f.ring((0.205, 0.985, -0.010), 0.022, 0.005, 1, MET)  # hammer
    f.cyl((-0.206, 0.955, 0.020), 0.036, 0.034, 0, STRIP, rd=0.006)
    f.cyl((-0.224, 0.955, 0.020), 0.026, 0.006, 0, BLK)  # tape measure
    pouch(f, (0.120, 0.950, 0.150), (0.100, 0.100, 0.050), LEATHER, ry=np.pi - 0.6)
    f.ring((-0.110, 0.915, 0.160), 0.040, 0.013, 2, STRIP)  # roll of tape
    if f.fine:
        pack_contractor(f)
        front_contractor(f)


# ---------- heads ----------
def respirator(f: Field, col: int, filt: int) -> None:  # half mask with two filter pods
    f.put(
        lambda P: smin(ell(P, (0, 1.600, -0.072), (0.050, 0.046, 0.052)), ell(P, (0, 1.628, -0.086), (0.024, 0.036, 0.038)), 0.02),
        col,
        0.004,
        ((0, 1.61, -0.08), 0.09),
    )
    f.put(
        lambda P: np.maximum(np.abs(ell(P, (0, 1.602, -0.060), (0.062, 0.058, 0.060))) - 0.003, np.abs(P[..., 2] + 0.070) - 0.006),
        HOSE,
        0,
        ((0, 1.60, -0.06), 0.08),
    )
    f.cyl((0, 1.592, -0.124), 0.020, 0.020, 2, BLK)
    f.cyl((0, 1.592, -0.136), 0.016, 0.006, 2, MET)
    for i in range(4):
        f.box((0, 1.582 + i * 0.0066, -0.140), (0.024, 0.0025, 0.004), BLK, 0.001, 0)
    for s in SIDES:
        n = dict(ry=-s * 0.85, rx=0.12)
        c = np.array((s * 0.058, 1.590, -0.092))
        d = np.array((s * 0.75, -0.08, -0.66))
        f.cyl(tuple(c), 0.021, 0.030, 2, col, **n)
        f.cyl(tuple(c + d * 0.020), 0.036, 0.020, 2, filt, rd=0.005, **n)
        f.cyl(tuple(c + d * 0.031), 0.031, 0.006, 2, BLK, **n)
        for r in (0.009, 0.017, 0.025):
            f.ring(tuple(c + d * 0.034), r, 0.0013, 2, STRIP, 0, **n)


def goggles(f: Field, frame: int, lens: int) -> None:  # one wide lens in a soft frame with vents
    f.put(lambda P: box(P, (0, 1.673, -0.088), (0.158, 0.072, 0.050), 0.026, bend=3.4), frame, 0.003, ((0, 1.673, -0.08), 0.11))
    f.put(lambda P: box(P, (0, 1.674, -0.106), (0.132, 0.050, 0.024), 0.020, bend=3.4), lens, 0, ((0, 1.674, -0.09), 0.10))
    f.put(
        lambda P: np.maximum(
            np.abs(box(P, (0, 1.674, -0.110), (0.142, 0.058, 0.020), 0.024, bend=3.4)) - 0.0028,
            -(box(P, (0, 1.674, -0.116), (0.134, 0.050, 0.03), 0.020, bend=3.4)),
        ),
        BLK,
        0,
        ((0, 1.674, -0.09), 0.10),
    )
    for i in range(7):
        x = -0.045 + i * 0.015
        f.box((x, 1.7085, -0.090 + 3.4 * x * x), (0.009, 0.006, 0.014), BLK, 0.001, 0)
    f.put(lambda P: both(ell(P, (0, 1.68, 0.004), (0.0965, 0.128, 0.114)), band(P, 1.676, 0.030), 0.002) + (P[..., 2] < -0.070) * FAR, WEB, 0)
    for s in SIDES:
        f.box((s * 0.089, 1.676, -0.034), (0.010, 0.036, 0.022), BLK, 0.003, 0, ry=s * 0.3)


def skull(f: Field, col: int, amp: float = 0.0025) -> None:
    f.put(
        lambda P: smin(ell(P, (0, 1.672, 0.000), (0.081, 0.108, 0.099)), ell(P, (0, 1.612, -0.030), (0.062, 0.062, 0.072)), 0.04) - creases(P, amp, 70, 6.0),
        col,
        0.01,
    )
    f.put(lambda P: cap(P, (0, 1.485, 0.016), (0, 1.60, 0.004), 0.056, 0.054) - creases(P, 0.004, 70, 2.0), col, 0.03, ((0, 1.54, 0), 0.11))
    f.put(lambda P: ell(P, (0, 1.640, -0.098), (0.013, 0.024, 0.018)), col, 0.016, ((0, 1.64, -0.09), 0.04))


def scarf(f: Field) -> None:
    if f.fine:
        return face_scarf(f)
    f.put(
        lambda P: np.maximum(
            smin(ell(P, (0, 1.605, -0.034), (0.073, 0.062, 0.080)), ell(P, (0, 1.636, -0.100), (0.018, 0.024, 0.020)), 0.02)
            - creases(P, 0.011, 75, 3.0) * np.clip(1.665 - P[..., 1], 0.02, 0.08) * 12,
            P[..., 1] - 1.650 + P[..., 2] * 0.10,
        ),
        TINT,
        0.004,
        ((0, 1.60, -0.03), 0.11),
    )  # face scarf


def head_oncall(f: Field, second: bool = False) -> None:
    if second:  # bare face with a beard and shooting glasses, scarf pulled down
        face(f)
        hair(f, True)
        glasses(f, BLK)
        chin_scarf(f)
    else:
        skull(f, VEST)
        goggles(f, BLK, LENS)
        scarf(f)
    cut = lambda P: 1.712 - P[..., 1] - np.clip((np.abs(P[..., 2] - 0.012) - 0.050) * 0.9, -0.028, 0.030) + np.clip(-P[..., 2] - 0.075, 0, 1) * 0.55
    dome = lambda P, o=0: ell(P, (0, 1.695, 0.010), (0.113 + o, 0.118 + o, 0.131 + o))
    f.put(lambda P: both(dome(P), cut(P), 0.005), CAMO, 0)
    f.put(lambda P: both(dome(P, 0.0025), np.abs(cut(P) + 0.004) - 0.0045, 0.0015), BLK, 0)  # rim
    f.put(
        lambda P: np.maximum(np.maximum(dome(P, 0.0032), np.abs(np.abs(P[..., 0]) - 0.034 - np.clip(P[..., 2], 0, 1) * 0.10) - 0.009), 1.765 - P[..., 1]),
        WEB,
        0,
    )  # cover panels
    f.put(lambda P: np.maximum(both(dome(P, 0.0036), np.abs(P[..., 1] - 1.752) - 0.0085, 0.001), cut(P)), TINT, 0)  # team band
    f.box((0, 1.772, -0.106), (0.050, 0.046, 0.014), BLK, 0.004, 0, rx=-0.62)
    f.box((0, 1.774, -0.116), (0.030, 0.028, 0.012), MET, 0.003, 0, rx=-0.62)  # night-vision shroud
    f.cyl((0, 1.774, -0.120), 0.006, 0.012, 2, BLK, rx=-0.62)
    f.box((0, 1.745, 0.136), (0.052, 0.030, 0.022), BLK, 0.006)
    f.box((0, 1.772, 0.124), (0.062, 0.018, 0.012), TINT, 0.003, 0, rx=0.45)
    for s in SIDES:
        f.box((s * 0.1125, 1.722, 0.006), (0.010, 0.017, 0.100), BLK, 0.003, 0, rz=s * 0.10)  # rail
        for i in range(5):
            f.box((s * 0.1175, 1.722, -0.032 + i * 0.019), (0.006, 0.012, 0.010), BLK, 0.001, 0)
        f.put(lambda P: box(P, (s * 0.098, 1.656, 0.012), (0.034, 0.082, 0.066), 0.016), BLK, 0.003, ((s * 0.098, 1.656, 0.012), 0.06))  # headset cup
        f.box((s * 0.116, 1.656, 0.012), (0.010, 0.062, 0.046), POUCH, 0.010, 0.001)
        f.box((s * 0.122, 1.668, 0.010), (0.005, 0.018, 0.026), BLK, 0.002, 0)
        f.cap((s * 0.108, 1.695, 0.012), (s * 0.114, 1.722, 0.010), 0.004, MET)
        f.line(((s * 0.092, 1.700, -0.052), (s * 0.084, 1.622, -0.036), (s * 0.046, 1.556, -0.056)), 0.0042, WEB)
        f.line(((s * 0.096, 1.690, 0.070), (s * 0.084, 1.622, -0.036)), 0.0042, WEB)  # chin strap
    f.line(((-0.112, 1.628, -0.010), (-0.096, 1.602, -0.076), (-0.052, 1.604, -0.122)), 0.0032, HOSE)
    f.cap((-0.056, 1.604, -0.120), (-0.026, 1.604, -0.130), 0.0075, BLK)  # boom microphone
    f.box((0.122, 1.744, -0.030), (0.017, 0.017, 0.058), BLK, 0.005, 0)
    f.cyl((0.122, 1.744, -0.060), 0.0072, 0.006, 2, LED, rd=0.001)  # helmet lamp
    if f.fine:
        helmet_harness(f)
        helmet_kit(f)


def head_contractor(f: Field, second: bool = False) -> None:
    if second:  # bare face with safety glasses and a dust mask
        face(f)
        hair(f, False)
        glasses(f, PLA)
        dust_mask(f)
    else:
        skull(f, WORK)
        goggles(f, PLA, LENS)
        respirator(f, HOSE, TINTP)
    dome = lambda P, o=0: ell(P, (0, 1.712, 0.008), (0.119 + o, 0.112 + o, 0.136 + o))
    f.put(lambda P: np.maximum(dome(P), 1.714 - P[..., 1]), TINTP, 0)
    f.put(lambda P: ell(P, (0, 1.716 - 0.0, -0.020), (0.140, 0.0085, 0.176)), TINTP, 0.008, ((0, 1.716, -0.02), (0.15, 0.02, 0.19)))  # brim
    f.put(
        lambda P: np.maximum(np.abs(tube(P, (0, 0, 0.006), 0.127, 0.143)) - 0.003, np.abs(P[..., 1] - 1.7225) - 0.0045),
        TINTP,
        0.003,
        ((0, 1.722, 0), (0.15, 0.02, 0.16)),
    )  # rain gutter
    for x, w in ((-0.046, 0.008), (0, 0.014), (0.046, 0.008)):
        f.put(lambda P: np.maximum(np.maximum(dome(P, 0.0075 - abs(x) * 0.04), np.abs(P[..., 0] - x) - w), 1.744 - P[..., 1]), TINTP, 0.008)  # ridges
    for s in SIDES:
        for i in range(3):
            f.box((s * 0.108, 1.770, -0.012 + i * 0.017), (0.020, 0.005, 0.010), BLK, 0.002, 0, rz=-s * 0.7)  # vents
    f.put(lambda P: both(dome(P, 0.0022), band(P, 1.737, 0.014), 0.001) + (np.abs(P[..., 2]) > 0.11) * FAR, STRIP, 0)
    f.put(lambda P: both(dome(P, 0.010), band(P, 1.752, 0.014), 0.002) + (P[..., 2] > 0.02) * 0.03, BLK, 0)  # lamp strap
    f.box((0, 1.758, -0.146), (0.056, 0.042, 0.030), BLK, 0.008)
    f.cyl((0, 1.758, -0.166), 0.0175, 0.014, 2, MET)
    f.cyl((0, 1.758, -0.172), 0.0135, 0.006, 2, LED, rd=0.001)
    f.box((0.018, 1.782, -0.144), (0.012, 0.006, 0.012), TINTP, 0.002, 0)
    f.box((0, 1.690, 0.110), (0.060, 0.024, 0.014), BLK, 0.005)
    f.cyl((0, 1.690, 0.120), 0.013, 0.012, 2, BLK)  # cradle dial
    for s in SIDES:
        f.put(lambda P: ell(P, (s * 0.108, 1.655, 0.014), (0.028, 0.046, 0.038)), TINTP, 0.003, ((s * 0.108, 1.655, 0.014), 0.06))  # ear defender
        f.put(lambda P: ell(P, (s * 0.090, 1.655, 0.014), (0.016, 0.050, 0.042)), BLK, 0, ((s * 0.09, 1.655, 0.014), 0.06))
        f.cyl((s * 0.134, 1.655, 0.014), 0.014, 0.006, 0, BLK)
        f.line(((s * 0.131, 1.655, 0.014), (s * 0.136, 1.690, 0.012), (s * 0.130, 1.722, 0.010)), 0.0046, MET)
        if not second:
            f.line(((s * 0.052, 1.600, -0.070), (s * 0.082, 1.625, 0.010), (s * 0.060, 1.640, 0.078)), 0.0045, WEB)
    if f.fine:
        hat_kit(f)


# ---------- limbs ----------
def upper_arm(f: Field, team: int) -> None:
    cloth = CAMO if team == 0 else WORK
    sleeve = lambda P: smin(ell(P, (0, -0.030, 0), (0.078, 0.100, 0.078)), cap(P, (0, -0.03, 0), (0, -0.29, 0), 0.066, 0.058), 0.04) - creases(
        P, 0.013, 58, 2.5
    ) * np.clip(-P[..., 1] * 5, 0.25, 1)
    f.put(sleeve, cloth)
    if team == 0:
        f.put(lambda P: both(sleeve(P) - 0.0045, band(P, -0.155, 0.058), 0.002), TINT, 0)
        f.put(lambda P: both(sleeve(P) - 0.008, band(P, -0.155, 0.014), 0.001), WEB, 0)
        f.box((0.076, -0.075, 0), (0.012, 0.070, 0.066), cloth, 0.005, 0.002)
        f.box((0.083, -0.062, 0), (0.005, 0.034, 0.050), BLK, 0.001, 0)
        f.box((0.086, -0.062, 0), (0.004, 0.024, 0.040), TINT, 0.001, 0)
    else:
        f.put(lambda P: both(sleeve(P) - 0.004, band(P, -0.130, 0.044), 0.001), STRIP, 0)
        for y in (-0.103, -0.157):
            f.put(lambda P: both(sleeve(P) - 0.005, band(P, y, 0.012), 0.001), TINT, 0)


def forearm(f: Field, team: int) -> None:
    cloth = CAMO if team == 0 else WORK
    sleeve = lambda P: cap(P, (0, 0.0, 0), (0, -0.205, 0), 0.060, 0.046) - creases(P, 0.012, 74, 5.0) * np.clip(1.15 + P[..., 1] * 2, 0.4, 1)
    f.put(lambda P: np.maximum(sleeve(P), -0.222 - P[..., 1]), cloth)
    f.put(lambda P: both(cap(P, (0, -0.18, 0), (0, -0.26, 0), 0.0485, 0.045), band(P, -0.214, 0.020), 0.003), cloth, 0.002)  # cuff
    f.put(lambda P: box(P, (0, -0.008, 0.046), (0.084, 0.104, 0.034), 0.022, bend=-4.0), BLK, 0.003, ((0, -0.008, 0.046), 0.08))
    f.box((0, -0.008, 0.062), (0.044, 0.060, 0.012), POUCH, 0.006, 0)  # elbow pad
    f.put(lambda P: both(sleeve(P) - 0.004, band(P, 0.010, 0.013), 0.001) + (P[..., 2] > 0.03) * FAR, WEB, 0)
    f.put(lambda P: both(sleeve(P) - 0.004, band(P, -0.040, 0.013), 0.001) + (P[..., 2] > 0.03) * FAR, WEB, 0)
    f.cap((0, -0.215, 0), (0, -0.252, 0), 0.0385, GLV, 0.006, 0.034)
    f.put(lambda P: both(cap(P, (0, -0.2, 0), (0, -0.27, 0), 0.040), band(P, -0.243, 0.014), 0.001), BLK, 0)  # glove cuff
    f.box((0.026, -0.243, -0.018), (0.022, 0.020, 0.024), WEB, 0.003, 0)
    f.box((0.002, -0.293, -0.004), (0.042, 0.088, 0.084), GLV, 0.016, 0.012)
    f.box((-0.018, -0.296, -0.004), (0.010, 0.070, 0.070), PALM, 0.005, 0.002)
    f.box((0.025, -0.298, -0.004), (0.012, 0.040, 0.074), BLK, 0.006, 0.001)
    for i in range(4):
        z = -0.036 + i * 0.0215
        f.cap((0.015, -0.328, z), (-0.008, -0.356, z), 0.0122, GLV, 0.004)
        f.cap((-0.008, -0.356, z), (-0.032, -0.340, z), 0.0112, GLV, 0.002)
        f.cap((-0.032, -0.340, z), (-0.036, -0.318, z), 0.0104, GLV, 0.002)
        f.ell((0.023, -0.330, z), (0.0095, 0.012, 0.0095), BLK, 0.001)
        f.box((0.008, -0.352, z), (0.016, 0.012, 0.012), BLK, 0.003, 0, rz=0.8)
    f.cap((-0.008, -0.270, -0.044), (-0.030, -0.306, -0.054), 0.0145, GLV, 0.008)
    f.cap((-0.030, -0.306, -0.054), (-0.044, -0.328, -0.040), 0.0125, GLV, 0.003)
    if team == 0:
        f.cyl((0.044, -0.196, 0), 0.021, 0.012, 0, BLK)
        f.cyl((0.051, -0.196, 0), 0.016, 0.004, 0, LENS)
        f.put(lambda P: both(cap(P, (0, -0.17, 0), (0, -0.22, 0), 0.0505), band(P, -0.196, 0.020), 0.002), HOSE, 0)  # watch


def thigh(f: Field, team: int) -> None:
    cloth = CAMO if team == 0 else WORK
    leg = lambda P: smin(cap(P, (0, 0.02, 0.004), (0, -0.42, 0), 0.100, 0.074), ell(P, (0, 0.02, 0.020), (0.100, 0.100, 0.098)), 0.03) - creases(
        P, 0.015, 40, 1.4
    ) * np.clip(np.abs(P[..., 1] + 0.17) * 6, 0.35, 1)
    f.put(leg, cloth)
    f.put(lambda P: np.abs(P[..., 2]) + np.abs(np.abs(leg(P)) - 0.001) * 0.5 - 0.0032 + (P[..., 0] < 0) * FAR, cloth, 0.002)  # side seam
    f.box((0.088, -0.215, 0.004), (0.036, 0.165, 0.130), cloth, 0.014, 0.006)
    f.box((0.099, -0.150, 0.004), (0.026, 0.050, 0.140), cloth, 0.007, 0.001)
    f.box((0.112, -0.170, 0.004), (0.005, 0.016, 0.022), BLK, 0.002, 0)
    for z in (-0.036, 0.044):
        f.box((0.106, -0.235, z), (0.006, 0.110, 0.005), cloth, 0.002, 0.001)
    if team == 0:  # drop pouch on two straps
        for y in (-0.078, -0.128):
            f.put(lambda P: both(leg(P) - 0.005, band(P, y, 0.024), 0.001), WEB, 0)
        f.box((0.104, -0.096, -0.012), (0.034, 0.110, 0.085), POUCH, 0.010)
        f.box((0.112, -0.062, -0.012), (0.032, 0.046, 0.092), POUCH, 0.006, 0.001)
        f.box((0.129, -0.082, -0.012), (0.004, 0.032, 0.018), WEB, 0.001, 0)
        f.box((0.030, -0.103, -0.094), (0.026, 0.034, 0.010), BLK, 0.003, 0)
    else:  # knee-pad pocket and a reflective band
        f.put(lambda P: both(leg(P) - 0.004, band(P, -0.330, 0.040), 0.001), STRIP, 0)
        f.box((0.030, -0.160, -0.090), (0.070, 0.012, 0.012), cloth, 0.004, 0.002)
        f.cap((0.058, -0.17, -0.075), (0.066, -0.05, -0.080), 0.005, PLA)


def shin(f: Field, team: int) -> None:
    cloth = CAMO if team == 0 else WORK
    leg = lambda P: smin(cap(P, (0, 0.01, 0), (0, -0.27, 0.010), 0.076, 0.064), ell(P, (0, -0.262, 0.012), (0.074, 0.052, 0.078)), 0.03) - creases(
        P, 0.014, 54, 3.3
    )
    f.put(lambda P: np.maximum(leg(P), -0.318 - P[..., 1]), cloth)
    pad = BLK if team == 0 else TINTP  # knee pad: shell, ribs, cap
    f.put(lambda P: box(P, (0, -0.012, -0.068), (0.128, 0.168, 0.034), 0.024, bend=5.0), POUCH, 0.003, ((0, -0.012, -0.06), 0.13))
    f.put(lambda P: box(P, (0, -0.006, -0.084), (0.098, 0.118, 0.026), 0.018, bend=5.0), pad, 0.002, ((0, -0.006, -0.07), 0.10))
    f.ell((0, 0.002, -0.094), (0.034, 0.040, 0.012), pad, 0.006)
    for y in (-0.046, -0.056, 0.044):
        f.put(lambda P: box(P, (0, y, -0.0985), (0.074, 0.0042, 0.006), 0.002, bend=5.0), BLK, 0, ((0, y, -0.09), 0.06))
    for y in (0.040, -0.066):
        f.put(lambda P: both(leg(P) - 0.0045, band(P, y, 0.020), 0.001) + (P[..., 2] < -0.055) * FAR, WEB, 0)
    f.put(lambda P: cap(P, (0, -0.285, 0.014), (0, -0.415, 0.018), 0.062, 0.052), BOOT, 0.006, ((0, -0.35, 0.016), (0.08, 0.15, 0.08)))  # boot
    f.put(lambda P: both(cap(P, (0, -0.27, 0.014), (0, -0.40, 0.018), 0.068), band(P, -0.306, 0.026), 0.006), VEST, 0)  # padded collar
    foot = lambda P: smin(ell(P, (0, -0.440, -0.078), (0.050, 0.040, 0.104)), ell(P, (0, -0.430, 0.022), (0.046, 0.055, 0.056)), 0.03)
    f.put(lambda P: np.maximum(foot(P), -0.468 - P[..., 1]), BOOT, 0.022, ((0, -0.43, -0.04), (0.08, 0.09, 0.17)))
    f.put(
        lambda P: np.maximum(np.maximum(foot(P) - 0.0035, P[..., 2] + 0.118), -0.468 - P[..., 1]), SOLE, 0, ((0, -0.44, -0.08), (0.08, 0.08, 0.14))
    )  # toe cap
    f.put(lambda P: np.maximum(np.maximum(foot(P) - 0.0035, 0.040 - P[..., 2]), -0.468 - P[..., 1]), SOLE, 0, ((0, -0.44, 0.04), (0.08, 0.08, 0.10)))
    out = lambda P: np.minimum(
        np.hypot(P[..., 0] * 1.04, np.maximum(np.abs(P[..., 2] + 0.070) - 0.060, 0)) - 0.052,
        np.hypot(P[..., 0] * 1.10, np.maximum(np.abs(P[..., 2] + 0.005) - 0.035, 0)) - 0.046,
    )
    f.put(lambda P: both(out(P), band(P, -0.4715, 0.025), 0.004), SOLE, 0.001)
    for i in range(9):
        f.box((0, -0.4855, -0.164 + i * 0.026), (0.120, 0.009, 0.008), SOLE, 0.001, 0, cut=True)  # tread
    f.put(lambda P: box(P, (0, -0.372, -0.044), (0.044, 0.150, 0.018), 0.008, rx=0.10), VEST, 0.003, ((0, -0.37, -0.04), 0.10))  # tongue
    for i in range(7):  # laces and eyelets
        y = -0.310 - i * 0.0165
        z = -0.0535 + (0 if i < 5 else -(i - 4) * 0.013) - i * 0.0004
        s = 1 if i % 2 else -1
        f.cap((-0.024 * s, y, z + 0.004), (0.024 * s, y - 0.009, z + 0.002), 0.0027, WEB, 0)
        for e in SIDES:
            f.ell((e * 0.0275, y - 0.004, z + 0.006), (0.0045, 0.0045, 0.0045), MET, 0)
    f.box((0, -0.315, 0.078), (0.016, 0.040, 0.008), WEB, 0.002, 0)


GRID = dict(
    torso=((-0.32, 0.82, -0.27), (0.32, 1.62, 0.31), 0.0046),
    head=((-0.17, 1.45, -0.23), (0.17, 1.86, 0.19), 0.0031),
    uarm=((-0.115, -0.38, -0.115), (0.125, 0.10, 0.115), 0.0038),
    farm=((-0.09, -0.40, -0.11), (0.10, 0.09, 0.11), 0.0029),
    thigh=((-0.15, -0.53, -0.15), (0.16, 0.15, 0.16), 0.0046),
    shin=((-0.11, -0.50, -0.22), (0.11, 0.11, 0.13), 0.0034),
)


FINE = dict(torso=0.0036, head=0.0021, uarm=0.0032, farm=0.0025, thigh=0.0040, shin=0.0029)  # grid step of the detailed mesh


def shape(team: int, name: str, fine: bool) -> Field:
    kind = name.rstrip("2")
    lo, hi, step = GRID[kind]
    f = Field(lo, hi, FINE[kind] if fine else step, fine)
    if kind == "torso":
        (torso_contractor if team else torso_oncall)(f)
    elif kind == "head":
        (head_contractor if team else head_oncall)(f, name == "head2")
    else:
        dict(uarm=upper_arm, farm=forearm, thigh=thigh, shin=shin)[kind](f, team)
    return f


def part(team: int, name: str, budgets: tuple[int, int]) -> list[dict]:  # the detailed mesh and the light one
    pivot = {"torso": (0, 0.95, 0), "head": (0, 1.5, 0)}.get(name.rstrip("2"), (0, 0, 0))
    return [finish(shape(team, name, fine), [tris], pivot)[0] for fine, tris in zip((True, False), budgets)]
