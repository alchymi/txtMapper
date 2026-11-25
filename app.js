'use strict';

const byId = id => document.getElementById(id);
const projection = byId('projection');
const overlay = byId('overlay');
const { width, height } = projection;
const defaultSlices = 4;
const maxSlices = 24;
function regularGrid(columns, rows) {
  const stride = columns + 1;
  return Array.from({ length: stride * (rows + 1) }, (_, index) => [
    (index % stride) / columns, Math.floor(index / stride) / rows
  ]);
}

const fonts = {
  'Arial Black': '"Arial Black", Arial, sans-serif',
  Arial: 'Arial, sans-serif',
  Georgia: 'Georgia, serif',
  Verdana: 'Verdana, sans-serif',
  Impact: 'Impact, sans-serif',
  'Courier New': '"Courier New", monospace',
  Système: 'system-ui, sans-serif'
};
const sides = { left: 'Gauche', right: 'Droite', top: 'Haut', bottom: 'Bas', cycle: 'Alternés' };
const easing = {
  linear: t => t,
  smooth: t => t * t * (3 - 2 * t),
  cubic: t => t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2,
  sine: t => (1 - Math.cos(Math.PI * t)) / 2,
  back: t => 1 + 2.70158 * (t - 1) ** 3 + 1.70158 * (t - 1) ** 2
};
const curves = { linear: 'Linéaire', smooth: 'Doux', cubic: 'Cubique', sine: 'Sinusoïdal', back: 'Rebond léger' };
const standardEffects = {
  slide: 'Glissement', fade: 'Fondu', zoom: 'Zoom', rotate: 'Rotation', wave: 'Vague',
  wipe: 'Révélation par masque', shutters: 'Volets décalés', stretch: 'Étirement élastique',
  echo: 'Traînée typographique', neon: 'Halo néon', rgb: 'Décalage chromatique',
  construction: 'Construction typographique'
};
const motionDesignEffects = { ...motionCompositionEffects, ...motionGraphicEffects };
const motionDesignLabels = Object.fromEntries(
  Object.entries(motionDesignEffects).map(([key, effect]) => [key, effect.label])
);
const effects = { ...standardEffects, ...motionDesignLabels };
const constructionVariants = {
  editorial: 'Affiche éditoriale',
  diagonal: 'Diagonale',
  modular: 'Grille moderniste',
  orbit: 'Orbite',
  monogram: 'Monogramme',
  airport: 'Tableau à palettes'
};
const fields = {
  size: ['Taille (px)', 150, [12, 440, 1]],
  color: ['Couleur du texte', '#c9f785'],
  background: ['Fond', '#000000'],
  entry: ['Entrée', 'left', sides],
  exit: ['Sortie', 'right', sides],
  effect: ['Effet', 'slide', effects],
  constructionVariant: ['Variante', 'editorial', constructionVariants],
  intensity: ['Intensité (%)', 100, [0, 100, 1]],
  direction: ['Défilement central', 'right', { right: 'Vers la droite', left: 'Vers la gauche', top: 'Vers le haut', bottom: 'Vers le bas', fixed: 'Immobile' }],
  enterCurve: ['Easing d’entrée', 'smooth', curves],
  exitCurve: ['Easing de sortie', 'smooth', curves],
  enterTime: ['Entrée (s)', 1, [.1, 20, .1]],
  centerTime: ['Au centre (s)', 2.4, [0, 60, .1]],
  exitTime: ['Sortie (s)', 1, [.1, 20, .1]],
  travel: ['Course centrale (%)', 24, [0, 90, 1]]
};
const defaults = () => ({
  version: 1, lines: 'TXT MAPPER\nLA LUMIÈRE EN MOUVEMENT\nÀ VOUS DE JOUER',
  font: 'Arial Black',
  videoFps: 60,
  columns: defaultSlices, rows: defaultSlices,
  points: regularGrid(defaultSlices, defaultSlices),
  ...Object.fromEntries(Object.entries(fields).map(([key, [, value]]) => [key, value]))
});
const storageKey = 'txtmapper-config-v1';
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const sliceCount = value => Number.isFinite(value)
  ? clamp(Math.round(value), 1, maxSlices) : defaultSlices;
