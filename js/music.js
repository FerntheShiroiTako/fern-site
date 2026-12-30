const songs = [
  { name: 'Blood Group', link: 'https://api.soundcloud.com/tracks/859142203' },
  { name: 'Calm Night', link: 'https://api.soundcloud.com/tracks/936655741', lastSeconds: 90 },
];
const VOLUME = 50;
const START_TIMEOUT = 12000;

const wall = get('kino');
const radio = get('radio');

let currentSong = 0;
let loadedSong = null;
let player = null;
let isPlaying = false;
let isMuted = false;
let isSkipping = false;
let startTimer = null;
let soundCloud = null;
const brokenSongs = new Set();

const songButtons = songs.map((song, index) => {
  const name = document.createElement('span');
  name.textContent = song.name;

  const button = document.createElement('button');
  button.type = 'button';
  button.append(name, ' ', document.createElement('span'));
  button.addEventListener('click', () => toggleSong(index));

  const item = document.createElement('li');
  item.append(button);
  get('songs').append(item);
  return button;
});

function getSongStatus(index) {
  if (isPlaying && index === currentSong) return 'stop';
  if (brokenSongs.has(index)) return 'unavailable';
  return 'play';
}

function updateButtons() {
  songButtons.forEach((button, index) => {
    const status = getSongStatus(index);
    button.setAttribute('aria-pressed', status === 'stop');
    button.lastChild.textContent = status;
  });
  wall.querySelector('.label').textContent = isPlaying ? songs[currentSong].name : 'Kino';
  radio.querySelector('.label').textContent = isMuted ? 'unmute' : 'mute';
  radio.setAttribute('aria-pressed', isMuted);
  showMusicInRoom(isPlaying, isMuted);
}

function updateVolume() {
  if (player) player.setVolume(isMuted || isSkipping ? 0 : VOLUME);
}

function setPlaying(playing) {
  isPlaying = playing;
  updateButtons();
}

function loadSoundCloud() {
  if (!soundCloud) {
    soundCloud = loadScript('https://w.soundcloud.com/player/api.js');
    soundCloud.catch(() => { soundCloud = null; });
  }
  return soundCloud;
}

function createPlayerFrame(song) {
  const options = new URLSearchParams({
    url: song.link,
    color: '#b10f00',
    visual: true,
    hide_related: true,
    show_comments: false,
    show_reposts: false,
    show_teaser: false,
  });
  const frame = document.createElement('iframe');
  frame.title = `${song.name}, Kino, on SoundCloud`;
  frame.allow = 'autoplay *; encrypted-media *';
  frame.src = 'https://w.soundcloud.com/player/?' + options;
  return frame;
}

function loadSong() {
  const frame = createPlayerFrame(songs[currentSong]);
  get('player').replaceChildren(frame);

  const newPlayer = SC.Widget(frame);
  player = newPlayer;
  loadedSong = currentSong;
  isSkipping = 'lastSeconds' in songs[currentSong];

  function on(event, callback) {
    newPlayer.bind(event, () => {
      if (player === newPlayer) callback();
    });
  }

  const events = SC.Widget.Events;
  on(events.READY, () => {
    updateVolume();
    if (isPlaying) player.play();
  });
  on(events.PLAY, () => {
    clearTimeout(startTimer);
    brokenSongs.delete(currentSong);
    setPlaying(true);
    if (isSkipping) skipToEnding(newPlayer);
  });
  on(events.PAUSE, () => setPlaying(false));
  on(events.FINISH, playNextSong);
  on(events.ERROR, handleBrokenSong);
}

function skipToEnding(songPlayer) {
  const isDone = () => songPlayer !== player || !isSkipping;

  songPlayer.getDuration(duration => {
    if (isDone()) return;
    if (!duration) {
      setTimeout(() => skipToEnding(songPlayer), 200);
      return;
    }

    const start = Math.max(0, duration - songs[currentSong].lastSeconds * 1000);
    let checks = 0;
    const timer = setInterval(() => {
      if (isDone()) {
        clearInterval(timer);
        return;
      }
      songPlayer.getPosition(position => {
        if (isDone()) return;
        if (position >= start - 500) {
          isSkipping = false;
          updateVolume();
          return;
        }
        if (checks % 8 === 0) songPlayer.seekTo(start);
        checks++;
      });
    }, 200);
  });
}

async function playSong() {
  setPlaying(true);
  clearTimeout(startTimer);
  startTimer = setTimeout(() => setPlaying(false), START_TIMEOUT);

  try {
    await loadSoundCloud();
  } catch {
    clearTimeout(startTimer);
    songs.forEach((song, index) => brokenSongs.add(index));
    setPlaying(false);
    return;
  }

  if (!isPlaying) return;
  if (loadedSong === currentSong) player.play();
  else loadSong();
}

function startMusic() {
  isMuted = false;
  updateVolume();
  playSong();
}

function stopMusic() {
  clearTimeout(startTimer);
  if (player) player.pause();
  setPlaying(false);
}

function toggleSong(index) {
  if (isPlaying && index === currentSong) {
    stopMusic();
    return;
  }
  currentSong = index;
  startMusic();
}

function playNextSong() {
  currentSong = (currentSong + 1) % songs.length;
  loadedSong = null;
  playSong();
}

function handleBrokenSong() {
  brokenSongs.add(currentSong);
  if (isPlaying && brokenSongs.size < songs.length) {
    playNextSong();
    return;
  }
  clearTimeout(startTimer);
  loadedSong = null;
  setPlaying(false);
}

wall.addEventListener('click', () => {
  if (!isPlaying) startMusic();
});

radio.addEventListener('click', () => {
  isMuted = !isMuted;
  updateVolume();
  updateButtons();
});

get('tsoi').addEventListener('placeopen', async () => {
  try {
    await loadSoundCloud();
  } catch {
    return;
  }
  if (loadedSong === null) loadSong();
});

updateButtons();
