# Sculpts the two teams and the gloved hands as smooth distance fields, meshes them, and writes chars.json and chars_near.json.
# Each figure is split at the joints (torso, head, upper/lower arms, thighs, shins) so the game can animate it.
# Shapes are in sculpt_people.py and sculpt_hands.py; the field and mesh code is in sculpt_field.py.
import json
import os
from concurrent.futures import ProcessPoolExecutor

from sculpt_field import PAL, Field, finish, pack
from sculpt_gloves import GLOVE_TRIS, GLOVES, SPACE, STEP
from sculpt_hands import HAND_TRIS, hand
from sculpt_people import BUDGET, PARTS, part

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../public/chars.json")  # every device
NEAR = OUT.replace("chars", "chars_near")  # desktop browsers only: detailed players and the second heads


def person_job(job: tuple) -> tuple:
    team, name = job
    near, far = BUDGET[name]
    return team, name, *[pack(m) for m in part(team, name, (near, far))]


def glove_job(kind: str) -> list[dict]:  # the detailed mesh and the light one
    out = []
    for fine, step, tris in zip((True, False), STEP, GLOVE_TRIS):
        f = Field(*SPACE[kind], step, fine)
        GLOVES[kind](f)
        out.append(pack(finish(f, [tris], (0, 0, 0))[0]))
    return out


def main() -> None:
    jobs = [(t, n) for t in (0, 1) for n in PARTS]
    with ProcessPoolExecutor(max_workers=min(6, os.cpu_count() or 1)) as pool:
        people = list(pool.map(person_job, jobs))
        hands = list(pool.map(hand, ("grip", "hold")))
        gloves = dict(zip(GLOVES, pool.map(glove_job, GLOVES)))
    lod = lambda i, second: [{n: r[i] for r in people if r[0] == t for n in [r[1]] if (n == "head2") == second} for t in (0, 1)]
    light = dict(
        pal=[c + [m] for c, m in PAL],
        far=lod(3, False),
        hands={k: pack(h) for k, h in zip(("grip", "hold"), hands)},
        gloves={k: g[1] for k, g in gloves.items()},
    )
    near = dict(gloves2={k: g[0] for k, g in gloves.items()}, teams=[{**a, **b} for a, b in zip(lod(2, False), lod(2, True))], far2=lod(3, True))
    for path, data in ((OUT, light), (NEAR, near)):
        with open(path, "w") as f:
            json.dump(data, f, separators=(",", ":"))
        print(
            os.path.basename(path),
            os.path.getsize(path),
            "bytes",
            {k: [{n: v["nv"] for n, v in t.items()} for t in data[k]] for k in ("teams", "far", "far2") if k in data},
        )
    print("hand target", HAND_TRIS)


if __name__ == "__main__":
    main()
