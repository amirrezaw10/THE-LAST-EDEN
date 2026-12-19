# THE LAST EDEN

A mobile-first, first-person survival FPS set inside an abandoned industrial greenhouse complex.

Explore a glass-roofed greenhouse reclaimed by vegetation, push through decaying maintenance corridors, and reach an abandoned cargo warehouse. Scavenge supplies, manage health, stamina and hydration, and defend yourself against hostile scavengers.

## Current playable build

The first vertical slice includes:

- A Three.js first-person scene with a greenhouse, industrial corridor and cargo warehouse blockout.
- Touch joystick movement and swipe-to-look controls for phones.
- Desktop keyboard movement for testing.
- Rifle, pistol, shotgun and melee weapon selection.
- Individual weapon magazines, reserve ammunition and reload controls.
- Basic hostile NPC patrol/chase/attack behavior.
- Collectible water, ammunition and medical supplies.
- Health, stamina and hydration HUD.
- A simple objective progression and pause/restart menu.
- Responsive HUD designed for portrait and landscape screens.

## Run locally or in GitHub Codespaces

Requirements: Node.js 20 or newer.

```bash
npm install
npm run dev
```

Open the Vite URL shown in the terminal. In Codespaces, make the forwarded port public only if you want to share the preview.

Production build:

```bash
npm run build
npm run preview
```

## GitHub Pages

The repository includes a GitHub Actions workflow that builds and deploys the Vite site when changes are pushed to `main`. In the repository settings, set **Pages → Build and deployment → Source** to **GitHub Actions**.

## Controls

### Mobile
- Left joystick: move.
- Drag the right side of the scene: look around.
- FIRE: shoot or melee.
- USE: collect nearby supplies / advance at zone thresholds.
- RELOAD: reload current firearm.
- AIM: toggle tighter aim.
- RUN: sprint while held.
- NEXT: cycle weapons.

### Desktop
- WASD: move.
- Mouse drag: look.
- Space: fire.
- R: reload.
- E: interact.
- Escape: pause.

## Project structure

```text
index.html
styles.css
src/main.js
package.json
vite.config.js
.github/workflows/deploy.yml
```

## Development status

This is an early playable foundation, not a finished AAA game. The current world is a blockout made from procedural geometry. Advanced character models, animation sets, robust collision/navigation, sound, persistent saves, mission scripting, detailed level art and device testing remain future milestones.

## Technology

- Three.js
- JavaScript ES modules
- Vite
- GitHub Actions / GitHub Pages

## License

No open-source license has been added yet. All rights reserved by the repository owner unless a license is added.
