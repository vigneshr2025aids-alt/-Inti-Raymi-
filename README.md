# Inti Raymi: Sun-Dial Refraction

**Restore the Light. Awaken the Sun.**

An Andean festival-inspired 2D optical puzzle game built with HTML5 Canvas, deterministic ray-casting physics, procedural Web Audio, and a Butter Yellow × Royal Iris visual design system.

---

## 1. Project Overview & Objectives

In **Inti Raymi: Sun-Dial Refraction**, the player becomes the **Keeper of the Sun**. An ancient Andean sanctuary has fallen into twilight, its sacred **Sun Dial** stands dormant, and five temple chambers must be rekindled before dusk.

### Key Objectives
- Deliver a deterministic, physically consistent 2D ray-casting puzzle simulation where visual light paths and objective activation share one single source of truth.
- Introduce progressive optical puzzle mechanics across five handcrafted chambers: reflection, beam splitting, intensity thresholds, physical convergence focusing, and obsidian barrier piercing.
- Provide responsive desktop (`1280×720`) and mobile gameplay with full mouse, touch, and keyboard accessibility, plus a Relaxed/Zen mode and `prefers-reduced-motion` support.
- Package cleanly with zero external runtime asset dependencies for instant deployment to GitHub Pages.

---

## 2. Inti Raymi Festival Theme & Concept

**Inti Raymi** (*Festival of the Sun*) is the traditional Andean winter solstice celebration rooted in Cusco, honoring **Inti**, the Sun God, and the sacred solar reckoning stones (*Inti Watana*).

This game pays respectful tribute to that solar heritage through:
- Atmospheric twilight mountain silhouettes and stepped stone sanctuary terraces.
- Concentric astronomical Sun Dial geometry and subtle Chakana-inspired border inlays.
- A distinctive **Butter Yellow × Royal Iris** palette (`#120D24`, `#2E1A6B`, `#4B2E83`, `#FFFD96`, `#FFD166`, `#FFFED6`, `#D4AF37`).
- A pentatonic procedural Web Audio soundscape evoking wind, chime, and solar resonance.

---

## 3. Game Features & Mechanics

### Optical Elements
- **Inti Emitter:** Generates the initial `100%` golden sunlight beam.
- **Mirror Gates:** Reflect incoming light according to the exact law of reflection ($\vec{r} = \vec{d} - 2(\vec{d} \cdot \vec{n})\vec{n}$) with `15°` angular snapping and a live degree indicator.
- **Crystal Prism Splitters:** Divide an incoming ray into two distinct reduced-intensity branches (`50% + 50%`, or cascading `25%`) at configurable split angles (`±30°`).
- **Solar Condenser (Focus Receiver):** Collects converging rays (`minSources >= 2`) and fires a blazing **Focused Beam** once combined intensity reaches the required threshold. Unrelated beams never combine in mid-air or on regular braziers.
- **Shadow Pillars:** Solid basalt monoliths that block all rays.
- **Obsidian Barriers:** Crystalline barriers that shatter unfocused beams (with clear visual and audio alerts) and can only be pierced by a **Focused Beam**.
- **Sun Braziers & Sacred Sun Dial:** Chamber targets requiring specific intensities (and, in advanced chambers, focused light) to awaken the sanctuary.

### Modes, Progression & Accessibility
- **Solstice Clock & Relaxed/Zen Mode:** Play against each chamber's countdown timer or switch to Zen Mode (`∞`) for untimed puzzle solving.
- **Controls:**
  - **Mouse:** Click to select, drag to rotate smoothly (`15°` snap), scroll wheel for fine steps, or use on-screen controls.
  - **Touch:** Comfortable `44px+` touch targets, tap-to-select, drag-to-rotate, and dedicated `-45° / -15° / +15° / +45°` buttons.
  - **Keyboard:** `Q` / `E` rotate `±15°`, `Tab` cycles optical pieces, `R` resets chamber, `Esc` pauses/resumes, `Space` advances on completion, and arrow keys navigate menus.
- **Complete Screen Flow:** Main Menu, Level Selection (5 chambers with unlock progression & `localStorage` persistence), How to Play, Settings, Credits, Pause, Retry, Level Completion, and Final Victory Solar Awakening.

---

## 4. Technology Stack

- **Core:** HTML5, CSS3 (CSS Custom Properties), JavaScript (ES Modules)
- **Rendering:** 2D HTML5 Canvas with `devicePixelRatio` scaling and logical `1280×720` world coordinates
- **Audio:** Procedural Web Audio API synthesizer (zero external audio files)
- **Build Tooling:** Vite 6
- **Testing:** Node.js native test runner (`node --test`)

---

## 5. System Architecture

```text
User Input (Mouse / Touch / Keyboard)
        │
        ▼
  InputController (src/game/input.js) ──► GameEngine (src/game/engine.js)
                                                │
                 ┌──────────────────────────────┼──────────────────────────────┐
                 ▼                              ▼                              ▼
       simulateLight()                  GameRenderer                   SoundEngine
    (src/game/physics.js +          (src/game/renderer.js)          (src/audio/audio.js)
      src/game/raycast.js)                      │
                 │                              ▼
                 └───────────────► Shared Simulation Result ──► HUD & Overlays
                                                              (src/ui/*.js + state.js)
```

- **`src/game/raycast.js` & `src/game/physics.js`:** Pure deterministic geometry and multi-pass ray tracer featuring `MAX_SEGMENTS = 72`, `MAX_DEPTH = 18`, `MIN_INTENSITY = 0.1`, epsilon surface offsets (`0.01`), and ancestor-key cycle detection.
- **`src/game/levels.js`:** Pure data definitions for all 5 handcrafted chambers separated cleanly from physics and rendering.
- **`src/game/state.js` & `src/game/scoring.js`:** Deterministic star rating, score breakdown, and `localStorage` save persistence.

