# Sistem Kontrol Dasar (AEK3CAB3)

Static HTML conversion of the eight-slide Google Slides export `Tugas Besar AEK3CAB3.pptx`. The site needs no build step or CDN. Images are extracted from the PowerPoint with its original picture cropping. Layout adapted for the web; original code is retained, with separately labelled safety/wiring notes added. Version 2 adds a ninth slide linking to five Barefoot virtual labs for PID practice and removes the original heater-casing instruction from slide 3. Source code snippets are partial examples, not complete Arduino sketches. The original nominal 40 Hz and observed 48 Hz TM7711 statements are retained as written, not independently verified.

## Publish on GitHub Pages

1. Extract the ZIP. Copy the **contents** of `AEK3CAB3` to the root of the branch that GitHub Pages serves. Keep both tuning scripts and `vendor/` beside `index.html`.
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

## Tuning appendix

Slide 10 estimates a first-order speed model from one measured motor PWM step. Slide 11 uses three measured PWM sweeps to check local linearity. Slides 12 and 13 compare analytical Lambda PI, differential evolution for setpoint tracking, and gradient descent for sensitivity-based target matching. The tuning methods slide renders its equations with the bundled MathJax 3.2.2 CommonHTML distribution. Its Apache 2.0 license is in `vendor/mathjax/LICENSE`. The lab runs on the first-order model in the browser and plots the output and applied command for all three methods. Open `#slide-modeling` for the worked model, `#slide-linearity` for the linearity check, `#slide-10` for tuning methods, or `#slide-11` for the lab. The original tuning links still work.

Click **Suggest λ** to compare the simulated target-matching output against the optimized PI or PID output for the current test. The lab checks a range of λ values, including the current one, and reports the smallest tested output RMS gap as a percentage of the setpoint step. **Use suggested λ** updates the target-matching and Lambda PI simulations.

## Editing

Edit `index.html` for content, `styles.css` for appearance, `app.js` for navigation. Keep `assets/` beside `index.html`. Before public publishing, confirm that you have permission to redistribute third-party component images included in the original slides.

## Contact

Auralius Manurung -- Telkom University

auralius.manurung@ieee.org
