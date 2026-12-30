const Room = (() => {
  const CELL = 5;
  const FRAME = 70;
  const REACH = 25;
  const GLOW = .45;

  const CREAM = "#fffad8";
  const GOLD = "#ffd98a";
  const WARM = "#d07916";
  const INK = "#2a150e";
  const DARK = "rgb(18 10 6 / .84)";

  const FLICKER = [1, .92, .92, 1, .84, .96, .88];
  const SPARK = [0, 1, 2, 3, 2, 1, 0];

  const room = document.querySelector(".room");
  const canvas = room.querySelector(".fx");
  const paint = canvas.getContext("2d");
  const calm = matchMedia("(prefers-reduced-motion: reduce)");

  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const grainAt = (x, y) => (BAYER[(y & 3) * 4 + (x & 3)] + .5) / 16;

  function trace(shape) {
    const seen = new Map();

    const scale = shape.cell / CELL;
    const left = shape.x * scale, top = shape.y * scale;
    const rows = shape.rows.flatMap((row) => Array(scale).fill([...row].map((mark) => mark.repeat(scale)).join("")));
    const width = Math.max(...rows.map((row) => row.length));
    const height = rows.length;
    let front = [];
    const add = (x, y, ring, list) => {
      const key = x + "," + y;
      if (seen.has(key)) return;
      const cell = { x, y, ring, grain: grainAt(x, y) };
      seen.set(key, cell);
      list.push(cell);
    };

    rows.forEach((row, j) => [...row].forEach((mark, i) => {
      if (mark === "#") add(left + i, top + j, 0, front);
    }));

    const rings = Math.ceil(REACH / CELL);
    for (let ring = 1; ring <= rings; ring++) {
      const next = [];
      for (const { x, y } of front) {
        for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) add(x + i, y + j, ring, next);

        if (ring % 2 === 0) for (const [i, j] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) add(x + i, y + j, ring, next);
      }
      front = next;
    }

    const cx = left + width / 2 - .5;
    const cy = top + height / 2 - .5;
    for (const cell of seen.values()) {
      cell.order = cell.ring || !shape.lit
        ? Math.abs(Math.atan2(cell.x - cx, cell.y - cy)) / Math.PI
        : ((cell.y - top > 10 ? 1 : 0) + (cell.x - left) / width) / 2;
    }
    return { lit: shape.lit, x: left, y: top, width, height, cells: [...seen.values()] };
  }

  const spots = [...room.querySelectorAll(".spot")].map((el) => ({
    el, shape: trace(SHAPES[el.dataset.shape]), on: false, held: false, heat: 0, age: 0,
  }));

  function drawSpot({ shape, heat, age, ...spot }) {
    const on = spot.on || spot.held;
    const still = calm.matches;
    const reach = REACH * heat * (still ? 1 : FLICKER[age % FLICKER.length]);
    const drawn = still || !on ? 1 : age / 4;

    for (const cell of shape.cells) {
      let color = null;
      if (cell.ring > 1) {
        const glow = 1 - ((cell.ring - 1) * CELL) / reach;
        if (cell.grain < glow * GLOW) color = WARM;
      } else if (cell.order <= drawn && (on || cell.grain <= heat)) {
        if (cell.ring === 1) color = shape.lit ? INK : GOLD;
        else if (shape.lit) color = CREAM;
      }
      if (!color) continue;
      paint.fillStyle = color;
      paint.fillRect(cell.x, cell.y, 1, 1);
    }
  }

  let spark = null;
  function drawSpark() {
    const { shape } = spark.spot;
    const x = Math.round(shape.x + shape.width * .85);
    const y = Math.round(shape.y + shape.height * .1);
    const arm = SPARK[spark.age];
    paint.fillStyle = CREAM;
    paint.fillRect(x - arm, y, arm * 2 + 1, 1);
    paint.fillRect(x, y - arm, 1, arm * 2 + 1);
  }

  const NOTES = [
    ["..##", "..#.", "..#.", "###.", "###."],
    [".#####", ".#...#", ".#...#", "##..##", "##..##"],
  ];
  let playing = false;
  let beat = 0;
  let notes = [];
  function drawNotes() {
    for (const note of notes) {
      const x = note.x + [0, 1, 1, 0, -1, -1][(note.age >> 1) % 6];
      const y = 121 - note.age;
      note.shape.forEach((row, j) => [...row].forEach((mark, i) => {
        if (mark !== "#" || grainAt(x + i, y + j) > (30 - note.age) / 10) return;
        paint.fillStyle = INK;
        paint.fillRect(x + i + 1, y + j + 1, 1, 1);
        paint.fillStyle = GOLD;
        paint.fillRect(x + i, y + j, 1, 1);
      }));
    }
  }

  const dark = { on: false, amount: 0, x: 256, y: 144 };
  function drawDark() {
    paint.fillStyle = DARK;
    if (dark.amount >= 1) return paint.fillRect(0, 0, 512, 288);
    const far = Math.hypot(Math.max(dark.x, 512 - dark.x), Math.max(dark.y, 288 - dark.y));
    for (let y = 0; y < 144; y++) {
      for (let x = 0; x < 256; x++) {
        const away = Math.hypot(x * 2 - dark.x, y * 2 - dark.y) / far;
        if (away > 1 - dark.amount * 1.4 + grainAt(x, y) * .4) paint.fillRect(x * 2, y * 2, 2, 2);
      }
    }
  }

  function step() {
    for (const spot of spots) {
      const goal = spot.on ? 1 : spot.held ? .45 : 0;
      if (calm.matches) spot.heat = goal;
      else if (spot.heat < goal) spot.heat = Math.min(goal, spot.heat + .25);
      else spot.heat = Math.max(goal, spot.heat - .34);
      spot.age = spot.heat ? spot.age + 1 : 0;
    }

    const speed = calm.matches ? 1 : dark.on ? .2 : .34;
    dark.amount = Math.min(1, Math.max(0, dark.amount + (dark.on ? speed : -speed)));

    if (spark && ++spark.age >= SPARK.length) spark = null;

    notes = notes.filter((note) => ++note.age < 30);
    if (playing && calm.matches) {
      notes = [{ x: 464, age: 8, shape: NOTES[1] }];
    } else if (playing && beat++ % 9 === 0) {
      notes.push({ x: 450 + Math.floor(Math.random() * 34), age: 0, shape: NOTES[beat % 2] });
    }
  }

  function draw() {
    paint.clearRect(0, 0, 512, 288);
    for (const spot of spots) if (spot.heat) drawSpot(spot);
    if (spark) drawSpark();
    drawNotes();
    if (dark.amount) drawDark();
  }

  let running = false;
  let last = 0;
  function tick(now) {
    if (now - last >= FRAME) {
      last = now;
      step();
      draw();
    }
    const settled = dark.amount === (dark.on ? 1 : 0);
    running = !settled || playing || spark || notes.length > 0 || spots.some((spot) => spot.on || spot.held || spot.heat);
    if (running) requestAnimationFrame(tick);
  }
  function wake() {
    if (running) return;
    running = true;
    requestAnimationFrame(tick);
  }

  function light(spot, on) {
    spot.on = on;
    if (on) spark = null;
    wake();
  }
  for (const spot of spots) {
    spot.el.addEventListener("pointerenter", () => light(spot, true));
    spot.el.addEventListener("pointerleave", () => light(spot, spot.el.matches(":focus-visible")));
    spot.el.addEventListener("focus", () => spot.el.matches(":focus-visible") && light(spot, true));
    spot.el.addEventListener("blur", () => light(spot, false));
  }

  let turn = 0;
  setInterval(() => {
    if (calm.matches || document.hidden || dark.on || spots.some((spot) => spot.on)) return;
    spark = { spot: spots[turn++ % spots.length], age: 0 };
    wake();
  }, 3500);

  return {
    dim(el) {
      const spot = spots.find((s) => s.el === el);
      if (spot) {
        const { x, y, width, height } = spot.shape;
        dark.x = x + width / 2;
        dark.y = y + height / 2;
      }
      dark.on = true;
      for (const s of spots) s.on = false;
      wake();
    },
    undim() {
      dark.on = false;
      wake();
    },

    music(now) {
      playing = now.playing && !now.muted;
      spots.find((spot) => spot.shape.lit).held = now.playing;
      room.classList.toggle("muted", now.muted);
      wake();
    },
  };
})();
