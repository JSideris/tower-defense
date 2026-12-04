import { W, H, type Level } from "./game";

export const cell = 80;
const meadows = [
  ["#92b956", "#739c47", "#bed667", "#467542"],
  ["#9cb976", "#749e62", "#c8da89", "#426f58"],
  ["#c2ad5d", "#a78e48", "#e5cf75", "#746535"],
  ["#77ada0", "#55887c", "#acceac", "#346660"],
  ["#a4b6bb", "#879fa9", "#d9e6dd", "#557881"],
];

// Paint once per level. The same seed keeps landmarks stable after a restart.
export function terrain(level: Level, index: number) {
  const canvas = document.createElement("canvas");
  canvas.width = W * cell;
  canvas.height = H * cell;
  const c = canvas.getContext("2d")!;
  let seed = index + 111;
  const rand = () =>
    ((seed = (Math.imul(seed, 1664525) + 1013904223) | 0) >>> 0) / 4294967296;
  const [grass, shade, light, dark] =
    meadows[Math.floor(index / 2) % meadows.length];
  function oval(x: number, y: number, w: number, h: number, color: string) {
    c.beginPath();
    c.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
    c.fillStyle = color;
    c.fill();
  }
  c.fillStyle = grass;
  c.fillRect(0, 0, canvas.width, canvas.height);
  for (let i = 0; i < 2300; i++) {
    const x = rand() * canvas.width,
      y = rand() * canvas.height,
      r = 4 + rand() * 64;
    oval(x, y, r, r * 0.61, rand() < 0.55 ? shade + "35" : light + "38");
  }
  for (let i = 0; i < 6000; i++) {
    const x = rand() * canvas.width,
      y = rand() * canvas.height;
    oval(
      x,
      y,
      1 + rand() * 6,
      1 + rand() * 2,
      rand() < 0.55 ? dark + "29" : light + "74",
    );
    if (rand() > 0.13) continue;
    c.save();
    c.translate(x, y);
    const s = 0.45 + rand() * 0.8;
    c.scale(s, s);
    oval(0, 0, 7, 2, dark + "40");
    c.fillStyle = dark + "aa";
    c.beginPath();
    c.moveTo(-4, 0);
    c.lineTo(-8, -7);
    c.lineTo(-2, -3);
    c.lineTo(-1, -10);
    c.lineTo(2, -3);
    c.lineTo(7, -6);
    c.lineTo(4, 0);
    c.fill();
    if (rand() < 0.2) {
      oval(0, -8, 2.8, 2.8, rand() < 0.5 ? "#fff2b2" : "#ffc084");
      oval(4, -4, 2, 2, "#fff7c9");
    }
    c.restore();
  }
  const road = (x: number, y: number) =>
    level.tiles[y]?.[x] === "road" ||
    [level.spawn, level.goal].some((p) => p.x === x && p.y === y);
  const path = new Path2D();
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++)
      if (road(x, y)) {
        const a = (x + 0.5) * cell,
          b = (y + 0.5) * cell;
        path.moveTo(a, b);
        path.lineTo(a + 0.01, b);
        for (const [dx, dy] of [
          [1, 0],
          [0, 1],
        ])
          if (road(x + dx, y + dy)) {
            path.moveTo(a, b);
            path.lineTo(a + dx * cell, b + dy * cell);
          }
      }
  c.lineCap = "round";
  c.lineJoin = "round";
  for (const [width, color] of [
    [70, dark + "55"],
    [63, "#997542"],
    [58, "#c09a5b"],
    [51, "#e3bc75"],
    [40, "#ebc984"],
  ] as const) {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke(path);
  }
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++)
      if (road(x, y)) {
        for (let i = 0; i < 75; i++) {
          const a = (x + rand()) * cell,
            b = (y + rand()) * cell;
          if (!c.isPointInStroke(path, a, b)) continue;
          const r = rand() * 5 + 0.8;
          oval(a, b + 1, r, r * 0.54, "#94653645");
          oval(a, b, r, r * 0.54, rand() < 0.5 ? "#ffe6ab" : "#d7ac68");
        }
      }
  const edge = c.createRadialGradient(
    canvas.width / 2,
    canvas.height / 2,
    160,
    canvas.width / 2,
    canvas.height / 2,
    780,
  );
  edge.addColorStop(0, "#fffbb500");
  edge.addColorStop(1, "#122f35a0");
  c.fillStyle = edge;
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.strokeStyle = "#243f3245";
  c.lineWidth = 1.5;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++)
      c.strokeRect(x * cell + 0.75, y * cell + 0.75, cell - 1.5, cell - 1.5);
  return canvas;
}
