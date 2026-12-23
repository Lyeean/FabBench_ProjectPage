"""Generate the Process Explorer traces from the parent directory of TestPattern."""

import argparse, json
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from PIL import Image

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("root", type=Path)
root = parser.parse_args().root
cases = {
    "7": "MyCornerSplitting",
    "0": "MyCornerRouting",
    "1": "MyLineZigZag3",
    "2": "MyContactDefect",
    "5": "MyLineEndInU",
}
cases.update(
    {c: c for c in ["cell11193", "cell10541", "cell11214", "cell10381", "cell10004"]}
)


def sample(args):
    c, d, f, s, mode = args
    metal = c.startswith("cell")
    base = root / ("metal_set" if metal else "TestPattern") / f"source{s}"
    name = f"Pos{(d-10)//3}_{4-f//7}__Dose{d}_Defocus{f}"
    if mode == "dose":
        folder = root / "source0.17_fix" if metal else base
        with Image.open(folder / "resist_top" / c / (name + ".png")) as im:
            assert im.size == (641, 641)
            h = im.crop((96, 65, 608, 577)).getchannel(0).histogram()
        return round(sum(h[:200]) * 100 / 512**2, 3)
    j = json.loads((base / "target/die_level_label" / c / (name + ".json")).read_text())
    assert (
        j["image_name"] == name + ".png"
        and j["mask_id"] == c
        and j["source"] == "source" + s
    )
    return round(j["epe_top"]["epe_mean"], 4)


traces = {}
with ThreadPoolExecutor(12) as pool:
    for key, c in cases.items():
        s = "0.17" if c.startswith("cell") else "0.25"
        modes = {
            "dose": [(d, 0, s) for d in range(10, 41, 3)],
            "focus16": [(16, f, s) for f in range(-28, 29, 7)],
            "focus": [(25, f, s) for f in range(-28, 29, 7)],
            "source": [(16, 0, f"{v/100:.2f}") for v in range(17, 34, 2)],
        }
        traces[key] = {
            mode: list(pool.map(sample, [(c, *p, mode) for p in seq]))
            for mode, seq in modes.items()
        }
(Path(__file__).resolve().parents[1] / "trends.js").write_text(
    "const traces = " + json.dumps(traces, allow_nan=False) + "\n"
)