---

## 6. Project Folder Structure

```text
inti-raymi/
├── .github/
│   └── workflows/
│       └── deploy.yml          # GitHub Pages CI/CD workflow
├── public/
│   └── assets/
│       └── sun-emblem.svg      # Vector app icon
├── src/
│   ├── main.js                 # Application boot, screen routing & state wiring
│   ├── audio/
│   │   └── audio.js            # Procedural Web Audio SFX & ambient drone
│   ├── game/
│   │   ├── engine.js           # Loop, timer, sparks, victory sequence & alerts
│   │   ├── input.js            # Mouse, touch & keyboard pointer-to-world controls
│   │   ├── levels.js           # 5 handcrafted puzzle definitions & runtime cloning
│   │   ├── physics.js          # Multi-pass ray simulation, focus & barrier rules
│   │   ├── raycast.js          # Vector math, 15° snap & intersection primitives
│   │   ├── renderer.js         # High-DPI Canvas rendering & Andean visuals
│   │   ├── scoring.js          # Deterministic score & star calculation
│   │   └── state.js            # LocalStorage progression & settings persistence
│   ├── styles/
│   │   ├── animations.css      # Keyframes & prefers-reduced-motion rules
│   │   ├── layout.css          # Responsive desktop (1280x720) & mobile layouts
│   │   └── theme.css           # Butter Yellow x Royal Iris CSS tokens
│   └── ui/
│       ├── hud.js              # Gameplay HUD, banner & touch rotation bar
│       ├── menu.js             # Main Menu, Level Select, How to Play & Credits
│       ├── screens.js          # Pause, Retry, Completion & Final Victory screens
│       └── settings.js         # Audio, Zen mode, reduced motion & reset UI
├── tests/
│   ├── levels.test.js          # Verifies all 5 chamber solutions, resets & viewport
│   └── physics.test.js         # Unit tests for reflection, splitting, focus & loops
├── .gitignore
├── index.html
├── LICENSE
├── package.json
├── README.md
└── vite.config.js
```

---

## 7. Installation & Execution Instructions

### Prerequisites
- Node.js 20+ and npm 10+

### Local Development
```bash
git clone https://github.com/<your-username>/inti-raymi.git
cd inti-raymi
npm install
npm run dev
```
Open `http://localhost:5173/` in your browser.

### Run Automated Tests
```bash
npm test
```

### Production Build & Local Preview
```bash
npm run build
npm run preview
```
When previewing with the `/inti-raymi/` base path, open `http://localhost:4173/inti-raymi/`.

---

## 8. GitHub Pages Deployment Instructions

`vite.config.js` configures the production base path for `/inti-raymi/` (`VITE_BASE_PATH` can override this if your repository has a different name).

### Option A: Automatic Deployment via GitHub Actions (Recommended)
1. Create a public GitHub repository named **`inti-raymi`**.
2. Push your code to the `main` branch:
   ```bash
   git init
   git add .
   git commit -m "Initial commit: Inti Raymi Sun-Dial Refraction"
   git branch -M main
   git remote add origin https://github.com/<your-username>/inti-raymi.git
   git push -u origin main
   ```
3. In your GitHub repository, open **Settings → Pages**.
4. Under **Build and deployment → Source**, select **GitHub Actions**.
5. The included `.github/workflows/deploy.yml` workflow will automatically run `npm test`, build `dist/`, and publish to:
   `https://<your-username>.github.io/inti-raymi/`

### Public Game Testing Checklist
- Open the deployed GitHub Pages URL in both a desktop browser (`1280×720`) and a mobile browser or DevTools mobile emulator (`390×844`).
- Confirm zero console or 404 asset errors (`sun-emblem.svg`, CSS, and JS bundles load cleanly under `/inti-raymi/`).
- Play Chamber I (`15° -> 45°`), verify sound chime, timer, completion stars, and Chamber II unlock persistence across page refresh.

---

## 9. Screenshots & Gameplay Demonstration

> *Capture screenshots from the deployed build and place them in `docs/screenshots/` to populate this gallery.*

| Screen | Preview Placeholder | Description |
| :--- | :--- | :--- |
| **Main Menu** | `![Main Menu](./docs/screenshots/main-menu.png)` | Animated Sun Dial, Butter Yellow × Royal Iris styling, and navigation |
| **Chamber III — Prisms** | `![Crystal of Inti](./docs/screenshots/chamber-3-prisms.png)` | Split `100% → 50% → 25%` beam branches illuminating twin braziers |
| **Chamber IV — Focus** | `![Obsidian Shadow](./docs/screenshots/chamber-4-focus.png)` | Dual-ray Solar Condenser firing a Focused Beam through Obsidian |
| **Final Victory** | `![Solar Awakening](./docs/screenshots/final-victory.png)` | Illuminated sanctuary summary with total campaign score and stars |

---

## 10. Credits, References & AI-Tool Disclosure

- **Cultural Reference:** Inspired by the Andean **Inti Raymi** winter solstice tradition of Cusco, Peru.
- **Audio & Graphics:** 100% procedural Web Audio synthesis and custom HTML5 2D Canvas rendering; no external copyrighted sprites or audio files are used.
- **AI-Tool Disclosure:** Designed and implemented with AI coding assistance for architecture scaffolding, ray-physics verification, UI styling, and documentation, followed by automated unit test verification and production build checks.
- **License:** Released under the [MIT License](./LICENSE).
