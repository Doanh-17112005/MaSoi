# TypeRush — Known Issues

- No critical or blocking defects open.
- **Minor / Informational:**
  - Vite dev proxy logs a benign `ws proxy error: read ECONNRESET` when a Playwright browser context closes abruptly at the end of a test; production serving via Express (`npm start`) does not use the Vite proxy.
  - `SettingsScreen` exposes Master, Music, and SFX volume sliders; currently `soundEngine` synthesizes SFX tones only (ambient background music loop is not enabled by default to avoid audio fatigue).
