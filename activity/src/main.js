import { DiscordSDK } from '@discord/embedded-app-sdk';
import { Grid } from './game.js';
import { at, bot, crate, floor, lockedCrate, target, wall } from './sprites.js';
import './style.css';

const WALL_COLORS = ['#ed4245', '#f0883e', '#fee75c', '#57f287', '#5865f2', '#9b59b6'];
const LEVEL_KEY = 'sokobot-level';
const MOVE_MS = 110;
const LOCK_MS = 260;
const BLINK_MS = 130;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const levelEl = document.getElementById('level');
const cratesEl = document.getElementById('crates');
const playerEl = document.getElementById('player');
const winEl = document.getElementById('win');
const nextLevelEl = document.getElementById('next-level');
const confettiEl = document.getElementById('confetti');
const controlsEl = document.getElementById('controls');
const hintEl = document.getElementById('hint');

let level = loadLevel();
let grid = new Grid(level);
let cell = 40;

// Was gerade zu sehen ist. Die Spiellogik ist sofort am Ziel, die Figuren
// gleiten von ihrer sichtbaren Position (from) hinterher.
let view;
let frame = 0;
let look = { x: 0, y: 0 };
let blinkUntil = 0;
resetView();

function resetView() {
  look = { x: 0, y: 0 };
  view = {
    player: { ...grid.player },
    boxes: grid.boxes.map(({ x, y }) => ({ x, y })),
    from: null,
    start: 0,
    lockedAt: new Map(),
  };
}

function loadLevel() {
  try {
    return Math.max(1, parseInt(localStorage.getItem(LEVEL_KEY), 10) || 1);
  } catch {
    return 1;
  }
}

function saveLevel() {
  try {
    localStorage.setItem(LEVEL_KEY, String(level));
  } catch {
    // Speichern ist optional.
  }
}

function resize() {
  const wrap = document.getElementById('board-wrap');
  const style = getComputedStyle(wrap);
  const padX = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
  const padY = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
  const below = controlsEl.offsetHeight + hintEl.offsetHeight + 40;
  const availW = wrap.parentElement.clientWidth - 24 - padX;
  const availH = Math.max(120, window.innerHeight - wrap.getBoundingClientRect().top - below - padY);
  cell = Math.max(16, Math.floor(Math.min(availW / grid.width, availH / grid.height, 72)));
  const dpr = window.devicePixelRatio || 1;
  canvas.style.width = `${cell * grid.width}px`;
  canvas.style.height = `${cell * grid.height}px`;
  canvas.width = cell * grid.width * dpr;
  canvas.height = cell * grid.height * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  draw();
}

function slide(from, to, t) {
  return { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t };
}

// Zeichnet ein Bild und meldet, ob noch eine Animation läuft.
function render(now) {
  const t = view.from ? Math.min(1, (now - view.start) / MOVE_MS) : 1;
  const eased = 1 - (1 - t) ** 2;
  let running = t < 1 || now < blinkUntil;
  view.player = view.from ? slide(view.from.player, grid.player, eased) : { ...grid.player };
  view.boxes = grid.boxes.map((b, i) => (view.from ? slide(view.from.boxes[i], b, eased) : { x: b.x, y: b.y }));
  if (t === 1) view.from = null;

  const color = WALL_COLORS[grid.color];
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  for (let y = 0; y < grid.height; y++) {
    for (let x = 0; x < grid.width; x++) {
      const border = x === 0 || y === 0 || x === grid.width - 1 || y === grid.height - 1;
      at(ctx, cell, x, y, 0.95, border ? (c) => wall(c, color) : floor);
      if (!border && grid.isDestination(x, y)) at(ctx, cell, x, y, 0.72, target);
    }
  }
  grid.boxes.forEach((b, i) => {
    const { x, y } = view.boxes[i];
    if (!grid.isDestination(b.x, b.y) || (t < 1 && !view.lockedAt.has(i))) {
      at(ctx, cell, x, y, 0.88, crate);
      return;
    }
    if (!view.lockedAt.has(i)) view.lockedAt.set(i, now);
    const age = reducedMotion.matches ? 1 : Math.min(1, (now - view.lockedAt.get(i)) / LOCK_MS);
    if (age < 1) running = true;
    at(ctx, cell, x, y, 0.95 + Math.sin(age * Math.PI) * 0.17, (c) => lockedCrate(c, color));
  });
  // Etwas nach unten versetzt, damit die Antenne in die Zelle passt.
  at(ctx, cell, view.player.x, view.player.y + 0.07, 0.72, (c) => bot(c, {
    look, blink: now < blinkUntil, happy: grid.hasWon(),
  }));
  return running;
}

