# The aeroplane window

Shown once, between the right sign-in code and the app. `src/features/window` moves these pictures; nothing is drawn live.

They come from a small 3D scene (`scripts/window-art`), so light, shadow and reflections are real. All sizes are in window widths: the opening is 1 wide and 1.42 tall, and the eye starts 4 away.

| Picture | Size | What it is |
| --- | --- | --- |
| wall-dim, wall-lit | 2.5 x 4.4 | The cabin with the shade down, and with daylight in it. Same cut-out, so one fades over the other. |
| wall-soft | 2.5 x 4.4 | The lit wall out of focus, for when it goes past the eye |
| reveal-dim, reveal-lit | 1.5 x 1.9 | The inner frame, further back than the wall |
| shade, glass | 1.1 x 1.6, 1 x 1.42 | The shade; reflections, dust and small scratches |
| wing, wisp, sky | 2.5 wide | Everything outside |
| glow | round | Daylight that fills the view as we go through |

To change one: `pip install bpy pillow numpy`, then

```
python sky.py 720 1334 48 out/sky.png
python sky.py 1080 2000 64 out/wing.png wing
python cabin.py 420 72 out dim,lit,shade
python pack.py out
```
