# 🌌 Physics Gone Easy - Interactive 2D Collision Lab

A premium, interactive, and client-side 2D rigid-body collision simulator that explains the physics of elastic and inelastic impacts. Built using modern vanilla HTML5 Canvas, CSS3, and JavaScript, the app leverages browser-native Web Audio and Web Speech APIs to provide sound effects and real-time voice narration of the physical equations.

---

## 🚀 Features

*   **Interactive Vector Drag Controls**: Click and drag circular bodies to reposition them. Pull or compress the velocity vector arrows to dynamically change initial speeds and trajectories.
*   **Web Audio API Synth Sounds**: Features a built-in sound synthesizer using audio oscillator nodes to generate high-pitched "tinks" for wall impacts and low-pitched "thuds" for object collisions.
*   **Text-to-Speech (TTS) Narration**: Integrates the `window.speechSynthesis` API to explain physics concepts as they happen on-screen (e.g., kinetic energy conservation vs. thermal loss based on elasticity coefficient).
*   **Realtime Mathematical Solving**: Displays the governing equations for **Conservation of Momentum** and **Coefficient of Restitution ($e$)**, dynamically plugging in the live mass and velocity values of the circles.
*   **Cyberpunk Glassmorphic UI**: Sleek, responsive dark dashboard layout featuring animated audio waves, glowing neon status indicators, and real-time energy/momentum bar meters.
*   **Zero Dependencies**: Run offline instantly. No need for Node.js, compiling, or installation packages.

---

## 🛠️ Technology Stack

*   **Markup**: HTML5 Semantic Structure
*   **Styles**: Vanilla CSS3 Custom Variables, Flexbox/Grid Layouts, Backdrop Filters (Glassmorphism)
*   **Scripting**: Vanilla JavaScript ES6 (Vector mathematics, Canvas render loops)
*   **Audio FX**: Web Audio Context Oscillator Nodes
*   **Narration**: Web Speech Synthesis API

---

## 📖 The Physics Behind the Simulation

When two circular bodies of mass $m_1, m_2$ and initial velocities $\vec{v}_1, \vec{v}_2$ collide:

1.  **Vector Decomposition**: The engine finds the collision normal vector (line connecting both circle centers) and the tangent vector (perpendicular to normal).
2.  **Projection**: Velocities are projected into normal components ($v_{1n}, v_{2n}$) and tangential components ($v_{1t}, v_{2t}$).
3.  **Frictionless Resolution**: Tangential velocities remain unchanged:
    $$v'_{1t} = v_{1t}, \quad v'_{2t} = v_{2t}$$
4.  **Normal Collision Solving**: Normal velocities are calculated using 1D conservation of momentum modified by the **Coefficient of Restitution ($e$)**:
    $$v'_{1n} = \frac{m_1 v_{1n} + m_2 v_{2n} + e m_2 (v_{2n} - v_{1n})}{m_1 + m_2}$$
    $$v'_{2n} = \frac{m_1 v_{1n} + m_2 v_{2n} + e m_1 (v_{1n} - v_{2n})}{m_1 + m_2}$$
5.  **Positional Correction**: Prevents circles from overlapping due to numerical time-stepping by pushing them apart along the collision normal in proportion to their inverse masses:
    $$\Delta \vec{p}_1 = -\vec{n} \cdot \text{overlap} \cdot \frac{m_2}{m_1 + m_2}$$
    $$\Delta \vec{p}_2 = \vec{n} \cdot \text{overlap} \cdot \frac{m_1}{m_1 + m_2}$$

---

## 🚦 Getting Started

### Windows (One-Click)
1. Download or clone this repository.
2. Double-click the **`PhysicsGoneEasy.bat`** file to launch the simulator instantly in your default web browser.

### macOS / Linux / Manual Run
1. Open the project folder.
2. Double-click or open **`index.html`** in any modern web browser.

---

## ⚙️ Customization

Through the interactive dashboard, you can:
*   Adjust **Mass** ($0.5\text{kg}$ to $20\text{kg}$) of each circle.
*   Toggle between collision presets: **Elastic ($e=1$)**, **Inelastic ($e=0.5$)**, and **Sticky ($e=0$)**.
*   Select preferred TTS Voice, adjust speaking speed rate, volume, or mute audio commentary entirely.
*   Slow down or speed up time using the **Simulation Speed** slider.

---

## 📜 License

This project is open-source and licensed under the [MIT License](LICENSE). Feel free to clone, edit, and use it for educational study!
