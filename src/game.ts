export const W = 16,
  H = 10;
export type Point = { x: number; y: number };
export type Kind = "wall" | "archer" | "frost" | "mage" | "mortar";
export type EnemyKind =
  | "goblin"
  | "wolf"
  | "knight"
  | "troll"
  | "shaman"
  | "wraith"
  | "champion"
  | "king";
export type Level = {
  name: string;
  tiles: ("grass" | "road" | "rock")[][];
  spawn: Point;
  goal: Point;
  gold: number;
}; // tiles[y][x]
export type Building = Point & { id: number; kind: Kind; rank: number }; // ranks 1-3, walls 1
export type Enemy = Point & {
  id: number;
  kind: EnemyKind;
  hp: number;
  maxHp: number;
  slow: number;
  angry: boolean;
  path: Point[];
}; // slow>0, path remaining
export type Effect = Point & {
  type: "shot" | "death" | "leak" | "breach" | "reward" | "heal";
  kind?: Kind;
  to?: Point;
  amount?: number;
};
import gearbox from "gearbox2d";
export const init = () => gearbox.init({ mode: "st" });
export const towers = {
  wall: {
    name: "Wall",
    cost: 12,
    range: 0,
    description: "Blocks a tile. Long detours provoke breaches.",
    damage: 0,
    delay: 0,
  },
  archer: {
    name: "Archer",
    cost: 60,
    range: 3.5,
    description: "Rapid single shots. Hunts goblins and shamans.",
    damage: 9,
    delay: 11,
  },
  frost: {
    name: "Frost",
    cost: 80,
    range: 3,
    description: "Chills a cluster for 1.5 seconds. Strong against wolves.",
    damage: 10,
    delay: 24,
  },
  mage: {
    name: "Mage",
    cost: 100,
    range: 3.3,
    description: "Arcane bolts pierce armour and spirits.",
    damage: 40,
    delay: 24,
  },
  mortar: {
    name: "Mortar",
    cost: 120,
    range: 4.2,
    description: "Heavy blasts hit everyone within 1.35 tiles.",
    damage: 43,
    delay: 45,
  },
};
export const foes: Record<
  EnemyKind,
  {
    name: string;
    weak: Kind;
    description: string;
    tolerance: number;
    hp: number;
    speed: number;
    bounty: number;
    leak: number;
  }
