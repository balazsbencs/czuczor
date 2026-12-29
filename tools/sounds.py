"""Makes the sound files of the game: python tools/sounds.py <gun recordings> <impact sounds>

Needs numpy, scipy and ffmpeg. Both sources are CC0 (public domain):
- guns: https://github.com/buddingmonkey/FreeFirearmsSFXLibrary, "Master Tracks", all files in one folder (only those in TAKES and PARTS below)
- impacts and steps: https://github.com/Boyquotes/kenney-impact-sounds-for-godot
Everything else is calculated here. The random numbers have a fixed seed, so the result is the same each time.

All sounds of one version sit one after the other in one file, because one decoded file needs less memory than many. snd.json says where each one starts.
Each file starts with a click: browsers add a different short silence to an mp3, and the page finds the true start by that click.
"""

import json
import subprocess
import sys
from collections.abc import Callable
from pathlib import Path

import numpy as np
from scipy.signal import butter, fftconvolve, resample_poly, sosfilt

SR = 48000
MARK, GAP = 0.05, 0.045  # seconds: place of the click, and silence between two sounds
PEAK = 1.6  # highest value of a sound at volume 1
Sound = np.ndarray
rng = np.random.default_rng(20261229)
GUNS, KIT = (Path(p) for p in sys.argv[1:3])
OUT = Path(__file__).resolve().parent.parent / "public"

# shots: (file, second of the shot). own: heard by the shooter; near and far: heard by the others
TAKES: dict[str, dict[str, list[tuple[str, float]]]] = {
    "carbine": {"own": [("D_27", 0.5), ("D_29", 0.63), ("D_27", 4.79)], "near": [("D_32", 0.7), ("D_31", 7.17)], "far": [("D_25", 0.74), ("D_26", 3.65)]},
    "pistol": {"own": [("X_38", 0.91), ("X_40", 1.75), ("X_38", 6.29)], "near": [("X_39", 1.41), ("X_41", 1.0)], "far": [("X_31", 1.08), ("X_33", 5.37)]},
    "shotgun": {"own": [("O_18", 1.48), ("O_20", 1.14)], "near": [("O_19", 1.2), ("O_21", 1.69)], "far": [("O_15", 1.09), ("O_17", 6.76)]},
    "sniper": {"own": [("W_26", 0.85), ("W_28", 0.72)], "near": [("W_27", 0.74), ("W_29", 0.57)], "far": [("W_23", 0.92), ("W_23", 9.79)]},
}
# length, how long the body rings, strength and pitch of the low push, strength of the echo
SHAPE = {
    "carbine": (0.62, 0.055, 0.42, 95, 0.8),
    "pistol": (0.5, 0.042, 0.3, 120, 0.7),
    "shotgun": (1.0, 0.085, 0.6, 70, 1.0),
    "sniper": (1.35, 0.11, 0.6, 62, 1.2),
}
# moving parts: (file, from, to)
PARTS = {
    "mag_out": ("D_5", 1.19, 1.72),
    "mag_in": ("D_4", 0.92, 1.42),
    "bolt": ("D_13", 0.36, 0.66),
    "pmag_out": ("X_5", 1.34, 1.66),
    "pmag_in": ("X_4", 0.84, 1.14),
    "slide": ("X_17", 1.14, 1.4),
    "smag_out": ("W_5", 1.06, 1.3),
    "smag_in": ("W_4", 0.98, 1.36),
    "shell_in": ("O_3", 6.93, 7.5),
    "shell_in2": ("O_3", 14.84, 15.36),
    "pump_back": ("O_4", 0.98, 1.24),
    "pump_fwd": ("O_5", 1.05, 1.36),
    "bolt_up": ("W_6", 4.32, 4.48),
    "bolt_back": ("W_9", 2.06, 2.36),
    "bolt_fwd": ("W_12", 2.43, 2.68),
    "dry": ("D_16", 0.35, 0.47),
}


