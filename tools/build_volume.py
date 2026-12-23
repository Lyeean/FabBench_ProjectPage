"""Build an illustrative 3D volume between the two stored resist interfaces."""

from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt, gaussian_filter

folder = Path(__file__).resolve().parents[1] / "assets/construction/cell10004"
n = 256


def field(layer, dose):
    alpha = Image.open(folder / f"resist_{layer}{dose}.png").getchannel("A")
    mask = np.asarray(alpha.resize((n, n))) > 127
    return distance_transform_edt(mask) - distance_transform_edt(~mask)


for dose in (19, 25):
    base, top = field("down", dose), field("top", dose)
    atlas = Image.new("RGBA", (8 * n, 8 * n))
    for i in range(64):
        z = i / 63
        sdf = (1 - z) * base + z * top
        dy, dx = np.gradient(gaussian_filter(sdf, 1.2))
        shade = np.clip(0.69 + 0.23 * dx + 0.1 * dy + z * 0.2, 0.35, 1.2)
        color = np.array([228, 154, 99]) * (1 - z) + np.array([117, 105, 69]) * z
        rgb = shade[:, :, None] * color
        if i == 63:
            rgb[:] = [80, 125, 105]
        rgba = np.dstack([rgb, 255 * np.clip(sdf + 0.5, 0, 1)])
        rgba[rgba[:,:,3]==0]=0
        atlas.paste(Image.fromarray(rgba.astype("uint8")), ((i % 8) * n, (i // 8) * n))
    atlas.save(folder / f"volume{dose}.png")
