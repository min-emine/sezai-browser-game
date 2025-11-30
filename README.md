# Sezai Vision Levels

A multi-level browser game that blends computer vision, sketch recognition, and responsive canvas mini-games. Players climb five consecutive levels that progressively mix webcam gestures, tree drawing similarity, AI-assisted guessing, and blink-controlled platforming.

## Contents
- [Features](#features)
- [Architecture](#architecture)
- [Technology Stack](#technology-stack)
- [Getting Started](#getting-started)
- [Running the App](#running-the-app)
- [Project Structure](#project-structure)
- [HTTP & Socket Interfaces](#http--socket-interfaces)
- [Assets & Customization](#assets--customization)
- [Troubleshooting](#troubleshooting)
- [Roadmap Ideas](#roadmap-ideas)

## Features
| Level | Interaction | Objective | Key Highlights |
| --- | --- | --- | --- |
| 1 – "El Salla" | Wave at the camera (MediaPipe Hands) and blink detection (FaceMesh) | Fill the progress bar to unlock Level 2 | Real-time hand bounding box overlay, blink-triggered events, animated feedback |
| 2 – "Ağaç Çizimi" | Draw on the canvas with multiple brush colors | Reach ≥70% similarity to a canonical tree | Custom OpenCV-based scoring (`tree_similarity`) rewards coverage, color balance, and structure |
| 3 – "El Platformu" | WASD movement + webcam hand platform | Escort the hero to the upper flag | Live streamed hand position becomes an in-game moving platform; confetti celebrates wins |
| 4 – "Kelimeyi Çizdir" | Describe and draw a hidden Turkish word | AI must guess correctly from QuickDraw embeddings | Server compares drawings against Hugging Face `google/quickdraw` samples, shows ranked predictions |
| 5 – "Göz Kırp ve Zıpla" | Blink to jump, A/D to move | Clear gaps and reach the final flag | Blink events from Level 1 feed into a sprite-based runner with celebratory confetti |

Additional niceties:
- Auto-loaded hero sprite (`static/assets/hero.png`) reused across platformer levels.
- Confetti bursts highlight victories on Levels 3–5.
- Responsive CSS themes per level with glassmorphism-style panels.

## Architecture
- **Flask + Socket.IO backend** (`app.py`, `levels/`) powers routing and real-time messaging.
- **Computer vision services** (`services/`):
  - `image_utils.decode_base64_image` normalizes canvas payloads.
  - `tree_similarity.calculate_tree_similarity` evaluates tree drawings by coverage, color masks, and structure heuristics.
  - `quickdraw.generate_level4_predictions` lazily downloads the `google/quickdraw` dataset via `datasets` and returns top-N scores.
- **Front-end mini-games** (`static/*.js`, `templates/*.html`, `static/css/*.css`) manage gameplay, draw canvases, and emit frames through Socket.IO.
- **Assets**: hero sprite plus placeholder YOLO weights (`yolo_model/`) for future extensions.

## Technology Stack
- **Backend**: Flask, Flask-SocketIO.
- **Computer Vision**: OpenCV, MediaPipe Hands & FaceMesh, NumPy, Hugging Face `datasets`.
- **Frontend**: Vanilla JS/Canvas, Socket.IO client, CSS animations.

## Getting Started
1. **Clone & enter the workspace**
   ```bash
   git clone <repo-url>
   cd sezai
   ```
2. **Create and activate a virtual environment**
   ```bash
   python -m venv venv
   venv\Scripts\activate   # PowerShell / CMD
   ```
3. **Install Python dependencies**
   ```bash
   pip install -r requirements.txt
   ```
4. **(Optional) Update secrets** – change `app.config['SECRET_KEY']` in `app.py` or source it from an environment variable for production.

> The first Level 4 run will download the `google/quickdraw` dataset (~MBs per class). Keep the environment online and allow time for caching.

## Running the App
The repository is already wired to start a development server via Flask-SocketIO:
```bash
python app.py
```
- Default host: `http://0.0.0.0:5000` (reachable at `http://localhost:5000`).
- Use `debug=True` (already set) for auto reloads during local development.
- For production, launch with a WebSocket-capable server (e.g., `eventlet`, `gevent`) and behind HTTPS so `getUserMedia` can access webcams in modern browsers.

## Project Structure
```
app.py                 # Flask factory + Socket.IO bootstrap
levels/                # Blueprint per level and socket bindings
services/              # OpenCV + ML helpers (tree similarity, QuickDraw index, base64 utils)
static/
  assets/hero.png      # Shared hero sprite
  level*.js            # Level-specific game logic
  css/level*.css       # Per-level theming + layout
  script.js            # Level 1 webcam logic
templates/
  index.html           # Level 1 view
  level2.html ...      # Subsequent level pages
requirements.txt       # Python dependencies
yolo_model/            # Placeholder config + weights for future pose/gesture tasks
```