# ---- small tools ----
def secs(t: float) -> int:
    return int(t * SR)


def clock(length: float) -> Sound:
    return np.arange(secs(length)) / SR


def noise(length: float) -> Sound:
    return rng.standard_normal(secs(length))


def band(x: Sound, low: float, high: float) -> Sound:
    if low <= 0:
        return sosfilt(butter(2, high, "low", fs=SR, output="sos"), x, axis=0)
    if high >= SR / 2:
        return sosfilt(butter(2, low, "high", fs=SR, output="sos"), x, axis=0)
    return sosfilt(butter(2, [low, high], "band", fs=SR, output="sos"), x, axis=0)


def unit(x: Sound) -> Sound:
    return x / max(1e-9, float(np.abs(x).max()))


def faded(x: Sound, end: float = 0.2) -> Sound:
    y, n, m = x.copy(), max(2, int(len(x) * end)), secs(0.0004)
    y[:m] = (y[:m].T * np.linspace(0, 1, m)).T
    y[-n:] = (y[-n:].T * np.cos(np.linspace(0, np.pi / 2, n)) ** 2).T
    return y


def pitched(x: Sound, rate: float) -> Sound:
    return resample_poly(x, 100, max(1, round(100 * rate)), axis=0)


def put(base: Sound, x: Sound, at: float, gain: float = 1.0) -> None:
    i = secs(at)
    n = min(len(x), len(base) - i)
    if n > 0:
        base[i : i + n] += x[:n] * gain


def fitted(x: Sound, length: float) -> Sound:
    n = secs(length)
    return x[:n] if len(x) >= n else np.concatenate([x, np.zeros((n - len(x), *x.shape[1:]))])


def load(path: Path, channels: int = 1) -> Sound:
    run = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-f", "f32le", "-ac", str(channels), "-ar", str(SR), "-"], capture_output=True, check=True)
    x = np.frombuffer(run.stdout, np.float32).astype(float)
    return x.reshape(-1, channels) if channels > 1 else x


def kit(name: str, i: int, rate: float = 1.0) -> Sound:
    return pitched(unit(load(next(KIT.rglob(f"{name}_{i % 5:03d}.ogg")))), rate)


def loudness(x: Sound) -> float:
    """The loudest 50 ms, weighted roughly like an ear."""
    y = band(x, 150, SR) + 0.6 * band(x, 1800, 9000)
    square, n = (y**2 if x.ndim == 1 else (y**2).mean(1)), secs(0.05)
    power = np.convolve(square, np.ones(n) / n, "same") if len(square) > n else np.array([square.sum() / n])
    return float(np.sqrt(power.max()))


def grains(length: float, count: int, low: float, high: float, spread: float, size: float = 0.003) -> Sound:
    """Many small knocks: grit, plaster and dust that falls."""
    out = np.zeros(secs(length))
    for _ in range(count):
        d = rng.uniform(0.3, 1.6) * size
        bit = band(noise(d * 6), low * rng.uniform(0.7, 1.3), min(20000, high * rng.uniform(0.7, 1.2))) * np.exp(-clock(d * 6) / d)
        at = min(length * 0.9, rng.exponential(spread))
        put(out, unit(bit), at, rng.uniform(0.1, 1) ** 2 * np.exp(-at / (2 * spread)))
    return out


