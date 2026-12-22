(() => {
  'use strict';

  const canvas = document.getElementById('canvas');
  const ctx = canvas.getContext('2d');
  const colorChipEl = document.getElementById('colorChip');
  const DEFAULT_COLOR = '#e53935';

  const HISTORY_MAX = 15;
  const PAPER_COLOR = '#ffffff';

  let tool = 'brush';
  let currentColor = DEFAULT_COLOR;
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

  function selectSize(size, button) {
    currentSize = size;
    document.querySelectorAll('.size').forEach((el) => el.classList.remove('active'));
    button.classList.add('active');
  }

  document.getElementById('toolBrush').addEventListener('click', () => setTool('brush'));
  document.getElementById('toolEraser').addEventListener('click', () => setTool('eraser'));

  document.querySelectorAll('.size').forEach((button) => {
    button.addEventListener('click', () => selectSize(Number(button.dataset.size), button));
  });

  document.getElementById('btnUndo').addEventListener('click', undo);
  document.getElementById('btnClear').addEventListener('click', clearCanvas);
  document.getElementById('btnSave').addEventListener('click', saveDrawing);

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
  });

  updatePickerUI();
})();