function normalize(raw) {
  if (!raw || raw.version !== 1 || typeof raw.lines !== 'string') {
    throw new Error('Le fichier ne contient pas une configuration TxtMapper valide.');
  }
  const config = defaults();
  config.lines = raw.lines;
  if (raw.videoFps === 30) config.videoFps = 30;
  if (Object.hasOwn(fonts, raw.font) || Object.hasOwn(googleFonts, raw.font)) config.font = raw.font;
  for (const [key, [, , options]] of Object.entries(fields)) {
    const value = raw[key];
    if (Array.isArray(options)) {
      if (Number.isFinite(value)) config[key] = clamp(value, options[0], options[1]);
    } else if (options ? Object.hasOwn(options, value) : /^#[\da-f]{6}$/i.test(value)) {
      config[key] = value;
    }
  }
  config.columns = sliceCount(raw.columns);
  config.rows = sliceCount(raw.rows);
  config.points = regularGrid(config.columns, config.rows);
  if (Array.isArray(raw.points) && raw.points.length === config.points.length &&
      raw.points.every(point => Array.isArray(point) && point.length === 2 && point.every(Number.isFinite))) {
    config.points = raw.points.map(point => point.map(value => clamp(value, 0, 1)));
  }
  return config;
}
let config = defaults();
try {
  const saved = localStorage.getItem(storageKey);
  if (saved) config = normalize(JSON.parse(saved));
} catch {}
let lines = [];
let elapsed = 0;
let previousTime;
let playing = !matchMedia('(prefers-reduced-motion: reduce)').matches;
if (!playing) elapsed = config.enterTime + config.centerTime / 2;
let selected = -1;
let pointer = null;
let recording = null;
let saveTimer;
let revision = 0;
const status = message => { byId('status').textContent = message; };
const parseLines = value => value.split(/\r\n?|\n/).map(line => line.trim()).filter(Boolean);
const duration = settings => settings.enterTime + settings.centerTime + settings.exitTime;
function persist() {
  revision++;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try { localStorage.setItem(storageKey, JSON.stringify(config)); } catch {}
  }, 150);
}
const fontSearch = byId('font-search');
const fontSelect = byId('font');
const fontStatus = byId('font-status');
const googleNames = Object.keys(googleFonts);
const fontSheets = new Map();
let fontRequest = 0;
let fontLoading = false;
const fontKey = value => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
function filterFonts() {
  const query = fontKey(fontSearch.value.trim());
  const groups = [
    ['Polices système', Object.keys(fonts)],
    ['Google Fonts', googleNames]
  ];
  const options = [];
  for (const [label, families] of groups) {
    const group = document.createElement('optgroup');
    group.label = label;
    for (const name of families) {
      if (name === config.font || fontKey(name).includes(query)) group.append(new Option(name, name));
    }
    if (group.childElementCount) options.push(group);
  }
  fontSelect.replaceChildren(...options);
  fontSelect.value = config.font;
}
function loadFontSheet(family) {
  if (fontSheets.has(family)) return fontSheets.get(family);
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  const weight = googleFonts[family];
  const params = new URLSearchParams({ family: family + (weight ? ':wght@' + weight : '') });
  link.href = 'https://fonts.googleapis.com/css2?' + params;
  const loaded = new Promise((resolve, reject) => {
    const timeout = setTimeout(reject, 8000);
    link.onload = () => { clearTimeout(timeout); resolve(); };
    link.onerror = () => { clearTimeout(timeout); reject(); };
  }).catch(error => {
    link.remove();
    fontSheets.delete(family);
    throw error;
  });
  fontSheets.set(family, loaded);
  document.head.append(link);
  return loaded;
}
function canvasFont(family, size) {
  const system = fonts[family];
  const weight = system ? 800 : googleFonts[family] || 400;
  const stack = system || JSON.stringify(family) + ', Arial, sans-serif';
  return weight + ' ' + size + 'px ' + stack;
}
function reportFont(message) {
  fontStatus.textContent = message;
  fontStatus.hidden = !message;
}
async function prepareFont() {
  const request = ++fontRequest;
  const family = config.font;
  fontLoading = !Object.hasOwn(fonts, family);
  if (!fontLoading) {
    reportFont('');
    return;
  }
  reportFont('Chargement de ' + family + '…');
  try {
    await loadFontSheet(family);
    if (request !== fontRequest) return;
    const faces = await document.fonts.load(canvasFont(family, config.size), config.lines || 'A');
    if (!faces.length) throw new Error('Police indisponible');
    if (request === fontRequest) reportFont('');
  } catch {
    if (request === fontRequest) reportFont('Police Google indisponible. Affichage avec une police de secours.');
  } finally {
    if (request === fontRequest) {
      fontLoading = false;
      revision++;
    }
  }
}
fontSearch.addEventListener('input', filterFonts);
fontSelect.addEventListener('change', () => {
  config.font = fontSelect.value;
  prepareFont();
  persist();
});
function syncControls() {
  byId('lines').value = config.lines;
  lines = parseLines(config.lines);
  for (const key of Object.keys(fields)) byId(key).value = config[key];
  syncEffectControls();
  fontSearch.value = '';
  filterFonts();
  prepareFont();
  byId('columns').value = config.columns;
  byId('rows').value = config.rows;
  byId('video-fps').value = config.videoFps;
}
function syncEffectControls() {
  byId('constructionVariant').closest('label').hidden = config.effect !== 'construction';
}
function resampleGrid(columns, rows) {
  const oldColumns = config.columns;
  const oldRows = config.rows;
  const stride = oldColumns + 1;
  return regularGrid(columns, rows).map(([u, v]) => {
    const col = Math.min(Math.floor(u * oldColumns), oldColumns - 1);
    const row = Math.min(Math.floor(v * oldRows), oldRows - 1);
    const x = u * oldColumns - col;
    const y = v * oldRows - row;
    const index = row * stride + col;
    const a = config.points[index];
    const d = config.points[index + stride + 1];
    // Use the same diagonal and barycentric weights as the WebGL mesh.
    const b = config.points[index + (x >= y ? 1 : stride)];
    return a.map((value, axis) =>
      clamp(value * (1 - Math.max(x, y)) + b[axis] * Math.abs(x - y) + d[axis] * Math.min(x, y), 0, 1));
  });
}
for (const axis of ['columns', 'rows']) {
  const input = byId(axis);
  input.min = 1;
  input.max = maxSlices;
  input.addEventListener('change', () => {
    const next = Number.isFinite(input.valueAsNumber) ? sliceCount(input.valueAsNumber) : config[axis];
    input.value = next;
    if (next === config[axis]) return;
    const columns = axis === 'columns' ? next : config.columns;
    const rows = axis === 'rows' ? next : config.rows;
    config = { ...config, columns, rows, points: resampleGrid(columns, rows) };
    selected = -1;
    overlay.hidden ? toggleGrid(true, false) : showGrid();
    persist();
  });
}
for (const [index, [key, [caption, , options]]] of Object.entries(fields).entries()) {
  const label = document.createElement('label');
  label.textContent = caption;
  const control = document.createElement(options && !Array.isArray(options) ? 'select' : 'input');
  control.id = key;
  if (control instanceof HTMLSelectElement) {
    if (key === 'effect') {
      for (const [groupName, groupOptions] of [['Motion design', motionDesignLabels], ['Effets classiques', standardEffects]]) {
        const group = document.createElement('optgroup');
        group.label = groupName;
        for (const [value, title] of Object.entries(groupOptions)) group.append(new Option(title, value));
        control.append(group);
      }
    } else {
      for (const [value, title] of Object.entries(options)) control.add(new Option(title, value));
    }
  } else if (options) {
    control.type = 'number';
    [control.min, control.max, control.step] = options;
  } else {
    control.type = 'color';
  }
  control.addEventListener('input', () => {
    if (Array.isArray(options)) {
      if (!Number.isFinite(control.valueAsNumber)) return;
      config[key] = clamp(control.valueAsNumber, options[0], options[1]);
    } else {
      config[key] = control.value;
    }
    if (key === 'effect') syncEffectControls();
    persist();
  });
  control.addEventListener('change', () => { control.value = config[key]; });
  label.append(control);
  byId(index < 3 ? 'appearance' : 'motion').append(label);
}
byId('lines').addEventListener('input', event => {
  config.lines = event.target.value;
  lines = parseLines(config.lines);
  prepareFont();
  elapsed = 0;
  persist();
});
syncControls();

