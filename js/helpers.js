const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

function get(id) {
  return document.getElementById(id);
}

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.onload = resolve;
    script.onerror = reject;
    document.head.append(script);
  });
}