# ---- guns ----
def shot(weapon: str, place: str, take: tuple[str, float], channels: int = 1) -> Sound:
    length, ring, push, pitch, echo = SHAPE[weapon]
    length *= {"own": 1.0, "near": 0.9, "far": 1.25}[place]
    raw = load(GUNS / f"{take[0]}.wav", 2)[secs(take[1] - 0.03) :]
    level = np.abs(raw).max(1)
    start = int(np.argmax(level > 0.12 * level[: secs(0.1)].max()))
    x = fitted(raw[max(0, start - secs(0.0008)) :], length) / level[: secs(0.1)].max()
    if channels == 1:
        x = x.mean(1, keepdims=True)
    t = clock(length)[:, None]
    # the crack as recorded, then the echo of the place, made louder: a recording at the range is quiet after 20 ms
    crack = x * np.exp(-np.maximum(0, t - 0.012) / 0.03)
    rest = x * (1 - np.exp(-np.maximum(0, t - 0.012) / 0.03))
    echo_gain = {"own": 5.0, "near": 9.0, "far": 12.0}[place] * echo
    # the body: the same crack in a dense, dull room
    space = rng.standard_normal((secs(ring * 7), channels)) * np.exp(-clock(ring * 7) / ring)[:, None]
    space = band(space, 90, 7500) + 0.3 * band(space, 90, 700)
    body = np.stack([fitted(fftconvolve(crack[: secs(0.03), c], space[:, c]), length) for c in range(channels)], 1)
    body /= np.abs(body).max()
    sweep = np.sin(2 * np.pi * np.cumsum(pitch * (0.42 + np.exp(-t / 0.035)), 0) / SR) * np.exp(-t / (ring * 1.15)) * np.minimum(1, t / 0.002)
    if place == "far":  # air and walls take the high tones, the low push stays
        mix = 0.55 * band(crack, 0, 3800) + 0.7 * band(body, 0, 2200) + echo_gain * band(rest, 60, 2600) * 0.6 + 0.5 * push * sweep
    else:
        mix = 1.1 * crack + 0.75 * body + echo_gain * rest * np.exp(-t / (length * 0.45)) + 0.8 * push * sweep
    if place != "far":  # the air of the range took high tones away; close shots get them back
        mix = mix + 1.6 * band(mix, 4500, SR)
    out = faded(np.tanh(3.2 * unit(mix)), 0.35)  # squeezed, as a loud shot is in the ear
    return out[:, 0] if channels == 1 else out


def part(name: str) -> Sound:
    file, a, b = PARTS[name]
    x = load(GUNS / f"{file}.wav")[secs(a) : secs(b)]
    return faded(np.tanh(1.6 * unit(band(x, 90, SR))), 0.25)


def weapon_change(i: int) -> Sound:
    out = np.zeros(secs(0.34))
    put(out, rustle(0.3), 0, 0.5)
    put(out, part("bolt")[: secs(0.12)], 0.13 + 0.01 * i, 0.35)
    put(out, kit("impact_generic_light", i, 0.8), 0.05, 0.3)
    return faded(out)


# ---- moves ----
def rustle(length: float) -> Sound:
    t, env = clock(length), np.zeros(secs(length))
    for _ in range(4):
        env += rng.uniform(0.3, 1) * np.exp(-(((t - rng.uniform(0.15, 0.75) * length) / (length * 0.09)) ** 2))
    return unit(band(noise(length), 700, 5200) * env * (1 + 0.6 * band(noise(length), 0, 60) * 12))


def step(floor: str, i: int) -> Sound:
    length = 0.3
    out, t = np.zeros(secs(length)), clock(length)
    name = "footstep_carpet" if floor == "soft" else "footstep_concrete"
    put(out, kit(name, i, rng.uniform(0.82, 0.95)), 0, 1.0)  # heel
    put(out, kit(name, i + 2, rng.uniform(1.0, 1.15)), rng.uniform(0.055, 0.08), 0.5)  # toe
    out += np.sin(2 * np.pi * (62 + 30 * np.exp(-t / 0.015)) * t) * np.exp(-t / 0.03) * (0.5 if floor == "soft" else 0.4)
    out += grains(length, 14 if floor == "soft" else 34, 1800, 7500, 0.07) * (0.16 if floor == "soft" else 0.4)
    if floor == "wet":
        out *= 0.55
        put(out, splash(0.28), 0.005, 0.9)
    return faded(out)


def bubble(freq: float, d: float) -> Sound:
    t = clock(d * 6)
    return np.sin(2 * np.pi * freq * (t + 1.6 * t**2)) * np.exp(-t / d) * np.minimum(1, t / 0.001)


