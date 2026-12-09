# Kichhu Emotion — ENMI ASCII

**Living Typographic Portraits in Vanilla JavaScript & HTML5 Canvas.**

Created by [@mondalarpan0922-pixel](https://github.com/mondalarpan0922-pixel) · Repository: [My-lifeline](https://github.com/mondalarpan0922-pixel/My-lifeline) · Built upon the MIT-licensed Animated ASCII Portrait architecture.

Kichhu Emotion transforms photographs into reactive, breathing ASCII artwork directly inside your browser—with zero external dependencies, zero build step, and 100% client-side processing.

---

## Features

- **Kinetic ASCII Engine (`engine.js`):** Real-time luminance mapping with local contrast enhancement, percentile tone stretching, and soft edge feathering.
- **Built-in Calibrated Portrait & Studio Sample:** Includes the calibrated Railway Platform Portrait (`railway-portrait.js`) alongside a procedural Studio Sample mode.
- **Cinematic Reveal & Motion:** Camera pull-back from the eyes, face-outward character scramble reveal, ~12 bpm breathing motion, strand-level hair wind physics, drifting ASCII backdrop waves with a diagonal light beam, floating dust motes, bloom, vignette, and film grain.
- **Interactive Pointer Physics:** Cursor radial spotlight, rolling pointer ripples, and click/tap shockwaves.
- **Selectable Palettes, Color Grades & Presets:** Switch between Classic ASCII, Shade Blocks, Katakana, Binary `01`, and Minimal Dots; choose True Photo, Warm Amber, Monochrome, or Phosphor color grading; or apply quick presets (*Editorial*, *Warm Breeze*, *Phosphor*, *Minimal Print*).
- **Eye & Chin Calibration (`C`) & Debug Overlay (`D`):** Interactive 3-click alignment with live green geometry verification.
- **Dark / Paper Theme (`T`) & PNG Export (`S`):** Persists theme preference and exports full-frame PNGs cleanly without UI overlays.

---

## Running Locally

Open `index.html` directly in your browser (`file://`), or start a local HTTP server:

```bash
python -m http.server 8000
```

Then visit `http://localhost:8000`.

---

## Deploying on GitHub Pages

1. Push this repository to `https://github.com/mondalarpan0922-pixel/My-lifeline`.
2. Go to **Settings → Pages** in your GitHub repository.
3. Under **Build and deployment**, set **Source** to **Deploy from a branch**, choose **`main`** and **`/ (root)`**, and click **Save**.
4. Your live site will be available at `https://mondalarpan0922-pixel.github.io/My-lifeline/`.

---

## Embedding a Custom Photo Locally

```bash
python tools/embed_photo.py path/to/your-photo.jpg
```

This writes `my-portrait.js` (gitignored), which `index.html` loads automatically over `file://` or HTTP.

---

## Keyboard Shortcuts

| Key | Action |
|---|---|
| `C` | Calibrate eyes and chin (3 clicks) |
| `D` | Toggle debug geometry overlay |
| `T` | Switch Dark / Paper theme |
| `S` | Export current frame as PNG |
| `R` | Replay reveal animation |
| `ESC` | Cancel calibration or close drawer |

---

## License

Licensed under the **MIT License** — see [LICENSE](LICENSE). Built upon the MIT-licensed Animated ASCII Portrait engine.
