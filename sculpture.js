"use strict";

const exhibition = document.querySelector(".exhibition");
const artwork = document.querySelector(".artwork");
const canvas = document.querySelector("#sculpture");
const poster = document.querySelector(".bust-still");
const context = canvas.getContext("2d");
const inlineBusts = [...document.querySelectorAll(".inline-bust")];
const chapters = inlineBusts.map((image) => image.closest(".chapter"));
const header = document.querySelector(".masthead");
const motion = matchMedia("(prefers-reduced-motion: reduce)");
const narrow = matchMedia("(max-width: 800px)");
const lastFrame = 64;
const stops = [0, 0.45, 0.73, 0.92, 1];
const horizontalRoute = [[0, 23], [0.10, 23], [0.34, -25], [0.73, -23], [0.92, 23], [1, 41]];
const keyFrames = stops.map((stop) => Math.round(stop * lastFrame));
const orbitPreview = Array.from({ length: 9 }, (_, i) => i * 8);
const frames = new Map();
const requested = new Set([0]);
let pending = false;
let progress = 0;
let playhead;
let chapterPositions = [];
let paintedFrame = -1;
let loading = 0;

const framePath = (index) => `detail/bust-${String(index).padStart(2, "0")}.webp`;
const clamp = (value) => Math.max(0, Math.min(1, value));
const ease = (value) => value * value * (3 - 2 * value);

function measure() {
  const offset = header.offsetHeight + Math.min(140, window.innerHeight * 0.15);
  chapterPositions = chapters.map((chapter) =>
    Math.max(0, chapter.getBoundingClientRect().top + window.scrollY - offset));
  queueDraw();
}

function readingPosition() {
  const next = chapterPositions.findIndex((top) => top > window.scrollY);
  if (next === 0 || !chapterPositions.length) return 0;
  if (next < 0) return 1;
  if (motion.matches) return stops[next - 1];

  const start = chapterPositions[next - 1];
  const distance = chapterPositions[next] - start;
  const fraction = clamp((window.scrollY - start) / distance);
  const movement = ease(clamp((fraction - 0.25) / 0.64));
  return stops[next - 1] + (stops[next] - stops[next - 1]) * movement;
}

function queueDraw() {
  if (pending) return;
  pending = true;
  requestAnimationFrame(draw);
}

function loadFrame(index) {
  requested.add(index);
  loading++;
  const image = new Image();
  image.decoding = "async";
  image.src = framePath(index);
  image.decode().then(() => {
    frames.set(index, image);
    queueDraw();
  }).catch(() => {
    // Keep the closest successfully loaded angle visible.
  }).finally(() => {
    loading--;
    if (!narrow.matches) loadNearby();
  });
}

function loadNearby() {
  const target = Math.round(progress * lastFrame);
  const preferred = motion.matches ? keyFrames : [
    target, ...keyFrames, target + 1, target - 1, target + 2, target - 2, ...orbitPreview,
    ...Array.from({ length: lastFrame + 1 }, (_, index) => index)
      .sort((a, b) => Math.abs(a - target) - Math.abs(b - target))
  ];
  for (const index of preferred) {
    if (loading >= 4) break;
    if (index >= 0 && index <= lastFrame && !requested.has(index)) loadFrame(index);
  }
}

function paint(target) {
  let nearest = -1;
  for (const index of frames.keys()) {
    if (nearest < 0 || Math.abs(target - index) < Math.abs(target - nearest)) nearest = index;
  }
  if (nearest < 0 || nearest === paintedFrame) return;

  if (context) {
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.drawImage(frames.get(nearest), 0, 0);
    artwork.classList.add("rendered");
  } else {
    poster.src = framePath(nearest);
  }
  paintedFrame = nearest;
}

function artPosition(position) {
  const index = horizontalRoute.findIndex(([stop], i) => i > 0 && stop >= position);
  const [start, left] = horizontalRoute[index - 1];
  const [end, right] = horizontalRoute[index];
  return left + (right - left) * ease(clamp((position - start) / (end - start)));
}

function drawInline() {
  for (const image of inlineBusts) {
    const { top, bottom } = image.getBoundingClientRect();
    const baseFrame = Number(image.dataset.frame);
    if (bottom < header.offsetHeight || top > window.innerHeight) continue;
    const visibility = clamp((window.innerHeight - top) / (window.innerHeight * 0.65));
    const sweep = ease(visibility);
    let index = baseFrame;
    if (!motion.matches) {
      index = image.classList.contains("inline-detail")
        ? baseFrame - Math.round(11 * (1 - sweep))
        : Math.max(0, Math.min(lastFrame, baseFrame + Math.round((sweep - 0.5) * 12)));
    }
    if (frames.has(index) || index === baseFrame) {
      const source = framePath(index);
      if (image.getAttribute("src") !== source) image.src = source;
    } else if (loading < 4 && !requested.has(index)) {
      loadFrame(index);
    }
  }
}

function draw() {
  pending = false;
  if (narrow.matches) {
    playhead = undefined;
    drawInline();
    return;
  }

  progress = readingPosition();
  playhead ??= progress;

  if (motion.matches || Math.abs(progress - playhead) < 0.001) playhead = progress;
  else playhead += (progress - playhead) * 0.27;

  paint(playhead * lastFrame);
  const horizontal = artPosition(playhead);
  const closing = ease(clamp((playhead - 0.91) / 0.09));
  artwork.style.setProperty("--art-x", horizontal);
  artwork.style.setProperty("--art-y", `${closing * 25}%`);
  artwork.style.setProperty("--art-scale", 1 - closing * 0.24);
  artwork.style.setProperty("--art-opacity", 0.23 + 0.77 * ease(clamp((Math.abs(horizontal) - 2) / 17)));
  loadNearby();
  if (playhead !== progress) queueDraw();
}

poster.decode().then(() => {
  frames.set(0, poster);
  queueDraw();
}).catch(queueDraw);

window.addEventListener("scroll", queueDraw, { passive: true });
window.addEventListener("resize", measure);
motion.addEventListener("change", queueDraw);
const layout = new ResizeObserver(measure);
layout.observe(exhibition);
chapters.forEach((chapter) => layout.observe(chapter));
measure();