function tick(now) {
  frame = render(now) ? requestAnimationFrame(tick) : 0;
}

function draw() {
  levelEl.textContent = `Level ${level}`;
  const placed = grid.boxes.filter((b) => grid.isDestination(b.x, b.y)).length;
  cratesEl.textContent = `${placed}/${grid.boxCount} crates`;
  cancelAnimationFrame(frame);
  tick(performance.now());
}

function blink() {
  if (!reducedMotion.matches && !document.hidden) {
    blinkUntil = performance.now() + BLINK_MS;
    if (!frame) frame = requestAnimationFrame(tick);
  }
  setTimeout(blink, 2500 + Math.random() * 3000);
}

function celebrate() {
  confettiEl.replaceChildren(...Array.from({ length: 36 }, (_, i) => {
    const bit = document.createElement('i');
    bit.style.left = `${Math.random() * 100}%`;
    bit.style.background = WALL_COLORS[i % WALL_COLORS.length];
    bit.style.animationDelay = `${Math.random() * 0.6}s`;
    bit.style.animationDuration = `${1.4 + Math.random()}s`;
    return bit;
  }));
}

function startLevel() {
  grid = new Grid(level);
  resetView();
  winEl.hidden = true;
  saveLevel();
  resize();
}

function act(action) {
  if (!winEl.hidden) {
    if (action === 'next') {
      level += 1;
      startLevel();
    }
    return;
  }
  const moves = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  if (moves[action]) {
    const from = { player: view.player, boxes: view.boxes };
    const [x, y] = moves[action];
    look = { x, y };
    if (grid.move(x, y) && !reducedMotion.matches) {
      view.from = from;
      view.start = performance.now();
    }
  } else if (action === 'reset') {
    grid.reset();
    resetView();
  } else if (action === 'newmap') {
    grid = new Grid(level);
    resetView();
    resize();
    return;
  } else {
    return;
  }
  draw();
  if (grid.hasWon()) {
    nextLevelEl.textContent = level + 1;
    winEl.hidden = false;
    celebrate();
  }
}

const KEYS = {
  ArrowUp: 'up', w: 'up', W: 'up',
  ArrowDown: 'down', s: 'down', S: 'down',
  ArrowLeft: 'left', a: 'left', A: 'left',
  ArrowRight: 'right', d: 'right', D: 'right',
  r: 'reset', R: 'reset',
  n: 'newmap', N: 'newmap',
  Enter: 'next', ' ': 'next',
};

window.addEventListener('keydown', (e) => {
  const action = KEYS[e.key];
  if (!action) return;
  e.preventDefault();
  act(action);
});

controlsEl.addEventListener('click', (e) => {
  const btn = e.target.closest('button');
  if (btn) act(btn.dataset.move ?? btn.dataset.action);
});
document.getElementById('next').addEventListener('click', () => act('next'));
window.addEventListener('resize', resize);

async function setupDiscord() {
  // Außerhalb von Discord (lokaler Test im Browser) gibt es keine frame_id.
  if (!new URLSearchParams(window.location.search).has('frame_id')) return;
  const { clientId } = await (await fetch('/api/config')).json();
  const sdk = new DiscordSDK(clientId);
  await sdk.ready();
  const { code } = await sdk.commands.authorize({
    client_id: clientId,
    response_type: 'code',
    state: '',
    prompt: 'none',
    scope: ['identify'],
  });
  const res = await fetch('/api/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code }),
  });
  const { access_token } = await res.json();
  const auth = await sdk.commands.authenticate({ access_token });
  playerEl.textContent = auth.user.global_name ?? auth.user.username;
  resize(); // Der Name kann den Kopfbereich umbrechen.
}

resize();
setTimeout(blink, 2000);
setupDiscord().catch((err) => console.error('Discord-Anmeldung fehlgeschlagen', err));
