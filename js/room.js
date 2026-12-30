const PIXEL_SIZE = 5;
const FRAME_TIME = 70;
const GLOW_SIZE = 5;
const GLOW_STRENGTH = 0.45;
const NOTE_LIFETIME = 30;
const TOUR_STEP = 700;

const colors = {
  cream: '#fffad8',
  gold: '#ffd98a',
  glow: '#d07916',
  ink: '#2a150e',
  dark: 'rgb(18 10 6 / 0.84)',
};

const flicker = [1, 0.92, 0.92, 1, 0.84, 0.96, 0.88];
const sparkSizes = [0, 1, 2, 3, 2, 1, 0];
const noteSway = [0, 1, 1, 0, -1, -1];
const ditherPattern = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

const noteShapes = [
  ['..##', '..#.', '..#.', '###.', '###.'],
  ['.#####', '.#...#', '.#...#', '##..##', '##..##'],
];

const sides = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const corners = [[1, 1], [-1, 1], [1, -1], [-1, -1]];

const canvas = document.querySelector('.fx');
const ctx = canvas.getContext('2d');

function dither(x, y) {
  return (ditherPattern[(y % 4) * 4 + (x % 4)] + 0.5) / 16;
}

function fillPixel(x, y, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, 1, 1);
}

function createSpot(element) {
  const shape = shapes[element.dataset.shape];
  const scale = shape.cell / PIXEL_SIZE;
  const spot = {
    element,
    isText: shape.lit,
    left: shape.x * scale,
    top: shape.y * scale,
    width: shape.rows[0].length * scale,
    height: shape.rows.length * scale,
    hovered: false,
    playing: false,
    shown: false,
    brightness: 0,
    age: 0,
  };
  spot.pixels = getPixels(spot, shape.rows, scale);
  return spot;
}

function getPixels(spot, rows, scale) {
  const pixels = [];
  const taken = new Set();

  function add(x, y, ring) {
    const key = x + ',' + y;
    if (taken.has(key)) return;
    taken.add(key);
    pixels.push({ x, y, ring, delay: getDelay(spot, x, y, ring) });
  }

  for (let y = 0; y < spot.height; y++) {
    for (let x = 0; x < spot.width; x++) {
      const row = rows[Math.floor(y / scale)];
      if (row[Math.floor(x / scale)] === '#') add(spot.left + x, spot.top + y, 0);
    }
  }

  for (let ring = 1; ring <= GLOW_SIZE; ring++) {
    const directions = ring % 2 === 0 ? [...sides, ...corners] : sides;
    for (const pixel of pixels.filter(pixel => pixel.ring === ring - 1)) {
      for (const [x, y] of directions) add(pixel.x + x, pixel.y + y, ring);
    }
  }
  return pixels;
}

function getDelay(spot, x, y, ring) {
  if (spot.isText && ring === 0) {
    const line = y - spot.top > 10 ? 1 : 0;
    return (line + (x - spot.left) / spot.width) / 2;
  }
  const centerX = spot.left + spot.width / 2 - 0.5;
  const centerY = spot.top + spot.height / 2 - 0.5;
  return Math.abs(Math.atan2(x - centerX, y - centerY)) / Math.PI;
}

function isActive(spot) {
  return spot.hovered || spot.playing || spot.shown;
}

function drawSpot(spot) {
  const active = isActive(spot);
  let glowSize = GLOW_SIZE * spot.brightness;
  let progress = 1;
  if (!reducedMotion.matches) {
    glowSize *= flicker[spot.age % flicker.length];
    if (active) progress = spot.age / 4;
  }

  for (const pixel of spot.pixels) {
    const grain = dither(pixel.x, pixel.y);
    if (pixel.ring > 1) {
      const glow = 1 - (pixel.ring - 1) / glowSize;
      if (grain < glow * GLOW_STRENGTH) fillPixel(pixel.x, pixel.y, colors.glow);
      continue;
    }

    const visible = active || grain <= spot.brightness;
    if (!visible || pixel.delay > progress) continue;
    if (pixel.ring === 1) fillPixel(pixel.x, pixel.y, spot.isText ? colors.ink : colors.gold);
    else if (spot.isText) fillPixel(pixel.x, pixel.y, colors.cream);
  }
}

function drawSpark() {
  const x = Math.round(spark.spot.left + spark.spot.width * 0.85);
  const y = Math.round(spark.spot.top + spark.spot.height * 0.1);
  const size = sparkSizes[spark.age];
  ctx.fillStyle = colors.cream;
  ctx.fillRect(x - size, y, size * 2 + 1, 1);
  ctx.fillRect(x, y - size, 1, size * 2 + 1);
}

function drawNote(note) {
  const left = note.x + noteSway[Math.floor(note.age / 2) % noteSway.length];
  const top = 121 - note.age;
  const opacity = (NOTE_LIFETIME - note.age) / 10;

  for (let row = 0; row < note.shape.length; row++) {
    for (let column = 0; column < note.shape[row].length; column++) {
      const x = left + column;
      const y = top + row;
      if (note.shape[row][column] !== '#' || dither(x, y) > opacity) continue;
      fillPixel(x + 1, y + 1, colors.ink);
      fillPixel(x, y, colors.gold);
    }
  }
}

