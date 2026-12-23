"""Rebuild the MetalSet example from the parent of metal_set and source0.17_fix."""

from pathlib import Path
from PIL import Image
import argparse
import json

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("root", type=Path)
root = parser.parse_args().root
cell = "cell10004"
metal = root / "metal_set"
target = metal / "source0.17/target"
out = Path(__file__).resolve().parents[1] / "assets/construction" / cell
out.mkdir(exist_ok=True)
(gauge,) = json.loads((metal / "hotspot_temp" / cell / "gauges.json").read_text())
assert (gauge["center_x"], gauge["center_y"], gauge["normal_y"], gauge["length"]) == (
    258,
    288,
    1,
    44,
)
mask = Image.open(metal / "mask_images" / (cell + ".png")).convert("L")
assert mask.size == (512, 512)
layout = Image.new("RGB", mask.size, "#101825")
layout.paste("#edf3fa", mask=mask)
layout.save(out / "mask.png")
for dose in (25, 19):
    name = f"Pos{(dose-10)//3}_4__Dose{dose}_Defocus0"
    info = json.loads(
        (target / "die_level_label" / cell / (name + ".json")).read_text()
    )
    assert (info["mask_id"], info["source"], info["image_name"]) == (
        cell,
        "source0.17",
        name + ".png",
    )
    assert info["num_components"]["top"] == (5 if dose == 25 else 4)
    assert info["bridge_boxes_full_xyxy"] == (
        [] if dose == 25 else [[206, 199, 367, 324]]
    )
    sem = Image.open(target / "sem_images_fix" / cell / (name + ".png")).convert("L")
    assert sem.size == mask.size
    sem.save(out / f"sem{dose}.png")
    for layer, color in [("resist_top", "#507d69"), ("resist_down", "#e49a63")]:
        raw = Image.open(root / "source0.17_fix" / layer / cell / (name + ".png"))
        assert raw.size == (641, 641)
        alpha = (
            raw.crop((96, 65, 608, 577))
            .getchannel(0)
            .point(lambda v: 255 if v < 200 else 0)
        )
        overlay = Image.new("RGBA", mask.size, color)
        overlay.putalpha(alpha)
        overlay.save(out / f"{layer}{dose}.png")
