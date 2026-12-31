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

  const SUN_ORIGIN = { x: 110, y: 74 };
  const MIRROR_POS = { x: 360, y: 310, radius: 52 };

  const RECEIVERS = [
    { x: 740, y: 195, r: 26, charge: 0, lit: false },
    { x: 780, y: 375, r: 26, charge: 0, lit: false }
  ];

  // Later-stage hazards kept visibly dormant/inactive in this guided starter stage
  const INACTIVE_HAZARDS = [
    { x: 540, y: 432, label: "DORMANT VENT" },
    { x: 645, y: 120, label: "LOCKED SHUTTER" }
  ];

  const state = {
    mode: "idle", // idle | playing | cleared
    mirrorAngle: -0.58, // radians
    dragging: false,
    showHint: true,
    time: 0,
    lastTime: 0,
    beamHitPoint: null,
    activeReceiverIndex: -1
  };

  function mapPointerToCanvas(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (clientX - rect.left) * (LOGICAL_W / rect.width),
      y: (clientY - rect.top) * (LOGICAL_H / rect.height)
    };
  }

  function startGame() {
    state.mode = "playing";
    state.mirrorAngle = -0.58;
    state.dragging = false;
    state.showHint = true;
    for (const rec of RECEIVERS) {
      rec.charge = 0;
      rec.lit = false;
    }
    startBtn.textContent = "Restart";
    updateHud();
  }

  function updateHud() {
    const litCount = RECEIVERS.filter((r) => r.lit).length;
    const avgCharge = Math.round(
      (RECEIVERS.reduce((sum, r) => sum + r.charge, 0) / RECEIVERS.length) * 100
    );
    levelValue.textContent = "1";
    scoreValue.textContent = `${avgCharge}%`;
    matchValue.textContent = `${litCount}/${RECEIVERS.length}`;
  }

  function aimMirrorAt(px, py) {
    const dx = px - MIRROR_POS.x;
    const dy = py - MIRROR_POS.y;
    const desiredReflect = Math.atan2(dy, dx);
    const inDir = Math.atan2(MIRROR_POS.y - SUN_ORIGIN.y, MIRROR_POS.x - SUN_ORIGIN.x);
    const normalAngle = (desiredReflect + inDir + Math.PI) / 2;
    state.mirrorAngle = normalAngle + Math.PI / 2;
  }

  canvas.addEventListener("pointerdown", (e) => {
    if (state.mode !== "playing") return;
    const pos = mapPointerToCanvas(e.clientX, e.clientY);
    state.dragging = true;
    aimMirrorAt(pos.x, pos.y);
  });

  window.addEventListener("pointermove", (e) => {
    if (!state.dragging || state.mode !== "playing") return;
    const pos = mapPointerToCanvas(e.clientX, e.clientY);
    aimMirrorAt(pos.x, pos.y);
  });

  window.addEventListener("pointerup", () => {
    state.dragging = false;
  });

  window.addEventListener("keydown", (e) => {
    if (state.mode !== "playing") return;
    if (e.code === "ArrowLeft" || e.code === "KeyA") {
      e.preventDefault();
      state.mirrorAngle -= 0.06;
    } else if (e.code === "ArrowRight" || e.code === "KeyD") {
      e.preventDefault();
      state.mirrorAngle += 0.06;
    }
  });

  startBtn.addEventListener("click", startGame);
  retryBtn.addEventListener("click", startGame);

  function rayCircleIntersect(ox, oy, dx, dy, cx, cy, r) {
    const fx = ox - cx;
    const fy = oy - cy;
    const b = 2 * (fx * dx + fy * dy);
    const c = fx * fx + fy * fy - r * r;
    const disc = b * b - 4 * c;
    if (disc < 0) return null;
    const t = (-b - Math.sqrt(disc)) / 2;
    return t > 0 ? t : null;
  }

  function update(dt) {
    state.time += dt * 0.001;
    if (state.mode !== "playing") return;

    // Incoming sunbeam direction to mirror
    const inDx = MIRROR_POS.x - SUN_ORIGIN.x;
    const inDy = MIRROR_POS.y - SUN_ORIGIN.y;
    const inLen = Math.hypot(inDx, inDy);
    const ux = inDx / inLen;
    const uy = inDy / inLen;

    // Mirror normal perpendicular to mirror surface
    const nx = Math.cos(state.mirrorAngle - Math.PI / 2);
    const ny = Math.sin(state.mirrorAngle - Math.PI / 2);
    const dot = ux * nx + uy * ny;
    const rx = ux - 2 * dot * nx;
    const ry = uy - 2 * dot * ny;

    let bestT = 900;
    let hitIdx = -1;
    for (let i = 0; i < RECEIVERS.length; i++) {
      const rec = RECEIVERS[i];
      const t = rayCircleIntersect(MIRROR_POS.x, MIRROR_POS.y, rx, ry, rec.x, rec.y, rec.r);
      if (t !== null && t < bestT) {
        bestT = t;
        hitIdx = i;
      }
    }

    state.beamHitPoint = {
      x: MIRROR_POS.x + rx * bestT,
      y: MIRROR_POS.y + ry * bestT
    };
    state.activeReceiverIndex = hitIdx;

    for (let i = 0; i < RECEIVERS.length; i++) {
      const rec = RECEIVERS[i];
      if (i === hitIdx) {
        rec.charge = Math.min(1, rec.charge + dt * 0.0008);
        if (rec.charge >= 1) {
          rec.lit = true;
          state.showHint = false; // Remove first interaction hint after success
        }
      } else if (!rec.lit) {
        rec.charge = Math.max(0, rec.charge - dt * 0.0003);
      }
    }

    if (RECEIVERS.every((r) => r.lit)) {
      state.mode = "cleared";
    }
    updateHud();
  }

  function drawBackground() {
    // Low-contrast, calm geothermal basin sky & distant ridges
    const sky = ctx.createLinearGradient(0, 0, 0, LOGICAL_H);
    sky.addColorStop(0, "#142033");
    sky.addColorStop(0.58, "#1b2b3f");
    sky.addColorStop(1, "#162430");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

    // Distant basalt ridge
    ctx.fillStyle = "#192638";
    ctx.beginPath();
    ctx.moveTo(0, 320);
    ctx.lineTo(180, 240);
    ctx.lineTo(390, 285);
    ctx.lineTo(620, 210);
    ctx.lineTo(840, 265);
    ctx.lineTo(960, 235);
    ctx.lineTo(960, 540);
    ctx.lineTo(0, 540);
    ctx.closePath();
    ctx.fill();

    // Calm geothermal mineral basin ground
    ctx.fillStyle = "#1e2e3b";
    ctx.fillRect(0, 390, LOGICAL_W, 150);

    // Calm mineral pool
    ctx.fillStyle = "rgba(45, 110, 125, 0.25)";
    ctx.beginPath();
    ctx.ellipse(480, 445, 290, 34, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawInactiveHazards() {
    for (const hz of INACTIVE_HAZARDS) {
      ctx.save();
      ctx.fillStyle = "#263244";
      ctx.strokeStyle = "#3b495e";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(hz.x - 42, hz.y - 12, 84, 24, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#64748b";
      ctx.font = "600 10px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(hz.label, hz.x, hz.y + 4);
      ctx.restore();
    }
  }

  function drawSunAndBeams() {
    // Sun source
    ctx.save();
    const sunGlow = ctx.createRadialGradient(
      SUN_ORIGIN.x, SUN_ORIGIN.y, 6,
      SUN_ORIGIN.x, SUN_ORIGIN.y, 58
    );
    sunGlow.addColorStop(0, "#fef08a");
    sunGlow.addColorStop(0.4, "rgba(250, 204, 21, 0.45)");
    sunGlow.addColorStop(1, "rgba(250, 204, 21, 0)");
    ctx.fillStyle = sunGlow;
    ctx.beginPath();
    ctx.arc(SUN_ORIGIN.x, SUN_ORIGIN.y, 58, 0, Math.PI * 2);
    ctx.fill();

    // Incoming sunbeam to catoptric
    ctx.strokeStyle = "rgba(253, 224, 71, 0.85)";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(SUN_ORIGIN.x, SUN_ORIGIN.y);
    ctx.lineTo(MIRROR_POS.x, MIRROR_POS.y);
    ctx.stroke();

    // Reflected concentrated beam
    if (state.beamHitPoint && state.mode !== "idle") {
      ctx.strokeStyle = state.activeReceiverIndex >= 0 ? "#fde047" : "rgba(253, 224, 71, 0.65)";
      ctx.lineWidth = state.activeReceiverIndex >= 0 ? 7 : 4;
      ctx.beginPath();
      ctx.moveTo(MIRROR_POS.x, MIRROR_POS.y);
      ctx.lineTo(state.beamHitPoint.x, state.beamHitPoint.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawCatoptric() {
    // Vent-steam plume rising gently into the catoptric
    for (let i = 0; i < 4; i++) {
      const offset = ((state.time * 28 + i * 22) % 80);
      ctx.fillStyle = `rgba(186, 230, 253, ${0.22 - offset / 400})`;
      ctx.beginPath();
      ctx.arc(
        MIRROR_POS.x + Math.sin(state.time * 2 + i) * 6,
        392 - offset,
        12 + offset * 0.14,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }

    // Vent base
    ctx.fillStyle = "#334155";
    ctx.fillRect(MIRROR_POS.x - 24, 386, 48, 16);

    // High-contrast catoptric mirror
    ctx.save();
    ctx.translate(MIRROR_POS.x, MIRROR_POS.y);
    ctx.rotate(state.mirrorAngle);
    ctx.fillStyle = "#e2e8f0";
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(-48, -7, 96, 14, 7);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawReceivers() {
    for (const rec of RECEIVERS) {
      ctx.save();
      ctx.fillStyle = rec.lit ? "#10b981" : "#1e293b";
      ctx.strokeStyle = rec.lit ? "#6ee7b7" : "#f59e0b";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(rec.x, rec.y, rec.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Charge ring
      if (rec.charge > 0) {
        ctx.strokeStyle = "#fde047";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(rec.x, rec.y, rec.r + 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * rec.charge);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawHintAndOverlay() {
    if (state.mode === "playing" && state.showHint) {
      ctx.save();
      ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(175, 210, 370, 38, 8);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#f8fafc";
      ctx.font = "600 13px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("Drag or click to aim the catoptric onto a receiver", 360, 234);
      ctx.restore();
    }

    if (state.mode === "idle" || state.mode === "cleared") {
      ctx.save();
      ctx.fillStyle = "rgba(9, 14, 28, 0.68)";
      ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
      ctx.textAlign = "center";
      ctx.fillStyle = state.mode === "cleared" ? "#34d399" : "#f8fafc";
      ctx.font = "700 28px Segoe UI, sans-serif";
      ctx.fillText(
        state.mode === "cleared" ? "BASIN RECEIVERS CHARGED!" : "GEYSER CATOPTRIC",
        LOGICAL_W / 2,
        LOGICAL_H / 2 - 12
      );
      ctx.fillStyle = "#cbd5e1";
      ctx.font = "15px Segoe UI, sans-serif";
      ctx.fillText(
        state.mode === "cleared"
          ? "Press Restart or Retry to practice again"
          : "Press Start Game to practice concentrating sunbeams",
        LOGICAL_W / 2,
        LOGICAL_H / 2 + 20
      );
      ctx.restore();
    }
  }

  function render() {
    ctx.clearRect(0, 0, LOGICAL_W, LOGICAL_H);
    drawBackground();
    drawInactiveHazards();
    drawSunAndBeams();
    drawCatoptric();
    drawReceivers();
    drawHintAndOverlay();
  }

  function gameLoop(timestamp) {
    const dt = state.lastTime ? Math.min(100, timestamp - state.lastTime) : 0;
    state.lastTime = timestamp;
    update(dt);
    render();
    requestAnimationFrame(gameLoop);
  }

  updateHud();
  requestAnimationFrame(gameLoop);
})();
