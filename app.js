(() => {
  'use strict';

  const canvas = document.getElementById('canvas');
  const ctx = canvas.getContext('2d');
  const paletteEl = document.getElementById('palette');

  const COLORS = [
    '#e53935', '#fb8c00', '#fdd835', '#43a047',
    '#00acc1', '#1e88e5', '#5e35b1', '#d81b60',
    '#8d6e63', '#212121', '#9e9e9e', '#ffffff'
  ];

  const HISTORY_MAX = 15;
  const PAPER_COLOR = '#ffffff';

  let tool = 'brush';
  let currentColor = COLORS[0];
  let currentSize = 16;
  let drawing = false;
  let lastPoint = null;
  let dpr = 1;
  const history = [];

  /* ---------- Canvas size ---------- */

  function setupCanvasSize() {
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(1, Math.round(rect.width));
    const height = Math.max(1, Math.round(rect.height));
    const ratio = window.devicePixelRatio || 1;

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

  if ('ResizeObserver' in window) {
    new ResizeObserver(() => {
      if (!drawing) setupCanvasSize();
    }).observe(canvas);
  } else {
    window.addEventListener('resize', setupCanvasSize);
  }

  /* ---------- Drawing ---------- */

  function getPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top
    };
  }

  function applyBrushStyle() {
    if (tool === 'eraser') {
      ctx.strokeStyle = PAPER_COLOR;
      ctx.fillStyle = PAPER_COLOR;
      ctx.lineWidth = currentSize * 2;
    } else {
      ctx.strokeStyle = currentColor;
      ctx.fillStyle = currentColor;
      ctx.lineWidth = currentSize;
    }
  }

  function drawDot(point) {
    applyBrushStyle();
    ctx.beginPath();
    ctx.arc(point.x, point.y, ctx.lineWidth / 2, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawLine(from, to) {
    applyBrushStyle();
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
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
    drawDot(lastPoint);
  }

  function onPointerMove(event) {
    if (!drawing) return;
    event.preventDefault();

    const point = getPoint(event);
    drawLine(lastPoint, point);
    lastPoint = point;
  }

  function onPointerUp(event) {
    if (!drawing) return;
    drawing = false;
    lastPoint = null;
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

  function saveHistory() {
    history.push(canvas.toDataURL('image/png'));
    if (history.length > HISTORY_MAX) history.shift();
  }

  function undo() {
    if (history.length === 0) return;
    const dataUrl = history.pop();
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

  function clearCanvas() {
    saveHistory();
    const rect = canvas.getBoundingClientRect();
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = PAPER_COLOR;
    ctx.fillRect(0, 0, rect.width, rect.height);
    ctx.restore();
  }

  function saveImage() {
    const link = document.createElement('a');
    link.download = 'gambar-aku-' + Date.now() + '.png';
    link.href = canvas.toDataURL('image/png');
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  /* ---------- Toolbar UI ---------- */

  function selectColor(color, button) {
    currentColor = color;
    document.querySelectorAll('.swatch').forEach((el) => el.classList.remove('selected'));
    button.classList.add('selected');
    setTool('brush');
    syncPickerFromColor();
  }

  function setColorFromPicker(color) {
    currentColor = color;
    document.querySelectorAll('.swatch').forEach((el) => el.classList.remove('selected'));
    setTool('brush');
  }

  function setTool(nextTool) {
    tool = nextTool;
    document.getElementById('toolBrush').classList.toggle('active', tool === 'brush');
    document.getElementById('toolEraser').classList.toggle('active', tool === 'eraser');
  }

  function selectSize(size, button) {
    currentSize = size;
    document.querySelectorAll('.size').forEach((el) => el.classList.remove('active'));
    button.classList.add('active');
  }

  COLORS.forEach((color, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'swatch' + (index === 0 ? ' selected' : '');
    button.style.backgroundColor = color;
    button.title = 'Warna ' + (index + 1);
    button.setAttribute('aria-label', 'Warna ' + (index + 1));
    button.addEventListener('click', () => selectColor(color, button));
    paletteEl.appendChild(button);
  });

  document.getElementById('toolBrush').addEventListener('click', () => setTool('brush'));
  document.getElementById('toolEraser').addEventListener('click', () => setTool('eraser'));

  document.querySelectorAll('.size').forEach((button) => {
    button.addEventListener('click', () => selectSize(Number(button.dataset.size), button));
  });

  document.getElementById('btnUndo').addEventListener('click', undo);
  document.getElementById('btnClear').addEventListener('click', clearCanvas);
  document.getElementById('btnSave').addEventListener('click', saveImage);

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
    if (event.key === 'Escape' && !overlay.hidden) closePicker();
  });

  updatePickerUI();
})();