function drawDarkness() {
  ctx.fillStyle = colors.dark;
  if (darkness.amount === 1) {
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    return;
  }

  const farthestX = Math.max(darkness.x, canvas.width - darkness.x);
  const farthestY = Math.max(darkness.y, canvas.height - darkness.y);
  const farthest = Math.hypot(farthestX, farthestY);
  for (let y = 0; y < canvas.height; y += 2) {
    for (let x = 0; x < canvas.width; x += 2) {
      const distance = Math.hypot(x - darkness.x, y - darkness.y) / farthest;
      const edge = 1 - darkness.amount * 1.4 + dither(x / 2, y / 2) * 0.4;
      if (distance > edge) ctx.fillRect(x, y, 2, 2);
    }
  }
}

const spots = [...document.querySelectorAll('.spot')].map(createSpot);
const darkness = { on: false, amount: 0, x: 256, y: 144 };
let spark = null;
let nextSpark = 0;
let notes = [];
let notesPlaying = false;
let noteTimer = 0;
let animating = false;
let lastFrame = 0;
let tourTimer = 0;

function updateSpot(spot) {
  let target = 0;
  if (spot.playing) target = 0.45;
  if (spot.hovered || spot.shown) target = 1;

  if (reducedMotion.matches) spot.brightness = target;
  else if (spot.brightness < target) spot.brightness = Math.min(target, spot.brightness + 0.25);
  else spot.brightness = Math.max(target, spot.brightness - 0.34);

  if (spot.brightness > 0) spot.age++;
  else spot.age = 0;
}

function updateDarkness() {
  if (reducedMotion.matches) darkness.amount = darkness.on ? 1 : 0;
  else if (darkness.on) darkness.amount = Math.min(1, darkness.amount + 0.2);
  else darkness.amount = Math.max(0, darkness.amount - 0.34);
}

function updateSpark() {
  if (!spark) return;
  spark.age++;
  if (spark.age === sparkSizes.length) spark = null;
}

function updateNotes() {
  for (const note of notes) note.age++;
  notes = notes.filter(note => note.age < NOTE_LIFETIME);
  if (!notesPlaying) return;

  if (reducedMotion.matches) {
    notes = [{ x: 464, age: 8, shape: noteShapes[1] }];
    return;
  }
  if (noteTimer % 9 === 0) {
    const x = 450 + Math.floor(Math.random() * 34);
    notes.push({ x, age: 0, shape: noteShapes[(noteTimer + 1) % 2] });
  }
  noteTimer++;
}

function updateRoom() {
  spots.forEach(updateSpot);
  updateDarkness();
  updateSpark();
  updateNotes();
}

function drawRoom() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  spots.filter(spot => spot.brightness > 0).forEach(drawSpot);
  if (spark) drawSpark();
  notes.forEach(drawNote);
  if (darkness.amount > 0) drawDarkness();
}

function needsAnimation() {
  const darknessTarget = darkness.on ? 1 : 0;
  if (darkness.amount !== darknessTarget) return true;
  if (spark || notesPlaying || notes.length > 0) return true;
  return spots.some(spot => isActive(spot) || spot.brightness > 0);
}

function animate(time) {
  if (time - lastFrame >= FRAME_TIME) {
    lastFrame = time;
    updateRoom();
    drawRoom();
  }
  animating = needsAnimation();
  if (animating) requestAnimationFrame(animate);
}

function startAnimation() {
  if (animating) return;
  animating = true;
  requestAnimationFrame(animate);
}

function setHovered(spot, hovered) {
  spot.hovered = hovered;
  if (hovered) spark = null;
  startAnimation();
}

function setShown(spot, shown) {
  spot.shown = shown;
  spot.element.classList.toggle('shown', shown);
  startAnimation();
}

function showNextSpot(waiting) {
  if (document.hidden) {
    tourTimer = setTimeout(showNextSpot, TOUR_STEP, waiting);
    return;
  }
  for (const spot of spots) setShown(spot, spot === waiting[0]);
  if (waiting.length > 0) tourTimer = setTimeout(showNextSpot, TOUR_STEP, waiting.slice(1));
}

function startTour() {
  if (darkness.on) return;
  const leftToRight = [...spots].sort((a, b) => a.left - b.left);
  tourTimer = setTimeout(showNextSpot, TOUR_STEP, leftToRight);
}

function stopTour() {
  clearTimeout(tourTimer);
  for (const spot of spots) setShown(spot, false);
}

function darkenRoom(element) {
  stopTour();
  const spot = spots.find(spot => spot.element === element);
  darkness.on = true;
  darkness.x = spot.left + spot.width / 2;
  darkness.y = spot.top + spot.height / 2;
  for (const spot of spots) spot.hovered = false;
  startAnimation();
}

function brightenRoom() {
  darkness.on = false;
  startAnimation();
}

function showMusicInRoom(playing) {
  notesPlaying = playing;
  spots.find(spot => spot.isText).playing = playing;
  startAnimation();
}

for (const spot of spots) {
  const { element } = spot;
  element.addEventListener('pointerenter', () => setHovered(spot, true));
  element.addEventListener('pointerleave', () => setHovered(spot, element.matches(':focus-visible')));
  element.addEventListener('blur', () => setHovered(spot, false));
  element.addEventListener('focus', () => {
    if (element.matches(':focus-visible')) setHovered(spot, true);
  });
}

window.addEventListener('load', startTour);

document.querySelector('main').addEventListener('click', () => {
  get('hint').classList.add('gone');
}, { once: true });

setInterval(() => {
  if (reducedMotion.matches || document.hidden || darkness.on) return;
  if (spots.some(spot => spot.hovered || spot.shown)) return;
  spark = { spot: spots[nextSpark], age: 0 };
  nextSpark = (nextSpark + 1) % spots.length;
  startAnimation();
}, 3500);
