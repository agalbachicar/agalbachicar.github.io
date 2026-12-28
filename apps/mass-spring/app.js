// Mass–spring–damper playground.
//
// Simulates x'' + 2ζωn x' + ωn² x = 0 with RK4 and plots x(t). Drag the mass
// to displace it; on release it oscillates freely. With no dependencies, it
// runs as a static page and can be embedded in a post with an iframe.
"use strict";

(function () {
  const X_MAX = 1.6;          // displacement clamp, in units
  const WINDOW = 8;           // seconds shown in the plot
  const DT = 1 / 480;         // physics step, seconds

  const canvas = document.getElementById("scene");
  const ctx = canvas.getContext("2d");
  const zetaIn = document.getElementById("zeta");
  const omegaIn = document.getElementById("omega");
  const zetaOut = document.getElementById("zeta-out");
  const omegaOut = document.getElementById("omega-out");
  const kickBtn = document.getElementById("kick");
  const pauseBtn = document.getElementById("pause");
  const readout = document.getElementById("readout");

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const state = {
    x: 1, v: 0, t: 0,
    zeta: +zetaIn.value, omega: +omegaIn.value,
    releaseT: 0, x0: 1,
    dragging: false,
    paused: reduceMotion,
    visible: true,
    history: [],              // [{t, x}]
  };

  // ---------------------------------------------------------------- theme --
  // Follow the embedding page's theme when it is on the same origin (as on
  // the blog), else ?theme=light|dark, else the OS preference.
  let colors = {};
  function readColors() {
    const cs = getComputedStyle(document.documentElement);
    for (const k of ["bg", "bg-elev", "fg", "fg-muted", "border", "accent", "accent-2"]) {
      colors[k] = cs.getPropertyValue("--" + k).trim();
    }
  }
  function parentRoot() {
    try {
      if (window.parent !== window && window.parent.document) return window.parent.document.documentElement;
    } catch (e) { /* cross-origin embed */ }
    return null;
  }
  function applyTheme() {
    const param = new URLSearchParams(location.search).get("theme");
    const root = parentRoot();
    let theme = root && root.dataset.theme;
    if (!theme) theme = param;
    if (theme !== "light" && theme !== "dark") {
      theme = window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
    }
    document.documentElement.dataset.theme = theme;
    readColors();
  }
  applyTheme();
  const root = parentRoot();
  if (root) new MutationObserver(applyTheme).observe(root, { attributes: true, attributeFilter: ["data-theme"] });

  // -------------------------------------------------------------- physics --
  function accel(x, v) {
    return -2 * state.zeta * state.omega * v - state.omega * state.omega * x;
  }
  function step(dt) {
    const { x, v } = state;
    const k1x = v, k1v = accel(x, v);
    const k2x = v + 0.5 * dt * k1v, k2v = accel(x + 0.5 * dt * k1x, v + 0.5 * dt * k1v);
    const k3x = v + 0.5 * dt * k2v, k3v = accel(x + 0.5 * dt * k2x, v + 0.5 * dt * k2v);
    const k4x = v + dt * k3v, k4v = accel(x + dt * k3x, v + dt * k3v);
    state.x += (dt / 6) * (k1x + 2 * k2x + 2 * k3x + k4x);
    state.v += (dt / 6) * (k1v + 2 * k2v + 2 * k3v + k4v);
  }
  function advance(elapsed) {
    let remaining = Math.min(elapsed, 0.1); // avoid a jump after a stall
    while (remaining > 1e-9) {
      const dt = Math.min(DT, remaining);
      if (!state.dragging) step(dt);
      state.t += dt;
      remaining -= dt;
    }
    state.history.push({ t: state.t, x: state.x });
    while (state.history.length && state.history[0].t < state.t - WINDOW) state.history.shift();
  }
  function release(x) {
    state.x = Math.max(-X_MAX, Math.min(X_MAX, x));
    state.v = 0;
    state.x0 = state.x;
    state.releaseT = state.t;
  }

  // ------------------------------------------------------------- readout --
  function updateReadout() {
    const { zeta, omega } = state;
    zetaOut.value = zeta.toFixed(2);
    omegaOut.value = omega.toFixed(1);
    let text;
    if (zeta === 0) {
      text = `undamped · oscillates forever at ωn = ${omega.toFixed(2)} rad/s`;
    } else if (Math.abs(zeta - 1) < 0.005) {
      text = `critically damped · settles (2 %) in ≈ ${(5.83 / omega).toFixed(2)} s`;
    } else if (zeta < 1) {
      const wd = omega * Math.sqrt(1 - zeta * zeta);
      const overshoot = Math.exp(-Math.PI * zeta / Math.sqrt(1 - zeta * zeta)) * 100;
      text = `underdamped · ωd = ${wd.toFixed(2)} rad/s · overshoot ${overshoot.toFixed(1)} % · settles (2 %) in ≈ ${(4 / (zeta * omega)).toFixed(2)} s`;
    } else {
      const slow = omega * (zeta - Math.sqrt(zeta * zeta - 1));
      text = `overdamped · slowest pole at −${slow.toFixed(2)} s⁻¹ · settles (2 %) in ≈ ${(4 / slow).toFixed(2)} s`;
    }
    readout.textContent = text;
  }

  // ------------------------------------------------------------- drawing --
  let W = 0, H = 0, dpr = 1;
  function resize() {
    dpr = window.devicePixelRatio || 1;
    const r = canvas.getBoundingClientRect();
    W = r.width; H = r.height;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  new ResizeObserver(resize).observe(canvas);
  resize();

  // Geometry shared by drawing and pointer handling.
  function sceneGeom() {
    const sceneH = Math.max(90, H * 0.38);
    const box = Math.min(56, sceneH * 0.5);
    const wallX = 24;
    const restX = W * 0.5;
    const scale = Math.min((W - wallX - box) / 2 - 16, W * 0.25) / X_MAX;
    return { sceneH, box, wallX, restX, scale, cy: sceneH / 2 + 4 };
  }

  function drawScene(g) {
    const { sceneH, box, wallX, restX, scale, cy } = g;
    const massX = restX + state.x * scale;

    // Wall
    ctx.fillStyle = colors["fg-muted"];
    ctx.fillRect(wallX - 6, cy - box, 6, box * 2);
    ctx.strokeStyle = colors["border"];
    ctx.lineWidth = 1;
    for (let y = cy - box; y < cy + box; y += 10) {
      ctx.beginPath(); ctx.moveTo(wallX - 6, y + 8); ctx.lineTo(wallX - 14, y); ctx.stroke();
    }

    // Rest position
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = colors["border"];
    ctx.beginPath(); ctx.moveTo(restX, cy - box); ctx.lineTo(restX, cy + box); ctx.stroke();
    ctx.setLineDash([]);

    // Spring (zigzag) from the wall to the mass
    const x0 = wallX, x1 = massX - box / 2;
    const coils = 12, amp = box * 0.22, lead = 10;
    ctx.strokeStyle = colors["fg"];
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x0, cy);
    ctx.lineTo(x0 + lead, cy);
    const span = x1 - x0 - 2 * lead;
    for (let i = 0; i < coils; i++) {
      ctx.lineTo(x0 + lead + span * (i + 0.5) / coils, cy + (i % 2 ? amp : -amp));
    }
    ctx.lineTo(x1 - lead, cy);
    ctx.lineTo(x1, cy);
    ctx.stroke();

    // Mass
    ctx.fillStyle = colors["accent"];
    ctx.beginPath();
    ctx.roundRect(massX - box / 2, cy - box / 2, box, box, 8);
    ctx.fill();
    ctx.fillStyle = colors["bg"];
    ctx.font = `600 ${Math.round(box * 0.32)}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("m", massX, cy + 1);

    // Ground
    ctx.strokeStyle = colors["border"];
    ctx.beginPath(); ctx.moveTo(wallX, cy + box / 2 + 2); ctx.lineTo(W - 8, cy + box / 2 + 2); ctx.stroke();

    // Hint
    ctx.fillStyle = colors["fg-muted"];
    ctx.font = "12px system-ui, sans-serif";
    ctx.textAlign = "right";
    ctx.textBaseline = "top";
    ctx.fillText(state.dragging ? "release to let go" : "drag the mass", W - 10, 8);
    return sceneH;
  }

  function drawPlot(top) {
    const left = 40, right = W - 12, bottom = H - 22;
    const ph = bottom - top;
    if (ph < 40) return;
    const y = (x) => top + ph / 2 - (x / X_MAX) * (ph / 2);
    const tx = (t) => right - ((state.t - t) / WINDOW) * (right - left);

    // Axes and grid
    ctx.strokeStyle = colors["border"];
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(left, top); ctx.lineTo(left, bottom); ctx.lineTo(right, bottom);
    ctx.stroke();
    ctx.setLineDash([2, 4]);
    for (const v of [-1, 0, 1]) {
      ctx.beginPath(); ctx.moveTo(left, y(v)); ctx.lineTo(right, y(v)); ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.fillStyle = colors["fg-muted"];
    ctx.font = "11px ui-monospace, Menlo, Consolas, monospace";
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (const v of [-1, 0, 1]) ctx.fillText(String(v), left - 6, y(v));
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText(`x(t), last ${WINDOW} s`, (left + right) / 2, bottom + 6);

    ctx.save();
    ctx.beginPath(); ctx.rect(left, top, right - left, ph); ctx.clip();

    // Decay envelope ±x0·e^(−ζωn t) since the last release
    if (!state.dragging && state.zeta > 0 && state.zeta < 1) {
      ctx.strokeStyle = colors["accent-2"];
      ctx.setLineDash([5, 5]);
      ctx.lineWidth = 1.5;
      for (const sign of [1, -1]) {
        ctx.beginPath();
        let started = false;
        for (let t = Math.max(state.releaseT, state.t - WINDOW); t <= state.t; t += 0.05) {
          const e = sign * Math.abs(state.x0) * Math.exp(-state.zeta * state.omega * (t - state.releaseT));
          if (!started) { ctx.moveTo(tx(t), y(e)); started = true; } else ctx.lineTo(tx(t), y(e));
        }
        ctx.stroke();
      }
      ctx.setLineDash([]);
    }

    // Trace
    ctx.strokeStyle = colors["accent"];
    ctx.lineWidth = 2;
    ctx.beginPath();
    state.history.forEach((p, i) => (i ? ctx.lineTo(tx(p.t), y(p.x)) : ctx.moveTo(tx(p.t), y(p.x))));
    ctx.stroke();
    ctx.restore();
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    const sceneH = drawScene(sceneGeom());
    drawPlot(sceneH + 16);
  }

  // ---------------------------------------------------------------- input --
  function pointerX(ev) {
    const r = canvas.getBoundingClientRect();
    return ev.clientX - r.left;
  }
  canvas.addEventListener("pointerdown", (ev) => {
    const g = sceneGeom();
    const massX = g.restX + state.x * g.scale;
    const r = canvas.getBoundingClientRect();
    const py = ev.clientY - r.top;
    if (Math.abs(pointerX(ev) - massX) > g.box * 0.75 || Math.abs(py - g.cy) > g.box) return;
    state.dragging = true;
    state.v = 0;
    canvas.classList.add("dragging");
    canvas.setPointerCapture(ev.pointerId);
  });
  canvas.addEventListener("pointermove", (ev) => {
    if (!state.dragging) return;
    const g = sceneGeom();
    state.x = Math.max(-X_MAX, Math.min(X_MAX, (pointerX(ev) - g.restX) / g.scale));
    state.v = 0;
    if (state.paused) draw();
  });
  const endDrag = () => {
    if (!state.dragging) return;
    state.dragging = false;
    canvas.classList.remove("dragging");
    release(state.x);
  };
  canvas.addEventListener("pointerup", endDrag);
  canvas.addEventListener("pointercancel", endDrag);

  zetaIn.addEventListener("input", () => { state.zeta = +zetaIn.value; updateReadout(); });
  omegaIn.addEventListener("input", () => { state.omega = +omegaIn.value; updateReadout(); });
  kickBtn.addEventListener("click", () => { release(1); if (state.paused) togglePause(); });
  function togglePause() {
    state.paused = !state.paused;
    pauseBtn.textContent = state.paused ? "Play" : "Pause";
    pauseBtn.setAttribute("aria-pressed", String(state.paused));
    last = performance.now();
  }
  pauseBtn.addEventListener("click", togglePause);
  if (state.paused) { pauseBtn.textContent = "Play"; pauseBtn.setAttribute("aria-pressed", "true"); }

  // Only animate while the embed is on screen.
  new IntersectionObserver((entries) => {
    state.visible = entries[0].isIntersecting;
    last = performance.now();
  }).observe(canvas);

  // ----------------------------------------------------------------- loop --
  let last = performance.now();
  function frame(now) {
    const elapsed = (now - last) / 1000;
    last = now;
    if (state.visible) {
      if (!state.paused) advance(elapsed);
      draw();
    }
    requestAnimationFrame(frame);
  }
  release(1);
  updateReadout();
  requestAnimationFrame(frame);
})();