const source = document.createElement('canvas');
source.width = width;
source.height = height;
const ink = source.getContext('2d', { alpha: false });
const guide = overlay.getContext('2d');
const vectors = { left: [-1, 0], right: [1, 0], top: [0, -1], bottom: [0, 1], fixed: [0, 0] };
const oppositeSides = { left: 'right', right: 'left', top: 'bottom', bottom: 'top', fixed: 'left' };
const sideOrder = ['left', 'top', 'right', 'bottom'];
const interpolate = (from, to, fraction) => from.map((value, axis) => value + (to[axis] - value) * fraction);
function centerProgress(t) {
  // Reduce the speed through the midpoint to 12% of the average, keeping it positive.
  return t + .88 * Math.sin(2 * Math.PI * t) / (2 * Math.PI);
}
function motionDesignProgress(settings, frame) {
  if (!settings.centerTime) return frame.visibility;
  const arrival = .62;
  const departure = .86;
  if (frame.entering) return frame.visibility * arrival;
  if (frame.exiting) return frame.visibility * departure;
  const centeredTime = frame.phase - settings.enterTime;
  const remaining = settings.centerTime - centeredTime;
  const buildDuration = Math.min(.58, settings.centerTime * .55);
  const releaseDuration = Math.min(.32, settings.centerTime * .35);
  const build = easing.smooth(clamp(centeredTime / buildDuration, 0, 1));
  const release = easing.smooth(clamp(remaining / releaseDuration, 0, 1));
  return Math.min(arrival + (1 - arrival) * build, departure + (1 - departure) * release);
}
const graphemeSegmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
const boardAlphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
function boardNoise(row, column, tick, index, length) {
  let state = (Math.imul(tick + 1, 374761393) ^ Math.imul(row + 1, 668265263) ^
    Math.imul(column + 1, 1274126177) ^ Math.imul(index + 1, 2246822519)) >>> 0;
  let text = '';
  for (let i = 0; i < length; i++) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    text += boardAlphabet[(state >>> 16) % boardAlphabet.length];
  }
  return text;
}

function drawAirportBoard(settings, message, frame, strength) {
  const { phase, visibility, index, sequence, maxWidth } = frame;
  const scrambleAt = settings.enterTime * .72;
  const revealAt = settings.centerTime
    ? settings.enterTime + Math.min(.16, settings.centerTime * .12)
    : settings.enterTime * .87;
  const lockedAt = settings.enterTime + Math.min(.9, settings.centerTime * .48);
  const reveal = easing.smooth(clamp((phase - revealAt) / (lockedAt - revealAt), 0, 1));
  const readable = phase < scrambleAt;
  const locked = reveal === 1;
  const cadence = 8 + strength * 8;
  const flipTime = Math.max(0, (phase - scrambleAt) * cadence);
  const tick = Math.floor(flipTime);
  const flip = locked ? 1 : .55 + .45 * Math.abs(2 * (flipTime - tick) - 1);
  const boardWidth = maxWidth * .94;
  const rowHeight = 57;
  const titleBand = 178;
  const boardOpacity = Math.min(1, strength * 3);
  const opacity = boardOpacity * visibility;
  const subtitleSize = clamp(settings.size * .25, 30, 48);

  if (boardOpacity < 1) {
    ink.globalAlpha = 1 - boardOpacity;
    ink.fillText(message, 0, 0, maxWidth);
  }
  if (!opacity) return;

  ink.lineWidth = 1;
  ink.strokeStyle = settings.color;
  ink.globalAlpha = opacity * .23;
  ink.beginPath();
  for (const y of [-titleBand / 2, titleBand / 2]) {
    ink.moveTo(-boardWidth / 2, y);
    ink.lineTo(boardWidth / 2, y);
  }
  ink.stroke();

  const columns = 4;
  const rows = 10;
  const cellWidth = boardWidth / columns;
  ink.font = canvasFont(settings.font, Math.round(subtitleSize));
  for (let row = 0; row < rows; row++) {
    const side = row < rows / 2 ? -1 : 1;
    const distance = side < 0 ? rows / 2 - row - 1 : row - rows / 2;
    const y = side * (titleBand / 2 + rowHeight * (distance + .5));
    const rowTick = locked ? Math.floor(tick / (8 + row % 3)) : tick;
    ink.save();
    ink.translate(0, y);
    if (!readable && !locked && (row + tick) % 3 === 0) ink.scale(1, flip);
    ink.globalAlpha = opacity * (readable ? .48 : locked ? .28 : .61) * (row % 2 ? .7 : 1);
    for (let col = 0; col < columns; col++) {
      const x = (col + .5) * cellWidth - boardWidth / 2;
      const entry = sequence[(index + row * 3 + col) % sequence.length];
      const content = readable ? entry : boardNoise(row, col, rowTick, index, 13);
      ink.fillText(content, x, 0, cellWidth * .88);
    }
    ink.restore();
  }

  const titleSize = clamp(settings.size * .78, 58, 145);
  ink.font = canvasFont(settings.font, Math.round(titleSize));
  const titleWidth = boardWidth * .95;
  const tiles = 24;
  const resolved = Math.floor(reveal * tiles) / tiles;
  const split = titleWidth * (resolved - .5);
  if (!locked) {
    ink.save();
    ink.beginPath();
    ink.rect(split, -titleBand / 2, titleWidth / 2 - split, titleBand);
    ink.clip();
    if (!readable) ink.scale(1, flip);
    ink.globalAlpha = opacity * (readable ? .44 : .72);
    const strip = readable ? sequence[(index + 1) % sequence.length] : boardNoise(rows, 0, tick, index, tiles);
    ink.fillText(strip, 0, 0, titleWidth);
    ink.restore();
  }
  if (resolved > 0) {
    ink.save();
    if (!locked) {
      ink.beginPath();
      ink.rect(-titleWidth / 2, -titleBand / 2, titleWidth * resolved, titleBand);
      ink.clip();
    }
    ink.globalAlpha = opacity;
    ink.fillText(message, 0, 0, titleWidth);
    ink.restore();
  }
}