def splash(length: float) -> Sound:
    t = clock(length)
    out = band(noise(length), 700, 6500) * (np.exp(-t / 0.03) + 0.7 * np.exp(-(((t - 0.085) / 0.035) ** 2)))
    out = unit(out)
    for _ in range(9):
        put(out, bubble(rng.uniform(500, 2300), rng.uniform(0.005, 0.016)), rng.uniform(0.02, length * 0.7), rng.uniform(0.1, 0.4))
    return faded(out, 0.35)


def drip(i: int) -> Sound:
    out = np.zeros(secs(0.26))
    put(out, bubble(900 + 260 * i, 0.022), 0.004, 1)
    put(out, bubble(1700 + 330 * i, 0.010), 0.05 + 0.012 * i, 0.5)
    out[: secs(0.003)] += 0.4 * noise(0.003)
    return faded(out)


def land(_: int) -> Sound:
    out, t = np.zeros(secs(0.36)), clock(0.36)
    for k in range(2):
        put(out, kit("footstep_concrete", 2 + k, 0.75), 0.028 * k, 0.8)
    out += np.sin(2 * np.pi * (52 + 40 * np.exp(-t / 0.02)) * t) * np.exp(-t / 0.05)
    put(out, rustle(0.3), 0.02, 0.35)
    return faded(out + 0.3 * grains(0.36, 26, 1800, 7000, 0.08))


# ---- things that bullets hit ----
def impact(i: int) -> Sound:
    out = np.zeros(secs(0.55))
    put(out, kit("impact_mining", i, rng.uniform(1.05, 1.4)), 0, 0.9)
    put(out, kit("impact_generic_light", i, rng.uniform(0.7, 0.9)), 0, 0.5)
    snap = band(noise(0.02), 1500, SR) * np.exp(-clock(0.02) / 0.003)
    put(out, unit(snap), 0, 0.9)
    return faded(np.tanh(1.4 * out) + 0.5 * grains(0.55, 60, 1100, 7000, 0.12))


def ricochet(i: int) -> Sound:
    length = 0.55
    t = clock(length)
    f = (4300 - 500 * i) * np.exp(-t / (0.55 + 0.1 * i)) + 500
    turn = 1 + 0.5 * np.sin(2 * np.pi * (34 + 9 * i) * t * np.exp(-t))  # the bullet tumbles
    tone = np.sin(2 * np.pi * np.cumsum(f) / SR + 1.8 * np.sin(2 * np.pi * np.cumsum(f * 0.503) / SR))
    hiss = band(noise(length), 2200, 9000)
    out = (0.6 * tone + 0.35 * unit(hiss)) * turn * np.exp(-t / 0.13) * np.minimum(1, t / 0.004)
    put(out, kit("impact_metal_light", i, 1.3), 0, 0.5)
    return faded(out)


def flyby(i: int) -> Sound:
    length = 0.24
    t = clock(length)
    crack = band(noise(length), 1800, SR) * np.exp(-t / 0.0022)
    zip_ = sum(band(noise(length), c, c * 1.5) * np.exp(-(((t - 0.012 - k * 0.022) / 0.02) ** 2)) for k, c in enumerate((5200 - 400 * i, 3400, 2100, 1300)))
    return faded(unit(crack) + 0.55 * unit(zip_), 0.3)


def flesh(i: int) -> Sound:
    out = np.zeros(secs(0.22))
    put(out, kit("impact_punch_medium", i, 1.15), 0, 1)
    put(out, unit(band(noise(0.05), 400, 3500) * np.exp(-clock(0.05) / 0.009)), 0, 0.5)
    return faded(out)


