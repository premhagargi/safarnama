# The aeroplane window on the site

Shown once, between the right sign-in code and the page. `src/lib/cabin-window.ts` moves the pictures in `public/media/window`; nothing is drawn live.

Phones use the app's own pictures. The files that start with `wide-` are for computer screens: a whole row of cabin windows, with the sky and wing drawn wide enough to fill the screen. They come from the same 3D scene as the app's (`apps/mobile/scripts/window-art` on the `mobile-app` branch).

To draw the wide ones again: `pip install bpy pillow numpy`, then

```
mkdir out
python cabin.py 250 56 out dim,lit
python sky.py 1200 675 20 out/sky.png
python sky.py 1600 900 48 out/wing.png wing
python pack.py out ../../public/media/window wall,sky,wing
```

On four processor cores the cabin takes about ten minutes and the sky about four.
