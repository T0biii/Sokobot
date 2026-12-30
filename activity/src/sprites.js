// Spielfiguren im Stil von Profilbild und Banner. Jede Figur wird in einem
// 100x100-Kasten gezeichnet; at() skaliert diesen Kasten auf eine Zelle.

const INK = '#1e1f22';
const CRATE = { dark: '#5e2c14', mid: '#a0522d', light: '#c9743f' };

function rect(ctx, x, y, w, h, r, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

function ellipse(ctx, x, y, rx, ry, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function line(ctx, points, width, stroke) {
  ctx.strokeStyle = stroke;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
}

// Zeichnet eine Figur mittig in Zelle (x, y); size ist der Anteil der Zelle.
export function at(ctx, cell, x, y, size, paint) {
  const scale = (cell * size) / 100;
  ctx.save();
  ctx.translate((x + 0.5) * cell, (y + 0.5) * cell);
  ctx.scale(scale, scale);
  ctx.translate(-50, -50);
  paint(ctx);
  ctx.restore();
}

export function floor(ctx) {
  rect(ctx, 0, 0, 100, 100, 12, '#2b2d31');
}

export function wall(ctx, color) {
  rect(ctx, 0, 0, 100, 100, 14, color);
  rect(ctx, 0, 0, 100, 100, 14, 'rgba(0, 0, 0, 0.28)');
  rect(ctx, 0, 0, 100, 88, 14, color);
  rect(ctx, 12, 9, 76, 7, 3.5, 'rgba(255, 255, 255, 0.3)');
}

// Kiste auf dem Ziel: sieht aus wie eine Wand, weil sie ab jetzt eine ist.
export function lockedCrate(ctx, color) {
  wall(ctx, color);
  line(ctx, [[30, 48], [44, 62], [71, 33]], 13, INK);
}

export function target(ctx) {
  rect(ctx, 0, 0, 100, 100, 16, '#23a55a');
  line(ctx, [[30, 30], [70, 70]], 14, '#fff');
  line(ctx, [[70, 30], [30, 70]], 14, '#fff');
}

export function crate(ctx) {
  rect(ctx, 0, 0, 100, 100, 12, CRATE.dark);
  rect(ctx, 5, 5, 90, 90, 8, CRATE.mid);
  ctx.fillStyle = CRATE.light;
  ctx.beginPath();
  for (const [x, y] of [[20, 20], [68, 20], [20, 68]]) ctx.lineTo(x, y);
  ctx.closePath();
  for (const [i, [x, y]] of [[80, 80], [32, 80], [80, 32]].entries()) {
    if (i) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  }
  ctx.fill();
  for (const x of [12.5, 87.5]) for (const y of [12.5, 87.5]) ellipse(ctx, x, y, 3, 3, CRATE.dark);
}

// look: Blickrichtung {x, y} von -1 bis 1, blink: Augen zu, happy: Lächeln.
export function bot(ctx, { look, blink, happy }) {
  rect(ctx, 46, -9, 8, 16, 0, '#b5bac1');
  ellipse(ctx, 50, -12, 8, 8, '#fee75c');
  rect(ctx, -7, 36, 14, 28, 5, '#b5bac1');
  rect(ctx, 93, 36, 14, 28, 5, '#b5bac1');
  rect(ctx, 0, 4, 100, 92, 24, '#f2f3f5');
  rect(ctx, 9, 19, 82, 62, 17, INK);
  for (const x of [33, 67]) {
    if (blink) {
      line(ctx, [[x - 10, 46], [x + 10, 46]], 5, '#fff');
    } else {
      ellipse(ctx, x, 45, 13, 13, '#fff');
      ellipse(ctx, x + look.x * 6, 46 + look.y * 6, 5.5, 5.5, INK);
    }
  }
  ellipse(ctx, 22, 64, 8, 5, '#ed4245');
  ellipse(ctx, 78, 64, 8, 5, '#ed4245');
  if (happy) line(ctx, [[41, 65], [46, 70], [54, 70], [59, 65]], 5, '#f2f3f5');
  else rect(ctx, 42 + look.x * 3, 66, 16, 5, 2.5, '#f2f3f5');
}
