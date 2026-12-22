(() => {
  'use strict';

  const canvas = document.getElementById('canvas');
  const ctx = canvas.getContext('2d');
  const colorChipEl = document.getElementById('colorChip');
  const DEFAULT_COLOR = '#e53935';

  const HISTORY_MAX = 15;
  const PAPER_COLOR = '#ffffff';

  const SIZE_MIN = 1;
  const SIZE_MAX = 120;

  let tool = 'brush';
  let currentBrush = 'round';
  let currentColor = DEFAULT_COLOR;
  let currentSize = 16;
  let drawing = false;
  let lastPoint = null;
  let dpr = 1;
  let lastMid = null;
  const history = [];
  const redoStack = [];

  /* ---------- Canvas size ---------- */

  function setupCanvasSize() {
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(1, Math.round(rect.width));
    const height = Math.max(1, Math.round(rect.height));
    // Cap the pixel ratio so phones with very dense screens stay fast.
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const targetWidth = Math.round(width * ratio);
    const targetHeight = Math.round(height * ratio);
    if (canvas.width === targetWidth && canvas.height === targetHeight) return;

    // Keep the current picture when the window changes size.
    const prev = document.createElement('canvas');
    prev.width = canvas.width;
    prev.height = canvas.height;
    if (prev.width > 0 && prev.height > 0) {
      prev.getContext('2d').drawImage(canvas, 0, 0);
    }

    dpr = ratio;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.fillStyle = PAPER_COLOR;
    ctx.fillRect(0, 0, width, height);

    if (prev.width > 0 && prev.height > 0) {
      ctx.drawImage(prev, 0, 0, prev.width, prev.height, 0, 0, width, height);
    }
  }

  let resizeFrame = 0;
  function scheduleCanvasSize() {
    if (drawing || resizeFrame) return;
    resizeFrame = requestAnimationFrame(() => {
      resizeFrame = 0;
      if (!drawing) setupCanvasSize();
    });
  }

  if ('ResizeObserver' in window) {
    new ResizeObserver(scheduleCanvasSize).observe(canvas);
  } else {
    window.addEventListener('resize', scheduleCanvasSize);
  }

  /* ---------- Brushes & drawing ---------- */

  const BRUSHES = [
    { id: 'round', name: 'Bulat', icon: '🖊️' },
    { id: 'smooth', name: 'Halus', icon: '🪶' },
    { id: 'rough', name: 'Kasar', icon: '🪨' },
    { id: 'crayon', name: 'Krayon', icon: '🖍️' },
    { id: 'oil', name: 'Minyak', icon: '🎨' },
    { id: 'water', name: 'Cat Air', icon: '💧' },
    { id: 'texture', name: 'Tekstur', icon: '🧱' },
    { id: 'spray', name: 'Semprot', icon: '💨' },
    { id: 'neon', name: 'Neon', icon: '✨' },
    { id: 'calli', name: 'Kaligrafi', icon: '✒️' },
    { id: 'pixel', name: 'Piksel', icon: '🟪' },
    { id: 'glitter', name: 'Kilau', icon: '🌟' }
  ];

  const DAB_BRUSHES = new Set(['crayon', 'texture', 'spray', 'glitter', 'calli', 'pixel']);

  function getPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top
    };
  }

  function resetCtx() {
    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;
    ctx.shadowColor = 'rgba(0, 0, 0, 0)';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
  }

  function brushWidth() {
    return tool === 'eraser' ? currentSize * 2 : currentSize;
  }

  function brushColor() {
    return tool === 'eraser' ? PAPER_COLOR : currentColor;
  }

  function curvePoints(from, ctrl, to, step) {
    const approx = Math.hypot(ctrl.x - from.x, ctrl.y - from.y) + Math.hypot(to.x - ctrl.x, to.y - ctrl.y);
    const steps = Math.max(1, Math.min(260, Math.ceil(approx / Math.max(0.8, step))));
    const points = [];
    for (let i = 0; i <= steps; i += 1) {
      const t = i / steps;
      const u = 1 - t;
      points.push({
        x: u * u * from.x + 2 * u * t * ctrl.x + t * t * to.x,
        y: u * u * from.y + 2 * u * t * ctrl.y + t * t * to.y
      });
    }
    return points;
  }

  function strokeQuad(from, ctrl, to, width, color, alpha) {
    if (alpha !== undefined) ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = Math.max(0.5, width);
    ctx.beginPath();
    if (from.x === to.x && from.y === to.y) {
      ctx.arc(from.x, from.y, Math.max(0.5, width / 2), 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.moveTo(from.x, from.y);
      ctx.quadraticCurveTo(ctrl.x, ctrl.y, to.x, to.y);
      ctx.stroke();
    }
  }

  function shadeColor(hex, amount) {
    const rgb = hexToRgb(hex);
    const target = amount < 0 ? 0 : 255;
    const t = Math.abs(amount);
    return rgbToHex({
      r: rgb.r + (target - rgb.r) * t,
      g: rgb.g + (target - rgb.g) * t,
      b: rgb.b + (target - rgb.b) * t
    });
  }

  function roundBrush(from, ctrl, to, width, color) {
    resetCtx();
    strokeQuad(from, ctrl, to, width, color);
    resetCtx();
  }

  function smoothBrush(from, ctrl, to, width, color) {
    resetCtx();
    ctx.shadowColor = color;
    ctx.shadowBlur = Math.max(2, width * 0.45);
    strokeQuad(from, ctrl, to, width * 0.9, color, 0.95);
    resetCtx();
    strokeQuad(from, ctrl, to, width * 0.55, color, 0.9);
    resetCtx();
  }

  function roughBrush(from, ctrl, to, width, color) {
    resetCtx();
    const points = curvePoints(from, ctrl, to, Math.max(1.5, width * 0.2));
    const strands = Math.max(3, Math.min(9, Math.round(width / 3)));
    const spread = width * 0.55;
    ctx.strokeStyle = color;
    ctx.lineCap = 'round';
    for (let s = 0; s < strands; s += 1) {
      const drift = (s - (strands - 1) / 2) * (width / strands) * 0.8;
      ctx.globalAlpha = 0.3 + Math.random() * 0.5;
      ctx.lineWidth = Math.max(0.6, (width / strands) * (0.8 + Math.random() * 0.7));
      ctx.beginPath();
      points.forEach((point, i) => {
        const x = point.x + (Math.random() - 0.5) * spread * 0.5 + drift * 0.4;
        const y = point.y + (Math.random() - 0.5) * spread * 0.5 + drift;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
    }
    resetCtx();
  }

  function oilBrush(from, ctrl, to, width, color) {
    resetCtx();
    strokeQuad(from, ctrl, to, width, color, 0.95);
    const points = curvePoints(from, ctrl, to, Math.max(1.5, width * 0.12));
    const streaks = 5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let s = 0; s < streaks; s += 1) {
      const offset = ((s + 0.5) / streaks - 0.5) * width * 0.9;
      ctx.strokeStyle = shadeColor(color, s % 2 === 0 ? 0.3 : -0.24);
      ctx.globalAlpha = 0.5;
      ctx.lineWidth = Math.max(0.7, (width / streaks) * 1.15);
      ctx.beginPath();
      points.forEach((point, i) => {
        const prev = points[Math.max(0, i - 1)];
        const next = points[Math.min(points.length - 1, i + 1)];
        const dx = next.x - prev.x;
        const dy = next.y - prev.y;
        const len = Math.hypot(dx, dy) || 1;
        const x = point.x + (-dy / len) * offset;
        const y = point.y + (dx / len) * offset;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
    }
    resetCtx();
  }

  function waterBrush(from, ctrl, to, width, color) {
    resetCtx();
    ctx.shadowColor = color;
    ctx.shadowBlur = Math.max(4, width * 0.6);
    strokeQuad(from, ctrl, to, width, color, 0.14);
    ctx.shadowBlur = Math.max(3, width * 0.4);
    strokeQuad(from, ctrl, to, width * 0.7, color, 0.16);
    resetCtx();
  }

  function neonBrush(from, ctrl, to, width, color) {
    resetCtx();
    ctx.shadowColor = color;
    ctx.shadowBlur = Math.max(6, width * 1.2);
    strokeQuad(from, ctrl, to, Math.max(1, width * 0.65), color, 1);
    strokeQuad(from, ctrl, to, Math.max(1, width * 0.65), color, 0.85);
    ctx.shadowColor = '#ffffff';
    ctx.shadowBlur = Math.max(2, width * 0.35);
    strokeQuad(from, ctrl, to, Math.max(0.8, width * 0.24), '#ffffff', 0.95);
    resetCtx();
  }

  function drawSparkle(x, y, radius, rotation, color, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rotation);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < 8; i += 1) {
      const r = i % 2 === 0 ? radius : radius * 0.32;
      const angle = (Math.PI / 4) * i;
      const px = Math.cos(angle) * r;
      const py = Math.sin(angle) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function crayonDab(x, y, width, color) {
    resetCtx();
    const radius = width / 2;
    const count = Math.max(10, Math.min(300, Math.round(width * width * 0.22)));
    ctx.fillStyle = color;
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const dist = Math.sqrt(Math.random()) * radius;
      ctx.globalAlpha = 0.22 + Math.random() * 0.5;
      ctx.beginPath();
      ctx.arc(x + Math.cos(angle) * dist, y + Math.sin(angle) * dist, Math.max(0.6, width * (0.04 + Math.random() * 0.07)), 0, Math.PI * 2);
      ctx.fill();
    }
    resetCtx();
  }

  function textureDab(x, y, width, color) {
    resetCtx();
    const radius = width / 2;
    const count = Math.max(6, Math.min(90, Math.round(width * 0.8)));
    ctx.strokeStyle = color;
    ctx.lineCap = 'round';
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const dist = Math.sqrt(Math.random()) * radius * 0.92;
      const cx = x + Math.cos(angle) * dist;
      const cy = y + Math.sin(angle) * dist;
      const len = Math.max(1.5, width * (0.12 + Math.random() * 0.2));
      const rot = Math.random() * Math.PI;
      ctx.globalAlpha = 0.25 + Math.random() * 0.45;
      ctx.lineWidth = Math.max(1, width * (0.06 + Math.random() * 0.08));
      ctx.beginPath();
      ctx.moveTo(cx - Math.cos(rot) * len / 2, cy - Math.sin(rot) * len / 2);
      ctx.lineTo(cx + Math.cos(rot) * len / 2, cy + Math.sin(rot) * len / 2);
      ctx.stroke();
    }
    resetCtx();
  }

  function sprayDab(x, y, width, color) {
    resetCtx();
    const radius = width / 2;
    const count = Math.max(12, Math.min(260, Math.round(width * 3.4)));
    ctx.fillStyle = color;
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const dist = radius * Math.pow(Math.random(), 0.7);
      ctx.globalAlpha = 0.08 + Math.random() * 0.24;
      ctx.beginPath();
      ctx.arc(x + Math.cos(angle) * dist, y + Math.sin(angle) * dist, Math.max(0.5, width * 0.035 * (0.6 + Math.random())), 0, Math.PI * 2);
      ctx.fill();
    }
    resetCtx();
  }

  function calliDab(x, y, width, color) {
    resetCtx();
    ctx.fillStyle = color;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-Math.PI / 4);
    ctx.beginPath();
    ctx.ellipse(0, 0, Math.max(0.6, width / 2), Math.max(0.5, width / 6), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    resetCtx();
  }

  function pixelDab(x, y, width, color) {
    resetCtx();
    const cell = Math.max(2, Math.round(width * 0.5));
    const blocks = Math.max(1, Math.round(width / cell));
    const side = cell * blocks;
    const left = Math.floor((x - side / 2) / cell) * cell;
    const top = Math.floor((y - side / 2) / cell) * cell;
    ctx.fillStyle = color;
    ctx.fillRect(left, top, side, side);
    resetCtx();
  }

  function sparkleDab(x, y, width, color) {
    resetCtx();
    const radius = width * 0.45;
    const count = Math.max(3, Math.min(9, Math.round(width / 9) + 3));
    const palette = [color, color, '#ffffff', '#ffe082', '#fff59d'];
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const dist = Math.sqrt(Math.random()) * radius;
      const size = Math.max(1.4, width * (0.08 + Math.random() * 0.14));
      const px = x + Math.cos(angle) * dist;
      const py = y + Math.sin(angle) * dist;
      const star = palette[Math.floor(Math.random() * palette.length)];
      if (i % 3 === 0) {
        ctx.globalAlpha = 0.5 + Math.random() * 0.4;
        ctx.fillStyle = star;
        ctx.beginPath();
        ctx.arc(px, py, Math.max(0.6, size * 0.3), 0, Math.PI * 2);
        ctx.fill();
      } else {
        drawSparkle(px, py, size, Math.random() * Math.PI / 2, star, 0.6 + Math.random() * 0.4);
      }
    }
    resetCtx();
  }

  function renderSegment(from, ctrl, to) {
    const width = brushWidth();
    const color = brushColor();
    if (tool === 'eraser') {
      roundBrush(from, ctrl, to, width, color);
      return;
    }
    switch (currentBrush) {
      case 'smooth': smoothBrush(from, ctrl, to, width, color); break;
      case 'rough': roughBrush(from, ctrl, to, width, color); break;
      case 'oil': oilBrush(from, ctrl, to, width, color); break;
      case 'water': waterBrush(from, ctrl, to, width, color); break;
      case 'neon': neonBrush(from, ctrl, to, width, color); break;
      default: roundBrush(from, ctrl, to, width, color);
    }
  }

  function isDabMode() {
    return tool === 'brush' && DAB_BRUSHES.has(currentBrush);
  }

  function dabSpacing() {
    const w = Math.max(1, currentSize);
    switch (currentBrush) {
      case 'crayon': return Math.max(1.5, w * 0.14);
      case 'texture': return Math.max(1.5, w * 0.16);
      case 'spray': return Math.max(2, w * 0.12);
      case 'glitter': return Math.max(2.5, w * 0.3);
      case 'calli': return Math.max(1, w * 0.08);
      case 'pixel': return Math.max(2, Math.round(w * 0.5) * 0.9);
      default: return 3;
    }
  }

  function stampDab(x, y) {
    const width = currentSize;
    const color = currentColor;
    switch (currentBrush) {
      case 'crayon': crayonDab(x, y, width, color); break;
      case 'texture': textureDab(x, y, width, color); break;
      case 'spray': sprayDab(x, y, width, color); break;
      case 'glitter': sparkleDab(x, y, width, color); break;
      case 'calli': calliDab(x, y, width, color); break;
      case 'pixel': pixelDab(x, y, width, color); break;
      default: break;
    }
  }

  let stampRemain = 0;

  function stampAlong(from, to) {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const dist = Math.hypot(dx, dy);
    if (dist === 0) return;
    const spacing = dabSpacing();
    let pos = stampRemain > 0 ? stampRemain : spacing;
    while (pos <= dist) {
      const t = pos / dist;
      stampDab(from.x + dx * t, from.y + dy * t);
      pos += spacing;
    }
    stampRemain = pos - dist;
  }

  function onPointerDown(event) {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    event.preventDefault();

    if (canvas.setPointerCapture) {
      try { canvas.setPointerCapture(event.pointerId); } catch (_) { /* ignore */ }
    }

    saveHistory();
    drawing = true;
    lastPoint = getPoint(event);
    lastMid = lastPoint;
    stampRemain = 0;
    if (isDabMode()) {
      stampDab(lastPoint.x, lastPoint.y);
    } else {
      renderSegment(lastPoint, lastPoint, lastPoint);
    }
  }

  function onPointerMove(event) {
    if (!drawing) return;
    event.preventDefault();

    const point = getPoint(event);
    if (isDabMode()) {
      stampAlong(lastPoint, point);
      lastPoint = point;
      return;
    }
    const mid = { x: (lastPoint.x + point.x) / 2, y: (lastPoint.y + point.y) / 2 };
    renderSegment(lastMid, lastPoint, mid);
    lastMid = mid;
    lastPoint = point;
  }

  function onPointerUp(event) {
    if (!drawing) return;
    if (!isDabMode() && lastPoint && lastMid && (lastPoint.x !== lastMid.x || lastPoint.y !== lastMid.y)) {
      const mid = { x: (lastMid.x + lastPoint.x) / 2, y: (lastMid.y + lastPoint.y) / 2 };
      renderSegment(lastMid, mid, lastPoint);
    }
    drawing = false;
    lastPoint = null;
    lastMid = null;
    stampRemain = 0;
    if (canvas.hasPointerCapture && canvas.hasPointerCapture(event.pointerId)) {
      canvas.releasePointerCapture(event.pointerId);
    }
  }

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerUp);
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  /* ---------- History ---------- */

  // JPEG snapshots use much less memory than PNG for the undo history.
  function snapshot() {
    return canvas.toDataURL('image/jpeg', 0.9);
  }

  function saveHistory() {
    history.push(snapshot());
    if (history.length > HISTORY_MAX) history.shift();
    redoStack.length = 0;
  }

  function restoreSnapshot(dataUrl) {
    const image = new Image();
    image.onload = () => {
      const rect = canvas.getBoundingClientRect();
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = PAPER_COLOR;
      ctx.fillRect(0, 0, rect.width, rect.height);
      ctx.drawImage(image, 0, 0, rect.width, rect.height);
      ctx.restore();
    };
    image.src = dataUrl;
  }

  function undo() {
    if (history.length === 0) return;
    redoStack.push(snapshot());
    if (redoStack.length > HISTORY_MAX) redoStack.shift();
    restoreSnapshot(history.pop());
  }

  function redo() {
    if (redoStack.length === 0) return;
    history.push(snapshot());
    if (history.length > HISTORY_MAX) history.shift();
    restoreSnapshot(redoStack.pop());
  }

  function clearCanvas() {
    saveHistory();
    const rect = canvas.getBoundingClientRect();
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = PAPER_COLOR;
    ctx.fillRect(0, 0, rect.width, rect.height);
    ctx.restore();
  }

  /* ---------- Gallery ---------- */

  const GALLERY_KEY = 'ayoMenggambar.gallery.v1';
  const GALLERY_MAX = 20;

  const galleryOverlay = document.getElementById('galleryOverlay');
  const galleryGrid = document.getElementById('galleryGrid');
  const galleryEmpty = document.getElementById('galleryEmpty');
  const btnGallery = document.getElementById('btnGallery');
  const btnGalleryClose = document.getElementById('btnGalleryClose');
  const btnNew = document.getElementById('btnNew');
  const toastEl = document.getElementById('toast');

  let gallery = loadGallery();
  let editingId = null;
  let toastTimer = null;
  let galleryMode = 'local';
  let modeChecked = false;

  function loadGallery() {
    try {
      const raw = localStorage.getItem(GALLERY_KEY);
      const list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list : [];
    } catch (_) {
      return [];
    }
  }

  function persistGallery() {
    try {
      localStorage.setItem(GALLERY_KEY, JSON.stringify(gallery));
      return true;
    } catch (_) {
      return false;
    }
  }

  async function fetchServerGallery() {
    try {
      const res = await fetch('api/gallery', { cache: 'no-store' });
      if (!res.ok) return null;
      const data = await res.json();
      return data && Array.isArray(data.items) ? data.items : null;
    } catch (_) {
      return null;
    }
  }

  async function detectMode() {
    if (modeChecked) return galleryMode;
    const items = await fetchServerGallery();
    modeChecked = true;
    if (items) {
      galleryMode = 'server';
      gallery = items;
      persistGallery();
    }
    return galleryMode;
  }

  async function syncFromServer() {
    const items = await fetchServerGallery();
    if (!items) return;
    galleryMode = 'server';
    modeChecked = true;
    gallery = items;
    persistGallery();
    renderGallery();
  }

  async function pushItem(item) {
    try {
      const res = await fetch('api/gallery', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(item)
      });
      return res.ok;
    } catch (_) {
      return false;
    }
  }

  async function deleteServerItem(id) {
    try {
      const res = await fetch('api/gallery/' + encodeURIComponent(id), { method: 'DELETE' });
      return res.ok;
    } catch (_) {
      return false;
    }
  }

  function showToast(text) {
    toastEl.textContent = text;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toastEl.hidden = true; }, 2200);
  }

  function formatTime(ts) {
    const d = new Date(ts);
    const pad = (n) => String(n).padStart(2, '0');
    return pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }

  function fillBlank() {
    const rect = canvas.getBoundingClientRect();
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = PAPER_COLOR;
    ctx.fillRect(0, 0, rect.width, rect.height);
    ctx.restore();
  }

  function applySavedItem(item, existing) {
    if (existing) {
      existing.dataUrl = item.dataUrl;
      existing.updatedAt = item.updatedAt;
    } else {
      gallery.unshift(item);
      if (gallery.length > GALLERY_MAX) gallery.length = GALLERY_MAX;
    }
  }

  async function saveDrawing() {
    const dataUrl = canvas.toDataURL('image/png');
    await detectMode();
    const existing = editingId ? gallery.find((item) => item.id === editingId) : null;
    const savedItem = {
      id: existing ? existing.id : Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      dataUrl: dataUrl,
      updatedAt: Date.now()
    };

    if (galleryMode === 'server') {
      const ok = await pushItem(savedItem);
      if (!ok) {
        showToast('Gagal menyimpan ke galeri situs. Coba lagi.');
        return;
      }
      applySavedItem(savedItem, existing);
      persistGallery();
      editingId = savedItem.id;
      renderGallery();
      openGallery();
      showToast(existing ? 'Perubahan gambar tersimpan!' : 'Gambar tersimpan di galeri!');
      await syncFromServer();
      return;
    }

    const backup = gallery.map((item) => ({ id: item.id, dataUrl: item.dataUrl, updatedAt: item.updatedAt }));
    applySavedItem(savedItem, existing);
    if (!persistGallery()) {
      gallery = backup;
      showToast('Penyimpanan penuh. Hapus gambar lama dulu.');
      return;
    }
    editingId = savedItem.id;
    renderGallery();
    openGallery();
    showToast(existing ? 'Perubahan gambar tersimpan!' : 'Gambar tersimpan di galeri!');
  }

  function renderGallery() {
    galleryGrid.innerHTML = '';
    galleryEmpty.hidden = gallery.length > 0;

    gallery.forEach((item) => {
      const card = document.createElement('div');
      card.className = 'gallery-card';

      const img = document.createElement('img');
      img.src = item.dataUrl;
      img.alt = 'Gambar tersimpan';
      card.appendChild(img);

      const meta = document.createElement('div');
      meta.className = 'gallery-meta';
      meta.textContent = formatTime(item.updatedAt);
      card.appendChild(meta);

      const actions = document.createElement('div');
      actions.className = 'gallery-actions';

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'btn btn-ghost gallery-btn';
      editBtn.title = 'Buka gambar ini untuk diubah';
      editBtn.innerHTML = '<span aria-hidden="true">✏️</span><span>Ubah</span>';
      editBtn.addEventListener('click', () => editItem(item.id));
      actions.appendChild(editBtn);

      const downloadBtn = document.createElement('button');
      downloadBtn.type = 'button';
      downloadBtn.className = 'btn btn-ghost gallery-btn';
      downloadBtn.title = 'Unduh gambar ke perangkat';
      downloadBtn.innerHTML = '<span aria-hidden="true">⬇️</span><span>Unduh</span>';
      downloadBtn.addEventListener('click', () => downloadItem(item));
      actions.appendChild(downloadBtn);

      const deleteBtn = document.createElement('button');
      deleteBtn.type = 'button';
      deleteBtn.className = 'btn btn-ghost gallery-btn gallery-delete';
      deleteBtn.title = 'Hapus dari galeri';
      deleteBtn.setAttribute('aria-label', 'Hapus gambar dari galeri');
      deleteBtn.textContent = '🗑️';
      deleteBtn.addEventListener('click', () => deleteItem(item.id));
      actions.appendChild(deleteBtn);

      card.appendChild(actions);
      galleryGrid.appendChild(card);
    });
  }

  function editItem(id) {
    const item = gallery.find((entry) => entry.id === id);
    if (!item) return;

    const image = new Image();
    image.onload = () => {
      const rect = canvas.getBoundingClientRect();
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = PAPER_COLOR;
      ctx.fillRect(0, 0, rect.width, rect.height);
      ctx.drawImage(image, 0, 0, rect.width, rect.height);
      ctx.restore();
      history.length = 0;
      redoStack.length = 0;
      editingId = item.id;
      closeGallery();
      showToast('Gambar dibuka. Ubah lalu tekan Simpan.');
    };
    image.src = item.dataUrl;
  }

  function downloadItem(item) {
    const link = document.createElement('a');
    link.download = 'gambar-aku-' + item.id + '.png';
    link.href = item.dataUrl;
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  async function deleteItem(id) {
    if (galleryMode === 'server') {
      const ok = await deleteServerItem(id);
      if (!ok) {
        showToast('Gagal menghapus di galeri situs. Coba lagi.');
        return;
      }
    }
    gallery = gallery.filter((entry) => entry.id !== id);
    if (editingId === id) editingId = null;
    persistGallery();
    renderGallery();
    showToast('Gambar dihapus dari galeri.');
  }

  function startNewCanvas() {
    editingId = null;
    history.length = 0;
    redoStack.length = 0;
    fillBlank();
    setTool('brush');
    showToast('Kanvas baru siap!');
  }

  async function openGallery() {
    renderGallery();
    galleryOverlay.hidden = false;
    await syncFromServer();
  }

  function closeGallery() {
    galleryOverlay.hidden = true;
  }

  btnNew.addEventListener('click', startNewCanvas);
  btnGallery.addEventListener('click', openGallery);
  btnGalleryClose.addEventListener('click', closeGallery);
  galleryOverlay.addEventListener('click', (event) => {
    if (event.target === galleryOverlay) closeGallery();
  });

  /* ---------- Tantangan (game mode) ---------- */

  const STARS_KEY = 'ayoMenggambar.stars.v1';
  const CHALLENGES = [
    { emoji: '🐱', title: 'Gambar Kucing', hint: 'Buat kucing lucu dengan telinga dan kumis.', time: 120 },
    { emoji: '🏠', title: 'Gambar Rumah', hint: 'Rumah dengan atap, pintu, dan jendela.', time: 120 },
    { emoji: '🌈', title: 'Gambar Pelangi', hint: 'Busur pelangi dengan banyak warna.', time: 120 },
    { emoji: '🐟', title: 'Gambar Ikan', hint: 'Ikan berenang di air.', time: 120 },
    { emoji: '🌸', title: 'Gambar Bunga', hint: 'Bunga dengan kelopak dan daun.', time: 120 },
    { emoji: '☀️', title: 'Gambar Matahari', hint: 'Matahari tersenyum di langit.', time: 120 },
    { emoji: '🐘', title: 'Gambar Gajah', hint: 'Gajah besar dengan belalai panjang.', time: 120 },
    { emoji: '🚗', title: 'Gambar Mobil', hint: 'Mobil dengan roda dan jendela.', time: 120 },
    { emoji: '🦋', title: 'Gambar Kupu-kupu', hint: 'Kupu-kupu dengan sayap berwarna.', time: 120 },
    { emoji: '🍎', title: 'Gambar Apel', hint: 'Apel merah dengan daun di atasnya.', time: 120 },
    { emoji: '🐦', title: 'Gambar Burung', hint: 'Burung terbang di langit biru.', time: 120 },
    { emoji: '🎂', title: 'Gambar Kue', hint: 'Kue ulang tahun dengan lilin.', time: 120 }
  ];

  const btnChallenge = document.getElementById('btnChallenge');
  const starCountEl = document.getElementById('starCount');
  const challengeOverlay = document.getElementById('challengeOverlay');
  const challengeGrid = document.getElementById('challengeGrid');
  const challengeBar = document.getElementById('challengeBar');
  const challengeEmojiEl = document.getElementById('challengeEmoji');
  const challengeTitleEl = document.getElementById('challengeTitle');
  const challengeHintEl = document.getElementById('challengeHint');
  const challengeTimerEl = document.getElementById('challengeTimer');
  const btnChallengeClose = document.getElementById('btnChallengeClose');
  const btnChallengeDone = document.getElementById('btnChallengeDone');
  const btnChallengeQuit = document.getElementById('btnChallengeQuit');
  const rewardOverlay = document.getElementById('rewardOverlay');
  const rewardStarsEl = document.getElementById('rewardStars');
  const rewardTitleEl = document.getElementById('rewardTitle');
  const rewardTextEl = document.getElementById('rewardText');
  const btnRewardSave = document.getElementById('btnRewardSave');
  const btnRewardAgain = document.getElementById('btnRewardAgain');
  const btnRewardClose = document.getElementById('btnRewardClose');

  let activeChallenge = null;
  let challengeDeadline = 0;
  let challengeTimerId = null;
  let stars = loadStars();

  function loadStars() {
    try {
      const value = Number(localStorage.getItem(STARS_KEY));
      return Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
    } catch (_) {
      return 0;
    }
  }

  function saveStars() {
    try { localStorage.setItem(STARS_KEY, String(stars)); } catch (_) { /* ignore */ }
  }

  function renderStars() {
    starCountEl.textContent = String(stars);
  }

  function formatClock(totalSeconds) {
    const safe = Math.max(0, Math.floor(totalSeconds));
    const minutes = Math.floor(safe / 60);
    const seconds = safe % 60;
    return String(minutes).padStart(2, '0') + ':' + String(seconds).padStart(2, '0');
  }

  function renderChallengeGrid() {
    challengeGrid.innerHTML = '';
    CHALLENGES.forEach((challenge, index) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'challenge-card';
      card.dataset.index = String(index);

      const emoji = document.createElement('span');
      emoji.className = 'challenge-card-emoji';
      emoji.setAttribute('aria-hidden', 'true');
      emoji.textContent = challenge.emoji;

      const title = document.createElement('strong');
      title.textContent = challenge.title;

      const hint = document.createElement('span');
      hint.className = 'challenge-card-hint';
      hint.textContent = challenge.hint;

      const time = document.createElement('span');
      time.className = 'challenge-card-time';
      time.textContent = '⏱️ ' + Math.round(challenge.time / 60) + ' menit';

      card.append(emoji, title, hint, time);
      card.addEventListener('click', () => startChallenge(index));
      challengeGrid.appendChild(card);
    });
  }

  function openChallenges() {
    if (activeChallenge) {
      showToast('Selesaikan atau keluar dari tantangan dulu.');
      return;
    }
    renderChallengeGrid();
    challengeOverlay.hidden = false;
  }

  function closeChallenges() {
    challengeOverlay.hidden = true;
  }

  function startChallenge(index) {
    const challenge = CHALLENGES[index];
    if (!challenge) return;
    closeChallenges();
    editingId = null;
    history.length = 0;
    redoStack.length = 0;
    fillBlank();
    setTool('brush');

    activeChallenge = challenge;
    challengeEmojiEl.textContent = challenge.emoji;
    challengeTitleEl.textContent = challenge.title;
    challengeHintEl.textContent = challenge.hint;
    challengeBar.hidden = false;
    challengeDeadline = Date.now() + challenge.time * 1000;
    updateChallengeTimer();
    clearInterval(challengeTimerId);
    challengeTimerId = setInterval(updateChallengeTimer, 250);
  }

  function updateChallengeTimer() {
    if (!activeChallenge) return;
    const remaining = Math.max(0, Math.ceil((challengeDeadline - Date.now()) / 1000));
    challengeTimerEl.textContent = formatClock(remaining);
    challengeTimerEl.classList.toggle('low', remaining <= 20);
    if (remaining <= 0) finishChallenge(true);
  }

  function stopChallenge() {
    clearInterval(challengeTimerId);
    challengeTimerId = null;
    activeChallenge = null;
    challengeBar.hidden = true;
    challengeTimerEl.classList.remove('low');
  }

  function isCanvasBlank() {
    const width = canvas.width;
    const height = canvas.height;
    if (width === 0 || height === 0) return true;
    const data = ctx.getImageData(0, 0, width, height).data;
    let colored = 0;
    for (let i = 0; i < data.length; i += 16) {
      if (data[i] < 245 || data[i + 1] < 245 || data[i + 2] < 245) {
        colored += 1;
        if (colored > 200) return false;
      }
    }
    return true;
  }

  function finishChallenge(timedOut) {
    if (!activeChallenge) return;
    const challenge = activeChallenge;

    if (isCanvasBlank()) {
      if (timedOut) {
        stopChallenge();
        showToast('Waktu habis! Gambar belum dibuat.');
      } else {
        showToast('Gambar dulu, lalu tekan Selesai.');
      }
      return;
    }

    let earned = 1;
    if (!timedOut) {
      const remaining = Math.max(0, (challengeDeadline - Date.now()) / 1000);
      const ratio = remaining / challenge.time;
      earned = ratio >= 0.6 ? 3 : ratio >= 0.3 ? 2 : 1;
    }

    stopChallenge();
    stars += earned;
    saveStars();
    renderStars();
    showReward(earned, challenge);
  }

  function showReward(earned, challenge) {
    rewardStarsEl.textContent = '⭐'.repeat(earned) + '☆'.repeat(3 - earned);
    rewardTitleEl.textContent = earned === 3 ? 'Luar Biasa!' : earned === 2 ? 'Hebat!' : 'Bagus!';
    rewardTextEl.textContent = 'Kamu menyelesaikan tantangan ' + challenge.emoji + ' ' + challenge.title +
      ' dan dapat ' + earned + ' bintang.';
    rewardOverlay.hidden = false;
  }

  function closeReward() {
    rewardOverlay.hidden = true;
  }

  btnChallenge.addEventListener('click', openChallenges);
  btnChallengeClose.addEventListener('click', closeChallenges);
  challengeOverlay.addEventListener('click', (event) => {
    if (event.target === challengeOverlay) closeChallenges();
  });
  btnChallengeDone.addEventListener('click', () => finishChallenge(false));
  btnChallengeQuit.addEventListener('click', () => {
    stopChallenge();
    showToast('Keluar dari tantangan.');
  });
  btnRewardSave.addEventListener('click', () => {
    closeReward();
    saveDrawing();
  });
  btnRewardAgain.addEventListener('click', () => {
    closeReward();
    openChallenges();
  });
  btnRewardClose.addEventListener('click', () => {
    closeReward();
    showToast('Bintangmu sudah tersimpan!');
  });
  rewardOverlay.addEventListener('click', (event) => {
    if (event.target === rewardOverlay) closeReward();
  });

  /* ---------- Toolbar UI ---------- */

  function setColorFromPicker(color) {
    currentColor = color;
    if (colorChipEl) colorChipEl.style.background = color;
    setTool('brush');
  }

  function setTool(nextTool) {
    tool = nextTool;
    document.getElementById('toolBrush').classList.toggle('active', tool === 'brush');
    document.getElementById('toolEraser').classList.toggle('active', tool === 'eraser');
  }

  const brushListEl = document.getElementById('brushList');
  const sizeRange = document.getElementById('sizeRange');
  const sizeValueEl = document.getElementById('sizeValue');

  function selectBrush(id) {
    currentBrush = id;
    brushListEl.querySelectorAll('.brush-chip').forEach((el) => {
      const active = el.dataset.brush === currentBrush;
      el.classList.toggle('active', active);
      el.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    setTool('brush');
  }

  function renderBrushList() {
    brushListEl.innerHTML = '';
    BRUSHES.forEach((brush) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'brush-chip' + (brush.id === currentBrush ? ' active' : '');
      button.dataset.brush = brush.id;
      button.title = 'Kuas ' + brush.name;
      button.setAttribute('aria-pressed', brush.id === currentBrush ? 'true' : 'false');

      const icon = document.createElement('span');
      icon.className = 'brush-icon';
      icon.setAttribute('aria-hidden', 'true');
      icon.textContent = brush.icon;

      const name = document.createElement('span');
      name.textContent = brush.name;

      button.append(icon, name);
      button.addEventListener('click', () => selectBrush(brush.id));
      brushListEl.appendChild(button);
    });
  }

  function updateSizeUI() {
    sizeRange.value = String(currentSize);
    sizeValueEl.textContent = String(currentSize);
    const pct = ((currentSize - SIZE_MIN) / (SIZE_MAX - SIZE_MIN)) * 100;
    sizeRange.style.setProperty('--track',
      'linear-gradient(to right, #7c5cff 0%, #38bdf8 ' + pct + '%, #2b3242 ' + pct + '%, #2b3242 100%)');
  }

  sizeRange.addEventListener('input', () => {
    let value = Number(sizeRange.value);
    if (!Number.isFinite(value)) value = 16;
    currentSize = Math.max(SIZE_MIN, Math.min(SIZE_MAX, Math.round(value)));
    updateSizeUI();
  });

  document.getElementById('toolBrush').addEventListener('click', () => setTool('brush'));
  document.getElementById('toolEraser').addEventListener('click', () => setTool('eraser'));

  document.getElementById('btnUndo').addEventListener('click', undo);
  document.getElementById('btnRedo').addEventListener('click', redo);
  document.getElementById('btnClear').addEventListener('click', clearCanvas);
  document.getElementById('btnSave').addEventListener('click', saveDrawing);

  document.addEventListener('keydown', (event) => {
    if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
    const key = event.key.toLowerCase();
    if (key === 'z' && !event.shiftKey) {
      event.preventDefault();
      undo();
    } else if (key === 'y' || (key === 'z' && event.shiftKey)) {
      event.preventDefault();
      redo();
    }
  });

  /* ---------- Color picker panel ---------- */

  const overlay = document.getElementById('pickerOverlay');
  const pickerPreview = document.getElementById('pickerPreview');
  const pickerHex = document.getElementById('pickerHex');
  const hueInput = document.getElementById('hue');
  const satInput = document.getElementById('sat');
  const valInput = document.getElementById('val');
  const hueVal = document.getElementById('hueVal');
  const satVal = document.getElementById('satVal');
  const valVal = document.getElementById('valVal');
  const mixAEl = document.getElementById('mixA');
  const mixBEl = document.getElementById('mixB');
  const mixResultEl = document.getElementById('mixResult');
  const mixBOptionsEl = document.getElementById('mixBOptions');
  const ratioInput = document.getElementById('ratio');
  const ratioVal = document.getElementById('ratioVal');
  const btnApplyMix = document.getElementById('btnApplyMix');
  const btnPicker = document.getElementById('btnPicker');
  const btnPickerClose = document.getElementById('btnPickerClose');

  const MIX_B_COLORS = ['#ffffff', '#000000', '#fdd835', '#e53935', '#1e88e5', '#43a047'];

  let pickerH = 0;
  let pickerS = 100;
  let pickerV = 90;
  let mixBColor = MIX_B_COLORS[0];
  let mixRatio = 50;

  function hexToRgb(hex) {
    const clean = hex.replace('#', '');
    return {
      r: parseInt(clean.slice(0, 2), 16),
      g: parseInt(clean.slice(2, 4), 16),
      b: parseInt(clean.slice(4, 6), 16)
    };
  }

  function rgbToHex(rgb) {
    const toHex = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
    return '#' + toHex(rgb.r) + toHex(rgb.g) + toHex(rgb.b);
  }

  function hexToHsv(hex) {
    const rgb = hexToRgb(hex);
    const r = rgb.r / 255;
    const g = rgb.g / 255;
    const b = rgb.b / 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const d = max - min;
    let h = 0;
    if (d !== 0) {
      if (max === r) h = ((g - b) / d) % 6;
      else if (max === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h *= 60;
      if (h < 0) h += 360;
    }
    return {
      h: h,
      s: (max === 0 ? 0 : d / max) * 100,
      v: max * 100
    };
  }

  function hsvToRgb(h, s, v) {
    const c = (v / 100) * (s / 100);
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = v / 100 - c;
    let r = 0, g = 0, b = 0;
    if (h < 60) { r = c; g = x; }
    else if (h < 120) { r = x; g = c; }
    else if (h < 180) { g = c; b = x; }
    else if (h < 240) { g = x; b = c; }
    else if (h < 300) { r = x; b = c; }
    else { r = c; b = x; }
    return {
      r: (r + m) * 255,
      g: (g + m) * 255,
      b: (b + m) * 255
    };
  }

  function hsvToHex() {
    return rgbToHex(hsvToRgb(pickerH, pickerS, pickerV));
  }

  function mixColors(hexA, hexB, percentB) {
    const a = hexToRgb(hexA);
    const b = hexToRgb(hexB);
    const t = percentB / 100;
    return rgbToHex({
      r: a.r + (b.r - a.r) * t,
      g: a.g + (b.g - a.g) * t,
      b: a.b + (b.b - a.b) * t
    });
  }

  function updateMixUI() {
    mixAEl.style.background = currentColor;
    mixBEl.style.background = mixBColor;
    mixResultEl.style.background = mixColors(currentColor, mixBColor, mixRatio);
    ratioVal.textContent = 'A ' + (100 - mixRatio) + '% : B ' + mixRatio + '%';
  }

  function updatePickerUI() {
    const h = Math.round(pickerH);
    const s = Math.round(pickerS);
    const v = Math.round(pickerV);

    hueInput.value = String(h);
    satInput.value = String(s);
    valInput.value = String(v);
    hueVal.textContent = h + '°';
    satVal.textContent = s + '%';
    valVal.textContent = v + '%';

    const hex = hsvToHex();
    pickerPreview.style.background = hex;
    pickerHex.textContent = hex.toUpperCase();

    satInput.style.setProperty('--track',
      'linear-gradient(to right, hsl(' + h + ' 0% ' + v + '%), hsl(' + h + ' 100% ' + v + '%))');
    valInput.style.setProperty('--track',
      'linear-gradient(to right, #000000, hsl(' + h + ' ' + s + '% 100%))');

    updateMixUI();
  }

  function syncPickerFromColor() {
    const hsv = hexToHsv(currentColor);
    pickerH = hsv.h;
    pickerS = hsv.s;
    pickerV = hsv.v;
    updatePickerUI();
  }

  function applyPickerChange() {
    setColorFromPicker(hsvToHex());
    updatePickerUI();
  }

  MIX_B_COLORS.forEach((color) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'mix-b-option' + (color === mixBColor ? ' selected' : '');
    button.style.backgroundColor = color;
    button.title = 'Warna B';
    button.setAttribute('aria-label', 'Pilih warna B ' + color);
    button.addEventListener('click', () => {
      mixBColor = color;
      document.querySelectorAll('.mix-b-option').forEach((el) => el.classList.remove('selected'));
      button.classList.add('selected');
      updateMixUI();
    });
    mixBOptionsEl.appendChild(button);
  });

  hueInput.addEventListener('input', () => {
    pickerH = Number(hueInput.value);
    applyPickerChange();
  });

  satInput.addEventListener('input', () => {
    pickerS = Number(satInput.value);
    applyPickerChange();
  });

  valInput.addEventListener('input', () => {
    pickerV = Number(valInput.value);
    applyPickerChange();
  });

  ratioInput.addEventListener('input', () => {
    mixRatio = Number(ratioInput.value);
    updateMixUI();
  });

  btnApplyMix.addEventListener('click', () => {
    const mixed = mixColors(currentColor, mixBColor, mixRatio);
    setColorFromPicker(mixed);
    syncPickerFromColor();
  });

  function openPicker() {
    syncPickerFromColor();
    overlay.hidden = false;
  }

  function closePicker() {
    overlay.hidden = true;
  }

  btnPicker.addEventListener('click', openPicker);
  btnPickerClose.addEventListener('click', closePicker);
  overlay.addEventListener('click', (event) => {
    if (event.target === overlay) closePicker();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    if (!overlay.hidden) closePicker();
    if (!galleryOverlay.hidden) closeGallery();
    if (!challengeOverlay.hidden) closeChallenges();
    if (!rewardOverlay.hidden) closeReward();
  });

  updatePickerUI();
  renderBrushList();
  updateSizeUI();
  renderChallengeGrid();
  renderStars();
})();
