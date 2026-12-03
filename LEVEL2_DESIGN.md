# FRONTIER — LEVEL 2: MEGASSHIP IN FREE FALL
*"Race the length of a dying ship — before it finishes dying."*

## Fantasy & flow (one side → the other)
You start in the **Start Dock** at the bow of a megasship that has been knocked out of
Earth orbit and is breaking up during re-entry. Four racers (simulated in the demo)
must cross the entire ship to the **Escape Pods** at the stern. The ship is not a
static track: it rolls **40°**, pitches **90° into a vertical dive**, sheds and
re-docks whole corridor segments, swings broken sections on cables, and vents its
air out of a hull breach. Outside the glass, the environment itself changes — cold
orbit and asteroid debris at the ends, fire and re-entry plasma in the middle.

## Zone-by-zone layout (as built in the demo)

| # | Zone | Environment | What happens |
|---|------|-------------|--------------|
| 1 | **START DOCK** (0–16%) | 🌌 Space / zero-G | Race start gantry. Cargo floats freely. Asteroids drift outside. Windows show stars + Earth far below. |
| 2 | **HULL BREACH** (16–34%) | 🌌 Space / zero-G | A hole is torn in the starboard wall. **Air pressure simulation:** air-jet particles, loose cargo and debris are *sucked toward and out of the hole*. Slow field for racers. ☄️ Asteroid impacts shake the hull and explode on contact. |
| 3 | **TWISTED DECKS — 40°** (34–50%) | 🔥 Atmosphere begins | The deck is **rolled 40°** and stays there. **Gravity returns:** cargo slides "downhill" along the tilt, falls, bounces. Windows now show Earth rushing up and the first re-entry glow. |
| 4 | **VERTICAL SHAFT — 90°** (50–64%) | 🔥 Atmosphere | The ship **pitches 90°**: the corridor turns into a vertical shaft and racers dive straight down through the ship, then level out at the bottom. |
| 5 | **SWING & DETACH BAY** (64–78%) | 🔥 Atmosphere | Corridor sections **swing on their mounts**, cargo hangs and **swings on cables**, and one whole segment **detaches, drifts away, then magnetic clamps pull it back and re-dock it** — the track reconnects under you. |
| 6 | **REACTOR — COLLAPSING** (78–92%) | 🔥🔥 Atmosphere | Random **explosions**, fire lights, flickering strips, doors failing. The slowest, most dangerous sector. Hull integrity critical. |
| 7 | **ESCAPE PODS — FINISH** (92–100%) | 🌌 Space again | Back to vacuum through the last airlock. Finish gantry / escape pods. Race ends, standings lock in, then a new race restarts. |

## Systems simulated in the demo
- **🚪 Proximity airlocks (8):** sliding double doors + red/green lamp. They open when
  *any racer or the camera* comes within range and close again when everyone leaves.
- **💨 Air pressure / vacuum:** at the breach, a visible air jet streams out of the
  hole and nearby cargo is physically pulled toward it.
- **🌍 Gravity switch:** per-zone. SPACE zones = floating, tumbling, low-damping cargo.
  ATMOSPHERE zones = gravity + tilt-slide (the 40° roll makes "down" diagonal).
- **☄️ Space debris (space zones only):** asteroids spawn in orbit, strike the hull,
  explode, flash a light and shake the camera.
- **💥 Collapsing ship:** timed explosions in the Reactor/atmosphere zones, flickering
  light strips, whole-ship rocking + re-entry shudder, violent ↔ calm cycle.
- **🪟 Glass windows:** on alternating segments. Space zones look out on stars/Earth;
  atmosphere zones look out on Earth below + orange re-entry plasma streaming past.
- **🎢 Ship attitude:** the 40° twist is baked into the corridor geometry in Zone 3;
  the 90° dive is the race line itself in Zone 4 (see the curve in `src/main.js`).
- **🏁 The race:** 4 AI racers with distinct lanes, engine glow, light trails,
  rubber-banding, and hazard slow-downs (breach, swing bay, reactor). Live standings,
  race progress bar, checkpoint gates that light up as the leader passes, auto-restart.
- **🎥 You are only the camera** — an Unreal-style fly camera (see controls below).

## Controls (camera only — racers drive themselves)
| Key | Action |
|---|---|
| Click scene | Mouse-look (pointer lock) |
| `W A S D` | Move · `Q / E` down / up · `Shift` boost · `Space` brake |
| `F` or buttons | Follow-leader cam · Cinematic cam · Overview |
| `1–7` | Jump camera to that zone |
| `R` | Reset camera to Start Dock |

## Tech
Three.js **WebGPURenderer** (`three/webgpu`), automatic **WebGL fallback** if WebGPU
is unavailable. Vite dev server. Run: `npm install && npm run dev` → http://localhost:5173

## Tuning knobs (in `src/main.js`)
`ZONES` (layout/env), `curve` (race line — move points to reshape the 90° dive),
`doorUs` (airlock positions), `breachU` (breach position), racer `base` speed,
explosion / asteroid intervals (`nextBoom`, `nextRock`).
