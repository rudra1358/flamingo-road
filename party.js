/*
  party.js: confetti for a new record. Marigold petals and bits of paper, on a canvas of its own in front of everything.
*/
const COLOURS = ['#ffc22e', '#f28c1b', '#e2361f', '#ff7f72', '#12908f', '#fff3dc'];
let bits = [],
  running = false;

export function party(canvas, seconds = 3.5) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const scale = Math.min(2, devicePixelRatio || 1),
    W = (canvas.width = innerWidth * scale),
    H = (canvas.height = innerHeight * scale),
    size = 7 * scale;
  canvas.hidden = false;
  // two bursts, from the lower left and the lower right corner
  bits = Array.from({ length: 130 }, (_, i) => {
    const left = i % 2 === 0,
      speed = (0.75 + 0.75 * Math.random()) * H;
    return {
      x: left ? 0 : W,
      y: H * 0.8,
      vx: (left ? 1 : -1) * speed * (0.15 + 0.45 * Math.random()) * Math.min(1, W / H + 0.25),
      vy: -speed,
      turn: Math.random() * 7,
      spin: (Math.random() - 0.5) * 14,
      tumble: 4 + 7 * Math.random(),
      size: size * (0.7 + 0.8 * Math.random()),
      round: i % 3 === 0,
      colour: COLOURS[i % COLOURS.length],
    };
  });
  const pen = canvas.getContext('2d'),
    began = performance.now();
  let last = began;
  if (running) return;
  running = true;
  requestAnimationFrame(function draw(now) {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)),
      t = (now - began) / 1000;
    last = now;
    pen.clearRect(0, 0, canvas.width, canvas.height);
    if (t > seconds) {
      running = false;
      canvas.hidden = true;
      return;
    }
    pen.globalAlpha = Math.min(1, (seconds - t) * 2);
    for (const b of bits) {
      b.vy += canvas.height * 1.15 * dt;
      b.vx *= Math.exp(-1.3 * dt);
      b.vy *= Math.exp(-1.1 * dt); // paper falls slowly
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.turn += b.spin * dt;
      pen.setTransform(1, 0, 0, 1, b.x, b.y);
      pen.rotate(b.turn);
      pen.scale(1, Math.cos(t * b.tumble + b.turn)); // it turns over while it falls
      pen.fillStyle = b.colour;
      pen.beginPath();
      if (b.round) pen.ellipse(0, 0, b.size, b.size * 0.6, 0, 0, 7);
      else pen.rect(-b.size, -b.size / 2, b.size * 2, b.size);
      pen.fill();
    }
    pen.setTransform(1, 0, 0, 1, 0, 0);
    requestAnimationFrame(draw);
  });
}