def glass(i: int) -> Sound:
    out = np.zeros(secs(1.25))
    put(out, kit("impact_glass_heavy", i, 0.95), 0, 1)
    put(out, kit("impact_glass_medium", i + 1, 0.8), 0.02, 0.7)
    for _ in range(46):
        at = 0.03 + rng.exponential(0.2)
        put(out, kit("impact_glass_light", int(rng.integers(5)), rng.uniform(0.9, 2.1)), at, rng.uniform(0.06, 0.4) * np.exp(-at / 0.5))
    return faded(np.tanh(1.3 * out) + 0.25 * grains(1.25, 90, 5000, 15000, 0.25, 0.006), 0.4)


BRASS = ((4150, 0.6, 0.02), (6730, 1.0, 0.026), (9820, 0.7, 0.016), (13100, 0.4, 0.01))


def casing(i: int) -> Sound:
    out, at, power = np.zeros(secs(0.5)), 0.0, 1.0
    for k in range(6):  # a brass case that jumps on the floor
        t = clock(0.12)
        tone = sum(a * np.sin(2 * np.pi * f * (1 + 0.03 * i) * t) * np.exp(-t / d) for f, a, d in BRASS)
        put(out, tone * rng.uniform(0.8, 1.1) + 0.5 * unit(noise(0.12) * np.exp(-t / 0.0012)), at, power)
        at += (0.13 + 0.03 * i) * 0.68**k
        power *= 0.62
    return faded(out)


def explosion(length: float) -> Sound:
    out, t = np.zeros(secs(length)), clock(length)
    for file, at, rate, gain in (("O_17", 6.73, 0.3, 1.0), ("O_15", 1.06, 0.17, 0.9), ("W_23", 0.89, 0.42, 0.7)):
        x = load(GUNS / f"{file}.wav")[secs(at) :][: secs(length * rate)]
        put(out, np.tanh(3.5 * unit(pitched(x, rate))), 0, gain)
    out += 2.6 * unit(band(noise(length), 25, 130)) * np.exp(-t / 0.75) + 1.1 * unit(band(noise(length), 130, 900)) * np.exp(-t / 0.28)
    out += 1.6 * np.sin(2 * np.pi * np.cumsum(26 + 80 * np.exp(-t / 0.2)) / SR) * np.exp(-t / 0.55)
    out = np.tanh(1.5 * out)
    for _ in range(int(length * 26)):  # pieces of the ceiling come down
        at = 0.35 + rng.gamma(2, 0.4)
        name = ("impact_mining", "impact_plank_medium", "impact_plate_light", "impact_glass_light")[int(rng.integers(4))]
        put(out, kit(name, int(rng.integers(5)), rng.uniform(0.6, 1.3)), at, rng.uniform(0.03, 0.16))
    return faded(out + 0.18 * grains(length, int(130 * length), 900, 6000, 0.8), 0.3)


# ---- the building: loops have no seam, because noise from a Fourier sum repeats exactly ----
def endless(length: float, low: float, high: float) -> Sound:
    n = secs(length)
    f = np.fft.rfftfreq(n, 1 / SR)
    mid = np.sqrt(low * high)
    size = np.exp(-((np.log(np.maximum(f, 1) / mid) / np.log(high / low)) ** 2) * 3)
    x = np.fft.irfft(size * np.exp(2j * np.pi * rng.random(len(f))), n)
    return x / np.sqrt((x**2).mean())


def swell(length: float, parts: int, depth: float) -> Sound:
    t = clock(length) / length * 2 * np.pi
    x = sum(np.sin(k * t + rng.uniform(0, 6.3)) / k**0.5 for k in range(1, parts + 1))
    return np.exp(depth * x / np.abs(x).max())


def wind(length: float) -> Sound:
    gust = swell(length, 4, 0.9)
    out = 1.3 * endless(length, 45, 130) * swell(length, 3, 0.5) + 1.0 * endless(length, 160, 480) * gust + 0.4 * endless(length, 500, 1300) * gust**1.6
    out += 0.10 * endless(length, 1500, 5000) * swell(length, 5, 0.8)
    for f in (412, 618, 905):  # wind that whistles in the broken windows
        out += 0.16 * endless(length, f * 0.985, f * 1.015) * swell(length, 5, 1.7) * gust
    return unit(out)


