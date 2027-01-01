# VYR Nocturnal

A one-page site for the Nocturnal hoodie by VYR. Scrolling turns a 3D render of the hoodie round to its back, the lights go out until only the heart and ribs are left, then the screen floods blue and you buy on it.

**Live: https://oshez.github.io/vyr-nocturnal/**

![The back print glowing on black](img/share.jpg)

Plain HTML, CSS and JavaScript, with no build step. To run it locally: `python -m http.server`, then open http://localhost:8000.

- `site.js`: the scroll film, size picker and size guide. Put the checkout link in `CHECKOUT` at the top; until then the Buy button says orders aren't open.
- `player.js`: unpacks the film's pictures ahead of time, so scrolling stays smooth.
- `render/film.py`: renders the frames in Blender. The hoodie model isn't in this repo.
- `render/pack.py`: compresses the frames into `img/`.

© VYR. The logo, artwork and photos belong to VYR and aren't licensed for reuse.
