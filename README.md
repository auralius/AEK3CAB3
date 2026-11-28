# Sistem Kontrol Dasar (AEK3CAB3)

Static HTML conversion of the eight-slide Google Slides export `Tugas Besar AEK3CAB3.pptx`. No npm, CDN, or external libraries. Images are extracted from the PowerPoint with its original picture cropping. Layout adapted for the web; original code is retained, with separately labelled safety/wiring notes added. Version 2 adds a ninth slide linking to five Barefoot virtual labs for PID practice and removes the original heater-casing instruction from slide 3. Source code snippets are partial examples, not complete Arduino sketches. The original nominal 40 Hz and observed 48 Hz TM7711 statements are retained as written, not independently verified.

## Publish on GitHub Pages

1. Extract the ZIP. Upload the **contents** of the `Barefoot_AEK3CAB3_Web` folder (including `index.html`, `styles.css`, `app.js`, `assets/` and `.nojekyll`) to the repository root.
2. In GitHub: Settings → Pages → Build and deployment → Deploy from a branch → `main` / `(root)` → Save.
3. Open `https://YOUR_USERNAME.github.io/YOUR_REPOSITORY/` once Pages is deployed.

## Local preview

```sh
python3 -m http.server 8000
```

Open http://localhost:8000. Run the command from the folder containing `index.html`.

## Controls

- Left/right arrows, Page Up/Down, Space; Home/End jump to first/last slide in slide mode.
- Select any slide in the bottom navigation; slide links use `#slide-1` etc.
- All slides switches to a scrollable handout; Fullscreen uses browser fullscreen when supported.
- Click any image to enlarge. Code has copy and download controls. Print displays all slides.
- On small screens, scroll vertically for dense slides.

## Editing

Edit `index.html` for content, `styles.css` for appearance, `app.js` for navigation. Keep `assets/` beside `index.html`. Before public publishing, confirm that you have permission to redistribute third-party component images included in the original slides.

## Contact

Auralius Manurung -- Telkom University

auralius.manurung@ieee.org
