# Gloved hands of the other players. They are apart from the forearm, so the left wrist can bend while the hand stays on the gun.
from sculpt_field import BLK, GLV, PALM, WEB, Field, box, cap  # type: ignore[attr-defined]

WRIST = (-0.034, -0.040, 0.072)  # of the support hand; gait.js has the same numbers


def fist(f: Field) -> None:  # closed round a pistol grip. Same space as the forearm: elbow at the origin, wrist at y = -0.252
    f.cap((0, -0.236, 0), (0, -0.252, 0), 0.0365, GLV, 0.006, 0.034)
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


def hold(f: Field) -> None:  # left hand under a handguard 44 to 47 mm wide. Gun space: x right, y up, z back; the gun rests on y = 0
    f.put(lambda P: cap(P, WRIST, (-0.012, -0.022, 0.018), 0.0335, 0.0235), GLV, 0.010)
    f.put(lambda P: box(P, (-0.003, -0.0155, 0.000), (0.060, 0.028, 0.092), 0.012, ry=0.30), GLV, 0.012)
    f.put(lambda P: box(P, (-0.001, -0.0040, 0.000), (0.046, 0.008, 0.078), 0.003, ry=0.30), PALM, 0.002)
    f.put(lambda P: box(P, (0.004, -0.0315, -0.004), (0.036, 0.010, 0.074), 0.005, ry=0.30), BLK, 0.001)  # knuckle guard, on the outside of the hand
    for i, long in enumerate((0.94, 1.06, 1.0, 0.82)):  # index finger in front
        z = -0.036 + i * 0.0232
        a, b = (0.006, -0.0175, z), (0.0355, -0.0085, z - 0.011)
        c, d = (0.0368, -0.0085 + 0.030 * long, z - 0.016), (0.0300, -0.0085 + 0.049 * long, z - 0.018)
        f.cap(a, b, 0.0122, GLV, 0.004, 0.0116)
        f.cap(b, c, 0.0114, GLV, 0.0015, 0.0106)
        f.cap(c, d, 0.0106, GLV, 0.0015, 0.0094)
        f.put(lambda P: cap(P, (0.0385, -0.0125, z - 0.011), (0.0415, 0.0085, z - 0.0135), 0.0098, 0.0082), BLK, 0.001)  # soft pad over the joint
        if f.fine:  # sewn rings between the joints, leather fingertips
            for p, q, r in ((b, c, 0.0114), (c, d, 0.0104)):
                m = [tuple(u + (v - u) * t for u, v in zip(p, q)) for t in (0.46, 0.56)]
                f.cap(m[0], m[1], r + 0.0004, GLV, 0.0008)
            f.cap(tuple((u + v) / 2 for u, v in zip(c, d)), d, 0.0108, PALM, 0, 0.0098)
    t0, t1, t2 = (-0.020, -0.016, 0.000), (-0.0375, 0.008, -0.026), (-0.0360, 0.024, -0.054)  # thumb along the near side
    f.cap(t0, t1, 0.0165, GLV, 0.010, 0.0138)
    f.cap(t1, t2, 0.0134, GLV, 0.002, 0.0112)
    f.ell((-0.0450, 0.0090, -0.027), (0.0085, 0.0105, 0.0125), BLK, 0.001)


GLOVES = dict(fist=fist, hold=hold)
SPACE = dict(fist=((-0.09, -0.40, -0.11), (0.10, -0.19, 0.11)), hold=((-0.085, -0.090, -0.095), (0.070, 0.065, 0.125)))
STEP = (0.0021, 0.0027)  # grid step of the detailed and of the light mesh
GLOVE_TRIS = (3000, 330)
