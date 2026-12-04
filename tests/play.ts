import "./runtime.ts";
import { Game, towers, type Kind } from "../src/game.ts";
export function play(index: number, weak = false) {
  const g = new Game(index);
  const order: Kind[] = weak
    ? ["archer"]
    : ["mage", "mortar", "frost", "mage", "mortar", "frost", "mage"];
  let n = 0,
    kills = 0,
    bonuses = 0;
  while (g.status === "ready") {
    while (true) {
      const upgrade =
        g.buildings.find((b) => b.rank === 1 && g.buildings.length >= 4) ??
        g.buildings.find((b) => b.rank === 2 && g.buildings.length >= 7);
      if (upgrade) {
        if (g.upgrade(upgrade.id)) break;
        continue;
      }
      const kind = order[n % order.length];
      if (g.gold < towers[kind].cost) break;
      const samples = g.route.slice(1).flatMap((p, i) => {
        const a = g.route[i],
          n = Math.ceil(Math.hypot(p.x - a.x, p.y - a.y) * 4);
        return Array.from({ length: n }, (_, j) => ({
          x: a.x + ((p.x - a.x) * j) / n,
          y: a.y + ((p.y - a.y) * j) / n,
        }));
      });
      const spots = g.level.tiles
        .flatMap((row, y) =>
          row.flatMap((tile, x) => {
            if (tile !== "grass") return [];
            const score = samples.reduce(
              (s, p) =>
                s +
                Math.max(0, towers[kind].range - Math.hypot(p.x - x, p.y - y)),
              0,
            );
            return [{ x, y, score }];
          }),
        )
        .sort((a, b) => b.score - a.score);
      if (!spots.some((p) => !g.build(kind, p.x, p.y))) break;
      n++;
    }
    if (
      g.lineup.filter((k) => k === "champion").length !==
        Number(g.wave === 9) ||
      g.lineup.filter((k) => k === "king").length !== Number(g.wave === 19)
    )
      throw Error("Incorrect boss schedule");
    g.start();
    for (let i = 0; String(g.status) === "playing"; i++) {
      if (i > 6000) throw Error("stalled");
      g.tick();
      for (const e of g.effects) {
        if (e.type === "death") kills++;
        if (e.type === "reward") bonuses++;
      }
      g.effects.length = 0;
    }
  }
  const result = {
    status: g.status,
    wave: g.wave,
    lives: g.lives,
    kills,
    bonuses,
  };
  g.dispose();
  return result;
}
