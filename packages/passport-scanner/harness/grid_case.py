"""Writes a small noisy picture and its light grid, so LumaGrid.kt can be checked against the sums in film.py."""
import sys
import numpy as np
import film

film.W, film.H = 288, 384
rng = np.random.default_rng(7)
y, x = np.mgrid[0:film.H, 0:film.W]
img = np.clip(120 + 90 * np.sin(x / 5) * np.cos(y / 9) + rng.normal(0, 14, (film.H, film.W)) + 200 * (np.hypot(x - 200, y - 90) < 40), 0, 255).astype(np.uint8)
g = film.light_grid(img)
out = sys.argv[1]
img.tofile(out + "/grid.luma")
with open(out + "/grid.txt", "w") as f:
    for k in ("mean", "hot", "near", "wide"):
        f.write(" ".join(map(str, g[k])) + "\n")
