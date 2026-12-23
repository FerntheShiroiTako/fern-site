// name, range, guidance, friendly fire
var info = {
  about: ['R-77', 'if it feels like it', 'ask nicely', 'required'],
  warthunder: ['R-73', 'knife fight', 'yes', 'is he flaring?'],
  projects: ['Kh-59MK2', 'youre not safe on the moon', 'all of them', 'maybe'],
  gallery: ['Camera pod', 'no', 'what?', 'god forbid i take a photo'],
  music: ['Drop tank', 'sound barrier', 'wherever the speaker faces', 'yes'],
  credits: ['FAB-3000', 'whats that?', 'drone strike', 'is that even a question?']
};

function get(id) {
  return document.getElementById(id);
}


// pages

function openPage(name) {
  if (document.body.className != '') return; // still on the entry screen

  document.querySelectorAll('.page').forEach(page => page.classList.remove('open'));
  document.querySelectorAll('.sidebar button').forEach(button => button.classList.remove('active'));
  get('page-' + name).classList.add('open');
  get('btn-' + name).classList.add('active');
  fire(name);
}


// weapons

var fired = null;

function fire(name) {
  if (fired && fired != name) {
    let old = get(fired);
    old.classList.remove('fired');
    old.classList.add('gone');
    setTimeout(() => old.classList.remove('gone'), 600);
  }
  fired = name;

  let weapon = get(name);
  weapon.classList.remove('gone', 'dropped');
  weapon.classList.add('fired');

  get('info-name').textContent = info[name][0];
  get('info-range').textContent = info[name][1];
  get('info-guidance').textContent = info[name][2];
  get('info-friendly').textContent = info[name][3];
}



var music = new Audio('music-web.mp3');
music.loop = true;
music.volume = 0.6;
music.onplay = () => get('music-text').textContent = 'Music: on';
music.onpause = () => get('music-text').textContent = 'Music: off';

function toggleMusic() {
  if (document.body.className != '') return;
  if (music.paused) music.play();
  else music.pause();
  fire('music');
}


// entry screen

function enter() {
  document.body.classList.add('started');
  music.currentTime = 5.1; // skips the quiet intro
  music.play();

  get('about').classList.add('dropped');
  setTimeout(() => fire('about'), 900);
  setTimeout(skip, 1650);
}

function skip() {
  document.body.className = '';
  openPage('about');
}


// popup for clips, projects and images

var popup = get('popup');
var boxes = [];
var current = 0;

document.querySelectorAll('button.box').forEach(box => {
  box.onclick = () => {
    boxes = [...box.closest('.page').querySelectorAll('button.box')];
    current = boxes.indexOf(box);
    nextBox(0);
    popup.showModal();
  };
});

function nextBox(step) {
  current = (current + step + boxes.length) % boxes.length;
  get('popup-title').textContent = boxes[current].textContent;
  get('popup-box').textContent = boxes[current].textContent;
}