const constructionLayouts = {
  editorial: {
    title: { x: 0, y: 0, size: 76, angle: Math.PI / 2, width: 691 },
    notes: [[-700, 175], [465, -255]],
    letters: [
      { x: -435, y: -110, size: 680, angle: -.09, dx: -1, dy: -.55, delay: 0 },
      { x: 375, y: 110, size: 620, angle: .13, dx: 1, dy: .55, delay: .14 },
      { x: -205, y: 246, size: 290, angle: -1.32, dx: -.25, dy: 1, delay: .29 }
    ]
  },
  diagonal: {
    title: { x: 0, y: 286, size: 78, angle: -.28, width: 1050 },
    notes: [[-640, -272], [440, 225]],
    letters: [
      { x: -450, y: 125, size: 550, angle: -.24, dx: -1, dy: .85, delay: 0 },
      { x: -20, y: -55, size: 480, angle: -.24, dx: -.55, dy: .7, delay: .16 },
      { x: 385, y: -215, size: 390, angle: -.24, dx: -.25, dy: .45, delay: .32 }
    ]
  },
  modular: {
    title: { x: 0, y: 0, size: 82, angle: 0, width: 1050 },
    notes: [[-650, 325], [430, -347]],
    letters: [
      { x: -375, y: -195, size: 236, angle: 0, dx: 0, dy: -1, delay: 0 },
      { x: 0, y: -195, size: 236, angle: 0, dx: 0, dy: -1, delay: .08 },
      { x: 375, y: -195, size: 236, angle: 0, dx: 0, dy: -1, delay: .16 },
      { x: 375, y: 195, size: 236, angle: 0, dx: 0, dy: 1, delay: .24 },
      { x: 0, y: 195, size: 236, angle: 0, dx: 0, dy: 1, delay: .32 },
      { x: -375, y: 195, size: 236, angle: 0, dx: 0, dy: 1, delay: .40 }
    ]
  },
  orbit: {
    title: { x: 0, y: 12, size: 82, angle: 0, width: 620 },
    notes: [[-654, -260], [425, 250]],
    orbit: true,
    letters: [
      { x: -180, y: -270, size: 255, angle: -.31, dx: -.4, dy: -1, delay: 0 },
      { x: 335, y: -210, size: 300, angle: .33, dx: .8, dy: -.7, delay: .10 },
      { x: 490, y: 115, size: 320, angle: .85, dx: 1, dy: .45, delay: .20 },
      { x: 35, y: 284, size: 240, angle: -.15, dx: .1, dy: 1, delay: .29 },
      { x: -455, y: 118, size: 355, angle: -.67, dx: -1, dy: .45, delay: .38 }
    ]
  },
  monogram: {
    title: { x: 0, y: 320, size: 78, angle: 0, width: 950 },
    notes: [[-625, 115], [410, -180]],
    initials: true,
    letters: [
      { x: -120, y: -60, size: 700, angle: -.16, dx: -1, dy: -.25, delay: 0 },
      { x: 140, y: -65, size: 660, angle: .16, dx: 1, dy: .25, delay: .23, outline: true }
    ]
  }
};
function drawConstruction(settings, message, frame, strength) {
  const { visibility, phase, maxWidth } = frame;
  const layout = constructionLayouts[settings.constructionVariant];
  const words = message.trim().split(/\s+/);
  const glyphSource = layout.initials && words.length > 1
    ? words.map(word => graphemeSegmenter.segment(word).containing(0).segment).join(' ')
    : message;
  const glyphs = [...graphemeSegmenter.segment(glyphSource)]
    .map(({ segment }) => segment)
    .filter(glyph => /[\p{L}\p{N}\p{S}]/u.test(glyph));
  if (!glyphs.length) glyphs.push(message);
  const scale = clamp(Math.sqrt(settings.size / 150), .45, 1.25);
  const compositionOpacity = Math.min(1, strength * 3);
  if (compositionOpacity < 1) {
    ink.globalAlpha = 1 - compositionOpacity;
    ink.fillText(message, 0, 0, maxWidth);
  }
  const rotation = layout.orbit ? Math.sin(phase * .9) * .055 * strength : 0;
  ink.save();
  if (rotation) ink.rotate(rotation);
  for (const [index, slot] of layout.letters.entries()) {
    const glyphIndex = layout.initials ? index % glyphs.length : Math.floor(index * glyphs.length / layout.letters.length);
    const glyph = glyphs[glyphIndex];
    const progress = easing.smooth(clamp((visibility - slot.delay) / (1 - slot.delay), 0, 1));
    const spread = (1 - progress) * strength;
    const float = Math.sin(phase * 1.3 + index * 2) * 5 * strength;
    ink.save();
    ink.translate((slot.x + slot.dx * 260 * spread) * scale, (slot.y + slot.dy * 210 * spread + float) * scale);
    ink.rotate(slot.angle + slot.dx * .8 * spread);
    ink.font = canvasFont(settings.font, Math.round(slot.size * scale * (1 - .22 * spread)));
    ink.globalAlpha = compositionOpacity * progress * (index < 3 ? .91 - index * .16 : .64);
    if (slot.outline) {
      ink.strokeStyle = settings.color;
      ink.lineWidth = 5 * scale;
      ink.lineJoin = 'round';
      ink.strokeText(glyph, 0, 0, slot.size * scale);
    } else {
      ink.fillText(glyph, 0, 0, slot.size * scale);
    }
    ink.restore();
  }
  ink.restore();
  const titleProgress = easing.smooth(clamp((visibility - .16) / .84, 0, 1));
  const title = layout.title;
  ink.save();
  ink.globalAlpha = compositionOpacity * titleProgress;
  ink.translate(title.x * scale, (title.y - 45 * (1 - titleProgress) * strength) * scale);
  ink.rotate(title.angle - .28 * (1 - titleProgress) * strength);
  ink.font = canvasFont(settings.font, Math.round(title.size * scale));
  ink.fillText(message, 0, 0, title.width);
  ink.restore();

  ink.font = canvasFont(settings.font, Math.round(21 * scale));
  ink.textAlign = 'left';
  ink.globalAlpha = compositionOpacity * titleProgress ** 2 * .76;
  // Short word groups form the fine type beside each large letter.
  const wordsPerLine = words.length > 6 ? 2 : 1;
  const linesPerBlock = 3;
  for (let offset = 0; offset < Math.min(words.length, 2 * linesPerBlock * wordsPerLine); offset += wordsPerLine) {
    const row = offset / wordsPerLine;
    const [x, y] = layout.notes[Math.floor(row / linesPerBlock)];
    ink.fillText(words.slice(offset, offset + wordsPerLine).join(' '), x * scale, (y + (row % linesPerBlock) * 27) * scale, 230 * scale);
  }
}
function drawEffect(settings, message, frame) {
  const { horizontal, vertical, visibility, phase, maxWidth, halfHeight } = frame;
  const strength = settings.intensity / 100;
  const fill = (x = 0, y = 0) => ink.fillText(message, x, y, maxWidth);
  ink.fillStyle = settings.color;
  if (!strength) {
    fill();
    return;
  }
  if (Object.hasOwn(motionDesignEffects, settings.effect)) {
    // Continue the transformation after the text has reached the visible area.
    const visibility = motionDesignProgress(settings, frame);
    motionDesignEffects[settings.effect].draw(ink, settings, message, { ...frame, visibility }, strength);
    return;
  }
  const transition = strength * (1 - visibility);
  switch (settings.effect) {
    case 'construction':
      if (settings.constructionVariant === 'airport') drawAirportBoard(settings, message, frame, strength);
      else drawConstruction(settings, message, frame, strength);
      return;
    case 'fade':
      ink.globalAlpha = 1 - transition;
      break;
    case 'rotate':
      ink.rotate(transition * Math.PI * .65);
      break;
    case 'zoom':
      ink.scale(1 - .65 * transition, 1 - .65 * transition);
      break;
    case 'wave':
      ink.translate(0, Math.sin(phase * 5) * settings.size * .18 * visibility * strength);
      break;
    case 'wipe': {
      if (!transition) break;
      const bounds = Math.min(maxWidth / 2, frame.halfWidth) + settings.size * .15;
      const slice = 2 * (horizontal ? bounds : halfHeight) * (1 - transition);
      ink.beginPath();
      if (horizontal) ink.rect(horizontal > 0 ? bounds - slice : -bounds, -halfHeight, slice, 2 * halfHeight);
      else ink.rect(-bounds, vertical > 0 ? halfHeight - slice : -halfHeight, 2 * bounds, slice);
      ink.clip();
      break;
    }
    case 'shutters': {
      if (!transition) break;
      const stripeHeight = halfHeight / 3;
      for (let stripe = 0; stripe < 6; stripe++) {
        const top = -halfHeight + stripe * stripeHeight;
        const delay = stripe / 20;
        const offset = clamp(transition / (1 - delay), 0, 1);
        ink.save();
        ink.beginPath();
        ink.rect(-maxWidth, top, 2 * maxWidth, stripeHeight);
        ink.clip();
        ink.globalAlpha = 1 - offset;
        fill((horizontal || (stripe % 2 ? 1 : -1)) * settings.size * .65 * offset);
        ink.restore();
      }
      return;
    }
    case 'stretch': {
      const stretch = transition * (.65 + .35 * Math.sin(visibility * 4 * Math.PI));
      const length = 1 + .65 * stretch;
      const thickness = 1 - .45 * stretch;
      ink.scale(horizontal ? length : thickness, horizontal ? thickness : length);
      ink.globalAlpha = 1 - transition;
      break;
    }
    case 'echo': {
      const distance = settings.size * strength * (.04 + .15 * (1 - visibility));
      for (let copy = 3; copy >= 1; copy--) {
        ink.globalAlpha = strength * visibility * (.29 - .055 * copy);
        fill(horizontal * distance * copy, vertical * distance * copy);
      }
      ink.globalAlpha = 1 - transition;
      break;
    }
    case 'neon':
      ink.shadowColor = settings.color;
      ink.shadowBlur = settings.size * strength * (.12 + .04 * Math.sin(phase * 3));
      break;
    case 'rgb': {
      const offset = settings.size * strength * (.012 + .1 * (1 - visibility)) * (.75 + .25 * Math.sin(phase * 12));
      ink.globalAlpha = .55 * strength * visibility;
      ink.fillStyle = '#ff4399';
      fill(offset, -offset / 4);
      ink.fillStyle = '#27eaff';
      fill(-offset, offset / 4);
      ink.fillStyle = settings.color;
      ink.globalAlpha = 1 - transition;
      break;
    }
  }
  fill();
}
function paint(settings, sequence, time) {
  ink.fillStyle = settings.background;
  ink.fillRect(0, 0, width, height);
  if (!sequence.length) return -1;

  const span = duration(settings);
  const index = Math.floor(time / span) % sequence.length;
  const phase = time % span;
  const message = sequence[index];
  ink.font = canvasFont(settings.font, settings.size);
  ink.textAlign = 'center';
  ink.textBaseline = 'middle';
  const maxWidth = width * .88;
  const metrics = ink.measureText(message);
  const halfWidth = Math.min(metrics.width, maxWidth) / 2;
  const halfHeight = Math.max(settings.size, metrics.actualBoundingBoxAscent, metrics.actualBoundingBoxDescent);
  const margin = Math.hypot(halfWidth, halfHeight) + 48;
  const edge = side => {
    const [x, y] = vectors[side];
    return [width / 2 + x * (width / 2 + margin), height / 2 + y * (height / 2 + margin)];
  };
  const drift = vectors[settings.direction].map((value, axis) =>
    value * [width, height][axis] * settings.travel / 200);
  const start = [width / 2 - drift[0], height / 2 - drift[1]];
  const end = [width / 2 + drift[0], height / 2 + drift[1]];
  const entering = phase < settings.enterTime;
  const exiting = phase >= settings.enterTime + settings.centerTime;
  const centralEnd = settings.centerTime ? end : start;
  let center;
  let visibility = 1;
  let effectSide = oppositeSides[settings.direction];
  if (entering) {
    const fraction = easing[settings.enterCurve](phase / settings.enterTime);
    effectSide = settings.entry === 'cycle' ? sideOrder[index % 4] : settings.entry;
    center = interpolate(edge(effectSide), start, fraction);
    visibility = clamp(fraction, 0, 1);
  } else if (!exiting) {
    const progress = (phase - settings.enterTime) / settings.centerTime;
    center = interpolate(start, end, centerProgress(progress));
  } else {
    const fraction = easing[settings.exitCurve]((phase - settings.enterTime - settings.centerTime) / settings.exitTime);
    const exitSide = settings.exit === 'cycle' ? sideOrder[(index + 2) % 4] : settings.exit;
    center = interpolate(centralEnd, edge(exitSide), fraction);
    effectSide = oppositeSides[exitSide];
    visibility = clamp(1 - fraction, 0, 1);
  }
  ink.save();
  ink.translate(...center);
  const [horizontal, vertical] = vectors[effectSide];
  drawEffect(settings, message, {
    horizontal, vertical, visibility, phase, maxWidth, halfWidth, halfHeight, index, sequence, entering, exiting
  });
  ink.restore();
  return index;
}