def fire(length: float) -> Sound:
    out = 0.9 * endless(length, 50, 260) * swell(length, 14, 0.7) + 0.16 * endless(length, 900, 5000) * swell(length, 20, 0.6)
    n = len(out)
    for _ in range(int(length * 13)):
        d = rng.uniform(0.0006, 0.005)
        low = rng.uniform(700, 3500)
        pop = unit(band(noise(d * 7), low, low * 3) * np.exp(-clock(d * 7) / d)) * min(6, 0.9 / rng.uniform(0.12, 1))
        i = int(rng.integers(n))
        out[(i + np.arange(len(pop))) % n] += pop
    return unit(np.tanh(out / 5))


def distant(i: int) -> Sound:
    """Now and then, somewhere in the ruin: a beam that groans, plaster that falls, a sheet of metal."""
    length = 1.5
    t = clock(length)
    if i == 0:
        rate = 26 + 22 * np.sin(2 * np.pi * 0.55 * t) + 9 * np.sin(2 * np.pi * 1.7 * t)
        ticks = np.diff(np.floor(np.cumsum(rate) / SR), prepend=0) * rng.uniform(0.5, 1, len(t))
        ring = clock(0.16)
        beam = ((236, 1), (391, 0.8), (655, 0.6), (1130, 0.35), (1810, 0.15))
        out = sum(a * fftconvolve(ticks, np.sin(2 * np.pi * f * ring) * np.exp(-ring / 0.035))[: len(t)] for f, a in beam)
        return faded(unit(out) * np.sin(np.pi * t / length) ** 0.7, 0.3)
    if i == 1:
        out = np.zeros(len(t))
        for _ in range(12):
            put(out, kit("impact_mining", int(rng.integers(5)), rng.uniform(0.8, 1.5)), rng.gamma(2, 0.17), rng.uniform(0.1, 0.8))
        return faded(out + 0.6 * grains(length, 150, 900, 5000, 0.4), 0.4)
    out = np.zeros(len(t))
    for k in range(4):
        put(out, kit("impact_tin_medium", k, 0.55 + 0.04 * k), 0.02 + 0.27 * k + 0.05 * (k % 2), 0.8**k)
    return faded(out, 0.4)


# ---- signals of the game ----
def ping(parts: tuple[tuple[float, float, float], ...], length: float, click: float = 0.3) -> Sound:
    t = clock(length)
    return faded(sum(a * np.sin(2 * np.pi * f * t) * np.exp(-t / d) for f, a, d in parts) + click * noise(length) * np.exp(-t / 0.0015))


def kill(_: int) -> Sound:
    out = np.zeros(secs(0.4))
    put(out, ping(((880, 1, 0.05), (1760, 0.3, 0.03)), 0.3), 0)
    put(out, ping(((1320, 1, 0.09), (2640, 0.25, 0.05), (3960, 0.1, 0.03)), 0.32, 0.1), 0.07)
    put(out, kit("impact_punch_medium", 1, 0.9), 0, 0.5)
    return faded(out)


def hurt(i: int) -> Sound:
    out, t = np.zeros(secs(0.32)), clock(0.32)
    put(out, kit("impact_punch_heavy", i, 0.9), 0, 1)
    out += 0.8 * np.sin(2 * np.pi * (58 + 50 * np.exp(-t / 0.02)) * t) * np.exp(-t / 0.07)
    put(out, rustle(0.25), 0.03, 0.25)
    return faded(out)


def heart(_: int) -> Sound:
    out = np.zeros(secs(0.5))
    for at, f, a in ((0.0, 52, 1.0), (0.2, 46, 0.7)):
        t = clock(0.22)
        put(out, np.sin(2 * np.pi * f * t * (1 + 0.6 * np.exp(-t / 0.02))) * np.exp(-t / 0.055) * np.minimum(1, t / 0.006), at, a)
    return faded(out)


