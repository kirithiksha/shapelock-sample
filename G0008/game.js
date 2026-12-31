(() => {
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  const startBtn = document.getElementById("startBtn");
  const nextBtn = document.getElementById("nextBtn");
  const muteBtn = document.getElementById("muteBtn");
  const retryBtn = document.getElementById("retryBtn");
  const levelValue = document.getElementById("levelValue");
  const timeValue = document.getElementById("timeValue");
  const scoreValue = document.getElementById("scoreValue");
  const matchValue = document.getElementById("matchValue");

  const LOGICAL_W = 960;
  const LOGICAL_H = 540;

  const COLS = 8;
  const ROWS = 12;
  const CELL = 38;
  const BOARD_X = 96;
  const BOARD_Y = 42;
  const BOARD_W = COLS * CELL;
  const BOARD_H = ROWS * CELL;

  const TARGET_CELL = 24;
  const TARGET_X = 510;
  const TARGET_Y = 96;

  const SHAPES = [
    { name: "O", color: "#facc15", matrix: [[1, 1], [1, 1]] },
    { name: "I", color: "#38bdf8", matrix: [[1, 1, 1, 1]] },
    { name: "T", color: "#c084fc", matrix: [[0, 1, 0], [1, 1, 1]] },
    { name: "L", color: "#fb923c", matrix: [[1, 0], [1, 0], [1, 1]] }
  ];

  // Separate Level 2 constraint object (does not alter Level 1)
  const LEVEL_2_CONSTRAINTS = {
    strictPrecision: true,
    maxWrongEntries: 0,
    dualTargetRequired: true,
    leftCols: [0, 1],
    rightCols: [6, 7]
  };

  // Separate Level 1 and Level 2 configurations
  const LEVELS = {
    1: {
      name: "Twin Pillars",
      dropInterval: 650,
      hasHazard: false,
      targets: [
        [10, 2], [11, 2], [10, 3], [11, 3],
        [10, 4], [11, 4], [10, 5], [11, 5]
      ]
    },
    2: {
      name: "Dual Targets",
      dropInterval: 540,
      hasHazard: true,
      hazardInterval: 460,
      openWindowCols: [2, 4],
      maxWrongEntries: 0,
      strictPrecision: true,
      dualTargetRequired: true,
      targets: [
        // Left simultaneous target
        [10, 0], [11, 0], [10, 1], [11, 1],
        // Right simultaneous target
        [10, 6], [11, 6], [10, 7], [11, 7]
      ]
    }
  };

  const heldKeys = new Set();

  let audioCtx = null;

  function ensureAudio() {
    if (!audioCtx && (window.AudioContext || window.webkitAudioContext)) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
  }

  function playTone(freqStart, freqEnd, duration, type = "sine", gainPeak = 0.08, delay = 0) {
    if (state.muted || !audioCtx) return;
    const now = audioCtx.currentTime + delay;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.linearRampToValueAtTime(freqEnd, now + duration);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function playValidCue() {
    playTone(520, 780, 0.11, "sine", 0.08);
  }

  function playWarningCue() {
    playTone(190, 140, 0.16, "sawtooth", 0.07);
  }

  function playCompleteCue() {
    playTone(523, 523, 0.12, "triangle", 0.09, 0);
    playTone(659, 659, 0.12, "triangle", 0.09, 0.1);
    playTone(784, 784, 0.22, "triangle", 0.1, 0.2);
  }

  const prefersReducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const state = {
    mode: "idle", // idle | playing | cleared | gameover
    level: 1,
    expectedLayout: createEmptyGrid(),
    expectedCount: 0,
    playerAttempt: createEmptyGrid(),
    creditedCells: createEmptyGrid(), // prevents double credit per target cell
    matchedCount: 0,
    wrongEntries: 0,
    dualTargets: { leftCount: 0, rightCount: 0, leftDone: false, rightDone: false },
    elapsedMs: 0,
    hudFrozen: false,
    resultReason: "",
    lastFeedback: "",
    successPulse: 0,
    invalidFlash: 0,
    muted: false,
    current: null,
    next: null,
    hazard: { active: false, row: 6, col: 0, dir: 1, timer: 0, interval: 420 },
    dropTimer: 0,
    dropInterval: 650,
    lastTime: 0
  };

  function createEmptyGrid() {
    return Array.from({ length: ROWS }, () => Array(COLS).fill(null));
  }

  function loadExpectedLayout(levelNum = state.level) {
    const cfg = LEVELS[levelNum] || LEVELS[1];
    state.expectedLayout = createEmptyGrid();
    state.expectedCount = cfg.targets.length;
    for (const [r, c] of cfg.targets) {
      state.expectedLayout[r][c] = 1;
    }
    state.dropInterval = cfg.dropInterval;
    state.hazard = {
      active: cfg.hasHazard,
      row: 6,
      col: 0,
      dir: 1,
      timer: 0,
      interval: cfg.hazardInterval || 460
    };
  }

  function randomPiece() {
    const base = SHAPES[Math.floor(Math.random() * SHAPES.length)];
    return {
      name: base.name,
      color: base.color,
      matrix: base.matrix.map((row) => [...row]),
      row: 0,
      col: Math.floor((COLS - base.matrix[0].length) / 2)
    };
  }

  function rotateMatrix(matrix) {
    const rows = matrix.length;
    const cols = matrix[0].length;
    const rotated = Array.from({ length: cols }, () => Array(rows).fill(0));
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        rotated[c][rows - 1 - r] = matrix[r][c];
      }
    }
    return rotated;
  }

  function collides(piece, offsetRow = 0, offsetCol = 0, testMatrix = piece.matrix) {
    for (let r = 0; r < testMatrix.length; r++) {
      for (let c = 0; c < testMatrix[r].length; c++) {
        if (!testMatrix[r][c]) continue;
        const nr = piece.row + r + offsetRow;
        const nc = piece.col + c + offsetCol;
        if (nc < 0 || nc >= COLS || nr >= ROWS) return true;
        if (nr >= 0 && state.playerAttempt[nr][nc]) return true;
        if (state.hazard.active && nr === state.hazard.row && (nc === state.hazard.col || nc === state.hazard.col + 1)) {
          return true;
        }
      }
    }
    return false;
  }

  function getSpriteBounds(row, col) {
    return {
      left: BOARD_X + col * CELL,
      top: BOARD_Y + row * CELL,
      right: BOARD_X + (col + 1) * CELL,
      bottom: BOARD_Y + (row + 1) * CELL
    };
  }

  function boundsOverlap(a, b) {
    return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
  }

  function pointInBounds(x, y, b) {
    return x >= b.left && x <= b.right && y >= b.top && y <= b.bottom;
  }

  function evaluateAttempt() {
    let matched = 0;
    let wrong = 0;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const placed = state.playerAttempt[r][c];
        const expected = state.expectedLayout[r][c];
        if (placed !== null && expected === 1) {
          if (state.creditedCells[r][c] === null) {
            state.creditedCells[r][c] = true;
          }
          matched++;
        } else if (placed !== null && expected === null) {
          wrong++;
        }
      }
    }
    state.matchedCount = matched;
    state.wrongEntries = wrong;
    const pct = state.expectedCount > 0 ? Math.round((matched / state.expectedCount) * 100) : 0;
    return { pct, wrong };
  }

  function lockPiece() {
    if (state.mode !== "playing" || !state.current) return;
    const { matrix, row, col, color } = state.current;
    let hadWrongCell = false;

    for (let r = 0; r < matrix.length; r++) {
      for (let c = 0; c < matrix[r].length; c++) {
        if (matrix[r][c] !== 1) continue;
        const br = row + r;
        const bc = col + c;
        if (br < 0) {
          state.hudFrozen = true;
          state.resultReason = "Stack reached the top of the board.";
          state.mode = "gameover";
          return;
        }
        // Check contact via sprite bounds against expected target cell bounds
        const pieceBounds = getSpriteBounds(br, bc);
        const targetBounds = getSpriteBounds(br, bc);
        const isExpected = state.expectedLayout[br][bc] === 1 && boundsOverlap(pieceBounds, targetBounds);
        if (!isExpected) hadWrongCell = true;
        if (state.playerAttempt[br][bc] === null) {
          state.playerAttempt[br][bc] = { color, valid: isExpected };
        }
      }
    }

    const { pct, wrong } = evaluateAttempt();
    if (hadWrongCell) {
      state.invalidFlash = 1;
      state.lastFeedback = "Wrong entry: cell outside target pattern";
      playWarningCue();
    } else {
      state.successPulse = 1;
      state.lastFeedback = "Legal placement";
      playValidCue();
    }
    updateHud(pct, wrong);

    if (state.level === 2 && LEVEL_2_CONSTRAINTS.strictPrecision && wrong > LEVEL_2_CONSTRAINTS.maxWrongEntries) {
      state.hudFrozen = true;
      state.resultReason = "Precision constraint failed: out-of-target cell in Level 2.";
      state.mode = "gameover";
      return;
    }

    if (state.level === 2 && LEVEL_2_CONSTRAINTS.dualTargetRequired) {
      let leftFilled = 0;
      let rightFilled = 0;
      for (let r = 0; r < ROWS; r++) {
        for (const c of LEVEL_2_CONSTRAINTS.leftCols) {
          if (state.expectedLayout[r][c] === 1 && state.playerAttempt[r][c]?.valid) leftFilled++;
        }
        for (const c of LEVEL_2_CONSTRAINTS.rightCols) {
          if (state.expectedLayout[r][c] === 1 && state.playerAttempt[r][c]?.valid) rightFilled++;
        }
      }
      state.dualTargets = {
        leftCount: leftFilled,
        rightCount: rightFilled,
        leftDone: leftFilled === 4,
        rightDone: rightFilled === 4
      };
      state.lastFeedback = hadWrongCell
        ? "Precision breach!"
        : `Dual Targets — L:${leftFilled}/4 R:${rightFilled}/4`;
    }

    const bothTargetsDone = state.level !== 2 || (state.dualTargets.leftDone && state.dualTargets.rightDone);
    const precisionMet = wrong === 0;
    const allCellsMatched = pct === 100;

    if (allCellsMatched && precisionMet && bothTargetsDone && state.mode === "playing") {
      state.hudFrozen = true;
      state.resultReason = state.level === 1
        ? "Target pattern reproduced with 0 errors."
        : "Both dual targets matched with 0 errors past the moving hazard!";
      state.mode = "cleared";
      playCompleteCue();
      if (state.level === 1) {
        nextBtn.hidden = false;
      } else {
        startBtn.textContent = "Play Again";
      }
      return;
    }

    state.current = state.next || randomPiece();
    state.next = randomPiece();
    if (collides(state.current, 0, 0)) {
      state.hudFrozen = true;
      state.resultReason = "No room left to spawn the next shape.";
      state.mode = "gameover";
    }
  }

  function updateHud(pct = 0, wrong = state.wrongEntries) {
    if (state.hudFrozen) return;
    levelValue.textContent = String(state.level);
    timeValue.textContent = `${(state.elapsedMs / 1000).toFixed(1)}s`;
    scoreValue.textContent = String(wrong);
    matchValue.textContent = `${pct}%`;
  }

  function startLevel(levelNum) {
    ensureAudio();
    state.mode = "playing";
    state.level = levelNum;
    state.playerAttempt = createEmptyGrid();
    state.creditedCells = createEmptyGrid();
    state.matchedCount = 0;
    state.wrongEntries = 0;
    state.dualTargets = { leftCount: 0, rightCount: 0, leftDone: false, rightDone: false };
    state.elapsedMs = 0;
    state.hudFrozen = false;
    state.resultReason = "";
    state.lastFeedback = "";
    state.successPulse = 0;
    state.invalidFlash = 0;
    state.dropTimer = 0;
    heldKeys.clear();
    nextBtn.hidden = true;
    loadExpectedLayout(levelNum);
    state.next = randomPiece();
    state.current = randomPiece();
    startBtn.textContent = "Restart";
    updateHud(0, 0);
  }

  function startGame() {
    startLevel(1);
  }

  function moveHorizontal(dc) {
    if (state.mode !== "playing" || !state.current) return;
    if (!collides(state.current, 0, dc)) {
      state.current.col += dc;
    }
  }

  function rotatePiece() {
    if (state.mode !== "playing" || !state.current) return;
    const rotated = rotateMatrix(state.current.matrix);
    for (const kick of [0, -1, 1]) {
      if (!collides(state.current, 0, kick, rotated)) {
        state.current.matrix = rotated;
        state.current.col += kick;
        return;
      }
    }
  }

  function softDrop() {
    if (state.mode !== "playing" || !state.current) return;
    if (!collides(state.current, 1, 0)) {
      state.current.row += 1;
    } else {
      lockPiece();
    }
  }

  function hardDrop() {
    if (state.mode !== "playing" || !state.current) return;
    while (!collides(state.current, 1, 0)) {
      state.current.row += 1;
    }
    lockPiece();
  }

  function mapPointerToCanvas(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (clientX - rect.left) * (LOGICAL_W / rect.width),
      y: (clientY - rect.top) * (LOGICAL_H / rect.height)
    };
  }

  const boardBounds = {
    left: BOARD_X,
    top: BOARD_Y,
    right: BOARD_X + BOARD_W,
    bottom: BOARD_Y + BOARD_H
  };

  canvas.addEventListener("pointerdown", (e) => {
    if (state.mode !== "playing" || !state.current) return;
    const pos = mapPointerToCanvas(e.clientX, e.clientY);
    if (pointInBounds(pos.x, pos.y, boardBounds)) {
      const clickedCol = Math.floor((pos.x - BOARD_X) / CELL);
      const centerCol = state.current.col + Math.floor(state.current.matrix[0].length / 2);
      if (clickedCol < centerCol) moveHorizontal(-1);
      else if (clickedCol > centerCol) moveHorizontal(1);
      else hardDrop();
    }
  });

  window.addEventListener("keydown", (e) => {
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space"].includes(e.code)) {
      e.preventDefault();
    }
    if (e.code === "KeyR") {
      startGame();
      return;
    }
    if (state.mode !== "playing" || heldKeys.has(e.code)) return;
    heldKeys.add(e.code);

    if (e.code === "ArrowLeft" || e.code === "KeyA") moveHorizontal(-1);
    else if (e.code === "ArrowRight" || e.code === "KeyD") moveHorizontal(1);
    else if (e.code === "ArrowUp" || e.code === "KeyW") rotatePiece();
    else if (e.code === "ArrowDown" || e.code === "KeyS") softDrop();
    else if (e.code === "Space") hardDrop();
  });

  window.addEventListener("keyup", (e) => heldKeys.delete(e.code));
  window.addEventListener("blur", () => heldKeys.clear());
  startBtn.addEventListener("click", startGame);
  nextBtn.addEventListener("click", () => startLevel(2));
  muteBtn.addEventListener("click", () => {
    ensureAudio();
    state.muted = !state.muted;
    muteBtn.textContent = state.muted ? "Muted" : "Sound On";
    muteBtn.setAttribute("aria-pressed", String(state.muted));
  });
  retryBtn.addEventListener("click", () => startLevel(state.level));

  function update(dt) {
    if (state.successPulse > 0) state.successPulse = Math.max(0, state.successPulse - dt * 0.0025);
    if (state.invalidFlash > 0) state.invalidFlash = Math.max(0, state.invalidFlash - dt * 0.003);
    if (state.mode !== "playing") return;
    state.elapsedMs += dt;
    const pct = state.expectedCount > 0 ? Math.round((state.matchedCount / state.expectedCount) * 100) : 0;
    updateHud(pct, state.wrongEntries);

    if (state.hazard.active) {
      state.hazard.timer += dt;
      if (state.hazard.timer >= state.hazard.interval) {
        state.hazard.timer = 0;
        const nextCol = state.hazard.col + state.hazard.dir;
        if (nextCol < 0 || nextCol > COLS - 2) {
          state.hazard.dir *= -1;
        } else {
          state.hazard.col = nextCol;
        }
      }
    }

    state.dropTimer += dt;
    if (state.dropTimer >= state.dropInterval) {
      state.dropTimer = 0;
      if (!collides(state.current, 1, 0)) {
        state.current.row += 1;
      } else {
        lockPiece();
      }
    }
  }

  function drawCell(x, y, size, color, valid = true, alpha = 1) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = valid ? color : "#ef4444";
    ctx.fillRect(x + 2, y + 2, size - 4, size - 4);
    ctx.strokeStyle = valid ? "rgba(255,255,255,0.25)" : "#fecaca";
    ctx.lineWidth = valid ? 1 : 2;
    ctx.strokeRect(x + 2.5, y + 2.5, size - 5, size - 5);
    ctx.restore();
  }

  function render() {
    ctx.clearRect(0, 0, LOGICAL_W, LOGICAL_H);

    // Visual-only shake on invalid action (respects reduced motion; collision coords unchanged)
    ctx.save();
    if (!prefersReducedMotion && state.invalidFlash > 0) {
      const shakeX = Math.sin(state.invalidFlash * 28) * 5 * state.invalidFlash;
      ctx.translate(shakeX, 0);
    }

    // Playfield
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(BOARD_X, BOARD_Y, BOARD_W, BOARD_H);

    if (state.successPulse > 0) {
      ctx.strokeStyle = `rgba(52, 211, 153, ${state.successPulse})`;
      ctx.lineWidth = 4;
      ctx.strokeRect(BOARD_X - 2, BOARD_Y - 2, BOARD_W + 4, BOARD_H + 4);
    } else if (state.invalidFlash > 0) {
      ctx.strokeStyle = `rgba(248, 113, 113, ${state.invalidFlash})`;
      ctx.lineWidth = 4;
      ctx.strokeRect(BOARD_X - 2, BOARD_Y - 2, BOARD_W + 4, BOARD_H + 4);
    }

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const x = BOARD_X + c * CELL;
        const y = BOARD_Y + r * CELL;
        ctx.strokeStyle = "#1e293b";
        ctx.strokeRect(x, y, CELL, CELL);

        if (state.expectedLayout[r][c]) {
          ctx.fillStyle = "rgba(56, 189, 248, 0.14)";
          ctx.fillRect(x + 3, y + 3, CELL - 6, CELL - 6);
          ctx.strokeStyle = "rgba(56, 189, 248, 0.55)";
          ctx.strokeRect(x + 4, y + 4, CELL - 8, CELL - 8);
        }

        const cell = state.playerAttempt[r][c];
        if (cell) {
          drawCell(x, y, CELL, cell.color, cell.valid);
        }
      }
    }

    if (state.hazard.active) {
      const hx = BOARD_X + state.hazard.col * CELL;
      const hy = BOARD_Y + state.hazard.row * CELL;
      ctx.fillStyle = "rgba(249, 115, 22, 0.9)";
      ctx.strokeStyle = "#fdba74";
      ctx.lineWidth = 2;
      ctx.fillRect(hx + 2, hy + 4, CELL * 2 - 4, CELL - 8);
      ctx.strokeRect(hx + 2, hy + 4, CELL * 2 - 4, CELL - 8);

      // Overlap window indicator from level config
      const [winMin, winMax] = LEVELS[state.level]?.openWindowCols || [2, 4];
      const overlapOpen = state.hazard.col >= winMin && state.hazard.col <= winMax;
      ctx.fillStyle = overlapOpen ? "#34d399" : "#f59e0b";
      ctx.font = "700 12px Segoe UI, sans-serif";
      ctx.fillText(
        overlapOpen ? "WINDOW: BOTH TARGETS OPEN" : "WINDOW: HAZARD BLOCKING SIDE",
        TARGET_X,
        TARGET_Y + ROWS * TARGET_CELL + 50
      );
    }

    if (state.current && state.mode === "playing") {
      const { matrix, row, col, color } = state.current;
      for (let r = 0; r < matrix.length; r++) {
        for (let c = 0; c < matrix[r].length; c++) {
          if (matrix[r][c]) {
            drawCell(BOARD_X + (col + c) * CELL, BOARD_Y + (row + r) * CELL, CELL, color, true);
          }
        }
      }
    }

    // Expected pattern panel
    const levelCfg = LEVELS[state.level] || LEVELS[1];
    ctx.fillStyle = "#e2e8f0";
    ctx.font = "700 15px Segoe UI, sans-serif";
    ctx.fillText(`TARGET: ${levelCfg.name}`, TARGET_X, 66);
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(TARGET_X, TARGET_Y, COLS * TARGET_CELL, ROWS * TARGET_CELL);
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const x = TARGET_X + c * TARGET_CELL;
        const y = TARGET_Y + r * TARGET_CELL;
        ctx.strokeStyle = "#1e293b";
        ctx.strokeRect(x, y, TARGET_CELL, TARGET_CELL);
        if (state.expectedLayout[r][c]) {
          const filled = Boolean(state.playerAttempt[r][c]?.valid);
          drawCell(x, y, TARGET_CELL, filled ? "#34d399" : "#38bdf8", true, filled ? 1 : 0.7);
        }
      }
    }

    if (state.lastFeedback) {
      ctx.fillStyle = state.wrongEntries > 0 ? "#f87171" : "#34d399";
      ctx.font = "600 13px Segoe UI, sans-serif";
      ctx.fillText(state.lastFeedback, TARGET_X, TARGET_Y + ROWS * TARGET_CELL + 28);
    }

    // Compact two-step Level 1 HUD guide
    const stepX = 724;
    ctx.fillStyle = "rgba(15, 23, 42, 0.9)";
    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(stepX, 96, 200, 128, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#38bdf8";
    ctx.font = "700 12px Segoe UI, sans-serif";
    ctx.fillText("STEP 1: MOVE & ROTATE", stepX + 14, 122);
    ctx.fillStyle = "#cbd5e1";
    ctx.font = "12px Segoe UI, sans-serif";
    ctx.fillText("Align falling shapes", stepX + 14, 142);

    ctx.fillStyle = "#34d399";
    ctx.font = "700 12px Segoe UI, sans-serif";
    ctx.fillText("STEP 2: MATCH TARGET", stepX + 14, 174);
    ctx.fillStyle = "#cbd5e1";
    ctx.font = "12px Segoe UI, sans-serif";
    ctx.fillText("Avoid static obstacles", stepX + 14, 194);
    ctx.fillText("and fill glowing cells", stepX + 14, 210);

    if (state.mode !== "playing") {
      ctx.fillStyle = "rgba(9, 14, 28, 0.72)";
      ctx.fillRect(BOARD_X, BOARD_Y, BOARD_W, BOARD_H);
      ctx.textAlign = "center";
      ctx.fillStyle = state.mode === "cleared" ? "#34d399" : state.mode === "gameover" ? "#f87171" : "#f8fafc";
      ctx.font = "700 24px Segoe UI, sans-serif";
      ctx.fillText(
        state.mode === "cleared" ? `LEVEL ${state.level} CLEARED!` : state.mode === "gameover" ? "STACK OVERFLOW" : "SHAPELOCK",
        BOARD_X + BOARD_W / 2,
        BOARD_Y + 188
      );
      if (state.resultReason) {
        ctx.fillStyle = "#e2e8f0";
        ctx.font = "13px Segoe UI, sans-serif";
        ctx.fillText(state.resultReason, BOARD_X + BOARD_W / 2, BOARD_Y + 216);
        ctx.fillStyle = "#94a3b8";
        ctx.font = "12px Segoe UI, sans-serif";
        ctx.fillText("Press Retry or R to reset", BOARD_X + BOARD_W / 2, BOARD_Y + 238);
      }
      ctx.textAlign = "left";
    }
    ctx.restore();
  }

  let rafId = null;

  function gameLoop(timestamp) {
    const dt = state.lastTime ? Math.min(100, timestamp - state.lastTime) : 0;
    state.lastTime = timestamp;
    update(dt);
    render();
    rafId = requestAnimationFrame(gameLoop);
  }

  loadExpectedLayout();
  updateHud(0, 0);
  if (rafId === null) {
    rafId = requestAnimationFrame(gameLoop);
  }
})();
