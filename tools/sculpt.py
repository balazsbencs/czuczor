# Sculpts the two teams and the gloved hands as smooth distance fields, meshes them, and writes chars.json.
# Each figure is split at the joints (torso, head, upper/lower arms, thighs, shins) so the game can animate it.
# Shapes are in sculpt_people.py and sculpt_hands.py; the field and mesh code is in sculpt_field.py.
import json
import os
from concurrent.futures import ProcessPoolExecutor

from sculpt_field import PAL, pack
from sculpt_hands import HAND_TRIS, hand
from sculpt_people import BUDGET, PARTS, part

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../public/chars.json")


def person_job(job: tuple) -> tuple:
    team, name = job
    near, far = BUDGET[name]
    return team, name, *[pack(m) for m in part(team, name, (near, far))]


def main() -> None:
    jobs = [(t, n) for t in (0, 1) for n in PARTS]
    with ProcessPoolExecutor(max_workers=min(6, os.cpu_count() or 1)) as pool:
        people = list(pool.map(person_job, jobs))
        hands = list(pool.map(hand, ("grip", "hold")))
    lod = lambda i: [{n: r[i] for r in people if r[0] == t for n in [r[1]]} for t in (0, 1)]
    data = dict(pal=[c + [m] for c, m in PAL], teams=lod(2), far=lod(3), hands={k: pack(h) for k, h in zip(("grip", "hold"), hands)})
    with open(OUT, "w") as f:
        json.dump(data, f, separators=(",", ":"))
    print(os.path.getsize(OUT), "bytes", "hand target", HAND_TRIS)
    for k in ("teams", "far"):
        for t in (0, 1):
            print(k, t, {n: v["nv"] for n, v in data[k][t].items()})


if __name__ == "__main__":
    main()