def chord(notes: list[float], length: float, apart: float) -> Sound:
    out = np.zeros(secs(length))
    for k, f in enumerate(notes):
        t = clock(length - k * apart)
        tone = sum(np.sin(2 * np.pi * f * m * d * t) * a for m, a in ((1, 1), (2, 0.35), (3, 0.16), (0.5, 0.4), (4, 0.06)) for d in (0.9985, 1.0, 1.0016))
        put(out, tone * np.exp(-t / (length * 0.3)) * np.minimum(1, t / 0.018), k * apart)
    put(out, kit("impact_bell_heavy", 1, 0.5), 0, 0.5)
    return faded(np.tanh(0.35 * out), 0.35)


def beep(_: int) -> Sound:
    t = clock(0.13)
    x = np.tanh(2.2 * np.sin(2 * np.pi * 2093 * t)) + 0.25 * np.sin(2 * np.pi * 4710 * t)
    return x * np.minimum(1, t / 0.002) * np.where(t < 0.085, 1, np.exp(-(t - 0.085) / 0.012))


NEAR = (("carbine", 0.5), ("pistol", 0.48), ("shotgun", 0.54), ("sniper", 0.57))
FAR = (("carbine", 0.5), ("pistol", 0.46), ("shotgun", 0.54), ("sniper", 0.6))
CLICKS = (("mag_out", 0.26), ("mag_in", 0.32), ("bolt", 0.36), ("pmag_out", 0.24), ("pmag_in", 0.3), ("slide", 0.34), ("smag_out", 0.26), ("smag_in", 0.3))
CLICKS += (("bolt_up", 0.2), ("bolt_back", 0.3), ("bolt_fwd", 0.32), ("pump_back", 0.34), ("pump_fwd", 0.38), ("dry", 0.2))


# ---- the list: name, how to make take i, takes in the full version, takes on phones, loudness at volume 1 ----
Row = tuple[str, Callable[[int], Sound], int, int, float]
ROWS: list[Row] = [
    *[(f"{w}_near", lambda i, w=w: shot(w, "near", TAKES[w]["near"][i]), 2, 0, v) for w, v in NEAR],
    *[(f"{w}_far", lambda i, w=w: shot(w, "far", TAKES[w]["far"][i]), 2, 0, v) for w, v in FAR],
    *[(n, lambda i, n=n: part(n), 1, 1, v) for n, v in CLICKS],
    ("shell_in", lambda i: part(("shell_in", "shell_in2")[i]), 2, 1, 0.3),
    ("swap", weapon_change, 2, 1, 0.15),
    ("step", lambda i: step("hard", i), 6, 3, 0.13),
    ("soft", lambda i: step("soft", i), 6, 3, 0.12),
    ("wet", lambda i: step("wet", i), 4, 2, 0.24),
    ("gear", lambda i: rustle(0.28), 3, 0, 0.08),
    ("land", land, 2, 1, 0.28),
    ("splash", lambda i: splash(0.3), 2, 1, 0.26),
    ("drip", drip, 3, 2, 0.3),
    ("impact", impact, 5, 2, 0.12),
    ("ric", ricochet, 3, 1, 0.3),
    ("whiz", flyby, 3, 1, 0.24),
    ("body", flesh, 3, 1, 0.2),
    ("glass", glass, 2, 1, 0.38),
    ("shell", casing, 3, 1, 0.42),
    ("boom", lambda i: explosion(3.6), 1, 1, 0.75),
    ("beep", beep, 1, 1, 0.8),
    ("hit", lambda i: ping(((1750, 1, 0.014), (3500, 0.4, 0.008)), 0.09), 1, 1, 0.23),
    ("head", lambda i: ping(((2480, 1, 0.055), (3730, 0.6, 0.05), (6190, 0.3, 0.03)), 0.3), 1, 1, 0.37),
    ("kill", kill, 1, 1, 0.4),
    ("hurt", hurt, 2, 1, 0.24),
    ("heart", heart, 1, 1, 0.2),
    ("win", lambda i: chord([220, 277.2, 329.6, 440], 2.4, 0.1), 1, 1, 0.32),
    ("lose", lambda i: chord([196, 185, 146.8, 110], 2.6, 0.16), 1, 1, 0.3),
    ("go", lambda i: chord([146.8, 220], 1.1, 0.07), 1, 1, 0.34),
    ("far_away", distant, 3, 0, 0.12),
]
# seconds in the full version, seconds on phones, loudness
LOOPS: list[tuple[str, Callable[[float], Sound], float, float, float]] = [("wind", wind, 11.0, 4.5, 0.08), ("fire", fire, 5.0, 2.5, 0.185)]
OWN = {"carbine": 0.44, "pistol": 0.42, "shotgun": 0.52, "sniper": 0.54}
OWN_TAKES = {"carbine": (3, 2), "pistol": (3, 2), "shotgun": (2, 1), "sniper": (2, 1)}
SHORTER = {"boom": 2.1, "win": 1.4, "lose": 1.5, "glass": 0.9, "go": 0.9}  # phones: seconds


