"""Export matched examples from the directory containing TestPattern and metal_set."""

import argparse, json
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from PIL import Image

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("root", type=Path)
root = parser.parse_args().root
out = Path(__file__).resolve().parents[1] / "assets/examples"
out.mkdir(exist_ok=True)
cases = [
    ("Corner routing", "MyCornerRouting", "cell11193"),
    ("Zigzag lines", "MyLineZigZag3", "cell10541"),
    ("Contact array", "MyContactDefect", "cell10004"),
    ("Split corners", "MyCornerSplitting", "cell11214"),
    ("Line ends", "MyLineEndT", "cell10381"),
    ("U-shaped line", "MyLineEndInU", "cell10138"),
    ("Line array", "MySpaceLine17", "cell11341"),
    ("Line defect", "MyLineDefect", "cell10936"),
    ("Staggered contacts", "MyContactStaggeredCleave", "cell11161"),
    ("Parallel lines", "MyLine3Parallel", "cell10672"),
]
metalset = json.loads((root / "meta_info/metalset_500_mask.json").read_text())["0"]


def export(row):
    label, test, metal = row
    assert metal in metalset
    common = "source0.17/target/"
    nominal = "Pos5_4__Dose25_Defocus0.png"
    for key, path in {
        test: f"TestPattern/mask_images/{test}.png",
        metal: f"metal_set/mask_images/{metal}.png",
        test + "-id": f"TestPattern/{common}sem_images/{test}/{nominal}",
        metal + "-metal": f"metal_set/{common}sem_images_fix/{metal}/{nominal}",
        test
        + "-process": f"ood_testpattern/{common}sem_images/{test}/Pos0_0__Dose25_Defocus60.png",
        test
        + "-minus60": f"ood_testpattern/{common}sem_images/{test}/Pos0_0__Dose25_Defocus-60.png",
        test
        + "-minus28": f"TestPattern/{common}sem_images/{test}/Pos5_8__Dose25_Defocus-28.png",
        test
        + "-plus28": f"TestPattern/{common}sem_images/{test}/Pos5_0__Dose25_Defocus28.png",
        test
        + "-low": f"ood_testpattern/{common}sem_images/{test}/Pos0_0__Dose41_Defocus25.png",
        test
        + "-high": f"ood_testpattern/{common}sem_images/{test}/Pos2_0__Dose45_Defocus25.png",
        test
        + "-source": f"ood_testpattern/sourcequasar/target/sem_images/{test}/Pos1_1__Dose25_Defocus0.png",
    }.items():
        x = Image.open(root / path).convert("L")
        assert x.size == (512, 512)
        if key in (test, metal):
            x.save(out / (key + ".png"))
        else:
            x.save(out / (key + ".webp"), quality=94)


with ThreadPoolExecutor(10) as pool:
    list(pool.map(export, cases))
(out / "cases.js").write_text(
    "const splitCases = " + json.dumps(cases, indent=2) + "\n"
)
