from PIL import Image
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import argparse
import subprocess

parser = argparse.ArgumentParser(
    description="Rebuild FabBench process sweeps from the TestPattern directory"
)
parser.add_argument("root", type=Path)
parser.add_argument(
    "--metal",
    action="store_true",
    help="Build MetalSet sweeps using the sibling metal_set folder",
)
parser.add_argument("--source-only", action="store_true", help="Rebuild only source sweeps")
args = parser.parse_args()
metal = args.metal
root = args.root.resolve()
if metal:
    root = root.parent / "metal_set"
source = "0.17" if metal else "0.25"
assets = Path(__file__).resolve().parents[1] / "assets"
assets.mkdir(exist_ok=True)
cases = [
    "MyCornerRouting",
    "MyLineZigZag3",
    "MyContactDefect",
    "MyLineEndInBarsPad3",
    "MySpaceLine17",
    "MyLineEndInU",
    "MyLineEndT",
    "MyCornerSplitting",
]


def path(c, d, f, t, s="0.25"):
    folder = root / f"source{s}" / t
    if metal and t == "target/sem_images":
        folder = root / f"source{s}" / "target/sem_images_fix"
    return folder / c / f"Pos{(d-10)//3}_{4-f//7}__Dose{d}_Defocus{f}.png"


def read(p):
    return Image.open(p).convert("RGB")


def frame(args):
    c, d, f, s = args

    # Match ui/fabbench/hotspotMe.py. The SEM field is offset within the simulation.
    target = read(path(c, d, f, "target/sem_images", s))
    assert target.size == (512, 512)
    x = Image.new("RGB", target.size, "#f7f3ea")
    for t, color in [("resist_down", "#e49a63"), ("resist_top", "#507d69")]:
        raw = read(path(c, d, f, t, s))
        assert raw.size == (641, 641)
        mask = (
            raw.crop((96, 65, 608, 577))
            .getchannel(0)
            .point(lambda v: 255 if v < 200 else 0)
        )
        x.paste(color, mask=mask)
    out = Image.new("RGB", (1024, 512))
    out.paste(x)
    out.paste(target, (512, 0))
    return out


with ThreadPoolExecutor(10) as pool:
    ids = (
        ["cell11193", "cell10541", "cell10381", "cell10004"]
        if metal
        else [7, 0, 1, 2, 5]
    )
    for i in ids:
        c = i if metal else cases[i]
        if not args.source_only:
            mask = read(root / "mask_images" / (c + ".png")).getchannel(0)
            x = Image.new("RGB", mask.size, "#101825")
            x.paste("#edf3fa", mask=mask)
            x.save(assets / f"{i}.png")
        for mode, seq in [
            ("dose", [(d, 0, source) for d in range(10, 41, 3)]),
            ("focus16", [(16, f, source) for f in range(-28, 29, 7)]),
            ("focus", [(25, f, source) for f in range(-28, 29, 7)]),
            ("source", [(16, 0, f"{s/100:.2f}") for s in range(17, 34, 2)]),
        ]:
            if args.source_only and mode != "source":
                continue
            name = str(assets / f"{i}-{mode}")
            imgs = list(pool.map(frame, [(c, *a) for a in seq]))
            imgs[2 if mode == "dose" else len(seq) // 2].save(name + ".jpg", quality=93)
            data = b"".join(x.tobytes() for x in imgs)
            for ext, codec in [
                ("mp4", "-c:v libx264 -crf 14 -movflags +faststart"),
                ("webm", "-c:v libvpx-vp9 -b:v 0 -crf 17 -speed 4"),
            ]:
                subprocess.run(
                    f"ffmpeg -loglevel error -y -f rawvideo -pix_fmt rgb24 -s 1024x512 -r 2 -i - -pix_fmt yuv420p -threads 4 -g 1 {codec} ".split()
                    + [name + "." + ext],
                    input=data,
                    check=True,
                )
            print(name, flush=True)