> = {
  goblin: {
    name: "Goblin",
    weak: "archer",
    description: "Travels in tight packs.",
    tolerance: 2,
    hp: 36,
    speed: 1.55,
    bounty: 4,
    leak: 1,
  },
  wolf: {
    name: "Wolf",
    weak: "frost",
    description: "Sprints past slow towers.",
    tolerance: 1.6,
    hp: 34,
    speed: 2.7,
    bounty: 4,
    leak: 1,
  },
  knight: {
    name: "Knight",
    weak: "mage",
    description: "Plate halves arrow damage.",
    tolerance: 1.45,
    hp: 76,
    speed: 1.35,
    bounty: 6,
    leak: 2,
  },
  troll: {
    name: "Troll",
    weak: "mortar",
    description: "Regenerates unless chilled.",
    tolerance: 1.22,
    hp: 112,
    speed: 1.1,
    bounty: 7,
    leak: 2,
  },
  shaman: {
    name: "Shaman",
    weak: "archer",
    description: "Heals nearby allies every two seconds.",
    tolerance: 1.8,
    hp: 55,
    speed: 1.5,
    bounty: 7,
    leak: 2,
  },
  wraith: {
    name: "Wraith",
    weak: "mage",
    description: "Resists arrows and blasts.",
    tolerance: 1.35,
    hp: 57,
    speed: 2,
    bounty: 6,
    leak: 2,
  },
  champion: {
    name: "Champion",
    weak: "mortar",
    description: "Miniboss. Charges below half health. Costs 6 lives.",
    tolerance: 1.18,
    hp: 670,
    speed: 1.05,
    bounty: 42,
    leak: 6,
  },
  king: {
    name: "King",
    weak: "mage",
    description:
      "Final boss. Armoured. Hastes escorts. Reaching the keep ends the siege.",
    tolerance: 1.12,
    hp: 710,
    speed: 1,
    bounty: 100,
    leak: 15,
  },
};
// Orthogonal road bends and rock ridges, encoded as x,y pairs.
function map(
  name: string,
  gold: number,
  road: number[][],
  rocks: number[][][],
): Level {
  const tiles: Level["tiles"] = Array.from({ length: H }, () =>
    Array(W).fill("grass"),
  );
  function draw(points: number[][], tile: "rock" | "road") {
    let [x, y] = points[0];
    for (const [a, b] of points) {
      while (x !== a || y !== b) {
        tiles[y][x] = tile;
        if (x !== a) x += Math.sign(a - x);
        else y += Math.sign(b - y);
      }
      tiles[y][x] = tile;
    }
  }
  rocks.forEach((r) => draw(r, "rock"));
  draw(road, "road");
  return {
    name,
    gold,
    tiles,
    spawn: { x: 0, y: road[0][1] },
    goal: { x: 15, y: road.at(-1)![1] },
  };
}
export const levels = [
  map(
    "Briar Vale",
    200,
    [
      [0, 5],
      [5, 5],
      [5, 3],
      [10, 3],
      [10, 6],
      [15, 6],
    ],
    [
      [
        [2, 1],
        [3, 1],
      ],
      [
        [7, 6],
        [7, 8],
      ],
      [[13, 2]],
    ],
  ),
  map(
    "Split Ridge",
    200,
    [
      [0, 2],
      [6, 2],
      [6, 7],
      [15, 7],
    ],
    [
      [
        [4, 4],
        [4, 9],
      ],
      [
        [9, 0],
        [9, 5],
      ],
      [[12, 8]],
    ],
  ),
  map(
    "Fox Hollow",
    204,
    [
      [0, 7],
      [4, 7],
      [4, 4],
      [11, 4],
      [11, 2],
      [15, 2],
    ],
    [
      [
        [2, 3],
        [3, 3],
      ],
      [
        [8, 5],
        [8, 9],
      ],
      [
        [12, 0],
        [12, 1],
      ],
    ],
  ),
  map(
    "Thorn Gate",
    208,
    [
      [0, 4],
      [4, 4],
      [4, 7],
      [9, 7],
      [9, 3],
      [15, 3],
    ],
    [
      [
        [6, 0],
        [6, 6],
      ],
      [
        [11, 5],
        [11, 9],
      ],
      [[2, 6]],
    ],
  ),
  map(
    "The Narrows",
    212,
    [
      [0, 8],
      [3, 8],
      [3, 5],
      [12, 5],
      [12, 1],
      [15, 1],
    ],
    [
      [
        [5, 0],
        [5, 4],
      ],
      [
        [7, 6],
        [7, 9],
      ],
      [
        [10, 1],
        [10, 4],
      ],
      [[13, 7]],
    ],
  ),
  map(
    "Crooked March",
    216,
    [
      [0, 1],
      [5, 1],
      [5, 6],
      [10, 6],
      [10, 8],
      [15, 8],
    ],
    [
      [
        [3, 3],
        [3, 7],
      ],
      [
        [7, 1],
        [7, 5],
      ],
      [
        [11, 7],
        [14, 7],
      ],
    ],
  ),
  map(
    "Witchwood",
    220,
    [
      [0, 6],
      [4, 6],
      [4, 2],
      [9, 2],
      [9, 5],
      [15, 5],
    ],
    [
      [
        [2, 0],
        [2, 4],
      ],
      [
        [6, 3],
        [6, 9],
      ],
      [
        [11, 0],
        [11, 4],
      ],
      [
        [13, 7],
        [13, 9],
      ],
    ],
  ),
  map(
    "Ash Ramparts",
    224,
    [
      [0, 3],
      [3, 3],
      [3, 7],
      [8, 7],
      [8, 2],
      [15, 2],
    ],
    [
      [
        [5, 0],
        [5, 6],
      ],
      [
        [10, 3],
        [10, 9],
      ],
      [
        [13, 1],
        [13, 0],
      ],
      [
        [1, 7],
        [1, 9],
      ],
    ],
  ),
  map(
    "Fallen Abbey",
    228,
    [
      [0, 8],
      [5, 8],
      [5, 3],
      [10, 3],
      [10, 6],
      [15, 6],
    ],
    [
      [
        [3, 1],
        [3, 7],
      ],
      [
        [7, 4],
        [7, 9],
      ],
      [
        [12, 0],
        [12, 5],
      ],
      [
        [8, 1],
        [10, 1],
      ],
    ],
  ),
  map(
    "The Last Crown",
    232,
    [
      [0, 4],
      [4, 4],
      [4, 2],
      [8, 2],
      [8, 7],
      [12, 7],
      [12, 4],
      [15, 4],
    ],
    [
      [
        [2, 5],
        [2, 9],
      ],
      [
        [6, 3],
        [6, 9],
      ],
      [
        [10, 0],
        [10, 6],
      ],
      [
        [14, 5],
        [14, 8],
      ],
    ],
  ),
];
const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const pos = ({ x, y }: Point) => ({ x, y });
const cell = (p: Point) => Math.round(p.x) + W * Math.round(p.y);
function army(index: number, w: number) {
  const pool: EnemyKind[] = [
    "goblin",
    "wolf",
    "knight",
    "troll",
    "shaman",
    "wraith",
  ];
  const count = Math.min(
    6,
    1 + Math.floor((w - 1) / 2) + Math.floor(index / 4),
  );
  const theme = (w + index) % count;
  const list = Array.from(
    { length: 5 + Math.floor(w * 0.72) },
    (_, i) =>
      pool[
        i % 3 === 0 ? theme : (i * 5 + w + index + Math.floor(i / 3)) % count
      ],
  );
  if (w === 10 || w === 20)
    list.splice(
      Math.floor(list.length * 0.65),
      0,
      w === 10 ? "champion" : "king",
    );
  return list;
}
type Agent = Enemy & { age: number; breaching: number; travel: number };
type Fort = Building & { cool: number };
export class Game {
  readonly level: Level;
  gold: number;
  lives = 15;
  wave = 0;
  status: "ready" | "playing" | "won" | "lost" = "ready";
  buildings: Fort[] = [];
  enemies: Agent[] = [];
  effects: Effect[] = [];
  route: Point[] = [];
  private world = gearbox.createWorld();
  private nav = this.world.createNav({
    minX: -0.5,
    minY: -0.5,
    maxX: W - 0.5,
    maxY: H - 0.5,
  });
  private next = 1;
  private pending: EnemyKind[] = [];
  private delay = 0;
  private clean = true;
  private stationary = true;
  private intact = true;
  private waves: EnemyKind[][];
  constructor(private index: number) {
    this.level = levels[index];
    this.gold = this.level.gold;
    this.waves = Array.from({ length: 20 }, (_, i) => army(index, i + 1));
    this.replan();
  }
  dispose() {
    this.world.destroy();
  }
  private get displayed() {
    return this.status === "ready" ? this.wave + 1 : this.wave;
  }
  get lineup() {
    return this.waves[this.displayed - 1];
  }
  get remaining() {
    return this.pending.length + this.enemies.length;
  }
  get challenge() {
    return (
      [
        "Keep every life",
        "Hold without moving or selling",
        "Allow no breaches",
        "Finish with 40 gold",
      ][(this.displayed - 1) % 4] + " · +20 gold"
    );
  }
  start() {
    if (this.status !== "ready") return "Finish the current siege first";
    this.pending = [...this.lineup];
    this.wave++;
    this.status = "playing";
    this.delay = 0;
    this.clean = this.stationary = this.intact = true;
    return "";
  }
  private invalid(x: number, y: number) {
    if (this.status === "lost" || this.status === "won")
      return "Siege complete";
    if (
      !Number.isInteger(x) ||
      !Number.isInteger(y) ||
      !this.level.tiles[y]?.[x] ||
      this.level.tiles[y][x] === "rock"
    )
      return "Choose open land or road";
    if (
      [this.level.spawn, this.level.goal, ...this.buildings].some(
        (p) => p.x === x && p.y === y,
      ) ||
      this.enemies.some((e) => dist(e, { x, y }) < 0.8)
    )
      return "Tile occupied";
    return "";
  }
  build(kind: Kind, x: number, y: number) {
    const error = this.invalid(x, y);
    if (error) return error;
    if (this.gold < towers[kind].cost) return "Need more gold";
    this.gold -= towers[kind].cost;
    this.buildings.push({ id: this.next++, kind, x, y, rank: 1, cool: 0 });
    this.replan();
    return "";
  }
  private fort(id: number) {
    return this.buildings.find((b) => b.id === id);
  }
  move(id: number, x: number, y: number) {
    const b = this.fort(id);
    if (!b) return "Building gone";
    const error = this.invalid(x, y);
    if (error) return error;
    b.x = x;
    b.y = y;
    this.stationary = false;
    this.replan();
    return "";
  }
  upgradeCost(id: number) {
    const b = this.fort(id);
    return b && b.kind !== "wall" && b.rank < 3
      ? towers[b.kind].cost * b.rank
      : 0;
  }
  refund(id: number) {
    const b = this.fort(id);
    return b ? towers[b.kind].cost * [0, 1, 2, 4][b.rank] * 0.75 : 0;
  }
  upgrade(id: number) {
    const cost = this.upgradeCost(id);
    if (!cost || this.status === "won" || this.status === "lost")
      return "Upgrade unavailable";
    if (this.gold < cost) return "Need more gold";
    this.gold -= cost;
    this.fort(id)!.rank++;
    return "";
  }
  sell(id: number) {
    if (!this.fort(id) || this.status === "won" || this.status === "lost")
      return "Sale unavailable";
    this.gold += this.refund(id);
    this.buildings = this.buildings.filter((b) => b.id !== id);
    this.stationary = false;
    this.replan();
    return "";
  }
  // Compare weighted road routes with the same terrain before construction.
  // Batch all live agents on edits. New arrivals reuse the spawn plans.
  private spawnPlan!: {
    normal: import("gearbox2d").NavPathResult;
    direct: import("gearbox2d").NavPathResult;
  };
  private replan() {
    const tiles = this.level.tiles.flat();
    const mask = tiles.map((t) => Number(t === "rock"));
    const origins = [this.level.spawn, ...this.enemies];
    const search = () => {
      this.nav.setStaticMask(mask);
      origins.forEach((p, i) => this.nav.request(i, p, this.level.goal));
      return this.nav.findPaths(100000).sort((a, b) => a.id - b.id);
    };
    this.nav.setTerrainWeights(tiles.map((t) => (t === "road" ? 1 : 1.65)));
    const direct = search();
    for (const b of this.buildings) mask[cell(b)] = 1;
    const normal = search();
    this.spawnPlan = { normal: normal[0], direct: direct[0] };
    this.route =
      normal[0].status === 1 ? [this.level.spawn, ...normal[0].points] : [];
    this.enemies.forEach((e, i) =>
      this.assign(e, { normal: normal[i + 1], direct: direct[i + 1] }),
    );
  }
  private assign(e: Agent, { normal, direct }: Game["spawnPlan"]) {
    // Count distance already travelled so repeatedly moving a wall cannot reset patience.
    e.angry =
      normal.status !== 1 ||
      e.travel + normal.length >
        this.spawnPlan.direct.length * foes[e.kind].tolerance;
    e.path = [...(e.angry ? direct : normal).points];
  }
  private spawn(kind: EnemyKind) {
    const w = this.wave;
    const hp = Math.round(
      foes[kind].hp *
        (1 + 0.055 * this.index) *
        (1 + 0.085 * (w - 1) + 0.009 * (w - 1) ** 2),
    );
    const e = {
      ...this.level.spawn,
      id: this.next++,
      kind,
      hp,
      maxHp: hp,
      slow: 0,
      angry: false,
      path: [],
      age: 0,
      breaching: 0,
      travel: 0,
    };
    this.assign(e, this.spawnPlan);
    this.enemies.push(e);
  }
  private walk(e: Agent) {
    e.age++;
    if (e.kind === "troll" && !e.slow)
      e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.001);
    if (e.kind === "shaman" && e.age % 60 === 0)
      for (const a of this.enemies)
        if (a.hp > 0 && a.hp < a.maxHp && dist(e, a) < 2.4) {
          a.hp = Math.min(a.maxHp, a.hp + a.maxHp * 0.08);
          this.effects.push({ type: "heal", ...pos(a) });
        }
    const haste = this.enemies.some(
      (a) => a.kind === "king" && a !== e && dist(a, e) < 3,
    );
    const speed =
      foes[e.kind].speed *
      (e.slow > 0 ? 0.58 : 1) *
      (haste ? 1.3 : 1) *
      (e.kind === "champion" && e.hp < e.maxHp / 2 ? 1.65 : 1);
    e.slow = Math.max(0, e.slow - 1);
    const p = e.path[0] ?? this.level.goal,
      d = dist(e, p);
    const step = Math.min(1, speed / 30 / (d || 1));
    const x = e.x + (p.x - e.x) * step,
      y = e.y + (p.y - e.y) * step;
    const block =
      e.angry &&
      this.buildings.find(
        (b) => Math.abs(b.x - x) < 0.53 && Math.abs(b.y - y) < 0.53,
      );
    if (block) {
      if (++e.breaching >= 21) {
        this.intact = false;
        this.effects.push({ type: "breach", ...pos(block) });
        this.buildings = this.buildings.filter((b) => b !== block);
        e.breaching = 0;
        this.replan();
      }
      return;
    }
    e.breaching = 0;
    e.travel += d * step;
    e.x = x;
    e.y = y;
    if (d === 0 || step === 1) e.path.shift();
    if (dist(e, this.level.goal) < 0.12) {
      this.clean = false;
      this.lives = Math.max(0, this.lives - foes[e.kind].leak);
      e.hp = 0;
      this.effects.push({ type: "leak", ...pos(e), amount: foes[e.kind].leak });
    }
  }
  private fire(b: Fort) {
    if (b.kind === "wall" || --b.cool > 0) return;
    const t = towers[b.kind];
    let target: Agent | undefined,
      best = Infinity;
    for (const e of this.enemies)
      if (e.hp > 0 && dist(b, e) <= t.range) {
        const score =
          dist(e, this.level.goal) * (foes[e.kind].weak === b.kind ? 0.75 : 1);
        if (score < best) {
          target = e;
          best = score;
        }
      }
    if (!target) return;
    b.cool = t.delay;
    this.effects.push({
      type: "shot",
      kind: b.kind,
      ...pos(b),
      to: pos(target),
    });
    const radius = b.kind === "mortar" ? 1.35 : b.kind === "frost" ? 0.85 : 0;
    for (const e of this.enemies)
      if (
        e.hp > 0 &&
        (e === target || (radius > 0 && dist(e, target) <= radius))
      ) {
        const resisted =
          ((e.kind === "knight" || e.kind === "king") && b.kind === "archer") ||
          (e.kind === "wraith" && (b.kind === "archer" || b.kind === "mortar"));
        e.hp -=
          t.damage *
          [0, 1, 2.2, 4.8][b.rank] *
          (foes[e.kind].weak === b.kind ? 1.75 : resisted ? 0.5 : 1);
        if (b.kind === "frost") e.slow = 45;
        if (e.hp <= 0) {
          const amount = foes[e.kind].bounty;
          this.gold += amount;
          this.effects.push({ type: "death", ...pos(e), amount });
        }
      }
  }
  tick() {
    if (this.status !== "playing") return;
    if (this.pending.length && --this.delay <= 0) {
      this.spawn(this.pending.shift()!);
      this.delay = Math.max(
        11,
        24 - Math.floor(this.wave / 2) - Math.floor(this.index / 3),
      );
    }
    for (const e of this.enemies) this.walk(e);
    for (const b of this.buildings) this.fire(b);
    this.enemies = this.enemies.filter((e) => e.hp > 0);
    if (!this.lives) {
      this.status = "lost";
      return;
    }
    if (!this.remaining) {
      if (
        [this.clean, this.stationary, this.intact, this.gold >= 40][
          (this.wave - 1) % 4
        ]
      ) {
        this.gold += 20;
        this.effects.push({ type: "reward", ...this.level.goal, amount: 20 });
      }
      this.status = this.wave === 20 ? "won" : "ready";
    }
  }
}
