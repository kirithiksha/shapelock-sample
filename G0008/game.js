(() => {
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  const startBtn = document.getElementById("startBtn");
  const retryBtn = document.getElementById("retryBtn");
  const levelValue = document.getElementById("levelValue");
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
    { name: "I", color: "#38bdf8", matrix: [[1, 1, 1, 1]] },
    { name: "O", color: "#facc15", matrix: [[1, 1], [1, 1]] },
    { name: "T", color: "#c084fc", matrix: [[0, 1, 0], [1, 1, 1]] },
    { name: "L", color: "#fb923c", matrix: [[1, 0], [1, 0], [1, 1]] },
    { name: "J", color: "#60a5fa", matrix: [[0, 1], [0, 1], [1, 1]] },
    { name: "S", color: "#34d399", matrix: [[0, 1, 1], [1, 1, 0]] },
    { name: "Z", color: "#f87171", matrix: [[1, 1, 0], [0, 1, 1]] }
  ];

  const PATTERNS = [
    {
      name: "Twin Pillars",
      cells: [
        [9, 2], [10, 2], [11, 2],
        [9, 5], [10, 5], [11, 5],
        [11, 3], [11, 4]
      ]
    },
    {
      name: "Pyramid",
      cells: [
        [11, 1], [11, 2], [11, 3], [11, 4], [11, 5], [11, 6],
        [10, 2], [10, 3], [10, 4], [10, 5],
        [9, 3], [9, 4]
      ]
    },
    {
      name: "Archway",
      cells: [
        [8, 2], [9, 2], [10, 2], [11, 2],
        [8, 3], [8, 4],
        [8, 5], [9, 5], [10, 5], [11, 5]
      ]
    },
    {
      name: "Crown",
      cells: [
        [11, 1], [11, 2], [11, 3], [11, 4], [11, 5], [11, 6],
        [10, 1], [10, 3], [10, 4], [10, 6],
        [9, 1], [9, 6]
      ]
    }
  ];

  const state = {
    mode: "idle", // idle | playing | levelClear | gameover
    level: 1,
    score: 0,
    board: createEmptyBoard(),
    targetGrid: createEmptyBoard(),
    targetCount: 0,
    current: null,
    next: null,
    dropTimer: 0,
    dropInterval: 650,
    bannerTimer: 0,
    lastTime: 0
  };

  function createEmptyBoard() {
    return Array.from({ length: ROWS }, () => Array(COLS).fill(null));
  }

  function loadPattern(levelIndex) {
    const pattern = PATTERNS[(levelIndex - 1) % PATTERNS.length];
    state.targetGrid = createEmptyBoard();
    state.targetCount = pattern.cells.length;
    for (const [r, c] of pattern.cells) {
      if (r >= 0 && r < ROWS && c >= 0 && c < COLS) {
        state.targetGrid[r][c] = 1;
      }
    }
    return pattern.name;
  }

  function randomPiece() {
    const base = SHAPES[Math.floor(Math.random() * SHAPES.length)];
    const matrix = base.matrix.map((row) => [...row]);
    return {
      name: base.name,
      color: base.color,
      matrix,
      row: 0,
      col: Math.floor((COLS - matrix[0].length) / 2)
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
        if (nr >= 0 && state.board[nr][nc]) return true;
      }
    }
    return false;
  }

  function lockPiece() {
    const { matrix, row, col, color } = state.current;
    for (let r = 0; r < matrix.length; r++) {
      for (let c = 0; c < matrix[r].length; c++) {
        if (!matrix[r][c]) continue;
        const br = row + r;
        const bc = col + c;
        if (br < 0) {
          state.mode = "gameover";
          startBtn.textContent = "Play Again";
          return;
        }
        state.board[br][bc] = color;
      }
    }

    const matchPct = computeMatchPercent();
    updateHud(matchPct);

    if (matchPct === 100) {
      state.score += 250 * state.level;
      state.mode = "levelClear";
      state.bannerTimer = 1400;
      updateHud(100);
      return;
    }

    spawnNextPiece();
  }

  function spawnNextPiece() {
    state.current = state.next || randomPiece();
    state.next = randomPiece();
    if (collides(state.current, 0, 0)) {
      state.mode = "gameover";
      startBtn.textContent = "Play Again";
    }
  }

  function computeMatchPercent() {
    if (state.targetCount === 0) return 0;
    let matched = 0;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (state.targetGrid[r][c] && state.board[r][c]) {
          matched++;
        }
      }
    }
    return Math.round((matched / state.targetCount) * 100);
  }

  function updateHud(matchPct = computeMatchPercent()) {
    levelValue.textContent = String(state.level);
    scoreValue.textContent = String(state.score);
    matchValue.textContent = `${matchPct}%`;
  }

  function startGame() {
    state.level = 1;
    state.score = 0;
    state.board = createEmptyBoard();
    state.dropInterval = 650;
    state.dropTimer = 0;
    loadPattern(state.level);
    state.next = randomPiece();
    spawnNextPiece();
    state.mode = "playing";
    startBtn.textContent = "Restart";
    updateHud(0);
  }

  function advanceLevel() {
    state.level += 1;
    state.board = createEmptyBoard();
    state.dropInterval = Math.max(260, 650 - (state.level - 1) * 55);
    state.dropTimer = 0;
    loadPattern(state.level);
    state.next = randomPiece();
    spawnNextPiece();
    state.mode = "playing";
    updateHud(0);
  }

  function tryMove(dc) {
    if (state.mode !== "playing" || !state.current) return;
    if (!collides(state.current, 0, dc)) {
      state.current.col += dc;
    }
  }

  function tryRotate() {
    if (state.mode !== "playing" || !state.current) return;
    const rotated = rotateMatrix(state.current.matrix);
    const kicks = [0, -1, 1, -2, 2];
    for (const kick of kicks) {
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
      state.score += 1;
      updateHud();
    } else {
      lockPiece();
    }
  }

  function hardDrop() {
    if (state.mode !== "playing" || !state.current) return;
    let steps = 0;
    while (!collides(state.current, 1, 0)) {
      state.current.row += 1;
      steps++;
    }
    state.score += steps * 2;
    updateHud();
    lockPiece();
  }

  window.addEventListener("keydown", (e) => {
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space"].includes(e.code)) {
      e.preventDefault();
    }
    if (state.mode !== "playing") return;

    if (e.code === "ArrowLeft" || e.code === "KeyA") tryMove(-1);
    else if (e.code === "ArrowRight" || e.code === "KeyD") tryMove(1);
    else if (e.code === "ArrowUp" || e.code === "KeyW") tryRotate();
    else if (e.code === "ArrowDown" || e.code === "KeyS") softDrop();
    else if (e.code === "Space") hardDrop();
  });

  startBtn.addEventListener("click", startGame);
  retryBtn.addEventListener("click", startGame);

  function mapPointerToCanvas(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = LOGICAL_W / rect.width;
    const scaleY = LOGICAL_H / rect.height;
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY
    };
  }

  canvas.addEventListener("pointerdown", (e) => {
    const pos = mapPointerToCanvas(e.clientX, e.clientY);
    if (state.mode !== "playing" || !state.current) return;

    if (
      pos.x >= BOARD_X &&
      pos.x <= BOARD_X + BOARD_W &&
      pos.y >= BOARD_Y &&
      pos.y <= BOARD_Y + BOARD_H
    ) {
      const clickedCol = Math.floor((pos.x - BOARD_X) / CELL);
      const centerCol = state.current.col + Math.floor(state.current.matrix[0].length / 2);
      if (clickedCol < centerCol) tryMove(-1);
      else if (clickedCol > centerCol) tryMove(1);
      else hardDrop();
    }
  });

  function drawCell(x, y, size, color, alpha = 1) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.fillRect(x + 2, y + 2, size - 4, size - 4);
    ctx.strokeStyle = "rgba(255,255,255,0.22)";
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 2.5, y + 2.5, size - 5, size - 5);
    ctx.restore();
  }

  function drawBoard() {
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(BOARD_X, BOARD_Y, BOARD_W, BOARD_H);

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const x = BOARD_X + c * CELL;
        const y = BOARD_Y + r * CELL;

        ctx.strokeStyle = "#1e293b";
        ctx.lineWidth = 1;
        ctx.strokeRect(x, y, CELL, CELL);

        if (state.targetGrid[r][c]) {
          ctx.fillStyle = "rgba(56, 189, 248, 0.14)";
          ctx.fillRect(x + 3, y + 3, CELL - 6, CELL - 6);
          ctx.strokeStyle = "rgba(56, 189, 248, 0.55)";
          ctx.strokeRect(x + 4, y + 4, CELL - 8, CELL - 8);
        }

        if (state.board[r][c]) {
          drawCell(x, y, CELL, state.board[r][c]);
        }
      }
    }

    if (state.current && state.mode === "playing") {
      let ghostRow = state.current.row;
      while (!collides({ ...state.current, row: ghostRow }, 1, 0)) {
        ghostRow++;
      }

      const { matrix, col, color } = state.current;
      for (let r = 0; r < matrix.length; r++) {
        for (let c = 0; c < matrix[r].length; c++) {
          if (!matrix[r][c]) continue;
          drawCell(BOARD_X + (col + c) * CELL, BOARD_Y + (ghostRow + r) * CELL, CELL, color, 0.22);
          drawCell(BOARD_X + (col + c) * CELL, BOARD_Y + (state.current.row + r) * CELL, CELL, color, 1);
        }
      }
    }

    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 2;
    ctx.strokeRect(BOARD_X, BOARD_Y, BOARD_W, BOARD_H);
  }

  function drawSidePanel() {
    const patternName = PATTERNS[(state.level - 1) % PATTERNS.length].name;

    ctx.fillStyle = "#e2e8f0";
    ctx.font = "700 15px Segoe UI, sans-serif";
    ctx.fillText(`TARGET: ${patternName}`, TARGET_X, 66);

    ctx.fillStyle = "#0f172a";
    ctx.fillRect(TARGET_X, TARGET_Y, COLS * TARGET_CELL, ROWS * TARGET_CELL);
    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(TARGET_X, TARGET_Y, COLS * TARGET_CELL, ROWS * TARGET_CELL);

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const x = TARGET_X + c * TARGET_CELL;
        const y = TARGET_Y + r * TARGET_CELL;
        ctx.strokeStyle = "#1e293b";
        ctx.lineWidth = 0.75;
        ctx.strokeRect(x, y, TARGET_CELL, TARGET_CELL);
        if (state.targetGrid[r][c]) {
          const filled = Boolean(state.board[r][c]);
          drawCell(x, y, TARGET_CELL, filled ? "#34d399" : "#38bdf8", filled ? 1 : 0.7);
        }
      }
    }

    const nextX = TARGET_X + COLS * TARGET_CELL + 24;
    ctx.fillStyle = "#94a3b8";
    ctx.font = "700 12px Segoe UI, sans-serif";
    ctx.fillText("NEXT", nextX, 110);

    if (state.next) {
      const m = state.next.matrix;
      for (let r = 0; r < m.length; r++) {
        for (let c = 0; c < m[r].length; c++) {
          if (m[r][c]) {
            drawCell(nextX + c * 22, 124 + r * 22, 22, state.next.color);
          }
        }
      }
    }
  }

  function drawOverlay() {
    if (state.mode === "playing") return;

    ctx.fillStyle = "rgba(9, 14, 28, 0.72)";
    ctx.fillRect(BOARD_X, BOARD_Y, BOARD_W, BOARD_H);

    ctx.textAlign = "center";
    if (state.mode === "idle") {
      ctx.fillStyle = "#f8fafc";
      ctx.font = "700 24px Segoe UI, sans-serif";
      ctx.fillText("SHAPELOCK", BOARD_X + BOARD_W / 2, BOARD_Y + 180);
      ctx.fillStyle = "#94a3b8";
      ctx.font = "14px Segoe UI, sans-serif";
      ctx.fillText("Fill the glowing target cells", BOARD_X + BOARD_W / 2, BOARD_Y + 212);
      ctx.fillText("Press Start Game to begin", BOARD_X + BOARD_W / 2, BOARD_Y + 236);
    } else if (state.mode === "levelClear") {
      ctx.fillStyle = "#34d399";
      ctx.font = "700 24px Segoe UI, sans-serif";
      ctx.fillText("PATTERN LOCKED!", BOARD_X + BOARD_W / 2, BOARD_Y + 200);
      ctx.fillStyle = "#e2e8f0";
      ctx.font = "14px Segoe UI, sans-serif";
      ctx.fillText("Loading next pattern...", BOARD_X + BOARD_W / 2, BOARD_Y + 228);
    } else if (state.mode === "gameover") {
      ctx.fillStyle = "#f87171";
      ctx.font = "700 24px Segoe UI, sans-serif";
      ctx.fillText("STACK OVERFLOW", BOARD_X + BOARD_W / 2, BOARD_Y + 195);
      ctx.fillStyle = "#e2e8f0";
      ctx.font = "14px Segoe UI, sans-serif";
      ctx.fillText(`Final Score: ${state.score}`, BOARD_X + BOARD_W / 2, BOARD_Y + 225);
    }
    ctx.textAlign = "left";
  }

  function update(dt) {
    if (state.mode === "playing") {
      state.dropTimer += dt;
      if (state.dropTimer >= state.dropInterval) {
        state.dropTimer = 0;
        if (!collides(state.current, 1, 0)) {
          state.current.row += 1;
        } else {
          lockPiece();
        }
      }
    } else if (state.mode === "levelClear") {
      state.bannerTimer -= dt;
      if (state.bannerTimer <= 0) {
        advanceLevel();
      }
    }
  }

  function render() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawBoard();
    drawSidePanel();
    drawOverlay();
  }

  function gameLoop(timestamp) {
    const dt = state.lastTime ? Math.min(100, timestamp - state.lastTime) : 0;
    state.lastTime = timestamp;

    update(dt);
    render();
    requestAnimationFrame(gameLoop);
  }

  loadPattern(1);
  updateHud(0);
  requestAnimationFrame(gameLoop);
})();
