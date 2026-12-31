# G0008 — ShapeLock

A single-screen 2D HTML5 Canvas puzzle game where players arrange falling shapes to reproduce a target pattern.

## Controls
- **← / A** or **Click left of piece**: Move left
- **→ / D** or **Click right of piece**: Move right
- **↑ / W**: Rotate piece
- **↓ / S**: Soft drop
- **Space** or **Click piece center**: Hard drop
- **R** or **Retry** button: Clean reset of Level 1

## Level 1 Test Log

> **Note:** Automated browser verification could not be executed in this session because the `chrome_devtools` MCP server and local HTTP server tools (`python`, `npx`) were unavailable. Record live results below after running `G0008/index.html` in a browser.

| Check | Inputs | Expected Result | Observed Result |
| --- | --- | --- | --- |
| Fresh load & first hint | Open `G0008/index.html`, inspect canvas before clicking Start | Canvas renders 960 × 540 layout with two-step guide (`STEP 1: MOVE & ROTATE`, `STEP 2: MATCH TARGET`) and `SHAPELOCK` overlay | Pending live browser check |
| Incorrect action | Click **Start Game**, drop a piece outside the glowing `Twin Pillars` target cells | Cell turns red, `ERRORS` increments, feedback reads `Wrong entry: cell outside target pattern` | Pending live browser check |
| Restart / Retry | Press **R** or click **Retry** | Board, `playerAttempt`, `creditedCells`, `TIME`, `ERRORS`, and `MATCH` reset cleanly to opening state | Pending live browser check |
| Winning sequence | Arrange pieces inside all 8 glowing cells of `Twin Pillars` with 0 errors | `MATCH` reaches `100%`, `ERRORS` stays `0`, HUD freezes, overlay shows `LEVEL 1 CLEARED!` and `Target pattern reproduced with 0 errors.` | Pending live browser check |

## Level 1 & Level 2 Regression Test Log

> **Note:** Automated browser execution was unavailable in this session (`chrome_devtools` MCP server and local server binaries `python`/`npx` not available). All live checks below are labeled **Unrun** for local browser verification.

| Check | Inputs | Expected Result | Observed Result |
| --- | --- | --- | --- |
| L1 Keyboard & pointer | Use `←/→`, `↑/W`, `↓/S`, `Space`, and canvas clicks | Equivalent horizontal move / hard drop within `boardBounds` | Unrun (browser unavailable) |
| L1 Boundary cases | Move piece to col `0` and col `7`, rotate near wall | Wall kicks keep piece inside `0..7`; no out-of-bounds crash | Unrun (browser unavailable) |
| L1 Failure & retry | Overflow stack or place wrong cell, then press `R` / **Retry** | Exact reason shown, HUD frozen, clean reset on retry | Unrun (browser unavailable) |
| L1 → Next → L2 | Clear L1 (`100%`, `0` errors), click **Next Level** | L2 loads `Dual Targets` with moving row-6 hazard and `L:0/4 R:0/4` | Unrun (browser unavailable) |
| L2 Single-target near win | Fill only left target (`L:4/4 R:0/4`) | Does not clear; requires both simultaneous targets | Unrun (browser unavailable) |
| L2 Precision failure | Place any cell outside L2 target clusters | Immediate fail: `Precision constraint failed: out-of-target cell in Level 2.` | Unrun (browser unavailable) |
| Three restarts | Press **Retry** / `R` three times across L1 and L2 | Single `requestAnimationFrame` loop (`rafId` guard), no duplicate timers or leaked state | Unrun (browser unavailable) |
| L2 Clear → Play Again | Match both targets with `0` errors, click **Play Again** | Button switches to **Play Again**; clicking restores Level 1 tutorial | Unrun (browser unavailable) |

## Release Checklist (Static Build)
- **Relative paths verified**: `G0008/index.html` loads `style.css` and `game.js` via relative paths with no external dependencies.
- **Playable objective**: Methodically arrange falling shapes to reproduce a target pattern in **ShapeLock**.
- **Debug overlays**: None present in `game.js`, `index.html`, or `style.css`.
- **Winning steps**:
  - **Level 1 (`Twin Pillars`)**: Use `←/→` (or click left/right) and `↑/W` to align falling shapes inside the 8 glowing center target cells (`cols 2–5`, `rows 10–11`) with `0` errors. Click **Next Level**.
  - **Level 2 (`Dual Targets`)**: Time drops past the moving row-6 hazard when the overlap window indicator shows `WINDOW: BOTH TARGETS OPEN`. Fill both simultaneous clusters (`cols 0–1` and `cols 6–7`, `rows 10–11`) with `0` errors to clear the game, then click **Play Again** to return to Level 1.
- **AI assistance & team changes**: Initial scaffolding, canvas layout, Level 1 & Level 2 rules, motion/audio cues, and documentation were generated and iteratively refined with AI assistance.
- **Open issues**: Live browser verification (canvas rendering, corner pointer mapping, Web Audio playback, and full playthroughs of Levels 1 & 2) remains **unrun** in this environment because `chrome_devtools` MCP server and local HTTP servers (`python`/`npx`) were unavailable.
