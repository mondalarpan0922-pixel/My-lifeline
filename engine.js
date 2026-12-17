/*
 * ENMI — ASCII | Kinetic Typographic Portrait Engine
 * Pure Vanilla JS + HTML5 Canvas 2D · Zero dependencies · 100% client-side
 */
(() => {
  "use strict";

  const PALETTES = {
    classic: "  .,':;!+*ox%#8@",
    blocks: "  \u2591\u2592\u2593\u2588",
    katakana: "  .\uff65\uff70\uff72\uff73\uff76\uff77\uff78\uff79\uff7a\uff7b\uff7c\uff7d",
    binary: "   .01",
    minimal: "  .\u00b7:oO@",
  };

  const BG_RAMP = " .,:;+";
  const SCRAMBLE = "!<>-_\\/[]{}=+*^?#%@$&01";
  const FONT = "'Consolas', 'JetBrains Mono', 'SF Mono', Menlo, 'Courier New', monospace";
  const CHAR_ASPECT = 0.6;
  const CHAR_SIZE = 4.8;
  const REVEAL_SECONDS = 3.2;
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const canvas = document.getElementById("portrait");
  const ctx = canvas.getContext("2d");

  let settings = window.PORTRAIT_SETTINGS || {};
  let theme = localStorage.getItem("enmi-ascii-theme") || "dark";
  let image = null;
  let cells = [];
  let grid = [];
  let eyes = [];
  let cols = 0, rows = 0, cellW = 0, cellH = 0, offsetX = 0, offsetY = 0;
  let stage = { x: 0, y: 0, w: 0, h: 0 };
  let bg = { cols: 0, rows: 0, w: 0, h: 0, mask: null };
  let mouseRadius = 180;
  let grain = null;
  let startTime = performance.now();
  let lastFrameTime = performance.now();
  let debug = false;
  let antiGravity = false;
  let allSettled = true;
  let cursorMode = "repel"; // "repel" | "attract"
  let audioPulseEnabled = true;
  let pulseLevel = 0;
  let bassSmooth = 0;
  let dockMinimized = false;
  let pendingMorph = null;
  let sourceKind = "railway";
  let sourceLabel = "Railway Platform Portrait";
  let isCustomSong = false;
  let songLabel = "Default (0:35–2:36 loop)";
  let customAudioUrl = null;

  const DEFAULT_CONTROLS = {
    palette: "classic",
    colorMode: "photo",
    breathingIntensity: 1.0,
    hairMovement: 1.0,
    windIntensity: 1.0,
    density: 1.0,
    brightness: 1.05,
    glowIntensity: 0.45,
    photoBlend: 0.0,
    subjectFocus: true,
    eyeTracking: false,
    bgAnimation: true,
    autoCutout: false,
  };
  const controls = Object.assign({}, DEFAULT_CONTROLS);

  const PRESETS = {
    editorial: {
      palette: "classic",
      colorMode: "photo",
      breathingIntensity: 1.0,
      hairMovement: 1.0,
      windIntensity: 1.0,
      density: 1.0,
      brightness: 1.05,
      glowIntensity: 0.45,
      photoBlend: 0.0,
      subjectFocus: true,
      eyeTracking: false,
      bgAnimation: true,
    },
    breeze: {
      palette: "classic",
      colorMode: "amber",
      breathingIntensity: 1.25,
      hairMovement: 1.65,
      windIntensity: 1.75,
      density: 1.0,
      brightness: 1.08,
      glowIntensity: 0.85,
      photoBlend: 0.0,
      subjectFocus: true,
      eyeTracking: false,
      bgAnimation: true,
    },
    matrix: {
      palette: "katakana",
      colorMode: "phosphor",
      breathingIntensity: 0.9,
      hairMovement: 1.15,
      windIntensity: 1.2,
      density: 1.0,
      brightness: 1.12,
      glowIntensity: 1.0,
      photoBlend: 0.0,
      subjectFocus: true,
      eyeTracking: false,
      bgAnimation: true,
    },
    print: {
      palette: "minimal",
      colorMode: "mono",
      breathingIntensity: 0.65,
      hairMovement: 0.7,
      windIntensity: 0.6,
      density: 1.15,
      brightness: 1.05,
      glowIntensity: 0.15,
      photoBlend: 0.0,
      subjectFocus: true,
      eyeTracking: false,
      bgAnimation: false,
    },
  };

  const mouse = { x: 0, y: 0, sx: 0, sy: 0, active: false, presence: 0 };
  const gaze = { x: 0, y: 0 };
  const ripples = [];
  const dust = Array.from({ length: 85 }, () => ({
    x: Math.random(),
    y: Math.random(),
    s: 0.2 + Math.random() * 0.85,
    p: Math.random() * 6.283,
  }));

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const smooth = (a, b, x) => {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
  const easeOut = (x) => 1 - Math.pow(1 - clamp(x, 0, 1), 3);
  const hash = (a, b, c = 0) => {
    const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
    return s - Math.floor(s);
  };
  const pointInPoly = (x, y, poly) => {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, yi] = poly[i], [xj, yj] = poly[j];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  };

  // ---------- Built-in Procedural Studio Portrait ----------
  const SAMPLE_SETTINGS = {
    eyes: [
      { x: 0.415, y: 0.39, w: 0.08, h: 0.042 },
      { x: 0.585, y: 0.39, w: 0.08, h: 0.042 },
    ],
    face: { x: 0.5, y: 0.448, w: 0.175, h: 0.2 },
    wind: { x: 1, y: -0.2 },
    body: [[[0.1, 0.7], [0.9, 0.7], [0.98, 1.0], [0.02, 1.0]]],
    hand: [],
    fingers: [],
  };

  function createStudioSample() {
    const W = 640, H = 800;
    const c = document.createElement("canvas");
    c.width = W; c.height = H;
    const g = c.getContext("2d");

    g.fillStyle = "#ffffff";
    g.fillRect(0, 0, W, H);

    g.fillStyle = "#141518";
    g.beginPath();
    g.moveTo(W * 0.24, H * 0.52);
    g.bezierCurveTo(W * 0.16, H * 0.30, W * 0.25, H * 0.10, W * 0.50, H * 0.09);
    g.bezierCurveTo(W * 0.76, H * 0.09, W * 0.86, H * 0.31, W * 0.78, H * 0.56);
    g.bezierCurveTo(W * 0.74, H * 0.67, W * 0.65, H * 0.71, W * 0.50, H * 0.70);
    g.bezierCurveTo(W * 0.34, H * 0.70, W * 0.26, H * 0.64, W * 0.24, H * 0.52);
    g.closePath();
    g.fill();

    const hairGrad = g.createRadialGradient(W * 0.41, H * 0.20, 10, W * 0.45, H * 0.25, W * 0.32);
    hairGrad.addColorStop(0, "rgba(120, 122, 130, 0.55)");
    hairGrad.addColorStop(1, "rgba(18, 19, 22, 0)");
    g.fillStyle = hairGrad;
    g.fill();

    const coatGrad = g.createLinearGradient(W * 0.15, H * 0.68, W * 0.85, H * 0.98);
    coatGrad.addColorStop(0, "#2b2d33");
    coatGrad.addColorStop(0.5, "#18191d");
    coatGrad.addColorStop(1, "#0e0f12");
    g.fillStyle = coatGrad;
    g.beginPath();
    g.moveTo(W * 0.04, H * 1.0);
    g.lineTo(W * 0.12, H * 0.81);
    g.bezierCurveTo(W * 0.18, H * 0.73, W * 0.32, H * 0.70, W * 0.50, H * 0.70);
    g.bezierCurveTo(W * 0.68, H * 0.70, W * 0.82, H * 0.73, W * 0.88, H * 0.81);
    g.lineTo(W * 0.96, H * 1.0);
    g.closePath();
    g.fill();

    const neckGrad = g.createLinearGradient(W * 0.40, H * 0.57, W * 0.60, H * 0.72);
    neckGrad.addColorStop(0, "#76716c");
    neckGrad.addColorStop(0.35, "#b8b2ab");
    neckGrad.addColorStop(1, "#4e4a47");
    g.fillStyle = neckGrad;
    g.beginPath();
    g.moveTo(W * 0.415, H * 0.57);
    g.lineTo(W * 0.585, H * 0.57);
    g.lineTo(W * 0.605, H * 0.74);
    g.bezierCurveTo(W * 0.55, H * 0.78, W * 0.45, H * 0.78, W * 0.395, H * 0.74);
    g.closePath();
    g.fill();

    g.save();
    g.beginPath();
    g.moveTo(W * 0.50, H * 0.195);
    g.bezierCurveTo(W * 0.65, H * 0.195, W * 0.695, H * 0.31, W * 0.682, H * 0.44);
    g.bezierCurveTo(W * 0.67, H * 0.535, W * 0.585, H * 0.622, W * 0.50, H * 0.625);
    g.bezierCurveTo(W * 0.415, H * 0.622, W * 0.33, H * 0.535, W * 0.318, H * 0.44);
    g.bezierCurveTo(W * 0.305, H * 0.31, W * 0.35, H * 0.195, W * 0.50, H * 0.195);
    g.closePath();
    g.clip();

    const skinBase = g.createRadialGradient(W * 0.43, H * 0.35, 18, W * 0.52, H * 0.44, W * 0.28);
    skinBase.addColorStop(0, "#f2eee9");
    skinBase.addColorStop(0.45, "#cbc4bc");
    skinBase.addColorStop(0.85, "#8f8882");
    skinBase.addColorStop(1, "#5c5753");
    g.fillStyle = skinBase;
    g.fillRect(W * 0.25, H * 0.18, W * 0.5, H * 0.48);

    g.fillStyle = "#5b5553";
    g.beginPath();
    g.moveTo(W * 0.438, H * 0.545);
    g.quadraticCurveTo(W * 0.50, H * 0.532, W * 0.562, H * 0.545);
    g.quadraticCurveTo(W * 0.50, H * 0.565, W * 0.438, H * 0.545);
    g.fill();

    g.strokeStyle = "#19191d";
    g.lineCap = "round";
    g.lineWidth = 6.5;
    g.beginPath();
    g.moveTo(W * 0.358, H * 0.348);
    g.quadraticCurveTo(W * 0.415, H * 0.328, W * 0.464, H * 0.345);
    g.moveTo(W * 0.536, H * 0.345);
    g.quadraticCurveTo(W * 0.585, H * 0.328, W * 0.642, H * 0.348);
    g.stroke();

    const drawEye = (cx, cy) => {
      const ew = W * 0.042, eh = H * 0.018;
      g.save();
      g.beginPath();
      g.moveTo(cx - ew, cy);
      g.quadraticCurveTo(cx, cy - eh * 1.15, cx + ew, cy);
      g.quadraticCurveTo(cx, cy + eh * 1.05, cx - ew, cy);
      g.closePath();
      g.fillStyle = "#f4f4f4";
      g.fill();
      g.clip();
      const ir = eh * 0.95;
      g.fillStyle = "#1d2229";
      g.beginPath();
      g.arc(cx, cy, ir, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#050505";
      g.beginPath();
      g.arc(cx, cy, ir * 0.52, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#ffffff";
      g.beginPath();
      g.arc(cx - ir * 0.32, cy - ir * 0.32, ir * 0.24, 0, Math.PI * 2);
      g.fill();
      g.restore();
    };
    drawEye(W * 0.415, H * 0.39);
    drawEye(W * 0.585, H * 0.39);
    g.restore();

    g.strokeStyle = "#1b1c21";
    g.lineCap = "round";
    for (let i = 0; i < 28; i++) {
      const side = i % 3 === 0 ? -1 : 1;
      const sx = W * (side > 0 ? 0.72 + (i % 5) * 0.015 : 0.24 - (i % 4) * 0.01);
      const sy = H * (0.14 + (i / 28) * 0.48);
      const len = 24 + (i % 6) * 14;
      g.lineWidth = 1.2 + (i % 3) * 0.45;
      g.beginPath();
      g.moveTo(sx, sy);
      g.quadraticCurveTo(sx + side * len * 0.55, sy - 8 + (i % 5) * 4, sx + side * len, sy + 8 + (i % 4) * 8);
      g.stroke();
    }

    return c.toDataURL("image/png");
  }

  // ---------- Build ASCII Grid ----------
  function build() {
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const vv = window.visualViewport;
    const W = Math.max(1, Math.round(vv ? vv.width : window.innerWidth));
    const H = Math.max(1, Math.round(vv ? vv.height : window.innerHeight));
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    canvas.style.width = W + "px";
    canvas.style.height = H + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    stage = { x: 0, y: 0, w: W, h: H };
    if (!image) return;

    const imgAspect = image.width / image.height;
    const compact = W <= 640 || H <= 560;
    const safeTop = compact ? Math.min(50, H * 0.1) : Math.min(56, H * 0.065);
    const safeBottom = compact ? Math.min(68, H * 0.14) : Math.min(78, H * 0.09);
    const safeSide = W <= 480 ? 8 : Math.min(24, W * 0.025);
    const availW = Math.max(180, stage.w - safeSide * 2);
    const availH = Math.max(180, stage.h - safeTop - safeBottom);
    const portraitH = Math.min(availH * 0.98, availW / imgAspect);
    const baseCharSize = portraitH < 480
      ? clamp(portraitH / 108, 2.8, CHAR_SIZE)
      : portraitH > 960
        ? clamp(portraitH / 205, CHAR_SIZE, 6.2)
        : CHAR_SIZE;
    const effectiveCharSize = baseCharSize / controls.density;
    const maxRows = Math.round(260 * Math.max(1, controls.density));
    rows = clamp(Math.round(portraitH / effectiveCharSize), 52, maxRows);
    cols = Math.round((rows * imgAspect) / CHAR_ASPECT);
    cellH = portraitH / rows;
    cellW = cellH * CHAR_ASPECT;
    offsetX = stage.x + (stage.w - cols * cellW) / 2;
    offsetY = stage.y + safeTop + (availH - rows * cellH) / 2;
    mouseRadius = clamp(Math.min(stage.w, stage.h) * 0.18, 85, 220);

    let src = image, sw = image.width, sh = image.height;
    while (sw * 0.5 > cols * 1.4 && sh * 0.5 > rows * 1.4) {
      const nw = Math.max(cols, Math.round(sw * 0.5));
      const nh = Math.max(rows, Math.round(sh * 0.5));
      const tmp = document.createElement("canvas");
      tmp.width = nw;
      tmp.height = nh;
      const tctx = tmp.getContext("2d");
      tctx.imageSmoothingEnabled = true;
      tctx.imageSmoothingQuality = "high";
      tctx.drawImage(src, 0, 0, nw, nh);
      src = tmp;
      sw = nw;
      sh = nh;
    }

    const off = document.createElement("canvas");
    off.width = cols;
    off.height = rows;
    const octx = off.getContext("2d", { willReadFrequently: true });
    octx.imageSmoothingEnabled = true;
    octx.imageSmoothingQuality = "high";
    octx.drawImage(src, 0, 0, cols, rows);
    const px = octx.getImageData(0, 0, cols, rows).data;

    const lumAt = (c, r) => {
      const j = (clamp(r, 0, rows - 1) * cols + clamp(c, 0, cols - 1)) * 4;
      return (0.299 * px[j] + 0.587 * px[j + 1] + 0.114 * px[j + 2]) / 255;
    };
    const localMean = (c, r) => {
      let sum = 0, wsum = 0;
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -3; dx <= 3; dx++) {
          const w = 1 / (1 + dx * dx * 0.36 + dy * dy);
          sum += lumAt(c + dx, r + dy) * w;
          wsum += w;
        }
      }
      return sum / wsum;
    };

    const bgMask = new Uint8Array(cols * rows);
    if (controls.autoCutout) {
      const isBackdrop = (c, r) => {
        const j = (r * cols + c) * 4;
        if (px[j + 3] < 200) return true;
        const sat = Math.max(px[j], px[j + 1], px[j + 2]) - Math.min(px[j], px[j + 1], px[j + 2]);
        return lumAt(c, r) > 0.78 && sat < 34;
      };
      const stack = [];
      for (let c = 0; c < cols; c++) stack.push(c, 0, c, rows - 1);
      for (let r = 0; r < rows; r++) stack.push(0, r, cols - 1, r);
      while (stack.length) {
        const r = stack.pop(), c = stack.pop();
        if (c < 0 || r < 0 || c >= cols || r >= rows || bgMask[r * cols + c] || !isBackdrop(c, r)) continue;
        bgMask[r * cols + c] = 1;
        stack.push(c + 1, r, c - 1, r, c, r + 1, c, r - 1);
      }
    }
    const bgAt = (c, r) => (c < 0 || r < 0 || c >= cols || r >= rows ? r < rows : bgMask[r * cols + c]);

    const face = settings.face || { x: 0.5, y: 0.38, w: 0.16, h: 0.2 };
    const fcx = face.x * cols, fcy = face.y * rows;
    const scx = face.x * cols, scy = (face.y + 0.08) * rows;
    const srx = cols * 0.37, sry = rows * 0.42;
    const morphSource = pendingMorph;
    pendingMorph = null;
    const isMorphing = !!(morphSource && morphSource.length);
    cells = [];
    grid = Array.from({ length: rows }, () => new Array(cols).fill(null));

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i = (r * cols + c) * 4;
        if (controls.autoCutout) {
          if (bgAt(c, r) || bgAt(c - 1, r) || bgAt(c + 1, r) || bgAt(c, r - 1) || bgAt(c, r + 1)) continue;
        }
        const R = px[i], G = px[i + 1], B = px[i + 2];
        const base = lumAt(c, r);
        const detail = base - localMean(c, r);
        const fd = Math.hypot((c - fcx) / (face.w * cols), (r - fcy) / (face.h * rows));
        const pd = Math.hypot((c - scx) / srx, (r - scy) / sry);
        const focus = 1 - smooth(0.52, 1.08, pd);
        const faceCore = 1 - smooth(0.65, 1.65, fd);
        const onBody = (settings.body || []).some((poly) => pointInPoly(c / cols, r / rows, poly));
        const inSubject = fd < 2.6 || onBody;
        const detailBoost = 0.28 + 0.56 * (1 - smooth(0.8, 2.2, fd));
        const lum = clamp(base + detail * detailBoost, 0, 1);
        const sat = (Math.max(R, G, B) - Math.min(R, G, B)) / 255;

        const targetX = offsetX + c * cellW;
        const targetY = offsetY + r * cellH;
        let startX = targetX, startY = targetY, startVx = 0, startVy = 0, startAngle = 0;
        if (isMorphing) {
          const mIdx = Math.floor(hash(c, r, 29) * morphSource.length);
          const mCell = morphSource[mIdx];
          startX = mCell.px;
          startY = mCell.py;
          startVx = (hash(c, r, 31) - 0.5) * 140;
          startVy = (hash(c, r, 37) - 0.5) * 140;
          startAngle = (hash(c, r, 41) - 0.5) * 0.9;
        }

        const cell = {
          c, r, R, G, B, lum, fd, focus, faceCore, base, sat, inSubject,
          px: startX,
          py: startY,
          vx: startVx,
          vy: startVy,
          angle: startAngle,
          va: (hash(c, r, 11) - 0.5) * 1.6,
          rise: 12 + hash(c, r, 13) * 26,
          swayF: 0.65 + hash(c, r, 17) * 0.9,
          swayA: 10 + hash(c, r, 19) * 18,
          settled: !isMorphing,
        };
        const hairZone = fd > 1.0 && fd < 2.9 && base < 0.22 && !onBody;
        cell.hair = hairZone ? clamp((fd - 1) * 1.2, 0, 1) * smooth(fcy - face.h * rows * 1.1, rows * 0.75, r) : 0;
        cell.body = r / rows;
        cell.delay = isMorphing
          ? 0.02 + hash(c, r) * 0.18
          : 0.4 + clamp(fd / 3.2, 0, 1) * (REVEAL_SECONDS - 1.2) + hash(c, r) * 0.6;
        cell.seed = hash(r, c, 7);

        if (cell.hair) {
          const strand = Math.floor((c + Math.sin(r * 0.08) * 2.5) / 1.5);
          cell.sPhase = hash(strand, 1) * 6.283;
          cell.sSpeed = 0.6 + hash(strand, 2) * 0.8;
          cell.strand = strand;
          cell.windSide = smooth(face.x - 0.08, face.x + 0.3, c / cols);
        }
        cells.push(cell);
        grid[r][c] = cell;
      }
    }

    bg.h = cellH * 2;
    bg.w = bg.h * CHAR_ASPECT;
    bg.cols = Math.ceil(stage.w / bg.w);
    bg.rows = Math.ceil(stage.h / bg.h);
    bg.mask = new Float32Array(bg.cols * bg.rows);
    const bscx = offsetX + scx * cellW;
    const bscy = offsetY + scy * cellH;
    const bsrx = srx * cellW;
    const bsry = sry * cellH;
    for (let r = 0; r < bg.rows; r++) {
      for (let c = 0; c < bg.cols; c++) {
        const px = stage.x + (c + 0.5) * bg.w;
        const py = stage.y + (r + 0.5) * bg.h;
        const bpd = Math.hypot((px - bscx) / bsrx, (py - bscy) / bsry);
        bg.mask[r * bg.cols + c] = smooth(0.68, 1.38, bpd);
      }
    }

    const sorted = cells.map((k) => k.lum).sort((a, b) => a - b);
    const lo = sorted[Math.floor(sorted.length * 0.01)] || 0;
    const hi = sorted[Math.floor(sorted.length * 0.99)] || 1;
    for (const k of cells) k.lum = clamp((k.lum - lo) / (hi - lo || 1), 0, 1);

    const FEATHER = Math.round((controls.autoCutout ? 58 : 54) / cellH);
    const dist = new Float32Array(cols * rows).fill(FEATHER);
    const queue = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c;
        if (bgMask[i]) {
          dist[i] = 0;
          queue.push(i);
        } else {
          const edge = Math.min(c + 1, cols - c, r + 1, rows - r);
          if (edge < FEATHER) {
            dist[i] = edge;
            queue.push(i);
          }
        }
      }
    }
    for (let q = 0; q < queue.length; q++) {
      const i = queue[q], c = i % cols, r = (i / cols) | 0, d = dist[i] + 1;
      if (d >= FEATHER) continue;
      for (const j of [c > 0 ? i - 1 : -1, c < cols - 1 ? i + 1 : -1, r > 0 ? i - cols : -1, r < rows - 1 ? i + cols : -1]) {
        if (j >= 0 && dist[j] > d) {
          dist[j] = d;
          queue.push(j);
        }
      }
    }
    for (const k of cells) {
      const f = smooth(0, FEATHER, dist[k.r * cols + k.c]);
      k.fade = f;
      if (k.hair) {
        const loose = f < 0.9;
        const active = hash(k.strand, 4) > 0.72 || (loose && hash(k.strand, 5) > 0.4);
        k.sAmp = active ? (0.6 + hash(k.strand, 3) * 0.85) * (0.3 + 0.7 * k.windSide) : 0.08;
      }
    }

    if (controls.autoCutout) addFlyaways();
    allSettled = !antiGravity && !isMorphing;
    applyTheme();
    buildEyes();
    updateTelemetry();
  }

  function addFlyaways() {
    const SUB = 4, w = cols * SUB, h = rows * SUB;
    const hi = document.createElement("canvas");
    hi.width = w;
    hi.height = h;
    const hctx = hi.getContext("2d", { willReadFrequently: true });
    hctx.drawImage(image, 0, 0, w, h);
    const d = hctx.getImageData(0, 0, w, h).data;
    const dark = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) {
      const j = i * 4;
      if (d[j + 3] < 128) continue;
      if ((0.299 * d[j] + 0.587 * d[j + 1] + 0.114 * d[j + 2]) / 255 < 0.78) dark[i] = 1;
    }
    const face = settings.face || { x: 0.5 };
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (grid[r][c]) continue;
        let touching = false;
        for (let y = r - 1; y <= r + 1 && !touching; y++) {
          for (let x = c - 1; x <= c + 1; x++) {
            if (grid[y]?.[x]) { touching = true; break; }
          }
        }
        if (touching) continue;
        let n = 0, R = 0, G = 0, B = 0;
        for (let y = r * SUB; y < (r + 1) * SUB; y++) {
          for (let x = c * SUB; x < (c + 1) * SUB; x++) {
            const i = y * w + x;
            if (dark[i]) { n++; R += d[i * 4]; G += d[i * 4 + 1]; B += d[i * 4 + 2]; }
          }
        }
        const cover = n / (SUB * SUB);
        if (cover < 0.06 || cover > 0.55) continue;
        let m = 0, sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0;
        for (let y = (r - 1) * SUB; y < (r + 2) * SUB; y++) {
          for (let x = (c - 1) * SUB; x < (c + 2) * SUB; x++) {
            if (x < 0 || y < 0 || x >= w || y >= h || !dark[y * w + x]) continue;
            const X = x * CHAR_ASPECT, Y = y;
            m++; sx += X; sy += Y; sxx += X * X; syy += Y * Y; sxy += X * Y;
          }
        }
        const mx = sx / m, my = sy / m;
        const cxx = sxx / m - mx * mx, cyy = syy / m - my * my, cxy = sxy / m - mx * my;
        const angle = 0.5 * Math.atan2(2 * cxy, cxx - cyy);
        const spread = Math.sqrt((cxx - cyy) ** 2 + 4 * cxy * cxy) / (cxx + cyy + 1e-6);
        let ch = "~";
        if (spread > 0.35) {
          const a = ((angle % Math.PI) + Math.PI) % Math.PI;
          ch = a < Math.PI / 8 || a > (7 * Math.PI) / 8 ? "-" : a < (3 * Math.PI) / 8 ? "\\" : a < (5 * Math.PI) / 8 ? "|" : "/";
        }
        const strand = Math.floor((c + Math.sin(r * 0.08) * 2.5) / 1.5);
        cells.push({
          c, r, R: R / n, G: G / n, B: B / n, lum: 0.3, wisp: ch,
          fade: clamp(cover * 2.2, 0.25, 0.85),
          hair: 1, strand, body: r / rows,
          sPhase: hash(strand, 1) * 6.283, sSpeed: 0.6 + hash(strand, 2) * 0.8,
          sAmp: (0.7 + hash(strand, 3) * 0.8) * (0.4 + 0.6 * smooth(face.x - 0.05, face.x + 0.3, c / cols)),
          delay: 0.4 + (REVEAL_SECONDS - 1.2) + hash(c, r) * 0.6, seed: hash(r, c, 7),
        });
      }
    }
  }

  function applyTheme() {
    document.body.dataset.theme = theme;
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) themeMeta.setAttribute("content", theme === "dark" ? "#000000" : "#f2f2f2");

    const ramp = PALETTES[controls.palette] || PALETTES.classic;
    const bright = controls.brightness;
    const mode = controls.colorMode;

    for (const cell of cells) {
      const { lum, R, G, B } = cell;
      const bgAtten = controls.subjectFocus && cell.focus !== undefined ? cell.focus : 1;
      const faceLift = cell.faceCore || 0;
      const baseBright = clamp(lum * bright, 0, 1);
      const railTame = theme === "dark" && controls.subjectFocus
        ? (1 - faceLift) * (1 - smooth(0.45, 0.56, cell.body || 0)) * smooth(0.66, 0.90, cell.base ?? lum) * (1 - smooth(0.06, 0.18, cell.sat ?? 1))
        : 0;
      const mappedLum = theme === "dark"
        ? clamp((Math.pow(baseBright, 1 - 0.24 * faceLift) + 0.08 * faceLift * smooth(0.12, 0.72, baseBright)) * bgAtten * (1 - 0.34 * railTame), 0, 1)
        : clamp(baseBright + (1 - baseBright) * (1 - bgAtten) * 0.62, 0, 1);
      const n = clamp(((theme === "dark" ? mappedLum : 1 - mappedLum) - 0.02) / 0.96, 0, 1);
      const ink = clamp((0.12 + 0.88 * Math.pow(n, theme === "dark" ? 0.76 : 0.72)) * (theme === "paper" ? 1 + 0.12 * faceLift : 1), 0, 1);
      cell.ink = ink;
      cell.renderAlpha = cell.fade * bgAtten;
      cell.ch = cell.wisp || ramp[clamp(Math.round(ink * (ramp.length - 1)), 0, ramp.length - 1)];

      const grey = (R + G + B) / 3;
      const sat = theme === "dark" ? 1.26 : 1.32;
      let r = grey + (R - grey) * sat;
      let g = grey + (G - grey) * sat;
      let b = grey + (B - grey) * sat;
      if (mode === "amber") { r = 255; g = 188; b = 95; }
      else if (mode === "phosphor") { r = 90; g = 255; b = 155; }
      else if (mode === "mono") { r = g = b = theme === "dark" ? 245 : 20; }

      const m = Math.max(r, g, b, 1);
      const value = theme === "dark"
        ? clamp((48 + Math.pow(ink, 0.78) * 207) * (0.70 + 0.30 * bright) * bgAtten, 0, 255)
        : clamp((168 - Math.pow(ink, 0.66) * 156) / Math.max(0.7, bright * 0.8 + 0.2), 0, 255);
      r = clamp((r / m) * value, 0, 255) | 0;
      g = clamp((g / m) * value, 0, 255) | 0;
      b = clamp((b / m) * value, 0, 255) | 0;
      cell.color = `rgb(${r},${g},${b})`;
    }

    if (!grain) {
      const gCanvas = document.createElement("canvas");
      gCanvas.width = gCanvas.height = 160;
      const g = gCanvas.getContext("2d");
      const img = g.createImageData(160, 160);
      for (let i = 0; i < img.data.length; i += 4) {
        const v = Math.random() * 255;
        img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
        img.data[i + 3] = 255;
      }
      g.putImageData(img, 0, 0);
      grain = ctx.createPattern(gCanvas, "repeat");
    }
    updateStatusUI();
  }

  function buildEyes() {
    eyes = (settings.eyes || []).map((e) => {
      const cx = e.x * cols, cy = e.y * rows, rx = (e.w * cols) / 2, ry = Math.max((e.h * rows) / 2, 1.5);
      const list = [];
      for (let r = Math.floor(cy - ry); r <= Math.ceil(cy + ry); r++) {
        for (let c = Math.floor(cx - rx); c <= Math.ceil(cx + rx); c++) {
          const cell = grid[r] && grid[r][c];
          if (!cell) continue;
          const u = (c - cx) / rx, v = (r - cy) / ry;
          if (u * u + v * v <= 1) {
            cell.eye = { u, v };
            list.push(cell);
          }
        }
      }
      const lid = grid[Math.round(cy - ry - 1.5)]?.[Math.round(cx)] || list[0];
      for (const cell of list) cell.eye.lid = lid;
      return { cells: list, cx, cy, rx, ry };
    });
  }

  function blinkAmount(t) {
    const period = 4.2;
    const n = Math.floor(t / period);
    const local = t - n * period - hash(n, 3) * 1.5;
    const one = (x) => (x > 0 && x < 0.22 ? Math.sin((x / 0.22) * Math.PI) : 0);
    return Math.max(one(local), hash(n, 9) > 0.7 ? one(local - 0.3) : 0);
  }

  // ---------- Frame Loop ----------
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = clamp((now - lastFrameTime) / 1000, 0.001, 0.04);
    lastFrameTime = now;
    const W = stage.w || window.innerWidth, H = stage.h || window.innerHeight;
    const t = (now - startTime) / 1000;
    const motion = calib && !calib.done ? 0 : reduceMotion ? 0.2 : 1;
    const dark = theme === "dark";
    const S = stage;

    ctx.fillStyle = dark ? "#000000" : "#f2f2f2";
    ctx.fillRect(0, 0, W, H);
    if (!cells.length) return;

    const pulseTarget = audioPulseEnabled && isAudioPlaying() ? 1 : 0;
    pulseLevel += (pulseTarget - pulseLevel) * 0.08;
    const beat = pulseLevel > 0.01 ? computeAudioBeat(t) : 0;

    mouse.sx += (mouse.x - mouse.sx) * 0.14;
    mouse.sy += (mouse.y - mouse.sy) * 0.14;
    mouse.presence += ((mouse.active ? 1 : 0) - mouse.presence) * 0.06;

    drawBackdrop(t, motion, dark);

    const face = settings.face || { x: 0.5, y: 0.38 };
    const eyeY = eyes.length ? eyes[0].cy / rows : face.y;
    const intro = easeOut(t / (REVEAL_SECONDS + 1.5));
    const fx = offsetX + face.x * cols * cellW;
    const fy = offsetY + (eyeY + (face.y - eyeY) * intro) * rows * cellH;
    const zoom = (1 + (1 - intro) * 0.82 * motion) *
      (1 + motion * 0.045 * smooth(REVEAL_SECONDS, REVEAL_SECONDS + 5, t) * (0.5 - 0.5 * Math.cos(t * 0.14))) *
      (1 + pulseLevel * beat * 0.016);
    const driftX = antiGravity ? 0 : Math.sin(t * 0.21) * 7 * motion;
    const driftY = antiGravity ? 0 : Math.cos(t * 0.17) * 4 * motion;
    const breathe = Math.sin(t * 1.25) * motion * controls.breathingIntensity;

    ctx.save();
    ctx.translate(fx + driftX, fy + driftY);
    ctx.scale(zoom, zoom);
    ctx.translate(-fx, -fy);

    const toWorld = (sx, sy) => [(sx - fx - driftX) / zoom + fx, (sy - fy - driftY) / zoom + fy];
    const [mx, my] = toWorld(mouse.sx, mouse.sy);
    const R = mouseRadius / zoom, pres = mouse.presence;

    if (pres > 0.01) {
      const spot = ctx.createRadialGradient(mx, my, 0, mx, my, R * 1.3);
      spot.addColorStop(0, dark ? `rgba(255,255,255,${0.12 * pres})` : `rgba(255,255,255,${0.48 * pres})`);
      spot.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = spot;
      ctx.fillRect(mx - R * 1.3, my - R * 1.3, R * 2.6, R * 2.6);
    }

    const eyeMidX = offsetX + (eyes.length ? eyes.reduce((s, e) => s + e.cx, 0) / eyes.length : 0) * cellW;
    const eyeMidY = offsetY + (eyes.length ? eyes[0].cy : 0) * cellH;
    const wanderX = Math.sin(t * 0.4) * 0.4, wanderY = Math.sin(t * 0.3) * 0.2;
    const targetX = controls.eyeTracking ? wanderX + (clamp((mx - eyeMidX) / 300, -1, 1) - wanderX) * pres : 0;
    const targetY = controls.eyeTracking ? wanderY + (clamp((my - eyeMidY) / 300, -1, 1) - wanderY) * pres : 0;
    gaze.x += (targetX - gaze.x) * 0.08;
    gaze.y += (targetY - gaze.y) * 0.08;
    const blink = controls.eyeTracking ? blinkAmount(t) : 0;
    const wind = settings.wind || { x: 1, y: 0 };
    const chestX = offsetX + cols * cellW * 0.5;

    for (let i = ripples.length - 1; i >= 0; i--) {
      if (t - ripples[i].t > 2.5) ripples.splice(i, 1);
    }
    const rippleWorld = ripples.map((rp) => {
      const [x, y] = toWorld(rp.x, rp.y);
      return { x, y, age: t - rp.t };
    });

    if (controls.photoBlend > 0.01 && !controls.autoCutout && image) {
      const revealAlpha = smooth(0.3, REVEAL_SECONDS, t);
      if (revealAlpha > 0.01) {
        ctx.save();
        ctx.globalAlpha = controls.photoBlend * revealAlpha * (dark ? 0.95 : 0.78);
        if (controls.colorMode === "mono") ctx.filter = "grayscale(100%) contrast(1.15)";
        ctx.drawImage(image, offsetX, offsetY, cols * cellW, rows * cellH);
        if (controls.subjectFocus) {
          const sx = offsetX + face.x * cols * cellW;
          const sy = offsetY + (face.y + 0.14) * rows * cellH;
          const sr = Math.max(cols * cellW, rows * cellH) * 0.62;
          const mask = ctx.createRadialGradient(sx, sy, sr * 0.32, sx, sy, sr);
          mask.addColorStop(0, "rgba(0,0,0,0)");
          mask.addColorStop(1, dark ? "rgba(5,5,5,0.68)" : "rgba(242,242,242,0.55)");
          ctx.fillStyle = mask;
          ctx.fillRect(offsetX, offsetY, cols * cellW, rows * cellH);
        }
        ctx.restore();
      }
    }

    ctx.font = `600 ${cellH * 1.04}px ${FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const halfW = cellW * 0.5;
    const halfH = cellH * 0.5;
    let lastStyle = "";
    const glowing = [];
    const runPhysics = antiGravity || !allSettled;
    let stillMoving = false;
    const springDamp = Math.exp(-6.4 * dt);
    const angleDamp = Math.exp(-7.5 * dt);
    const agR = R * 1.35;
    const agR2 = agR * agR;

    for (const cell of cells) {
      const p = (t - cell.delay) / 0.7;
      if (p <= 0) continue;
      let ch = cell.ch, color = cell.color, alpha = cell.renderAlpha ?? cell.fade;
      if (p < 1) {
        alpha *= p;
        ch = SCRAMBLE[(Math.floor(t * 30 + cell.seed * 100)) % SCRAMBLE.length];
      }

      let tx = offsetX + cell.c * cellW;
      let ty = offsetY + cell.r * cellH;
      let glow = 0;

      const lower = smooth(0.45, 1, cell.body);
      ty -= breathe * 2.8 * lower;
      tx += (tx - chestX) * 0.005 * breathe * lower + Math.sin(t * 0.55) * 1.4 * lower * motion * controls.breathingIntensity;

      if (cell.hair) {
        const w = cell.hair * motion * cell.sAmp * controls.hairMovement;
        const sp = cell.sSpeed, ph = cell.sPhase;
        const gust = Math.pow(0.5 + 0.5 * Math.sin(t * sp + ph - cell.r * 0.09), 2);
        const flutter = Math.sin(t * sp * 3.1 + cell.r * 0.35 + ph * 2) * 0.25;
        tx += (wind.x * controls.windIntensity * gust * 2.2 + flutter) * w * cellW;
        ty += (wind.y * controls.windIntensity * gust * 2.2) * w * cellH * 0.6;
      }

      if (cell.eye && p >= 1 && controls.eyeTracking) {
        const src = grid[cell.r - Math.round(gaze.y)]?.[cell.c - Math.round(gaze.x * 2)];
        if (src && src.eye && Math.abs(cell.eye.u) < 0.85) { ch = src.ch; color = src.color; }
        const lidLine = -1 + 2.2 * blink;
        if (cell.eye.v < lidLine - 0.35 && cell.eye.lid) {
          ch = cell.eye.lid.ch;
          color = cell.eye.lid.color;
        } else if (cell.eye.v < lidLine + 0.35 && blink > 0.05) {
          ch = "-";
          color = dark ? "#2a2a2a" : "#111";
        }
      }

      let x = tx, y = ty;

      if (antiGravity) {
        cell.settled = false;
        stillMoving = true;
        cell.vy += (-cell.rise - cell.vy) * 1.4 * dt;
        const swayVx = Math.sin(t * cell.swayF + cell.seed * 6.283) * cell.swayA;
        cell.vx += (swayVx - cell.vx) * 1.15 * dt;

        if (pres > 0.01) {
          const dx = cell.px - mx, dy = cell.py - my, d2 = dx * dx + dy * dy;
          if (d2 < agR2) {
            const d = Math.sqrt(d2) || 1;
            const f = (1 - d / agR) * pres;
            if (cursorMode === "repel") {
              cell.vx += ((dx / d) * 420 + (-dy / d) * 190) * f * dt;
              cell.vy += ((dy / d) * 420 + (dx / d) * 190) * f * dt;
            } else {
              cell.vx += ((-dx / d) * 260 + (-dy / d) * 340) * f * dt;
              cell.vy += ((-dy / d) * 260 + (dx / d) * 340) * f * dt;
            }
            glow = Math.max(glow, f * 0.55);
          }
        }

        for (const rp of rippleWorld) {
          const radius = rp.age * 420;
          const rdx = cell.px - rp.x, rdy = cell.py - rp.y, rd = Math.hypot(rdx, rdy);
          const band = 1 - Math.abs(rd - radius) / 55;
          if (band > 0) {
            const k = band * band * (1 - rp.age / 2.5);
            cell.vx += (rdx / (rd || 1)) * k * 420 * dt;
            cell.vy += (rdy / (rd || 1)) * k * 420 * dt;
            glow = Math.max(glow, k);
          }
        }

        cell.px += cell.vx * dt;
        cell.py += cell.vy * dt;
        cell.angle += cell.va * dt;

        if (cell.px < 4) { cell.px = 4; cell.vx = Math.abs(cell.vx) * 0.72 + 8; }
        else if (cell.px > W - 8) { cell.px = W - 8; cell.vx = -Math.abs(cell.vx) * 0.72 - 8; }
        if (cell.py < -14) cell.py = H + 10;
        else if (cell.py > H + 14) cell.py = -10;

        alpha = Math.min(1, Math.max(alpha, 0.25) * (0.72 + 0.28 * Math.sin(t * 2.4 + cell.seed * 12)));
        x = cell.px;
        y = cell.py;
      } else {
        if (runPhysics && !cell.settled) {
          const sdx = tx - cell.px, sdy = ty - cell.py;
          cell.vx = (cell.vx + sdx * 28 * dt) * springDamp;
          cell.vy = (cell.vy + sdy * 28 * dt) * springDamp;
          cell.px += cell.vx * dt;
          cell.py += cell.vy * dt;
          cell.angle *= angleDamp;
          if (Math.abs(sdx) < 0.2 && Math.abs(sdy) < 0.2 && Math.abs(cell.vx) < 1 && Math.abs(cell.vy) < 1 && Math.abs(cell.angle) < 0.01) {
            cell.px = tx; cell.py = ty; cell.vx = 0; cell.vy = 0; cell.angle = 0; cell.settled = true;
          } else {
            stillMoving = true;
          }
          x = cell.px;
          y = cell.py;
        }

        if (pres > 0.01) {
          const dx = x - mx, dy = y - my, d2 = dx * dx + dy * dy;
          if (d2 < R * R) {
            const d = Math.sqrt(d2) || 1;
            const f = Math.pow(1 - d2 / (R * R), 2) * pres;
            if (cursorMode === "repel") {
              const wave = Math.sin(d * 0.09 - t * 6);
              const push = wave * f * 4.8 * motion;
              x += (dx / d) * push;
              y += (dy / d) * push;
              glow = Math.max(0, wave) * f * 0.6;
            } else {
              const pull = f * 4.2 * motion;
              const swirl = f * 5.6 * motion;
              x += (-dx / d) * pull + (-dy / d) * swirl;
              y += (-dy / d) * pull + (dx / d) * swirl;
              glow = Math.max(glow, f * 0.65);
            }
          }
        }

        for (const rp of rippleWorld) {
          const radius = rp.age * 420;
          const rdx = x - rp.x, rdy = y - rp.y, rd = Math.hypot(rdx, rdy);
          const band = 1 - Math.abs(rd - radius) / 50;
          if (band > 0) {
            const k = band * band * (1 - rp.age / 2.5);
            x += (rdx / (rd || 1)) * k * 10;
            y += (rdy / (rd || 1)) * k * 10;
            glow = Math.max(glow, k);
          }
        }
      }

      if (pulseLevel > 0.01 && beat > 0.01) {
        alpha = Math.min(1, alpha * (1 + pulseLevel * beat * 0.2));
        if (cell.ink > 0.52) glow = Math.max(glow, pulseLevel * beat * 0.26);
      }

      if (ch === " ") continue;
      if (color + alpha !== lastStyle) {
        ctx.fillStyle = color;
        ctx.globalAlpha = alpha;
        lastStyle = color + alpha;
      }
      const cx = x + halfW;
      const cy = y + halfH;
      if (cell.angle > 0.015 || cell.angle < -0.015) {
        ctx.translate(cx, cy);
        ctx.rotate(cell.angle);
        ctx.fillText(ch, 0, 0);
        ctx.rotate(-cell.angle);
        ctx.translate(-cx, -cy);
      } else {
        ctx.fillText(ch, cx, cy);
      }
      if (glow > 0.03) glowing.push(ch, cx, cy, glow * (antiGravity ? 0.7 : cell.fade));
    }
    allSettled = !antiGravity && !stillMoving;

    if (controls.glowIntensity > 0.01) {
      ctx.fillStyle = dark ? "#ffffff" : "#000000";
      for (let i = 0; i < glowing.length; i += 4) {
        ctx.globalAlpha = Math.min(1, glowing[i + 3] * 0.8 * controls.glowIntensity);
        ctx.fillText(glowing[i], glowing[i + 1], glowing[i + 2]);
      }
    }
    ctx.globalAlpha = 1;

    if (debug) {
      ctx.globalAlpha = 0.42;
      ctx.drawImage(image, offsetX, offsetY, cols * cellW, rows * cellH);
      ctx.globalAlpha = 1;
      ctx.strokeStyle = "lime";
      ctx.lineWidth = 1.2;
      const f = settings.face || {};
      ctx.beginPath();
      ctx.ellipse(offsetX + f.x * cols * cellW, offsetY + f.y * rows * cellH, f.w * cols * cellW, f.h * rows * cellH, 0, 0, 6.29);
      for (const e of eyes) {
        ctx.moveTo(offsetX + (e.cx + e.rx) * cellW, offsetY + e.cy * cellH);
        ctx.ellipse(offsetX + e.cx * cellW, offsetY + e.cy * cellH, e.rx * cellW, e.ry * cellH, 0, 0, 6.29);
      }
      for (const poly of settings.body || []) {
        poly.forEach(([hx, hy], i) => ctx[i ? "lineTo" : "moveTo"](offsetX + hx * cols * cellW, offsetY + hy * rows * cellH));
        ctx.closePath();
      }
      ctx.stroke();
    }
    ctx.restore();

    if (dark && controls.glowIntensity > 0.01) drawBloom(W, H);
    drawLens(t, dark);
  }

  function drawBackdrop(t, motion, dark) {
    if (!bg.mask) return;
    const S = stage;
    ctx.font = `${bg.h * 0.86}px ${FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = dark ? "rgb(175,175,175)" : "rgb(115,115,115)";
    const bgMotion = controls.bgAnimation ? motion : 0;
    const tm = t * bgMotion;
    const fade = smooth(0, 1.5, t);

    for (let r = 0; r < bg.rows; r++) {
      for (let c = 0; c < bg.cols; c++) {
        const mask = bg.mask[r * bg.cols + c];
        if (mask < 0.02) continue;
        const n = Math.sin(c * 0.09 + tm * 0.35) +
          Math.sin(r * 0.15 - tm * 0.25 + c * 0.03) +
          Math.sin((c + r) * 0.05 + tm * 0.2);
        const v = (n + 3) / 6;
        const level = v * 0.45;
        if (level < 0.16) continue;
        ctx.globalAlpha = fade * mask * clamp((level - 0.16) * (dark ? 0.30 : 0.20), 0, 0.09);
        ctx.fillText(BG_RAMP[clamp(Math.floor(level * BG_RAMP.length), 1, BG_RAMP.length - 1)], S.x + (c + 0.5) * bg.w, S.y + (r + 0.5) * bg.h);
      }
    }
    ctx.globalAlpha = 1;

    ctx.fillStyle = dark ? "rgba(255,255,255,0.34)" : "rgba(0,0,0,0.18)";
    for (const d of dust) {
      const dt = t * (controls.bgAnimation ? 1 : 0);
      const x = S.x + ((d.x + dt * 0.004 * d.s) % 1) * S.w;
      const y = S.y + ((d.y - dt * 0.006 * d.s + 1) % 1) * S.h + Math.sin(dt * 0.5 + d.p) * 8;
      ctx.fillRect(x, y, d.s * 1.8, d.s * 1.8);
    }
  }

  const bloom = document.createElement("canvas");
  const bctx = bloom.getContext("2d");
  function drawBloom(W, H) {
    const bw = Math.ceil(W / 3), bh = Math.ceil(H / 3);
    if (bloom.width !== bw || bloom.height !== bh) {
      bloom.width = bw;
      bloom.height = bh;
    }
    bctx.drawImage(canvas, 0, 0, bloom.width, bloom.height);
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = clamp(0.16 * controls.glowIntensity, 0, 1);
    ctx.filter = "blur(2.5px)";
    ctx.drawImage(bloom, 0, 0, W, H);
    ctx.restore();
  }

  function drawLens(t, dark) {
    const S = stage, cx = S.x + S.w / 2, cy = S.y + S.h / 2;
    const vig = ctx.createRadialGradient(cx, cy, Math.min(S.w, S.h) * 0.36, cx, cy, Math.max(S.w, S.h) * 0.66);
    vig.addColorStop(0, "rgba(0,0,0,0)");
    vig.addColorStop(1, dark ? "rgba(0,0,0,0.42)" : "rgba(0,0,0,0.14)");
    ctx.fillStyle = vig;
    ctx.fillRect(S.x, S.y, S.w, S.h);

    if (grain) {
      ctx.save();
      ctx.globalAlpha = dark ? 0.018 : 0.015;
      ctx.globalCompositeOperation = "overlay";
      ctx.translate(Math.random() * 160, Math.random() * 160);
      ctx.fillStyle = grain;
      ctx.fillRect(S.x - 160, S.y - 160, S.w + 160, S.h + 160);
      ctx.restore();
    }

    const fadeIn = 1 - smooth(0, 1.1, t);
    if (fadeIn > 0) {
      ctx.fillStyle = `rgba(0,0,0,${fadeIn})`;
      ctx.fillRect(S.x, S.y, S.w, S.h);
    }
  }

  // ---------- UI Wiring ----------
  const loader = document.getElementById("loader");
  const welcome = document.getElementById("welcome");
  const workspaceDock = document.getElementById("workspace-dock");
  const controlsPanel = document.getElementById("controls-panel");
  const aboutPanel = document.getElementById("about-panel");
  const dropzone = document.getElementById("dropzone");
  const toast = document.getElementById("toast");
  const statusPill = document.getElementById("status-pill");
  const themeLabel = document.getElementById("theme-label");
  const telemetrySource = document.getElementById("telemetry-source");
  const telemetryGrid = document.getElementById("telemetry-grid");
  const telemetrySong = document.getElementById("telemetry-song");
  const btnDebug = document.getElementById("btn-debug");
  const navControls = document.getElementById("nav-controls");
  const btnControls = document.getElementById("btn-controls");
  const navAbout = document.getElementById("nav-about");
  const picker = document.getElementById("picker");
  const audioPicker = document.getElementById("audio-picker");

  let toastTimer = null;
  const showToast = (html, durationMs = 0) => {
    clearTimeout(toastTimer);
    toast.innerHTML = html;
    toast.hidden = !html;
    if (html && durationMs > 0) {
      toastTimer = setTimeout(() => { if (!calib) showToast(""); }, durationMs);
    }
  };

  function setMode(mode) {
    const isWelcome = mode === "welcome";
    if (welcome) welcome.hidden = !isWelcome;
    if (workspaceDock) workspaceDock.hidden = isWelcome;
    if (isWelcome) closePanels();
  }

  function openPanel(panel) {
    if (controlsPanel) controlsPanel.hidden = panel !== "controls";
    if (aboutPanel) aboutPanel.hidden = panel !== "about";
    const cOpen = panel === "controls";
    const aOpen = panel === "about";
    if (navControls) navControls.setAttribute("aria-expanded", String(cOpen));
    if (btnControls) btnControls.setAttribute("aria-expanded", String(cOpen));
    if (navAbout) navAbout.setAttribute("aria-expanded", String(aOpen));
  }

  function closePanels() {
    openPanel(null);
  }

  function updateStatusUI() {
    if (themeLabel) themeLabel.textContent = theme === "dark" ? "Dark" : "Paper";
    if (btnDebug) btnDebug.setAttribute("aria-pressed", String(debug));
    if (!statusPill) return;
    if (calib && !calib.done) {
      statusPill.textContent = "CALIBRATING";
      statusPill.classList.add("is-alert");
      statusPill.hidden = false;
    } else if (debug) {
      statusPill.textContent = "DEBUG";
      statusPill.classList.add("is-alert");
      statusPill.hidden = false;
    } else {
      statusPill.textContent = "";
      statusPill.classList.remove("is-alert");
      statusPill.hidden = true;
    }
  }

  function updateTelemetry() {
    if (telemetrySource) telemetrySource.textContent = `Source: ${sourceLabel}`;
    if (telemetryGrid) telemetryGrid.textContent = `Grid: ${cols} × ${rows} (${cells.length.toLocaleString()} glyphs)`;
    if (telemetrySong) telemetrySong.textContent = `Song: ${songLabel}`;
    updateStatusUI();
  }

  function load(src, newSettings, meta, morphFromOld = false) {
    if (morphFromOld && cells.length) {
      pendingMorph = cells.map((k) => ({
        px: k.settled ? offsetX + k.c * cellW : k.px,
        py: k.settled ? offsetY + k.r * cellH : k.py,
      }));
    } else {
      pendingMorph = null;
    }
    const img = new Image();
    img.onload = () => {
      calib = null;
      image = img;
      if (newSettings) settings = newSettings;
      if (meta) {
        sourceKind = meta.kind || sourceKind;
        sourceLabel = meta.label || sourceLabel;
      }
      startTime = performance.now();
      build();
    };
    img.onerror = () => {
      pendingMorph = null;
      showToast("Could not decode that image file. Try JPG, PNG, or WebP.", 3600);
    };
    img.src = src;
  }

  function loadRailwayPortrait(enterWorkspace = true) {
    if (!window.RAILWAY_PORTRAIT_SRC) return false;
    controls.autoCutout = false;
    syncControlInputs();
    load(window.RAILWAY_PORTRAIT_SRC, window.PORTRAIT_SETTINGS, {
      kind: "railway",
      label: "Railway Platform Portrait",
    }, cells.length > 0);
    if (enterWorkspace) setMode("workspace");
    return true;
  }

  function loadSamplePreview(enterWorkspace = false) {
    controls.autoCutout = true;
    syncControlInputs();
    load(createStudioSample(), Object.assign({}, SAMPLE_SETTINGS), {
      kind: "sample",
      label: "Studio Sample Portrait",
    }, cells.length > 0);
    if (enterWorkspace) setMode("workspace");
  }

  const isImageFile = (file) => !!file && ((file.type && file.type.startsWith("image/")) || /\.(jpe?g|png|webp|gif|bmp|avif|svg)$/i.test(file.name || ""));
  const isAudioFile = (file) => !!file && ((file.type && file.type.startsWith("audio/")) || /\.(mp3|wav|m4a|aac|ogg|opus|flac|weba)$/i.test(file.name || ""));

  function loadFile(file) {
    if (!isImageFile(file)) {
      if (file) showToast("Please choose an image file (JPG, PNG, WebP, etc.).", 3200);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const base = window.PORTRAIT_SETTINGS || {};
      controls.autoCutout = false;
      syncControlInputs();
      load(
        reader.result,
        { face: { x: 0.5, y: 0.42, w: 0.16, h: 0.22 }, wind: base.wind || { x: 1, y: -0.15 }, eyes: [], body: [] },
        { kind: "upload", label: file.name || "Uploaded Photograph" },
        true
      );
      setMode("workspace");
      showToast("Photo morphed locally. Press <b>C</b> (or click <b>Calibrate</b>) to align eyes and chin.", 5500);
    };
    reader.readAsDataURL(file);
  }

  let dragDepth = 0;
  const hasFiles = (e) => e.dataTransfer && Array.from(e.dataTransfer.types || []).includes("Files");
  window.addEventListener("dragenter", (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    dragDepth++;
    if (dropzone) dropzone.hidden = false;
  });
  window.addEventListener("dragover", (e) => { if (hasFiles(e)) e.preventDefault(); });
  window.addEventListener("dragleave", (e) => {
    if (!hasFiles(e)) return;
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0 && dropzone) dropzone.hidden = true;
  });
  window.addEventListener("drop", (e) => {
    e.preventDefault();
    dragDepth = 0;
    if (dropzone) dropzone.hidden = true;
    const dropped = e.dataTransfer?.files?.[0];
    if (!dropped) return;
    if (isAudioFile(dropped)) loadSongFile(dropped);
    else loadFile(dropped);
  });

  if (picker) {
    picker.addEventListener("change", () => {
      if (picker.files[0]) loadFile(picker.files[0]);
      picker.value = "";
    });
  }

  if (audioPicker) {
    audioPicker.addEventListener("change", () => {
      if (audioPicker.files[0]) loadSongFile(audioPicker.files[0]);
      audioPicker.value = "";
    });
  }

  document.querySelectorAll('label[for="picker"][role="button"], label[for="audio-picker"][role="button"]').forEach((lbl) => {
    lbl.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        const target = lbl.getAttribute("for") === "audio-picker" ? audioPicker : picker;
        if (target) target.click();
      }
    });
  });

  // ---------- 3-Click Calibration ----------
  let calib = null;
  const CALIB_STEPS = [
    "the centre of the eye on the <b>left</b> of the screen",
    "the centre of the eye on the <b>right</b> of the screen",
    "the <b>bottom of the chin</b>",
  ];

  function cancelCalib() {
    calib = null;
    showToast("");
    updateStatusUI();
  }

  function renderCalibToast(stepIndex) {
    showToast(
      `Calibration ${stepIndex + 1}/3: click ${CALIB_STEPS[stepIndex]}.` +
      `<div class="toast-actions"><button type="button" class="toast-cancel-btn" data-cancel-calib>Cancel (Esc)</button></div>`
    );
  }

  function startCalib() {
    if (!image) return;
    setMode("workspace");
    closePanels();
    calib = { pts: [] };
    startTime = performance.now() - 60000;
    updateStatusUI();
    renderCalibToast(0);
  }

  function calibClick(x, y) {
    calib.pts.push([(x - offsetX) / (cols * cellW), (y - offsetY) / (rows * cellH)]);
    const n = calib.pts.length;
    if (n < 3) { renderCalibToast(n); return; }
    const [[lx, ly], [rx, ry], [, chinY]] = calib.pts;
    const dx = Math.abs(rx - lx), eyeY = (ly + ry) / 2, aspect = image.width / image.height;
    const r3 = (v) => Math.round(v * 1000) / 1000;
    const ew = r3(dx * 0.45), eh = r3(dx * 0.45 * aspect * 0.42);
    const eyesSet = [{ x: r3(lx), y: r3(ly), w: ew, h: eh }, { x: r3(rx), y: r3(ry), w: ew, h: eh }];
    const faceSet = { x: r3((lx + rx) / 2), y: r3(eyeY + (chinY - eyeY) * 0.25), w: r3(dx), h: r3((chinY - eyeY) * 0.83) };
    settings = Object.assign({}, settings, { eyes: eyesSet, face: faceSet });
    calib = null;
    build();
    const code = `eyes: [\n    ${JSON.stringify(eyesSet[0])},\n    ${JSON.stringify(eyesSet[1])}\n  ],\n  face: ${JSON.stringify(faceSet)},`
      .replace(/"(\w+)":/g, "$1: ").replace(/,(?=\w)/g, ", ");
    if (navigator.clipboard) navigator.clipboard.writeText(code).catch(() => { });
    showToast(
      `Calibration complete! Blinking and eye-tracking aligned:<pre>${code}</pre>` +
      `<div class="toast-actions"><button type="button" class="toast-cancel-btn" data-cancel-calib>Dismiss</button></div>`
    );
    calib = { done: true };
    updateStatusUI();
  }

  function exportPNG() {
    const baseW = stage.w || window.innerWidth;
    const dpr = canvas.width / baseW;
    const out = document.createElement("canvas");
    out.width = Math.round(baseW * dpr);
    out.height = Math.round((stage.h || window.innerHeight) * dpr);
    out.getContext("2d").drawImage(canvas, stage.x * dpr, stage.y * dpr, out.width, out.height, 0, 0, out.width, out.height);
    const a = document.createElement("a");
    a.download = "enmi-ascii-portrait.png";
    a.href = out.toDataURL("image/png");
    a.click();
    if (!calib) showToast("Exported enmi-ascii-portrait.png", 2600);
  }

  function toggleTheme() {
    theme = theme === "dark" ? "paper" : "dark";
    localStorage.setItem("enmi-ascii-theme", theme);
    applyTheme();
  }

  function toggleDebug() {
    debug = !debug;
    updateStatusUI();
  }

  function replayReveal() {
    startTime = performance.now();
  }

  function syncControlInputs() {
    const map = [
      ["ctrl-breathing", "val-breathing", Math.round(controls.breathingIntensity * 100) + "%", Math.round(controls.breathingIntensity * 100)],
      ["ctrl-hair", "val-hair", Math.round(controls.hairMovement * 100) + "%", Math.round(controls.hairMovement * 100)],
      ["ctrl-wind", "val-wind", Math.round(controls.windIntensity * 100) + "%", Math.round(controls.windIntensity * 100)],
      ["ctrl-density", "val-density", Math.round(controls.density * 100) + "%", Math.round(controls.density * 100)],
      ["ctrl-brightness", "val-brightness", Math.round(controls.brightness * 100) + "%", Math.round(controls.brightness * 100)],
      ["ctrl-glow", "val-glow", Math.round(controls.glowIntensity * 100) + "%", Math.round(controls.glowIntensity * 100)],
      ["ctrl-photoblend", "val-photoblend", Math.round(controls.photoBlend * 100) + "%", Math.round(controls.photoBlend * 100)],
    ];
    for (const [id, outId, label, val] of map) {
      const el = document.getElementById(id);
      const out = document.getElementById(outId);
      if (el) el.value = String(val);
      if (out) out.textContent = label;
    }
    const paletteEl = document.getElementById("ctrl-palette");
    if (paletteEl) paletteEl.value = controls.palette;
    const colorEl = document.getElementById("ctrl-colormode");
    if (colorEl) colorEl.value = controls.colorMode;
    const focusEl = document.getElementById("ctrl-subject-focus");
    if (focusEl) focusEl.checked = controls.subjectFocus;
    const eyeEl = document.getElementById("ctrl-eye-tracking");
    if (eyeEl) eyeEl.checked = controls.eyeTracking;
    const bgEl = document.getElementById("ctrl-bg-animation");
    if (bgEl) bgEl.checked = controls.bgAnimation;
    const cutEl = document.getElementById("ctrl-cutout");
    if (cutEl) cutEl.checked = controls.autoCutout;
  }

  const bindRange = (id, outId, key, after) => {
    const el = document.getElementById(id);
    const out = document.getElementById(outId);
    if (!el) return;
    el.addEventListener("input", () => {
      const pct = Number(el.value);
      controls[key] = pct / 100;
      if (out) out.textContent = `${pct}%`;
      if (after) after();
    });
  };

  let densityTimer = null;
  bindRange("ctrl-breathing", "val-breathing", "breathingIntensity");
  bindRange("ctrl-hair", "val-hair", "hairMovement");
  bindRange("ctrl-wind", "val-wind", "windIntensity");
  bindRange("ctrl-density", "val-density", "density", () => {
    clearTimeout(densityTimer);
    densityTimer = setTimeout(build, 45);
  });
  bindRange("ctrl-brightness", "val-brightness", "brightness", applyTheme);
  bindRange("ctrl-glow", "val-glow", "glowIntensity");
  bindRange("ctrl-photoblend", "val-photoblend", "photoBlend");

  document.getElementById("ctrl-subject-focus")?.addEventListener("change", (e) => {
    controls.subjectFocus = e.target.checked;
    applyTheme();
  });

  document.getElementById("ctrl-palette")?.addEventListener("change", (e) => {
    controls.palette = e.target.value;
    applyTheme();
  });
  document.getElementById("ctrl-colormode")?.addEventListener("change", (e) => {
    controls.colorMode = e.target.value;
    applyTheme();
  });
  document.getElementById("ctrl-eye-tracking")?.addEventListener("change", (e) => {
    controls.eyeTracking = e.target.checked;
  });
  document.getElementById("ctrl-bg-animation")?.addEventListener("change", (e) => {
    controls.bgAnimation = e.target.checked;
  });
  document.getElementById("ctrl-cutout")?.addEventListener("change", (e) => {
    controls.autoCutout = e.target.checked;
    build();
  });

  document.querySelectorAll(".preset-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const p = PRESETS[btn.dataset.preset];
      if (!p) return;
      Object.assign(controls, p);
      if (btn.dataset.preset === "print" && theme !== "paper") toggleTheme();
      else if (btn.dataset.preset !== "print" && theme !== "dark") toggleTheme();
      syncControlInputs();
      build();
      document.querySelectorAll(".preset-btn").forEach((b) => b.classList.toggle("is-active", b === btn));
    });
  });

  document.getElementById("btn-reset-controls")?.addEventListener("click", () => {
    Object.assign(controls, DEFAULT_CONTROLS, { autoCutout: sourceKind === "sample" });
    syncControlInputs();
    build();
  });

  document.getElementById("explore-btn")?.addEventListener("click", () => setMode("workspace"));
  document.getElementById("nav-workspace")?.addEventListener("click", () => setMode("workspace"));
  document.getElementById("brand-btn")?.addEventListener("click", () => setMode("welcome"));

  const toggleControlsPanel = () => {
    const opening = controlsPanel && controlsPanel.hidden;
    if (opening) setMode("workspace");
    openPanel(opening ? "controls" : null);
  };
  navControls?.addEventListener("click", toggleControlsPanel);
  btnControls?.addEventListener("click", toggleControlsPanel);
  document.getElementById("btn-close-controls")?.addEventListener("click", closePanels);

  navAbout?.addEventListener("click", () => {
    const opening = aboutPanel && aboutPanel.hidden;
    openPanel(opening ? "about" : null);
  });
  document.getElementById("btn-close-about")?.addEventListener("click", closePanels);

  document.getElementById("btn-replay")?.addEventListener("click", replayReveal);
  document.getElementById("btn-calib")?.addEventListener("click", startCalib);
  document.getElementById("panel-upload-btn")?.addEventListener("click", () => picker?.click());
  document.getElementById("panel-song-btn")?.addEventListener("click", () => audioPicker?.click());
  document.getElementById("panel-default-song-btn")?.addEventListener("click", resetDefaultSong);
  document.getElementById("panel-calib-btn")?.addEventListener("click", startCalib);
  document.getElementById("panel-railway-btn")?.addEventListener("click", () => {
    if (loadRailwayPortrait(true)) showToast("Railway Platform Portrait loaded.", 2600);
  });
  document.getElementById("panel-sample-btn")?.addEventListener("click", () => {
    loadSamplePreview(true);
    showToast("Studio sample portrait loaded.", 2600);
  });
  btnDebug?.addEventListener("click", toggleDebug);
  document.getElementById("btn-theme")?.addEventListener("click", toggleTheme);
  document.getElementById("btn-export")?.addEventListener("click", exportPNG);

  // ---------- Background Music, Web Audio Visualizer & YouTube Switcher ----------
  const MUSIC_START = 35; // 0:35
  const MUSIC_END = 156;  // 2:36
  const bgMusic = document.getElementById("bg-music");
  const btnMute = document.getElementById("btn-mute");
  const navMute = document.getElementById("nav-mute");
  const btnAudioPlay = document.getElementById("btn-audio-play");
  const audioPlayLabel = document.getElementById("audio-play-label");
  const audioVolume = document.getElementById("audio-volume");
  const btnPulse = document.getElementById("btn-pulse");
  const btnAntiGravity = document.getElementById("btn-antigravity");
  const btnCursorMode = document.getElementById("btn-cursor-mode");
  const cursorModeLabel = document.getElementById("cursor-mode-label");
  const btnDockToggle = document.getElementById("btn-dock-toggle");
  const dockToggleLabel = document.getElementById("dock-toggle-label");
  const dockShell = document.getElementById("dock-shell");
  const ytUrlInput = document.getElementById("yt-url-input");
  const ytLoadBtn = document.getElementById("yt-load-btn");
  const ytFeedback = document.getElementById("yt-feedback");

  let audioSource = "local"; // "local" | "youtube"
  let currentVolume = 0.85;
  let musicMuted = false;
  let musicUnlockBound = false;
  let ytPlayer = null;
  let ytApiLoading = false;
  let ytApiReady = false;
  let ytPlaying = false;
  let pendingYtId = null;
  let ytFeedbackTimer = null;
  let audioCtx = null;
  let analyser = null;
  let mediaSrc = null;
  let freqData = null;
  let analyserFailed = false;

  function ensureAudioAnalyser() {
    if (!bgMusic || analyserFailed) return;
    if (window.location.protocol === "file:" && !isCustomSong) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) { analyserFailed = true; return; }
    try {
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
      if (!mediaSrc) {
        mediaSrc = audioCtx.createMediaElementSource(bgMusic);
        analyser = audioCtx.createAnalyser();
        analyser.fftSize = 128;
        analyser.smoothingTimeConstant = 0.78;
        mediaSrc.connect(analyser);
        analyser.connect(audioCtx.destination);
        freqData = new Uint8Array(analyser.frequencyBinCount);
      }
    } catch (_) {
      analyserFailed = true;
    }
  }

  function computeAudioBeat(t) {
    if (audioSource === "local" && analyser && freqData && audioCtx && audioCtx.state === "running") {
      analyser.getByteFrequencyData(freqData);
      const rawBass = (freqData[0] + freqData[1] + freqData[2] + freqData[3] + freqData[4] + freqData[5]) / (6 * 255);
      bassSmooth += (rawBass - bassSmooth) * 0.25;
      if (bassSmooth > 0.004) return clamp(bassSmooth * 1.25, 0, 1);
    }
    return Math.pow(0.5 + 0.5 * Math.sin(t * 4.35), 4) * 0.72 + Math.pow(0.5 + 0.5 * Math.sin(t * 8.7 + 0.8), 3) * 0.28;
  }

  function isAudioPlaying() {
    if (musicMuted) return false;
    if (audioSource === "youtube") return ytPlaying;
    return !!(bgMusic && !bgMusic.paused);
  }

  function showYtFeedback(msg, kind = "info", durationMs = 3800) {
    if (!ytFeedback) return;
    clearTimeout(ytFeedbackTimer);
    ytFeedback.textContent = msg;
    ytFeedback.classList.remove("is-error", "is-ok");
    if (kind === "error") ytFeedback.classList.add("is-error");
    else if (kind === "ok") ytFeedback.classList.add("is-ok");
    ytFeedback.hidden = !msg;
    if (msg && durationMs > 0) {
      ytFeedbackTimer = setTimeout(() => { ytFeedback.hidden = true; }, durationMs);
    }
  }

  function extractYouTubeId(raw) {
    const s = String(raw || "").trim();
    if (!s) return null;
    if (/^[A-Za-z0-9_-]{11}$/.test(s)) return s;
    try {
      const normalized = /^https?:\/\//i.test(s) ? s : `https://${s}`;
      const u = new URL(normalized);
      const host = u.hostname.toLowerCase().replace(/^www\./, "");
      let id = "";
      if (host === "youtu.be") {
        id = u.pathname.split("/").filter(Boolean)[0] || "";
      } else if (
        host === "youtube.com" ||
        host === "m.youtube.com" ||
        host === "music.youtube.com" ||
        host === "youtube-nocookie.com"
      ) {
        id = u.searchParams.get("v") || "";
        if (!id) {
          const m = u.pathname.match(/^\/(?:shorts|embed|live|v)\/([A-Za-z0-9_-]{11})/);
          if (m) id = m[1];
        }
      }
      return /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
    } catch (_) {
      return null;
    }
  }

  const updateMusicUI = () => {
    const title = musicMuted ? "Unmute music (M)" : "Mute music (M)";
    if (btnMute) {
      btnMute.setAttribute("aria-pressed", String(musicMuted));
      btnMute.setAttribute("title", title);
      btnMute.setAttribute("aria-label", title);
    }
    if (navMute) {
      navMute.setAttribute("aria-pressed", String(musicMuted));
      navMute.setAttribute("title", title);
      navMute.setAttribute("aria-label", title);
    }
    const playing = audioSource === "youtube" ? ytPlaying : !!(bgMusic && !bgMusic.paused);
    if (audioPlayLabel) audioPlayLabel.textContent = playing ? "Pause" : "Play";
    if (btnAudioPlay) btnAudioPlay.setAttribute("aria-pressed", String(playing));
    if (btnPulse) btnPulse.setAttribute("aria-pressed", String(audioPulseEnabled));
    if (audioVolume) audioVolume.value = String(Math.round(currentVolume * 100));
  };

  function updatePhysicsUI() {
    if (btnAntiGravity) {
      btnAntiGravity.setAttribute("aria-pressed", String(antiGravity));
      btnAntiGravity.title = antiGravity ? "Reform portrait (G)" : "Release particles into Anti-Gravity mode (G)";
    }
    if (cursorModeLabel) cursorModeLabel.textContent = cursorMode === "repel" ? "Repel" : "Swirl";
    if (btnCursorMode) btnCursorMode.setAttribute("aria-pressed", String(cursorMode === "attract"));
  }

  function updateDockToggleUI() {
    if (workspaceDock) workspaceDock.classList.toggle("is-minimized", dockMinimized);
    document.body.classList.toggle("is-dock-minimized", dockMinimized);
    if (dockShell) dockShell.hidden = dockMinimized;
    if (btnDockToggle) btnDockToggle.setAttribute("aria-expanded", String(!dockMinimized));
    if (dockToggleLabel) dockToggleLabel.textContent = dockMinimized ? "Show Controls" : "Hide Controls";
  }

  function toggleAntiGravity() {
    antiGravity = !antiGravity;
    if (antiGravity) {
      allSettled = false;
      for (const cell of cells) {
        cell.px = offsetX + cell.c * cellW;
        cell.py = offsetY + cell.r * cellH;
        cell.vx = (hash(cell.c, cell.r, 23) - 0.5) * 26;
        cell.vy = -(14 + cell.seed * 26);
        cell.settled = false;
      }
      showToast("Anti-Gravity ON — Press G to reform", 2200);
    } else {
      showToast("Reforming portrait...", 1600);
    }
    updatePhysicsUI();
  }

  function toggleCursorMode(silent = false) {
    cursorMode = cursorMode === "repel" ? "attract" : "repel";
    updatePhysicsUI();
    if (!silent) {
      showToast(cursorMode === "attract" ? "Cursor: Attract & Swirl" : "Cursor: Repel", 1600);
    }
  }

  const enforceMusicLoop = () => {
    if (audioSource !== "local" || isCustomSong || !bgMusic || bgMusic.readyState < 1) return;
    const t = bgMusic.currentTime;
    if (t >= MUSIC_END || t < MUSIC_START - 0.5) {
      bgMusic.currentTime = MUSIC_START;
    }
    if (bgMusic.currentTime >= MUSIC_START - 0.5 && !musicMuted) {
      bgMusic.volume = currentVolume;
    }
  };

  const bindMusicUnlock = () => {
    if (musicUnlockBound) return;
    musicUnlockBound = true;
    const unlock = (e) => {
      if (audioSource !== "local" || !bgMusic || !bgMusic.paused || musicMuted) return;
      if (e.target && e.target.closest && e.target.closest("#btn-mute, #nav-mute, #btn-audio-play, #yt-load-btn")) return;
      if (e.type === "keydown" && e.key && e.key.toLowerCase() === "m") return;
      ensureAudioAnalyser();
      startBackgroundMusic();
    };
    window.addEventListener("pointerdown", unlock, { capture: true });
    window.addEventListener("keydown", unlock, { capture: true });
  };

  function startBackgroundMusic() {
    if (audioSource !== "local" || !bgMusic || musicMuted) return;
    bgMusic.muted = false;
    if (isCustomSong) {
      bgMusic.volume = currentVolume;
    } else if (bgMusic.readyState >= 1) {
      enforceMusicLoop();
      bgMusic.volume = currentVolume;
    } else {
      bgMusic.volume = 0;
    }
    const playPromise = bgMusic.play();
    if (playPromise && typeof playPromise.then === "function") {
      playPromise.then(() => {
        if (!isCustomSong) enforceMusicLoop();
        updateMusicUI();
      }).catch(() => {
        bindMusicUnlock();
      });
    }
  }

  function loadSongFile(file) {
    if (!bgMusic || !isAudioFile(file)) {
      if (file) showYtFeedback("Invalid audio file. Use MP3, WAV, M4A, or OGG.", "error", 4000);
      return;
    }
    if (ytPlayer && ytPlaying) ytPlayer.pauseVideo?.();
    ytPlaying = false;
    audioSource = "local";
    if (customAudioUrl) {
      URL.revokeObjectURL(customAudioUrl);
      customAudioUrl = null;
    }
    customAudioUrl = URL.createObjectURL(file);
    isCustomSong = true;
    songLabel = file.name || "Custom Song";
    musicMuted = false;
    ensureAudioAnalyser();
    bgMusic.loop = true;
    bgMusic.muted = false;
    bgMusic.volume = currentVolume;
    bgMusic.src = customAudioUrl;
    bgMusic.load();
    bgMusic.play().catch(() => {});
    updateMusicUI();
    updateTelemetry();
    showYtFeedback(`Playing: ${songLabel}`, "ok", 3400);
  }

  function resetDefaultSong() {
    if (!bgMusic) return;
    if (ytPlayer && ytPlaying) ytPlayer.pauseVideo?.();
    ytPlaying = false;
    audioSource = "local";
    if (customAudioUrl) {
      URL.revokeObjectURL(customAudioUrl);
      customAudioUrl = null;
    }
    isCustomSong = false;
    songLabel = "Default (0:35–2:36 loop)";
    musicMuted = false;
    ensureAudioAnalyser();
    bgMusic.loop = false;
    bgMusic.muted = false;
    bgMusic.volume = 0;
    bgMusic.src = "assets/bg-music.mp3";
    bgMusic.load();
    bgMusic.play().catch(() => {});
    updateMusicUI();
    updateTelemetry();
    showYtFeedback("Restored default song (0:35–2:36 loop)", "ok", 2800);
  }

  function toggleMute() {
    musicMuted = !musicMuted;
    if (audioSource === "youtube" && ytPlayer) {
      if (musicMuted) ytPlayer.mute?.();
      else {
        ytPlayer.unMute?.();
        ytPlayer.setVolume?.(Math.round(currentVolume * 100));
        ytPlayer.playVideo?.();
      }
    } else if (bgMusic) {
      ensureAudioAnalyser();
      bgMusic.muted = musicMuted;
      if (musicMuted) {
        bgMusic.pause();
      } else {
        if (!isCustomSong && bgMusic.readyState >= 1) enforceMusicLoop();
        bgMusic.volume = currentVolume;
        bgMusic.play().catch(() => {});
      }
    }
    updateMusicUI();
  }

  function togglePlayPause() {
    if (audioSource === "youtube" && ytPlayer) {
      if (ytPlaying) ytPlayer.pauseVideo?.();
      else {
        if (musicMuted) {
          musicMuted = false;
          ytPlayer.unMute?.();
        }
        ytPlayer.setVolume?.(Math.round(currentVolume * 100));
        ytPlayer.playVideo?.();
      }
    } else if (bgMusic) {
      ensureAudioAnalyser();
      if (bgMusic.paused) {
        musicMuted = false;
        bgMusic.muted = false;
        if (!isCustomSong && bgMusic.readyState >= 1) enforceMusicLoop();
        bgMusic.volume = currentVolume;
        bgMusic.play().catch(() => {});
      } else {
        bgMusic.pause();
      }
    }
    updateMusicUI();
  }

  function mountYouTubeVideo(videoId) {
    audioSource = "youtube";
    musicMuted = false;
    if (bgMusic) bgMusic.pause();

    if (ytPlayer && typeof ytPlayer.loadVideoById === "function") {
      ytPlayer.unMute?.();
      ytPlayer.setVolume?.(Math.round(currentVolume * 100));
      ytPlayer.loadVideoById(videoId);
      ytPlayer.playVideo?.();
      songLabel = `YouTube (${videoId})`;
      updateTelemetry();
      updateMusicUI();
      showYtFeedback(`Loaded YouTube track (${videoId})`, "ok", 3200);
      return;
    }
    if (!window.YT || typeof window.YT.Player !== "function") {
      pendingYtId = videoId;
      ensureYouTubeApi();
      showYtFeedback("Loading YouTube player...", "info", 5000);
      return;
    }

    const vars = {
      autoplay: 1,
      controls: 0,
      modestbranding: 1,
      rel: 0,
      playsinline: 1,
      loop: 1,
      playlist: videoId,
    };
    if (window.location.protocol !== "file:") vars.origin = window.location.origin;

    ytPlayer = new window.YT.Player("yt-player", {
      height: "112",
      width: "200",
      videoId,
      playerVars: vars,
      events: {
        onReady: (ev) => {
          ev.target.unMute?.();
          ev.target.setVolume?.(Math.round(currentVolume * 100));
          ev.target.playVideo?.();
          songLabel = `YouTube (${videoId})`;
          updateTelemetry();
          updateMusicUI();
          showYtFeedback(`Playing YouTube track (${videoId})`, "ok", 3200);
        },
        onStateChange: (ev) => {
          const S = window.YT?.PlayerState;
          if (!S) return;
          if (ev.data === S.PLAYING) {
            ytPlaying = true;
            updateMusicUI();
          } else if (ev.data === S.PAUSED) {
            ytPlaying = false;
            updateMusicUI();
          } else if (ev.data === S.ENDED) {
            ev.target.playVideo?.();
          }
        },
        onError: (ev) => {
          ytPlaying = false;
          updateMusicUI();
          if (window.location.protocol === "file:") {
            showYtFeedback("YouTube embed blocked on file:// — serve via http://localhost.", "error", 6000);
          } else if (ev.data === 101 || ev.data === 150 || ev.data === 153) {
            showYtFeedback("This YouTube video disables external embedding.", "error", 5000);
          } else {
            showYtFeedback("Could not load that YouTube video.", "error", 5000);
          }
        },
      },
    });
  }

  function ensureYouTubeApi() {
    if (ytApiReady && window.YT && typeof window.YT.Player === "function") return;
    if (ytApiLoading) return;
    ytApiLoading = true;
    const prevReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      ytApiReady = true;
      if (typeof prevReady === "function") prevReady();
      if (pendingYtId) {
        const id = pendingYtId;
        pendingYtId = null;
        mountYouTubeVideo(id);
      }
    };
    const tag = document.createElement("script");
    tag.src = "https://www.youtube.com/iframe_api";
    tag.async = true;
    tag.onerror = () => {
      ytApiLoading = false;
      if (pendingYtId) {
        pendingYtId = null;
        showYtFeedback("Could not load YouTube API (offline?).", "error", 5000);
      }
    };
    document.head.appendChild(tag);
  }

  function handleYouTubeLoad() {
    const raw = ytUrlInput ? ytUrlInput.value : "";
    const id = extractYouTubeId(raw);
    if (!id) {
      showYtFeedback("Invalid YouTube URL or 11-char video ID.", "error", 4000);
      return;
    }
    mountYouTubeVideo(id);
  }

  if (bgMusic) {
    bgMusic.volume = 0;
    bgMusic.addEventListener("loadedmetadata", () => {
      if (!isCustomSong) bgMusic.currentTime = MUSIC_START;
      bgMusic.volume = currentVolume;
      if (audioSource === "local" && !musicMuted && bgMusic.paused) startBackgroundMusic();
    });
    bgMusic.addEventListener("seeked", () => {
      if ((isCustomSong || bgMusic.currentTime >= MUSIC_START - 0.5) && !musicMuted) {
        bgMusic.volume = currentVolume;
      }
    });
    bgMusic.addEventListener("play", updateMusicUI);
    bgMusic.addEventListener("pause", updateMusicUI);
    bgMusic.addEventListener("timeupdate", enforceMusicLoop);
    bgMusic.addEventListener("ended", () => {
      if (audioSource !== "local") return;
      bgMusic.currentTime = isCustomSong ? 0 : MUSIC_START;
      if (!musicMuted) bgMusic.play().catch(() => {});
    });
    bgMusic.addEventListener("error", () => {
      if (isCustomSong) {
        showYtFeedback("Could not decode that audio file. Try MP3, WAV, M4A, or OGG.", "error", 4200);
      }
    });
    setInterval(() => {
      if (audioSource === "local" && !isCustomSong && !musicMuted && !bgMusic.paused) enforceMusicLoop();
    }, 120);
  }

  btnMute?.addEventListener("click", toggleMute);
  navMute?.addEventListener("click", toggleMute);
  btnAudioPlay?.addEventListener("click", togglePlayPause);
  audioVolume?.addEventListener("input", () => {
    currentVolume = clamp(Number(audioVolume.value) / 100, 0, 1);
    if (bgMusic) bgMusic.volume = currentVolume;
    if (ytPlayer) ytPlayer.setVolume?.(Math.round(currentVolume * 100));
  });
  btnPulse?.addEventListener("click", () => {
    audioPulseEnabled = !audioPulseEnabled;
    updateMusicUI();
  });
  btnAntiGravity?.addEventListener("click", toggleAntiGravity);
  btnCursorMode?.addEventListener("click", () => toggleCursorMode(false));
  btnDockToggle?.addEventListener("click", () => {
    dockMinimized = !dockMinimized;
    updateDockToggleUI();
  });
  ytLoadBtn?.addEventListener("click", handleYouTubeLoad);
  ytUrlInput?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleYouTubeLoad();
    }
  });

  ensureYouTubeApi();
  updateMusicUI();
  updatePhysicsUI();
  updateDockToggleUI();

  toast?.addEventListener("click", (e) => {
    if (e.target.closest("[data-cancel-calib]")) cancelCalib();
  });

  // ---------- Pointer & Keyboard Interaction ----------
  const setMouse = (x, y) => {
    if (!mouse.active && mouse.presence < 0.05) { mouse.sx = x; mouse.sy = y; }
    mouse.x = x; mouse.y = y; mouse.active = true;
  };
  window.addEventListener("pointermove", (e) => setMouse(e.clientX, e.clientY));
  document.addEventListener("pointerleave", () => { mouse.active = false; });
  window.addEventListener("blur", () => { mouse.active = false; });
  window.addEventListener("pointerdown", (e) => {
    if (e.target.closest && e.target.closest("[data-ui-chrome]")) return;
    if (calib && calib.done) { cancelCalib(); return; }
    if (calib) { calibClick(e.clientX, e.clientY); return; }
    setMouse(e.clientX, e.clientY);
    ripples.push({ x: e.clientX, y: e.clientY, t: (performance.now() - startTime) / 1000 });
    toggleCursorMode(false);
  });

  window.addEventListener("keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const tag = e.target && e.target.tagName;
    if (tag === "TEXTAREA" || tag === "SELECT" || (tag === "INPUT" && (e.target.type === "text" || e.target.type === "search" || e.target.type === "url"))) return;
    const k = e.key.toLowerCase();
    if (k === "t") toggleTheme();
    if (k === "s") exportPNG();
    if (k === "r") replayReveal();
    if (k === "d") toggleDebug();
    if (k === "c") startCalib();
    if (k === "u") picker?.click();
    if (k === "a") audioPicker?.click();
    if (k === "g") toggleAntiGravity();
    if (k === "h") {
      dockMinimized = !dockMinimized;
      updateDockToggleUI();
    }
    if (k === "m") toggleMute();
    if (k === "escape") {
      if (calib) cancelCalib();
      else closePanels();
    }
  });

  let resizeTimer;
  const scheduleBuild = () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(build, 140);
  };
  window.addEventListener("resize", scheduleBuild);
  window.addEventListener("orientationchange", scheduleBuild);
  window.visualViewport?.addEventListener("resize", scheduleBuild);

  // ---------- Boot ----------
  syncControlInputs();
  applyTheme();
  build();

  if (window.PORTRAIT_SRC) {
    sourceKind = "custom";
    sourceLabel = "Custom Embedded Portrait (my-portrait.js)";
    setMode("workspace");
    load(window.PORTRAIT_SRC, null, { kind: "custom", label: sourceLabel });
  } else if (window.RAILWAY_PORTRAIT_SRC) {
    loadRailwayPortrait(true);
  } else {
    setMode("welcome");
    loadSamplePreview(false);
  }

  const dismissLoader = () => {
    if (!loader) return;
    loader.classList.add("is-done");
    loader.setAttribute("aria-hidden", "true");
  };
  setTimeout(dismissLoader, reduceMotion ? 20 : 380);
  startBackgroundMusic();

  requestAnimationFrame(frame);
})();
