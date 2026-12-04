import {
  Application,
  Assets,
  Container,
  Graphics,
  Sprite,
  Text,
  Texture,
} from "pixi.js";
import {
  W,
  H,
  towers,
  foes,
  type Game,
  type Point,
  type Kind,
  type Effect,
  type Building,
} from "./game";
import { terrain, cell } from "./terrain";

export const art = (key: string) =>
  import.meta.env.BASE_URL + "art/" + key + ".webp";
const at = (v: number) => (v + 0.5) * cell;
const palette = {
  archer: 0xffec93,
  mage: 0xeb85ff,
  mortar: 0xff752f,
  frost: 0x80edff,
  wall: 0xffffff,
};
const sizes = {
  goblin: 47,
  wolf: 54,
  knight: 57,
  troll: 68,
  shaman: 55,
  wraith: 54,
  champion: 75,
  king: 83,
};
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

export async function battlefield(host: HTMLElement) {
  const app = new Application();
  await app.init({
    width: W * cell,
    height: H * cell,
    antialias: true,
    autoStart: false,
    preference: ["webgl", "canvas"],
  });
  host.append(app.canvas);
  const textures: Record<string, Texture> = {};
  await Promise.all(
    [
      ...Object.keys(towers),
      ...Object.keys(foes),
      "castle",
      "rock",
      "cave",
    ].map(async (key) => {
      textures[key] = await Assets.load<Texture>(art(key));
    }),
  );
  const land = new Sprite(),
    under = new Graphics(),
    units = new Container(),
    over = new Graphics(),
    labels = new Container();
  app.stage.addChild(land, under, units, over, labels);
  let ground: Texture | undefined;
  const sprites: Sprite[] = [],
    texts: Text[] = [];
  let count = 0,
    words = 0,
    clock = 0;
  let fx: (Effect & { born: number })[] = [];
  function reset(game: Game, index: number) {
    ground?.destroy(true);
    ground = Texture.from(terrain(game.level, index));
    land.texture = ground;
    fx = [];
  }
  function sprite(key: string, p: Point, size: number, bob = 0, alpha = 1) {
    let s = sprites[count++];
    if (!s) {
      s = new Sprite();
      s.anchor.set(0.5, 0.5);
      sprites.push(s);
      units.addChild(s);
    }
    s.visible = true;
    s.texture = textures[key];
    s.alpha = alpha;
    s.scale.set(size / Math.max(s.texture.width, s.texture.height));
    s.position.set(at(p.x), at(p.y) + bob);
    under
      .ellipse(at(p.x), at(p.y) + size * 0.34, size * 0.43, size * 0.13)
      .fill({ color: 0x192721, alpha: 0.36 * alpha });
    return s;
  }
  function label(
    value: string,
    x: number,
    y: number,
    color: number,
    alpha = 1,
  ) {
    let t = texts[words++];
    if (!t) {
      t = new Text({
        text: "",
        style: {
          fontFamily: "sans-serif",
          fill: 0xffffff,
          fontSize: 21,
          fontWeight: "bold",
          stroke: { color: 0x172126, width: 5 },
        },
      });
      t.anchor.set(0.5);
      texts.push(t);
      labels.addChild(t);
    }
    t.visible = true;
    t.text = value;
    t.tint = color;
    t.alpha = alpha;
    t.position.set(x, y);
  }
  function line(
    from: Point,
    path: Point[],
    color: number,
    alpha: number,
    width: number,
  ) {
    if (!path.length) return;
    under.moveTo(at(from.x), at(from.y));
    for (const p of path) under.lineTo(at(p.x), at(p.y));
    under.stroke({ color, width, alpha, cap: "round", join: "round" });
  }
  function draw(
    game: Game,
    dt: number,
    events: Effect[],
    routes: boolean,
    hover?: Point,
    build?: Kind,
    selected?: Building,
  ) {
    clock += dt;
    for (const e of events)
      fx.push({ ...e, to: e.to && { ...e.to }, born: clock });
    count = words = 0;
    under.clear();
    over.clear();
    const { spawn, goal, tiles } = game.level;
    if (routes) {
      line(spawn, game.route, 0x17403c, 0.68, 7);
      line(spawn, game.route, 0x7ffff2, 0.95, 3);
      for (const e of game.enemies)
        line(e, e.path, e.angry ? 0xe33e26 : 0xfffbdf, 0.52, 2);
    }
    if (hover)
      under
        .roundRect(at(hover.x) - 38, at(hover.y) - 38, 76, 76, 6)
        .stroke({ width: 3, color: 0xfff6c4 });
    const focus = build && hover ? hover : selected;
    const kind = build ?? selected?.kind;
    if (focus && kind) {
      const x = at(focus.x),
        y = at(focus.y),
        r = towers[kind].range * cell;
      if (r)
        under
          .circle(x, y, r)
          .fill({ color: 0xc9faff, alpha: 0.18 })
          .stroke({ width: 2, color: 0xfff9ca, alpha: 0.9 });
      under
        .roundRect(x - 38, y - 38, 76, 76, 6)
        .fill({ color: 0xffd06e, alpha: 0.35 })
        .stroke({ width: 4, color: 0xffec97 });
    }
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++)
        if (tiles[y][x] === "rock") sprite("rock", { x, y }, 75);
    sprite("cave", spawn, 78);
    sprite("castle", goal, 80);
    for (const b of game.buildings) {
      sprite(b.kind, b, 70);
      for (let i = 0; i < b.rank - 1; i++)
        over
          .circle(at(b.x) - 5 + i * 11, at(b.y) + 31, 5)
          .fill(0xffd458)
          .stroke({ color: 0x492816, width: 2 });
    }
    if (build && hover) sprite(build, hover, 70, 0, 0.55);
    for (const e of game.enemies) {
      const x = at(e.x),
        y = at(e.y),
        size = sizes[e.kind],
        bob = reduced ? 0 : Math.sin(clock * 10 + e.id) * 2;
      const s = sprite(e.kind, e, size, bob);
      if (e.path[0]?.x < e.x - 0.1) s.scale.x *= -1;
      s.tint = e.slow > 0 ? 0x89deff : 0xffffff;
      const top = Math.max(6, y - size * 0.53 - 6);
      over.roundRect(x - 23, top, 46, 7, 3).fill(0x1c2123);
      over
        .rect(x - 21, top + 2, 42 * Math.max(0, e.hp / e.maxHp), 3)
        .fill(e.slow > 0 ? 0x56dfff : 0xff7061);
      if (e.angry) label("!", x - 30, top, 0xff735f);
    }
    fx = fx.filter((e) => {
      const age = clock - e.born,
        x = at(e.x),
        y = at(e.y);
      if (e.type === "shot" && e.to) {
        const color = palette[e.kind!],
          tx = at(e.to.x),
          ty = at(e.to.y),
          a = Math.min(1, age * 10);
        if (age > 0.27) return false;
        const px = x + (tx - x) * a,
          py =
            y +
            (ty - y) * a -
            (e.kind === "mortar" ? Math.sin(Math.PI * a) * 45 : 0);
        if (a < 1)
          over
            .moveTo(px - (tx - x) * 0.14, py - (ty - y) * 0.14)
            .lineTo(px, py)
            .stroke({ color, width: 4, alpha: 0.82 });
        over.circle(px, py, 6).fill(color);
        if (a === 1)
          over
            .circle(tx, ty, (age - 0.09) * (e.kind === "mortar" ? 340 : 115))
            .stroke({ color, width: 4, alpha: 1 - age / 0.27 });
        return true;
      }
      if (age > 0.65) return false;
      const color =
        e.type === "heal"
          ? 0x8affa5
          : e.type === "leak" || e.type === "breach"
            ? 0xff9070
            : 0xffdc68;
      const message =
        e.type === "breach"
          ? "Breach!"
          : e.type === "leak"
            ? "Keep hit!"
            : e.type === "heal"
              ? "+"
              : e.amount
                ? "+" + e.amount
                : "";
      if (message)
        label(
          message,
          x,
          Math.max(14, y - 20 - age * 56),
          color,
          Math.min(1, 2 - age * 3),
        );
      if (!reduced)
        for (let i = 0; i < 7; i++)
          over
            .circle(
              x + Math.cos(i * 5) * age * 65,
              y + Math.sin(i * 5) * age * 65,
              4 - age * 5,
            )
            .fill({ color, alpha: 1 - age / 0.65 });
      return true;
    });
    for (let i = count; i < sprites.length; i++) sprites[i].visible = false;
    for (let i = words; i < texts.length; i++) texts[i].visible = false;
    app.render();
  }
  return { draw, reset };
}
