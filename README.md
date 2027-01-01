# VYR Nocturnal

A one-page site for the Nocturnal hoodie by VYR. Scrolling moves a camera around a 3D render of the hoodie, then the lights go out and the ribcage print glows.

**Live: https://oshez.github.io/vyr-nocturnal/**

![Opening view of the site](img/share.jpg)

Plain HTML, CSS and JavaScript, with no build step. To run it locally: `python -m http.server`, then open http://localhost:8000.

- `site.js`: the scroll film, size picker and size guide. Put the checkout link in `CHECKOUT` at the top; until then the Buy button says orders aren't open.
- `render/film.py`: renders the frames in Blender. The hoodie model isn't in this repo.
- `render/pack.py`: compresses the frames into `img/`.

© VYR. The logo, artwork and photos belong to VYR and aren't licensed for reuse.
