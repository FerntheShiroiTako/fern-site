(() => {
  const VIEW = 15;
  const VIEW_WIDTH = 72;
  const SPEED = 75;
  const SIZE = 144;
  const OUTLINE = [15, 11, 10];

  const place = document.getElementById("cabini");
  const model = document.getElementById("model");
  const strip = document.getElementById("strip");
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  let angle = 0;
  let goal = null;
  let timer = 0;
  let last = 0;
  let paint = null;

  function draw() {
    const turned = ((angle % 360) + 360) % 360;
    model.style.setProperty("--view", Math.round(turned / VIEW) % 24);
    strip.style.setProperty("--slide", Math.round(turned / VIEW * VIEW_WIDTH) + "px");
    paint?.(turned);
  }

  function stop() {
    cancelAnimationFrame(timer);
    timer = 0;
    goal = null;
    model.setAttribute("aria-valuenow", Math.round(((angle % 360) + 360) % 360));
  }

  function tick(now) {
    timer = requestAnimationFrame(tick);
    if (now - last < 40) return;
    const passed = Math.min(now - last, 100);
    last = now;
    if (goal === null) angle += SPEED * passed / 1000;
    else angle += (goal - angle) * .35;
    if (goal !== null && Math.abs(goal - angle) < .5) {
      angle = goal;
      stop();
    }
    draw();
  }

  function go(to = null) {
    stop();
    goal = to;
    last = performance.now();
    timer = requestAnimationFrame(tick);
  }

  function turnTo(next) {
    angle = next;
    stop();
    draw();
  }

  function draggable(element, degreesPerPixel, tap) {
    let grab = null;
    element.addEventListener("pointerdown", (event) => {
      if (event.button) return;
      grab = { x: event.clientX, angle, moved: false, wasTurning: timer > 0 };
      element.setPointerCapture(event.pointerId);
      stop();
    });
    element.addEventListener("pointermove", (event) => {
      if (!grab) return;
      const by = event.clientX - grab.x;
      if (Math.abs(by) > 4) grab.moved = true;
      if (grab.moved) turnTo(grab.angle + by * degreesPerPixel());
    });
    element.addEventListener("pointerup", (event) => {
      if (grab && !grab.moved) tap(event, grab.wasTurning);
      grab = null;
    });
    element.addEventListener("pointercancel", () => { grab = null; });
  }

  draggable(model, () => 360 / model.clientWidth, (event, wasTurning) => { if (!wasTurning) go(); });
  draggable(strip, () => -VIEW / VIEW_WIDTH, (event) => {
    const box = strip.getBoundingClientRect();
    const away = (event.clientX - box.left - box.width / 2) / VIEW_WIDTH;
    const picked = Math.round(angle / VIEW + away) * VIEW;
    if (calm.matches) turnTo(picked);
    else go(picked);
  });

  model.addEventListener("keydown", (event) => {
    const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    turnTo((Math.round(angle / VIEW) + step) * VIEW);
  });

  let asked = false;
  async function loadModel() {
    if (asked || location.protocol === "file:") return;
    asked = true;
    try {
      await new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = "js/three.min.js";
        script.onload = resolve;
        script.onerror = reject;
        document.head.append(script);
      });
      const { scene: cabini } = await new THREE.GLTFLoader().loadAsync("cabini.glb");

      const scene = new THREE.Scene();
      const sky = new THREE.HemisphereLight(0xffffff, 0x807c78, 1.1);
      const lamp = new THREE.DirectionalLight(0xfff0de, 1.7);
      lamp.position.set(4.3, 5.4, 5.8);
      scene.add(cabini, sky, lamp);

      const half = 1.27;
      const middle = 1.184;
      const camera = new THREE.OrthographicCamera(-half, half, half, -half, .1, 50);
      camera.position.set(0, middle + 3.68, 19.66);
      camera.lookAt(0, middle, 0);

      const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: false });
      renderer.setSize(SIZE, SIZE, false);
      await renderer.compileAsync(scene, camera);

      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = SIZE;
      const flat = canvas.getContext("2d", { willReadFrequently: true });
      model.append(canvas);

      paint = (turned) => {
        cabini.rotation.y = turned * Math.PI / 180;
        renderer.render(scene, camera);
        flat.clearRect(0, 0, SIZE, SIZE);
        flat.drawImage(renderer.domElement, 0, 0);
        outline(flat);
      };
      renderer.domElement.addEventListener("webglcontextlost", () => {
        paint = null;
        canvas.remove();
        model.classList.remove("solid");
      });
      draw();
      model.classList.add("solid");
    } catch (error) {
      asked = false;
      console.warn(error);
    }
  }

  function outline(flat) {
    const image = flat.getImageData(0, 0, SIZE, SIZE);
    const data = image.data;
    const solid = new Uint8Array(SIZE * SIZE);
    for (let i = 0; i < solid.length; i++) solid[i] = data[i * 4 + 3] > 127;
    for (let i = 0; i < solid.length; i++) {
      if (solid[i]) continue;
      const x = i % SIZE;
      const near = (x > 0 && solid[i - 1]) || (x < SIZE - 1 && solid[i + 1]) || solid[i - SIZE] || solid[i + SIZE];
      if (near) data.set([...OUTLINE, 255], i * 4);
      else data[i * 4 + 3] = 0;
    }
    flat.putImageData(image, 0, 0);
  }

  place.addEventListener("placeopen", () => {
    turnTo(0);
    if (!calm.matches) go();
    loadModel();
  });
  place.addEventListener("close", stop);
})();
