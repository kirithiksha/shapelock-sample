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
  const SUN_ORIGIN = { x: 105, y: 72 };

  // Interactive objects with position, shape, state, and reset values
  const rigs = [
    {
      id: "rig-1",
      position: { x: 300, y: 318 },
      shape: { type: "parabolic", width: 88, height: 18, hitRadius: 48 },
      angle: -0.58,
      state: "idle", // idle | selected | completed
      reset: { angle: -0.58, state: "idle" }
    },
    {
      id: "rig-2",
      position: { x: 470, y: 270 },
      shape: { type: "parabolic", width: 88, height: 18, hitRadius: 48 },
      angle: -0.35,
      state: "idle",
      reset: { angle: -0.35, state: "idle" }
    }
  ];

  const receivers = [
    {
      id: "rec-1",
      position: { x: 745, y: 175 },
      shape: { type: "circle", radius: 26 },
      charge: 0,
      state: "idle", // idle | selected | completed
      reset: { charge: 0, state: "idle" }
    },
    {
      id: "rec-2",
      position: { x: 790, y: 365 },
      shape: { type: "circle", radius: 26 },
      charge: 0,
      state: "idle",
      reset: { charge: 0, state: "idle" }
    }
  ];

  const pressureGauge = {
    id: "pressure-gauge",
    position: { x: 480, y: 472 },
    shape: { type: "bar", width: 300, height: 20 },
    value: 0.15,
    redline: 0.85,
    state: "idle", // idle | selected | completed
    reset: { value: 0.15, state: "idle" }
  };

  const INACTIVE_HAZARDS = [
    { x: 600, y: 430, label: "DORMANT VENT" },
    { x: 645, y: 105, label: "LOCKED SHUTTER" }
  ];

  const TILT_STEP = 0.06;
  const heldKeys = new Set();

  const state = {
    mode: "idle", // idle | playing | cleared | gameover
    selectedRigId: null,
    showHint: true,
    time: 0,
    lastTime: 0,
    beams: []
  };

  function mapPointerToCanvas(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (clientX - rect.left) * (LOGICAL_W / rect.width),
      y: (clientY - rect.top) * (LOGICAL_H / rect.height)
    };
  }

  function resetInteractiveObjects() {
    for (const rig of rigs) {
      rig.angle = rig.reset.angle;
      rig.state = rig.reset.state;
    }
    for (const rec of receivers) {
      rec.charge = rec.reset.charge;
      rec.state = rec.reset.state;
    }
    pressureGauge.value = pressureGauge.reset.value;
    pressureGauge.state = pressureGauge.reset.state;
    state.selectedRigId = rigs[0].id;
    rigs[0].state = "selected";
  }

  function startGame() {
    state.mode = "playing";
    state.dragging = false;
    state.showHint = true;
    state.beams = [];
    resetInteractiveObjects();
    startBtn.textContent = "Restart";
    updateHud();
  }

  function updateHud() {
    const completedCount = receivers.filter((r) => r.state === "completed").length;
    const pressurePct = Math.round(pressureGauge.value * 100);
    levelValue.textContent = "1";
    scoreValue.textContent = `${pressurePct}%`;
    matchValue.textContent = `${completedCount}/${receivers.length}`;
  }

  function selectRig(rigId) {
    state.selectedRigId = rigId;
    for (const r of rigs) {
      if (r.state !== "completed") {
        r.state = r.id === rigId ? "selected" : "idle";
      }
    }
  }

  function tiltSelectedRig(direction) {
    if (state.mode !== "playing") return;
    const activeRig = rigs.find((r) => r.id === state.selectedRigId);
    if (!activeRig || activeRig.state === "completed") return;
    activeRig.angle += direction * TILT_STEP;
  }

  function clearHeldInput() {
    heldKeys.clear();
  }

  canvas.addEventListener("pointerdown", (e) => {
    if (state.mode !== "playing") return;
    const pos = mapPointerToCanvas(e.clientX, e.clientY);

    for (const rig of rigs) {
      const dist = Math.hypot(pos.x - rig.position.x, pos.y - rig.position.y);
      if (dist <= rig.shape.hitRadius) {
        selectRig(rig.id);
        return;
      }
    }

    const activeRig = rigs.find((r) => r.id === state.selectedRigId);
    if (activeRig) {
      tiltSelectedRig(pos.x < activeRig.position.x ? -1 : 1);
    }
  });

  window.addEventListener("keydown", (e) => {
    if (state.mode !== "playing") return;
    if (["ArrowLeft", "ArrowRight", "KeyA", "KeyD", "Tab", "Digit1", "Digit2"].includes(e.code)) {
      e.preventDefault();
    }
    if (heldKeys.has(e.code)) return;
    heldKeys.add(e.code);

    if (e.code === "ArrowLeft" || e.code === "KeyA") {
      tiltSelectedRig(-1);
    } else if (e.code === "ArrowRight" || e.code === "KeyD") {
      tiltSelectedRig(1);
    } else if (e.code === "Digit1") {
      selectRig(rigs[0].id);
    } else if (e.code === "Digit2") {
      selectRig(rigs[1].id);
    } else if (e.code === "Tab") {
      const idx = rigs.findIndex((r) => r.id === state.selectedRigId);
      selectRig(rigs[(idx + 1) % rigs.length].id);
    }
  });

  window.addEventListener("keyup", (e) => {
    heldKeys.delete(e.code);
  });

  window.addEventListener("blur", clearHeldInput);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) clearHeldInput();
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

    state.beams = [];
    const hitReceivers = new Set();

    for (const rig of rigs) {
      const inDx = rig.position.x - SUN_ORIGIN.x;
      const inDy = rig.position.y - SUN_ORIGIN.y;
      const inLen = Math.hypot(inDx, inDy);
      const ux = inDx / inLen;
      const uy = inDy / inLen;

      const nx = Math.cos(rig.angle - Math.PI / 2);
      const ny = Math.sin(rig.angle - Math.PI / 2);
      const dot = ux * nx + uy * ny;
      const rx = ux - 2 * dot * nx;
      const ry = uy - 2 * dot * ny;

      let bestT = 850;
      let hitRec = null;
      for (const rec of receivers) {
        const t = rayCircleIntersect(
          rig.position.x,
          rig.position.y,
          rx,
          ry,
          rec.position.x,
          rec.position.y,
          rec.shape.radius
        );
        if (t !== null && t < bestT) {
          bestT = t;
          hitRec = rec;
        }
      }

      if (hitRec) {
        hitReceivers.add(hitRec.id);
      }

      state.beams.push({
        from: rig.position,
        to: { x: rig.position.x + rx * bestT, y: rig.position.y + ry * bestT },
        locked: Boolean(hitRec)
      });
    }

    for (const rec of receivers) {
      if (rec.state === "completed") continue;
      if (hitReceivers.has(rec.id)) {
        rec.state = "selected";
        rec.charge = Math.min(1, rec.charge + dt * 0.0007);
        if (rec.charge >= 1) {
          rec.state = "completed";
          state.showHint = false;
        }
      } else {
        rec.state = "idle";
        rec.charge = Math.max(0, rec.charge - dt * 0.00025);
      }
    }

    // Pressure gauge rises over time; critical redline triggers eruption
    pressureGauge.value = Math.min(1, pressureGauge.value + dt * 0.000035);
    pressureGauge.state =
      pressureGauge.value >= pressureGauge.redline ? "selected" : "idle";

    if (pressureGauge.value >= 1) {
      state.mode = "gameover";
    } else if (receivers.every((r) => r.state === "completed")) {
      pressureGauge.state = "completed";
      state.mode = "cleared";
    }

    updateHud();
  }

  function drawBackground() {
    const sky = ctx.createLinearGradient(0, 0, 0, LOGICAL_H);
    sky.addColorStop(0, "#142033");
    sky.addColorStop(0.58, "#1b2b3f");
    sky.addColorStop(1, "#162430");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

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

    ctx.fillStyle = "#1e2e3b";
    ctx.fillRect(0, 390, LOGICAL_W, 150);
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

    for (const rig of rigs) {
      ctx.strokeStyle = "rgba(253, 224, 71, 0.75)";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(SUN_ORIGIN.x, SUN_ORIGIN.y);
      ctx.lineTo(rig.position.x, rig.position.y);
      ctx.stroke();
    }

    for (const beam of state.beams) {
      ctx.strokeStyle = beam.locked ? "#fde047" : "rgba(253, 224, 71, 0.55)";
      ctx.lineWidth = beam.locked ? 7 : 4;
      ctx.beginPath();
      ctx.moveTo(beam.from.x, beam.from.y);
      ctx.lineTo(beam.to.x, beam.to.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawRigs() {
    for (const rig of rigs) {
      const { x, y } = rig.position;
      const { width, height } = rig.shape;

      // Vent base
      ctx.fillStyle = "#334155";
      ctx.fillRect(x - 22, 386, 44, 14);

      // Parabolic reflector with distinct idle / selected / completed states
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rig.angle);

      if (rig.state === "completed") {
        ctx.fillStyle = "#a7f3d0";
        ctx.strokeStyle = "#10b981";
      } else if (rig.state === "selected") {
        ctx.fillStyle = "#f8fafc";
        ctx.strokeStyle = "#38bdf8";
      } else {
        ctx.fillStyle = "#cbd5e1";
        ctx.strokeStyle = "#64748b";
      }

      ctx.lineWidth = rig.state === "selected" ? 3.5 : 2.5;
      ctx.beginPath();
      ctx.roundRect(-width / 2, -height / 2, width, height, 8);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawReceivers() {
    for (const rec of receivers) {
      const { x, y } = rec.position;
      const r = rec.shape.radius;
      ctx.save();

      if (rec.state === "completed") {
        ctx.fillStyle = "#10b981";
        ctx.strokeStyle = "#6ee7b7";
      } else if (rec.state === "selected") {
        ctx.fillStyle = "#1e3a5f";
        ctx.strokeStyle = "#fde047";
      } else {
        ctx.fillStyle = "#1e293b";
        ctx.strokeStyle = "#f59e0b";
      }

      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      if (rec.charge > 0) {
        ctx.strokeStyle = "#fde047";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(x, y, r + 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * rec.charge);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawPressureGauge() {
    const { x, y } = pressureGauge.position;
    const { width, height } = pressureGauge.shape;
    const left = x - width / 2;
    const top = y - height / 2;

    ctx.save();
    ctx.fillStyle = "#0f172a";
    ctx.strokeStyle =
      pressureGauge.state === "selected"
        ? "#ef4444"
        : pressureGauge.state === "completed"
          ? "#10b981"
          : "#475569";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(left, top, width, height, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle =
      pressureGauge.value >= pressureGauge.redline ? "#ef4444" : "#38bdf8";
    ctx.beginPath();
    ctx.roundRect(left + 2, top + 2, Math.max(0, (width - 4) * pressureGauge.value), height - 4, 6);
    ctx.fill();

    // Critical redline marker
    const redX = left + width * pressureGauge.redline;
    ctx.strokeStyle = "#f87171";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(redX, top - 4);
    ctx.lineTo(redX, top + height + 4);
    ctx.stroke();

    ctx.fillStyle = "#cbd5e1";
    ctx.font = "600 11px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("CENTRAL PRESSURE GAUGE", x, top - 8);
    ctx.restore();
  }

  function drawHintAndOverlay() {
    if (state.mode === "playing" && state.showHint) {
      ctx.save();
      ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(175, 196, 370, 36, 8);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#f8fafc";
      ctx.font = "600 13px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("Click a rig & drag to aim its beam onto a receiver", 360, 219);
      ctx.restore();
    }

    if (state.mode === "idle" || state.mode === "cleared" || state.mode === "gameover") {
      ctx.save();
      ctx.fillStyle = "rgba(9, 14, 28, 0.68)";
      ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
      ctx.textAlign = "center";
      ctx.fillStyle =
        state.mode === "cleared"
          ? "#34d399"
          : state.mode === "gameover"
            ? "#f87171"
            : "#f8fafc";
      ctx.font = "700 28px Segoe UI, sans-serif";
      ctx.fillText(
        state.mode === "cleared"
          ? "BASIN RECEIVERS CHARGED!"
          : state.mode === "gameover"
            ? "CRITICAL REDLINE EXCEEDED"
            : "GEYSER CATOPTRIC",
        LOGICAL_W / 2,
        LOGICAL_H / 2 - 12
      );
      ctx.fillStyle = "#cbd5e1";
      ctx.font = "15px Segoe UI, sans-serif";
      ctx.fillText(
        state.mode === "idle"
          ? "Press Start Game to operate the catoptric rigs"
          : "Press Restart or Retry to reset the opening arrangement",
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
    drawRigs();
    drawReceivers();
    drawPressureGauge();
    drawHintAndOverlay();
  }

  function gameLoop(timestamp) {
    const dt = state.lastTime ? Math.min(100, timestamp - state.lastTime) : 0;
    state.lastTime = timestamp;
    update(dt);
    render();
    requestAnimationFrame(gameLoop);
  }

  resetInteractiveObjects();
  updateHud();
  requestAnimationFrame(gameLoop);
})();
