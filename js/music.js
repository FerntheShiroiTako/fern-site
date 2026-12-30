const PLAYLIST = [
  { name: "Blood Group", link: "https://api.soundcloud.com/tracks/859142203" },
  { name: "Calm Night", link: "https://api.soundcloud.com/tracks/936655741" },
];
const LAST_SECONDS = 90;

(() => {
  const VOLUME = 50;
  const wall = document.getElementById("kino");
  const radio = document.getElementById("radio");
  const place = document.getElementById("tsoi");
  const holder = document.getElementById("player");

  let track = 0;
  let loaded = -1;
  let widget = null;
  let playing = false;
  let muted = false;
  let jumping = false;
  const broken = new Set();

  const rows = PLAYLIST.map((song, i) => {
    const row = document.createElement("button");
    row.type = "button";
    row.append(document.createElement("span"), " ", document.createElement("span"));
    row.firstChild.textContent = song.name;
    row.addEventListener("click", () => {
      if (playing && track === i) return stop();
      track = i;
      start();
    });
    const item = document.createElement("li");
    item.append(row);
    document.getElementById("songs").append(item);
    return row;
  });

  function show() {
    rows.forEach((row, i) => {
      const current = playing && track === i;
      row.setAttribute("aria-pressed", current);
      row.lastChild.textContent = current ? "stop" : broken.has(i) ? "unavailable" : "play";
    });
    wall.querySelector(".label").textContent = playing ? PLAYLIST[track].name : "Kino";
    radio.setAttribute("aria-pressed", muted);
    radio.querySelector(".label").textContent = muted ? "unmute" : "mute";
    Room.music({ playing, muted });
  }

  const setVolume = () => widget?.setVolume(muted || jumping ? 0 : VOLUME);

  let api = null;
  const getApi = () => api ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://w.soundcloud.com/player/api.js";
    script.onload = resolve;
    script.onerror = () => { api = null; reject(); };
    document.head.append(script);
  });

  function load() {
    loaded = track;
    const frame = document.createElement("iframe");
    frame.title = `${PLAYLIST[track].name}, Kino, on SoundCloud`;
    frame.allow = "autoplay *; encrypted-media *";
    frame.src = "https://w.soundcloud.com/player/?" + new URLSearchParams({
      url: PLAYLIST[track].link, visual: true, color: "#b10f00",
      hide_related: true, show_comments: false, show_reposts: false, show_teaser: false,
    });
    holder.replaceChildren(frame);

    const mine = widget = SC.Widget(frame);
    const on = (event, act) => mine.bind(SC.Widget.Events[event], () => { if (mine === widget) act(); });
    jumping = LAST_SECONDS > 0;
    on("READY", () => {
      setVolume();
      if (playing) mine.play();
    });
    on("PLAY", () => {
      clearTimeout(startTimeout);
      broken.delete(track);
      playing = true;
      show();
      if (jumping) jump(mine);
    });
    on("PAUSE", () => {
      playing = false;
      show();
    });
    on("FINISH", next);
    on("ERROR", skip);
  }

  function jump(mine) {
    mine.getDuration((length) => {
      if (mine !== widget || !jumping) return;
      if (!length) return setTimeout(jump, 200, mine);
      const from = Math.max(0, length - LAST_SECONDS * 1000);
      let tries = 0;
      const timer = setInterval(() => mine.getPosition((now) => {
        if (mine !== widget || !jumping) return clearInterval(timer);
        if (now < from - 500) {
          if (tries++ % 8 === 0) mine.seekTo(from);
          return;
        }
        clearInterval(timer);
        jumping = false;
        setVolume();
      }), 200);
    });
  }

  let startTimeout = 0;
  async function play() {
    playing = true;
    show();

    clearTimeout(startTimeout);
    startTimeout = setTimeout(() => {
      playing = false;
      show();
    }, 12000);
    try {
      await getApi();
    } catch {
      clearTimeout(startTimeout);
      PLAYLIST.forEach((song, i) => broken.add(i));
      playing = false;
      return show();
    }
    if (!playing) return;
    if (loaded !== track) load();
    else widget.play();
  }

  function start() {
    muted = false;
    setVolume();
    play();
  }

  function stop() {
    clearTimeout(startTimeout);
    playing = false;
    widget?.pause();
    show();
  }

  function next() {
    track = (track + 1) % PLAYLIST.length;
    loaded = -1;
    play();
  }

  function skip() {
    broken.add(track);
    if (playing && broken.size < PLAYLIST.length) return next();
    clearTimeout(startTimeout);
    loaded = -1;
    playing = false;
    show();
  }

  wall.addEventListener("click", () => { if (!playing) start(); });
  place.addEventListener("placeopen", async () => {
    await getApi().catch(() => {});
    if (window.SC && loaded < 0) load();
  });

  radio.addEventListener("click", () => {
    muted = !muted;
    setVolume();
    show();
  });

  show();
})();