function createRenderer() {
  const gl = projection.getContext('webgl', { alpha: false, antialias: true });
  if (!gl) throw new Error('Activez WebGL dans le navigateur pour afficher la projection.');
  const program = gl.createProgram();
  const shaders = [
    [gl.VERTEX_SHADER, 'attribute vec2 point; attribute vec2 uv; varying vec2 tex; void main(){ tex=uv; gl_Position=vec4(point.x*2.0-1.0,1.0-point.y*2.0,0.0,1.0); }'],
    [gl.FRAGMENT_SHADER, 'precision mediump float; varying vec2 tex; uniform sampler2D frame; void main(){ gl_FragColor=texture2D(frame,tex); }']
  ];
  for (const [type, code] of shaders) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, code);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error('Impossible de préparer le rendu WebGL.');
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error('Impossible de préparer le rendu WebGL.');
  gl.useProgram(program);
  const bindAttribute = (name, data, usage) => {
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, usage);
    const location = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, 2, gl.FLOAT, false, 0, 0);
    return buffer;
  };
  const uvBuffer = bindAttribute('uv', new Float32Array(), gl.STATIC_DRAW);
  const mesh = bindAttribute('point', new Float32Array(), gl.DYNAMIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  let meshColumns = 0;
  let meshRows = 0;
  let positions;
  let indexCount;
  function setTopology(columns, rows) {
    const stride = columns + 1;
    const uv = new Float32Array(regularGrid(columns, rows).flat());
    positions = new Float32Array(uv.length);
    const indices = [];
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < columns; col++) {
        const a = row * stride + col;
        indices.push(a, a + 1, a + stride + 1, a, a + stride + 1, a + stride);
      }
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, uvBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, uv, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh);
    gl.bufferData(gl.ARRAY_BUFFER, positions.byteLength, gl.DYNAMIC_DRAW);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
    indexCount = indices.length;
    meshColumns = columns;
    meshRows = rows;
  }
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const axis of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, axis, gl.CLAMP_TO_EDGE);
  for (const filter of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, filter, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.viewport(0, 0, width, height);
  gl.clearColor(0, 0, 0, 1);
  return ({ columns, rows, points }) => {
    if (columns !== meshColumns || rows !== meshRows) setTopology(columns, rows);
    points.forEach(([x, y], index) => {
      positions[2 * index] = x;
      positions[2 * index + 1] = y;
    });
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, positions);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawElements(gl.TRIANGLES, indexCount, gl.UNSIGNED_SHORT, 0);
  };
}

