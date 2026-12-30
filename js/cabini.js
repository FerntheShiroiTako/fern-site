const FRAME_ANGLE = 15;
const FRAME_WIDTH = 72;
const FRAME_COUNT = 24;
const TURN_SPEED = 75;
const MODEL_SIZE = 144;
const OUTLINE_COLOR = [15, 11, 10, 255];

const cabiniPage = get('cabini');
const model = get('model');
const strip = get('strip');

let angle = 0;
let targetAngle = null;
let turnRequest = null;
let lastTurn = 0;
let modelRequested = false;
let drawModel = null;

function getVisibleAngle() {
  return ((angle % 360) + 360) % 360;
}

function drawCabini() {
  const frame = getVisibleAngle() / FRAME_ANGLE;
  model.style.setProperty('--view', Math.round(frame) % FRAME_COUNT);
  strip.style.setProperty('--slide', Math.round(frame * FRAME_WIDTH) + 'px');
  if (drawModel) drawModel();
}

function stopTurning() {
  cancelAnimationFrame(turnRequest);
  turnRequest = null;
  targetAngle = null;
  model.setAttribute('aria-valuenow', Math.round(getVisibleAngle()));
}

function startTurning(target = null) {
  stopTurning();
  targetAngle = target;
  lastTurn = performance.now();
  turnRequest = requestAnimationFrame(turn);
}

function turn(time) {
  turnRequest = requestAnimationFrame(turn);
  const elapsed = time - lastTurn;
  if (elapsed < 40) return;
  lastTurn = time;

  if (targetAngle === null) {
    angle += TURN_SPEED * Math.min(elapsed, 100) / 1000;
  } else {
    angle += (targetAngle - angle) * 0.35;
    if (Math.abs(targetAngle - angle) < 0.5) {
      angle = targetAngle;
      stopTurning();
    }
  }
  drawCabini();
}

function setAngle(newAngle) {
  angle = newAngle;
  stopTurning();
  drawCabini();
}

function makeDraggable(element, getDegreesPerPixel, onTap) {
  let drag = null;

  element.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    drag = {
      startX: event.clientX,
      startAngle: angle,
      wasTurning: turnRequest !== null,
      moved: false,
    };
    element.setPointerCapture(event.pointerId);
    stopTurning();
  });

  element.addEventListener('pointermove', event => {
    if (!drag) return;
    const distance = event.clientX - drag.startX;
    if (Math.abs(distance) > 4) drag.moved = true;
    if (drag.moved) setAngle(drag.startAngle + distance * getDegreesPerPixel());
  });

  element.addEventListener('pointerup', event => {
    if (drag && !drag.moved) onTap(event, drag.wasTurning);
    drag = null;
  });

  element.addEventListener('pointercancel', () => {
    drag = null;
  });
}

function toggleTurning(event, wasTurning) {
  if (!wasTurning) startTurning();
}

function turnToClickedFrame(event) {
  const box = strip.getBoundingClientRect();
  const distance = event.clientX - (box.left + box.width / 2);
  const frame = Math.round(angle / FRAME_ANGLE + distance / FRAME_WIDTH);
  if (reducedMotion.matches) setAngle(frame * FRAME_ANGLE);
  else startTurning(frame * FRAME_ANGLE);
}

function turnWithKeyboard(event) {
  let step = 0;
  if (event.key === 'ArrowRight' || event.key === 'ArrowUp') step = 1;
  if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') step = -1;
  if (step === 0) return;
  event.preventDefault();
  setAngle((Math.round(angle / FRAME_ANGLE) + step) * FRAME_ANGLE);
}

async function loadModel() {
  if (modelRequested || location.protocol === 'file:') return;
  modelRequested = true;
  try {
    await loadScript('js/three.min.js');
    const file = await new THREE.GLTFLoader().loadAsync('assets/cabini.glb');
    await showModel(file.scene);
  } catch (error) {
    modelRequested = false;
    console.error(error);
  }
}

async function showModel(cabini) {
  const sky = new THREE.HemisphereLight(0xffffff, 0x807c78, 1.1);
  const lamp = new THREE.DirectionalLight(0xfff0de, 1.7);
  lamp.position.set(4.3, 5.4, 5.8);
  const scene = new THREE.Scene();
  scene.add(cabini, sky, lamp);

  const camera = new THREE.OrthographicCamera(-1.27, 1.27, 1.27, -1.27, 0.1, 50);
  camera.position.set(0, 4.864, 19.66);
  camera.lookAt(0, 1.184, 0);

  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: false });
  renderer.setSize(MODEL_SIZE, MODEL_SIZE, false);
  await renderer.compileAsync(scene, camera);

  const modelCanvas = document.createElement('canvas');
  modelCanvas.width = MODEL_SIZE;
  modelCanvas.height = MODEL_SIZE;
  const modelCtx = modelCanvas.getContext('2d', { willReadFrequently: true });

  drawModel = () => {
    cabini.rotation.y = getVisibleAngle() * Math.PI / 180;
    renderer.render(scene, camera);
    modelCtx.clearRect(0, 0, MODEL_SIZE, MODEL_SIZE);
    modelCtx.drawImage(renderer.domElement, 0, 0);
    addOutline(modelCtx);
  };

  renderer.domElement.addEventListener('webglcontextlost', () => {
    drawModel = null;
    modelCanvas.remove();
    model.classList.remove('solid');
  });

  drawCabini();
  model.append(modelCanvas);
  model.classList.add('solid');
}

function addOutline(modelCtx) {
  const image = modelCtx.getImageData(0, 0, MODEL_SIZE, MODEL_SIZE);
  const outline = [];

  function isSolid(x, y) {
    if (x < 0 || y < 0 || x >= MODEL_SIZE || y >= MODEL_SIZE) return false;
    return image.data[(y * MODEL_SIZE + x) * 4 + 3] > 127;
  }

  for (let y = 0; y < MODEL_SIZE; y++) {
    for (let x = 0; x < MODEL_SIZE; x++) {
      if (isSolid(x, y)) continue;
      if (isSolid(x - 1, y) || isSolid(x + 1, y) || isSolid(x, y - 1) || isSolid(x, y + 1)) {
        outline.push((y * MODEL_SIZE + x) * 4);
      }
    }
  }
  for (const index of outline) image.data.set(OUTLINE_COLOR, index);
  modelCtx.putImageData(image, 0, 0);
}

makeDraggable(model, () => 360 / model.clientWidth, toggleTurning);
makeDraggable(strip, () => -FRAME_ANGLE / FRAME_WIDTH, turnToClickedFrame);
model.addEventListener('keydown', turnWithKeyboard);

cabiniPage.addEventListener('close', stopTurning);
cabiniPage.addEventListener('placeopen', () => {
  setAngle(0);
  if (!reducedMotion.matches) startTurning();
  loadModel();
});
