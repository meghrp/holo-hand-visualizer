# Cyber Holo Hand Controller

Real-time holographic object manipulation powered by MediaPipe hand tracking, Three.js, and a cyberpunk aesthetic. Use both hands to grab, rotate, and scale a glowing icosahedron suspended above a neon grid.

## Features

- Dual-hand MediaPipe tracking with closed-fist grab detection.
- Pinch gestures: single-hand rotation, dual-hand scaling, smooth interpolation for stability.
- React Three Fiber scene with neon grid, bloom lighting, particle halos, and a reactive holographic core.
- Adaptive smoothing keeps gestures stable and non-mirrored so hand motion matches on-screen movement.
- HUD overlay with live webcam feed, gesture indicators, and control cheatsheet.

## Getting Started

```bash
npm install
npm run dev
```

Open the printed localhost URL (default `http://localhost:5173`) and grant webcam permission when asked.

## Gesture Controls

- **Grab & Move** – Close a hand into a fist to attach the hologram, then move your palm to drag it through space.
- **Rotate** – Pinch thumb and index on one hand. Move left/right to spin and up/down to tilt.
- **Scale** – Pinch with both hands and change the distance between them to resize the object.

## Tech Stack

- Vite + React + TypeScript
- React Three Fiber, Drei helpers, postprocessing bloom
- MediaPipe Hands + camera utils for tracking

## Troubleshooting

- If the webcam preview is blank or permission was denied, use the “Retry Camera” button in the HUD or refresh the page.
- Keep hands fully in frame with decent lighting for best accuracy.