let render;
try { render = createRenderer(); } catch (error) { status(error.message); }
projection.addEventListener('webglcontextlost', event => {
  event.preventDefault();
  render = null;
  if (recording) {
    recording.failed = true;
    stopRecording();
  }
  status('Le rendu WebGL a été interrompu.');
});
projection.addEventListener('webglcontextrestored', () => {
  try {
    render = createRenderer();
    revision++;
    status('');
  } catch (error) { status(error.message); }
});

function showGrid() {
  if (overlay.hidden) return;
  const { clientWidth: viewWidth, clientHeight: viewHeight } = overlay;
  const pixelRatio = Math.min(devicePixelRatio || 1, 2);
  const pixelWidth = Math.round(viewWidth * pixelRatio);
  const pixelHeight = Math.round(viewHeight * pixelRatio);
  if (!pixelWidth || !pixelHeight) return;
  if (overlay.width !== pixelWidth || overlay.height !== pixelHeight) {
    overlay.width = pixelWidth;
    overlay.height = pixelHeight;
  }
  guide.setTransform(pixelWidth / viewWidth, 0, 0, pixelHeight / viewHeight, 0, 0);
  guide.clearRect(0, 0, viewWidth, viewHeight);
  const stride = config.columns + 1;
  guide.strokeStyle = '#a5eaffb0';
  guide.lineWidth = 1;
  guide.beginPath();
  config.points.forEach(([x, y], index) => {
    for (const neighbor of [index % stride < config.columns ? index + 1 : -1, index + stride]) {
      if (neighbor < 0 || neighbor >= config.points.length) continue;
      const [nextX, nextY] = config.points[neighbor];
      guide.moveTo(x * viewWidth, y * viewHeight);
      guide.lineTo(nextX * viewWidth, nextY * viewHeight);
    }
  });
  guide.stroke();
  config.points.forEach(([x, y], index) => {
    guide.beginPath();
    guide.arc(x * viewWidth, y * viewHeight, index === selected ? 7 : 4, 0, 2 * Math.PI);
    guide.fillStyle = index === selected ? '#c9f785' : '#acebff';
    guide.fill();
  });
}
function toggleGrid(visible = overlay.hidden, focus = true) {
  if (!visible && document.activeElement === overlay) byId('stage').focus();
  overlay.hidden = !visible;
  byId('grid').setAttribute('aria-pressed', String(visible));
  byId('grid').textContent = visible ? 'Masquer la grille' : 'Modifier la grille';
  if (visible && focus) overlay.focus();
  showGrid();
}
function movePoint(x, y) {
  config.points[selected] = [clamp(x, 0, 1), clamp(y, 0, 1)];
  showGrid();
  persist();
}
overlay.addEventListener('pointerdown', event => {
  if (pointer !== null) return;
  const rect = overlay.getBoundingClientRect();
  let distance = 25;
  selected = -1;
  config.points.forEach(([x, y], index) => {
    const separation = Math.hypot(event.clientX - rect.left - x * rect.width, event.clientY - rect.top - y * rect.height);
    if (separation < distance) {
      selected = index;
      distance = separation;
    }
  });
  if (selected !== -1) {
    pointer = event.pointerId;
    overlay.setPointerCapture(pointer);
  }
  showGrid();
});
overlay.addEventListener('pointermove', event => {
  if (pointer !== event.pointerId || selected < 0) return;
  const rect = overlay.getBoundingClientRect();
  movePoint((event.clientX - rect.left) / rect.width, (event.clientY - rect.top) / rect.height);
});
overlay.addEventListener('lostpointercapture', event => {
  if (pointer === event.pointerId) pointer = null;
});
overlay.addEventListener('keydown', event => {
  const arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  if (event.key === 'PageDown' || event.key === 'PageUp') {
    event.preventDefault();
    const count = config.points.length;
    const step = event.key === 'PageDown' ? 1 : -1;
    selected = selected < 0 ? (step === 1 ? 0 : count - 1) : (selected + step + count) % count;
    showGrid();
  }
  if (!arrows[event.key]) return;
  event.preventDefault();
  if (selected < 0) selected = 0;
  const [x, y] = config.points[selected];
  const [dx, dy] = arrows[event.key];
  const step = event.shiftKey ? .01 : .001;
  movePoint(x + dx * step, y + dy * step);
});