def pack(name: str, sounds: list[tuple[str, Sound, float]], rate: int) -> dict[str, list[list[float]]]:
    wide = sounds[0][1].ndim > 1
    quiet = np.zeros((secs(GAP), 2)) if wide else np.zeros(secs(GAP))
    head = np.zeros((secs(MARK * 2), 2)) if wide else np.zeros(secs(MARK * 2))
    head[secs(MARK) : secs(MARK) + 24] = 0.95
    parts, at, table = [head], len(head), {}
    for key, x, loud in sounds:
        y = unit(x) * 0.89
        table.setdefault(key, []).append([round(at / SR - MARK, 5), round(len(y) / SR, 4), round(min(PEAK / 0.89, loud / loudness(y)), 4)])
        parts += [y, quiet]
        at += len(y) + len(quiet)
    data = np.concatenate(parts).astype(np.float32)
    kind = ["-f", "f32le", "-ar", str(SR), "-ac", "2" if wide else "1", "-i", "-"]
    subprocess.run(["ffmpeg", "-v", "error", "-y", *kind, "-c:a", "libmp3lame", "-b:a", f"{rate}k", OUT / name], input=data.tobytes(), check=True)
    print(f"{name}: {at / SR:.1f} s, {(OUT / name).stat().st_size / 1e3:.0f} KB, {at * (2 if wide else 1) * 4 / 1e6:.1f} MB in memory")
    return table


def main() -> None:
    full: list[tuple[str, Sound, float]] = []
    lite: list[tuple[str, Sound, float]] = []
    for name, make, many, few, loud in ROWS:
        for i in range(many):
            x = make(i)
            full.append((name, x, loud))
            if i < few:
                lite.append((name, faded(x[: secs(SHORTER[name])], 0.4) if name in SHORTER else x, loud))
    for name, loop, long, short, loud in LOOPS:
        full.append((name, loop(long), loud))
        lite.append((name, loop(short), loud))
    own = [(w, shot(w, "own", TAKES[w]["own"][i], 2), v) for w, v in OWN.items() for i in range(OWN_TAKES[w][0])]
    lite += [(w, shot(w, "own", TAKES[w]["own"][i]), v) for w, v in OWN.items() for i in range(OWN_TAKES[w][1])]
    everything = {"snd.mp3": pack("snd.mp3", full, 128), "snd_own.mp3": pack("snd_own.mp3", own, 192)}
    table = {"mark": MARK, "full": everything, "lite": {"snd_lo.mp3": pack("snd_lo.mp3", lite, 96)}}
    (OUT / "snd.json").write_text(json.dumps(table, separators=(",", ":")) + "\n", encoding="utf8")


if __name__ == "__main__":
    main()
