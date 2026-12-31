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
