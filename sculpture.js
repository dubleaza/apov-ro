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
const mix = (start, end, amount) => start + (end - start) * amount;

function measure() {
  const offset = header.offsetHeight + Math.min(140, window.innerHeight * 0.15);
  chapterPositions = narrow.matches
    ? inlineBusts.map((image, index) => index === 0 ? 0 : Math.max(0,
      image.getBoundingClientRect().top + window.scrollY - Math.max(offset, window.innerHeight * 0.43)))
    : chapters.map((chapter) =>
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
  const movement = ease(clamp(narrow.matches ? (fraction - 0.16) / 0.76 : (fraction - 0.25) / 0.64));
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
    loadNearby();
  });
}

function loadNearby() {
  const target = Math.round(progress * lastFrame);
  const neighbors = [0, 1, -1, 2, -2, 3, -3, 4, -4].map((offset) => target + offset);
  const preferred = motion.matches ? keyFrames : narrow.matches
    ? [...neighbors, ...keyFrames]
    : [...neighbors, ...keyFrames, ...orbitPreview,
      ...Array.from({ length: lastFrame + 1 }, (_, index) => index)
        .sort((a, b) => Math.abs(a - target) - Math.abs(b - target))];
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

function placeMobile(position) {
  const end = stops.findIndex((stop, index) => index > 0 && position <= stop);
  const start = end - 1;
  const fraction = clamp((position - stops[start]) / (stops[end] - stops[start]));
  const first = inlineBusts[start].getBoundingClientRect();
  const next = inlineBusts[end].getBoundingClientRect();
  const bounds = exhibition.getBoundingClientRect();
  const height = mix(first.height, next.height, fraction);
  const width = mix(first.width, next.width, fraction);
  const left = mix(first.left, next.left, fraction);
  const naturalTop = mix(first.top, next.top, fraction);
  const top = Math.min(window.innerHeight - height - 12, Math.max(header.offsetHeight, naturalTop));
  const between = Math.sin(Math.PI * fraction);
  const offset = Math.abs(naturalTop - top);
  const opacity = (1 - 0.6 * between) * (1 - 0.7 * ease(clamp(offset / Math.max(height, 1))));

  artwork.style.setProperty("--mobile-x", `${left - bounds.left}px`);
  artwork.style.setProperty("--mobile-y", `${top - bounds.top}px`);
  artwork.style.setProperty("--mobile-width", `${width}px`);
  artwork.style.setProperty("--mobile-opacity", opacity);
  exhibition.classList.add("mobile-motion");
}

function draw() {
  pending = false;
  if (narrow.matches && motion.matches) {
    exhibition.classList.remove("mobile-motion");
    playhead = undefined;
    return;
  }

  progress = readingPosition();
  playhead ??= progress;

  if (motion.matches || Math.abs(progress - playhead) < 0.001) playhead = progress;
  else playhead += (progress - playhead) * 0.27;

  paint(playhead * lastFrame);
  if (narrow.matches) {
    if (paintedFrame >= 0) placeMobile(playhead);
    loadNearby();
    if (playhead !== progress) queueDraw();
    return;
  }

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
narrow.addEventListener("change", () => {
  playhead = undefined;
  measure();
});
motion.addEventListener("change", queueDraw);
const layout = new ResizeObserver(measure);
layout.observe(exhibition);
chapters.forEach((chapter) => layout.observe(chapter));
measure();
