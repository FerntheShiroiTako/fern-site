(() => {
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const places = [...document.querySelectorAll(".place")];
  const spotFor = (place) => document.querySelector(`.spot[href="#${place.id}"]`);
  let current = null;
  let cameFromRoom = false;

  function open(place) {
    const spot = spotFor(place);
    current = place;
    place.classList.remove("leaving");
    if (!place.open) place.showModal();

    const box = spot.getBoundingClientRect();
    place.style.transformOrigin =
      `${box.x + box.width / 2 - place.offsetLeft}px ${box.y + box.height / 2 - place.offsetTop}px`;

    Room.dim(spot);
    place.dispatchEvent(new Event("placeopen"));
  }

  function close(place) {
    current = null;
    cameFromRoom = false;
    Room.undim();
    place.classList.add("leaving");
    setTimeout(() => {
      if (!place.classList.contains("leaving")) return;
      place.classList.remove("leaving");
      place.close();
      spotFor(place).focus({ preventScroll: true });
    }, calm.matches ? 0 : 140);
  }

  function sync() {
    const wanted = places.find((place) => "#" + place.id === location.hash) || null;
    if (wanted === current) return;
    if (current) close(current);
    if (wanted) open(wanted);
  }

  function leave() {
    if (cameFromRoom) return history.back();
    history.replaceState(null, "", location.pathname + location.search);
    sync();
  }

  for (const place of places) {
    spotFor(place).addEventListener("click", () => { cameFromRoom = true; });
    place.querySelector(".close").addEventListener("click", leave);
    place.addEventListener("cancel", (event) => {
      event.preventDefault();
      leave();
    });

    place.addEventListener("close", () => { if (current === place) leave(); });

    const outside = (event) => {
      const box = place.getBoundingClientRect();
      return event.clientX < box.left || event.clientX > box.right
        || event.clientY < box.top || event.clientY > box.bottom;
    };
    let pressedOutside = false;
    place.addEventListener("pointerdown", (event) => { pressedOutside = outside(event); });
    place.addEventListener("click", (event) => { if (pressedOutside && outside(event)) leave(); });
  }

  addEventListener("hashchange", sync);
  sync();
})();
