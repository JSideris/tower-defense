import test from "node:test";
import assert from "node:assert/strict";
import { Game, levels } from "../src/game.ts";
import { play } from "./play.ts";

test("ten distinct battlefields", () => {
  assert.equal(levels.length, 10);
  assert.equal(new Set(levels.map((l) => JSON.stringify(l.tiles))).size, 10);
});
levels.forEach((level, index) =>
  test(level.name + " can be defended, but relying on arrows fails", (t) => {
    const mixed = play(index),
      arrows = play(index, true);
    t.diagnostic(JSON.stringify({ mixed, arrows }));
    assert.equal(mixed.status, "won");
    assert.equal(mixed.wave, 20);
    assert.ok(mixed.lives > 0 && mixed.bonuses > 0);
    assert.equal(arrows.status, "lost");
  }),
);
test("moves are free, illegal moves are atomic, sale includes upgrades", () => {
  const g = new Game(0);
  try {
    assert.equal(g.build("archer", 2, 5), "");
    const id = g.buildings[0].id;
    assert.equal(g.upgrade(id), "");
    const balance = g.gold;
    assert.ok(g.move(id, 0, 5));
    assert.equal(g.buildings[0].x, 2);
    assert.equal(g.move(id, 4, 4), "");
    assert.equal(g.gold, balance);
    assert.equal(g.sell(id), "");
    assert.equal(g.gold, balance + 90);
    assert.ok(g.sell(id));
  } finally {
    g.dispose();
  }
});
test("live road edits redirect agents, selling restores the route", () => {
  const g = new Game(0);
  try {
    const initial = g.route;
    g.start();
    g.tick();
    const agent = g.enemies[0],
      before = agent.path;
    assert.equal(g.build("wall", 3, 5), "");
    assert.notDeepEqual(g.route, initial);
    assert.notDeepEqual(agent.path, before);
    assert.equal(agent.angry, false);
    g.sell(g.buildings[0].id);
    assert.deepEqual(g.route, initial);
  } finally {
    g.dispose();
  }
});
test("a sealed gate provokes a breach, walls never fire and the wave still ends", () => {
  const g = new Game(0);
  try {
    for (let y = 0; y < 10; y++) assert.equal(g.build("wall", 1, y), "");
    assert.deepEqual(g.route, []);
    g.start();
    g.tick();
    assert.ok(g.enemies[0].angry);
    for (let i = 0; i < 3000 && g.status === "playing"; i++) g.tick();
    assert.equal(g.status, "ready");
    assert.ok(g.effects.some((e) => e.type === "breach"));
    assert.ok(!g.effects.some((e) => e.type === "shot" || e.type === "reward"));
    assert.ok(g.lives < 15);
  } finally {
    g.dispose();
  }
});
test("the same open detour sends knights into breach mode while goblins take the long way", () => {
  const g = new Game(9);
  try {
    for (let y = 0; y < 9; y++) assert.equal(g.build("wall", 4, y), "");
    assert.ok(g.route.length > 0);
    g.start();
    for (let i = 0; i < 55; i++) g.tick();
    assert.equal(g.enemies.find((e) => e.kind === "knight")?.angry, true);
    assert.equal(g.enemies.find((e) => e.kind === "goblin")?.angry, false);
  } finally {
    g.dispose();
  }
});
test("clean-wave bonus stacks with bounties and is paid once", () => {
  const g = new Game(0);
  try {
    assert.equal(g.build("archer", 4, 4), "");
    assert.equal(g.build("archer", 7, 4), "");
    assert.equal(g.build("archer", 10, 4), "");
    const balance = g.gold;
    assert.equal(g.start(), "");
    for (let i = 0; i < 3000 && g.status === "playing"; i++) g.tick();
    assert.equal(g.status, "ready");
    assert.equal(g.lives, 15);
    const bounties = g.effects
      .filter((e) => e.type === "death")
      .reduce((n, e) => n + (e.amount ?? 0), 0);
    assert.ok(bounties > 0);
    assert.equal(g.gold, balance + bounties + 20);
    g.tick();
    assert.equal(g.effects.filter((e) => e.type === "reward").length, 1);
  } finally {
    g.dispose();
  }
});
test("agents follow the northern road bend when a shorter grass crossing is open", () => {
  const g = new Game(0);
  try {
    g.start();
    g.tick();
    const scout = g.enemies[0];
    for (let i = 0; i < 240 && scout.x < 7; i++) g.tick();
    assert.ok(scout.x >= 7);
    assert.equal(
      g.level.tiles[Math.round(scout.y)][Math.round(scout.x)],
      "road",
    );
    assert.ok(scout.y < g.level.spawn.y);
  } finally {
    g.dispose();
  }
});