function updatePlayback() {
  byId('play').textContent = playing ? 'Pause' : 'Lire';
}
function togglePlayback() {
  playing = !playing;
  updatePlayback();
}
const studio = byId('studio');
const settingsPanel = byId('controls');
const panelHead = byId('panel-head');
let panelDrag = null;
function placePanel(left, top) {
  settingsPanel.style.left = clamp(left, 0, Math.max(0, studio.clientWidth - settingsPanel.offsetWidth)) + 'px';
  settingsPanel.style.top = clamp(top, 0, Math.max(0, studio.clientHeight - settingsPanel.offsetHeight)) + 'px';
  settingsPanel.style.right = 'auto';
}
function keepPanelVisible() {
  if (settingsPanel.hidden || !settingsPanel.style.left) return;
  placePanel(settingsPanel.offsetLeft, settingsPanel.offsetTop);
}
panelHead.addEventListener('pointerdown', event => {
  if (event.button !== 0 || panelDrag) return;
  panelDrag = {
    id: event.pointerId,
    x: event.clientX - settingsPanel.offsetLeft,
    y: event.clientY - settingsPanel.offsetTop
  };
  panelHead.setPointerCapture(event.pointerId);
});
panelHead.addEventListener('pointermove', event => {
  if (panelDrag?.id !== event.pointerId) return;
  placePanel(event.clientX - panelDrag.x, event.clientY - panelDrag.y);
});
panelHead.addEventListener('lostpointercapture', event => {
  if (panelDrag?.id === event.pointerId) panelDrag = null;
});
new ResizeObserver(() => {
  keepPanelVisible();
  showGrid();
}).observe(studio);

function togglePanel() {
  settingsPanel.hidden = !settingsPanel.hidden;
  studio.classList.toggle('controls-hidden', settingsPanel.hidden);
  byId('panel').textContent = settingsPanel.hidden ? 'Afficher les réglages' : 'Masquer les réglages';
  byId('panel').setAttribute('aria-expanded', String(!settingsPanel.hidden));
  if (settingsPanel.hidden && document.fullscreenElement === studio) {
    (overlay.hidden ? byId('stage') : overlay).focus();
  }
  keepPanelVisible();
}
let overlayFocus;
function toggleOverlays() {
  const active = document.activeElement;
  const hidden = studio.classList.toggle('overlays-hidden');
  if (hidden) {
    overlayFocus = active;
    byId('stage').focus();
  } else {
    keepPanelVisible();
    showGrid();
    if (overlayFocus?.isConnected) overlayFocus.focus();
    overlayFocus = null;
  }
}
async function fullscreen() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else {
      await studio.requestFullscreen();
      (overlay.hidden || studio.classList.contains('overlays-hidden') ? byId('stage') : overlay).focus();
    }
  } catch {
    status('Le navigateur n’a pas pu activer le plein écran.');
  }
}
document.addEventListener('fullscreenchange', () => {
  byId('fullscreen').textContent = document.fullscreenElement === studio ? 'Quitter le plein écran' : 'Plein écran';
});
byId('play').onclick = togglePlayback;
byId('restart').onclick = () => { elapsed = 0; };
byId('panel').onclick = togglePanel;
byId('fullscreen').onclick = fullscreen;
byId('grid').onclick = () => toggleGrid();
byId('reset').onclick = () => {
  config.points = regularGrid(config.columns, config.rows);
  selected = -1;
  showGrid();
  persist();
};
document.addEventListener('keydown', event => {
  if (event.repeat || event.ctrlKey || event.metaKey || event.altKey ||
      event.target.closest?.('input, textarea, select')) return;
  const key = event.key.toLowerCase();
  const actions = { g: () => toggleGrid(), h: togglePanel, o: toggleOverlays, f: fullscreen, ' ': togglePlayback };
  if (key === ' ' && event.target.closest?.('button')) return;
  if ((key === 'g' || key === 'h') && studio.classList.contains('overlays-hidden')) return;
  if (Object.hasOwn(actions, key)) {
    event.preventDefault();
    actions[key]();
  }
});
updatePlayback();

