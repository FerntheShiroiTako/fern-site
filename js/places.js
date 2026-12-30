const CLOSE_TIME = 140;
const places = [...document.querySelectorAll('.place')];
let openedPlace = null;
let cameFromRoom = false;

function getSpot(place) {
  return document.querySelector(`.spot[href="#${place.id}"]`);
}

function openPlace(place) {
  const spot = getSpot(place);
  openedPlace = place;
  place.classList.remove('leaving');
  if (!place.open) place.showModal();

  const box = spot.getBoundingClientRect();
  const x = box.left + box.width / 2 - place.offsetLeft;
  const y = box.top + box.height / 2 - place.offsetTop;
  place.style.transformOrigin = `${x}px ${y}px`;

  darkenRoom(spot);
  place.dispatchEvent(new Event('placeopen'));
}

function closePlace(place) {
  openedPlace = null;
  cameFromRoom = false;
  brightenRoom();
  place.classList.add('leaving');
  setTimeout(() => finishClosing(place), reducedMotion.matches ? 0 : CLOSE_TIME);
}

function finishClosing(place) {
  if (!place.classList.contains('leaving')) return;
  place.classList.remove('leaving');
  place.close();
  getSpot(place).focus({ preventScroll: true });
}

function showPlaceFromUrl() {
  const place = places.find(place => location.hash === '#' + place.id) || null;
  if (place === openedPlace) return;
  if (openedPlace) closePlace(openedPlace);
  if (place) openPlace(place);
}

function goBackToRoom() {
  if (cameFromRoom) {
    cameFromRoom = false;
    history.back();
    return;
  }
  history.replaceState(null, '', location.pathname + location.search);
  showPlaceFromUrl();
}

function isOutside(place, event) {
  const box = place.getBoundingClientRect();
  const outsideX = event.clientX < box.left || event.clientX > box.right;
  const outsideY = event.clientY < box.top || event.clientY > box.bottom;
  return outsideX || outsideY;
}

for (const place of places) {
  let pressedOutside = false;

  getSpot(place).addEventListener('click', () => {
    cameFromRoom = true;
  });
  place.querySelector('.close').addEventListener('click', goBackToRoom);
  place.addEventListener('cancel', event => {
    event.preventDefault();
    goBackToRoom();
  });
  place.addEventListener('close', () => {
    if (place === openedPlace) goBackToRoom();
  });
  place.addEventListener('pointerdown', event => {
    pressedOutside = isOutside(place, event);
  });
  place.addEventListener('click', event => {
    if (pressedOutside && isOutside(place, event)) goBackToRoom();
  });
}

window.addEventListener('hashchange', showPlaceFromUrl);
showPlaceFromUrl();