function download(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
byId('save').onclick = () => download(
  new Blob([JSON.stringify(config, null, 2)], { type: 'application/json' }), 'txtmapper.json');
byId('load').onclick = () => byId('file').click();
byId('file').onchange = async event => {
  const file = event.target.files[0];
  event.target.value = '';
  if (!file) return;
  try {
    config = normalize(JSON.parse(await file.text()));
    selected = -1;
    elapsed = 0;
    syncControls();
    showGrid();
    persist();
    status('Configuration importée.');
  } catch (error) {
    status(error instanceof SyntaxError ? 'Ce fichier JSON est illisible.' : error.message);
  }
};

function stopRecording() {
  const recorder = recording?.recorder;
  if (recorder && recorder.state !== 'inactive') recorder.stop();
}
const recordButton = byId('record');
const frameRateInput = byId('video-fps');
frameRateInput.onchange = () => {
  config.videoFps = Number(frameRateInput.value);
  persist();
};
function finishExport() {
  recording = null;
  lastTime = -1;
  recordButton.disabled = false;
  recordButton.textContent = 'Exporter la séquence en vidéo';
}
const yieldToBrowser = () => new Promise(resolve => setTimeout(resolve, 0));
async function exportFixedRate(job, encoderConfig) {
  const { fps, settings, sequence } = job;
  const frameCount = Math.max(1, Math.ceil(job.span * fps - 1e-7));
  const muxer = createWebm({ width, height, fps, frameCount });
  let failure;
  const encoder = new VideoEncoder({
    output(chunk) {
      try { muxer.add(chunk); } catch (error) { failure = error; }
    },
    error(error) { failure = error; }
  });
  function checkExport() {
    if (failure) throw failure;
    if (job.failed || !render) throw new Error('Le rendu WebGL a été interrompu.');
  }
  try {
    encoder.configure(encoderConfig);
    let previousProgress = -1;
    for (let index = 0; index < frameCount; index++) {
      while (encoder.encodeQueueSize > 5) {
        await yieldToBrowser();
        checkExport();
      }
      checkExport();
      renderFrame(settings, sequence, index / fps);
      const timestamp = Math.round(index * 1e6 / fps);
      const duration = Math.round((index + 1) * 1e6 / fps) - timestamp;
      const image = new VideoFrame(projection, { timestamp, duration, alpha: 'discard' });
      try {
        encoder.encode(image, { keyFrame: index % (2 * fps) === 0 });
      } finally {
        image.close();
      }
      const progress = Math.floor((index + 1) * 100 / frameCount);
      if (progress !== previousProgress) {
        status('Export vidéo · ' + fps + ' i/s · ' + progress + ' %');
        previousProgress = progress;
      }
      if (index % 4 === 3) await yieldToBrowser();
    }
    await encoder.flush();
    checkExport();
    download(muxer.finish(), 'txtmapper.webm');
    status('Vidéo exportée · ' + fps + ' i/s.');
  } finally {
    if (encoder.state !== 'closed') encoder.close();
  }
}
recordButton.onclick = async () => {
  if (recording) return;
  if (!render) {
    status('L’export vidéo est indisponible dans ce navigateur.');
    return;
  }
  if (!lines.length) {
    status('Ajoutez au moins un texte avant d’enregistrer.');
    return;
  }
  if (fontLoading) {
    status('Patientez pendant le chargement de la police.');
    return;
  }
  const settings = structuredClone(config);
  const sequence = [...lines];
  const job = {
    settings, sequence, span: duration(settings) * sequence.length, fps: settings.videoFps,
    time: 0, currentIndex: -1, failed: false
  };
  recording = job;
  recordButton.disabled = true;
  recordButton.textContent = 'Export vidéo en cours…';
  status('Préparation de l’export vidéo…');
  try {
    const encoderConfig = {
      codec: 'vp8', width, height, framerate: job.fps,
      bitrate: job.fps === 60 ? 12_000_000 : 8_000_000, latencyMode: 'quality'
    };
    const support = window.VideoEncoder && window.VideoFrame
      ? await VideoEncoder.isConfigSupported(encoderConfig).catch(() => null) : null;
    if (job.failed || !render) throw new Error('Le rendu WebGL a été interrompu.');
    if (support?.supported) {
      await exportFixedRate(job, support.config);
      finishExport();
    } else {
      if (!projection.captureStream || !window.MediaRecorder) {
        throw new Error('L’export vidéo est indisponible dans ce navigateur.');
      }
      startLiveExport(job);
    }
  } catch (error) {
    finishExport();
    status(job.failed ? 'Le rendu WebGL a été interrompu.' : 'Export vidéo impossible. ' + error.message);
  }
};
function startLiveExport(job) {
  let stream;
  try {
    renderFrame(job.settings, job.sequence, 0);
    stream = projection.captureStream(job.fps);
    const mimeType = ['video/webm;codecs=vp8', 'video/webm', 'video/mp4']
      .find(type => MediaRecorder.isTypeSupported(type));
    const recorder = new MediaRecorder(stream, { ...(mimeType && { mimeType }), videoBitsPerSecond: 8_000_000 });
    const chunks = [];
    job.recorder = recorder;
    recorder.ondataavailable = event => {
      if (event.data.size) chunks.push(event.data);
    };
    recorder.onerror = () => {
      job.failed = true;
      status('L’enregistrement vidéo a échoué.');
    };
    recorder.onstop = () => {
      stream.getTracks().forEach(track => track.stop());
      finishExport();
      if (job.failed) return;
      if (!chunks.length) {
        status('L’enregistrement est vide.');
        return;
      }
      const type = recorder.mimeType || chunks[0].type || 'video/webm';
      download(new Blob(chunks, { type }), 'txtmapper.' + (type.includes('mp4') ? 'mp4' : 'webm'));
      status('Vidéo exportée en temps réel. La cadence peut varier.');
    };
    recorder.start(1000);
    status('Export en temps réel · jusqu’à ' + job.fps + ' i/s.');
  } catch (error) {
    stream?.getTracks().forEach(track => track.stop());
    throw error;
  }
}
document.addEventListener('visibilitychange', () => {
  if (!recording?.recorder || recording.recorder.state === 'inactive') return;
  recording.lastTick = undefined;
  if (document.hidden && recording.recorder.state === 'recording') {
    recording.recorder.pause();
    status('Export en pause. Revenez dans cet onglet pour reprendre.');
  } else if (!document.hidden && recording.recorder.state === 'paused') {
    recording.currentIndex = -1;
    recording.recorder.resume();
  }
});

function renderFrame(settings, sequence, time) {
  const index = paint(settings, sequence, time);
  render(settings);
  const label = index < 0 ? 'Aucun texte' : 'Texte ' + (index + 1) + ' / ' + sequence.length;
  if (byId('position').textContent !== label) byId('position').textContent = label;
  return index;
}
function recordLiveFrame(job, now) {
  if (job.recorder.state !== 'recording' || document.hidden) return;
  const delta = job.lastTick === undefined ? 0 : clamp((now - job.lastTick) / 1000, 0, .1);
  job.lastTick = now;
  job.time += delta;
  if (job.time >= job.span + 1 / job.fps) {
    stopRecording();
    return;
  }
  // Keep the last frame available for a capture interval before closing the stream.
  const time = Math.min(job.time, job.span - .00001);
  const index = renderFrame(job.settings, job.sequence, time);
  if (index !== job.currentIndex) {
    job.currentIndex = index;
    status('Export en temps réel · Texte ' + (index + 1) + ' / ' + job.sequence.length);
  }
}
let lastTime = -1;
let lastRevision = -1;
function frame(now) {
  if (render) {
    if (recording) {
      if (recording.recorder) recordLiveFrame(recording, now);
      lastTime = -1;
    } else {
      if (playing && previousTime !== undefined) elapsed += clamp((now - previousTime) / 1000, 0, .1);
      if (elapsed !== lastTime || revision !== lastRevision) {
        renderFrame(config, lines, elapsed);
        lastTime = elapsed;
        lastRevision = revision;
      }
    }
  }
  previousTime = now;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
