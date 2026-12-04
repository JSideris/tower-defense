import { dot } from "dothtml";
import {
  Game,
  init,
  levels,
  towers,
  foes,
  W,
  H,
  type Point,
  type Kind,
  type EnemyKind,
} from "./game";
import { art, battlefield } from "./art";
import { cue, unlock, toggleSound, soundOn } from "./audio";
import "./style.css";

const el = (id: string) => document.getElementById(id)!;
// Keep focus and pointer targets stable when only the treasury changes.
const lastMarkup = new WeakMap<HTMLElement, string>();
function render(id: string, html: string) {
  const node = el(id);
  if (lastMarkup.get(node) === html) return;
  dot(node).empty().html(html);
  lastMarkup.set(node, html);
}
const img = (name: string) => `<img alt="" src="${art(name)}">`;
const button = (action: string, label: string, cls = "") =>
  `<button data-act="${action}" class="${cls}">${label}</button>`;
const crown =
  '<svg viewBox="0 0 32 32" aria-hidden="true"><path fill="currentColor" d="M2 7l8 6 6-10 6 10 8-6-4 17H6zm5 19h18v3H7z"/></svg>';
const kinds: Kind[] = ["archer", "frost", "mage", "mortar", "wall"];
const pad = (n: number) => String(n).padStart(2, "0");
const best = levels.map((_, i) => {
  try {
    return Number(localStorage.getItem("crownwatch." + i)) || 0;
  } catch {
    return 0;
  }
});
const hud = {
  gold: dot.state(0),
  lives: dot.state(0),
  wave: dot.state(0),
  remaining: dot.state(""),
};
let game: Game | undefined,
  index = 0,
  speed = 1,
  paused = false,
  routes = false,
  moving = false;
let selected: number | undefined,
  build: Kind | undefined,
  hover: Point | undefined;
let board: Awaited<ReturnType<typeof battlefield>> | undefined;
let debt = 0,
  last = 0,
  dirty = true,
  animateUntil = 0;
let toastTimer = 0;

render(
  "game",
  `
<header><div class="brand">${crown} Crownwatch</div><nav>
${button("home", "Realms")}${button("guide", "Field guide")}${button("sound", "Sound on")}</nav></header>
<section id="home"></section>
<section id="battle" hidden>
<div class="stats"><div><small id="number"></small><h1 id="level"></h1></div>
<div><small>Wave</small><b id="wave"></b> / 20</div><div><small>Keep</small><b id="lives"></b> / 15</div><div><small>Treasury</small><b id="gold" class="gold"></b> gold</div></div>
<div class="layout"><div class="field">
<div id="board" tabindex="0" role="application" aria-label="Battlefield. Arrow keys move the cursor, Enter selects a tile."></div>
<div class="toolbar">${button("routes", "Agent paths")}${button("speed", "1× speed")}${button("pause", "Pause")}${button("restart", "Restart")}</div>
<div id="legend"></div>
</div><aside>
<div class="panel"><small>Construction</small><div id="shop"></div><div id="detail"></div></div>
<div class="panel"><div class="row"><small id="incoming">Next wave</small><span id="remaining"></span></div><div id="lineup"></div>
<p id="challenge"></p>${button("start", "Start wave", "primary launch")}</div>
</aside></div></section>
<footer>Built with Gearbox2D · DOThtml · PixiJS</footer>
<dialog id="modal"></dialog><div id="toast" role="status"></div>`,
);
for (const [key, value] of Object.entries(hud)) dot(el(key)).text(value);
const modal = el("modal") as HTMLDialogElement;
const action = (name: string) =>
  document.querySelector<HTMLButtonElement>('[data-act="' + name + '"]')!;
function toast(message: string) {
  el("toast").textContent = message;
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => (el("toast").textContent = ""), 2500);
}
function dialog(
  title: string,
  body: string,
  actions = button("close", "Return", "primary"),
) {
  render(
    "modal",
    `<h2>${title}</h2>${body}<div class="actions">${actions}</div>`,
  );
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
}
function mapPreview(i: number) {
  const level = levels[i];
  const grass = ["#75974e", "#709470", "#aa894c", "#538579", "#839fa8"][
    Math.floor(i / 2)
  ];
  const cells = level.tiles
    .flatMap((row, y) =>
      row.map((tile, x) =>
        tile === "grass"
          ? ""
          : `<rect x="${x}" y="${y}" width="1" height="1" fill="${tile === "road" ? "#ffda8e" : "#304742"}"/>`,
      ),
    )
    .join("");
  return `<svg class="mini" aria-hidden="true" viewBox="0 0 16 10"><rect width="16" height="10" fill="${grass}"/>${cells}<circle cx=".55" cy="${level.spawn.y + 0.5}" r=".65" fill="#b5352b"/><circle cx="15.45" cy="${level.goal.y + 0.5}" r=".65" fill="#fff"/></svg>`;
}
function home() {
  modal.close();
  game?.dispose();
  game = undefined;
  el("battle").hidden = true;
  el("home").hidden = false;
  action("home").hidden = true;
  const next = Math.max(
    0,
    best.findIndex((w) => w < 20),
  );
  render(
    "home",
    `<div class="hero"><small>Medieval tower defense</small><h1>Crownwatch</h1>
  <p>Shape the road. Rally your towers.<br>Hold the keep against twenty waves.</p>
  ${button("level-" + next, (best.some(Boolean) ? "Play " : "Defend ") + levels[next].name + " &nbsp; →", "primary")}</div>
  <div class="row heading"><h2>Choose a realm</h2><span>${best.filter((w) => w === 20).length} / 10 defended</span></div>
  <div class="realms">${levels.map((l, i) => button("level-" + i, `<strong>${pad(i + 1)}</strong><div>${l.name}<span>${best[i] === 20 ? "Defended" : best[i] ? "Best · " + best[i] + " waves" : l.gold + " starting gold"}</span></div>${mapPreview(i)}›`)).join("")}</div>`,
  );
}
home();
const ready = Promise.all([init(), battlefield(el("board"))])
  .then(([, view]) => {
    board = view;
  })
  .catch((error) => {
    console.error(error);
    dialog(
      "Could not load the realm",
      "<p>Reload the page to retry loading the engine and artwork.</p>",
    );
  });
function clear() {
  selected = undefined;
  build = undefined;
  moving = false;
  dirty = true;
}
async function enter(i: number) {
  if (!board) toast("Preparing the battlefield…");
  await ready;
  if (!board) return;
  toast("");
  modal.close();
  game?.dispose();
  index = i;
  game = new Game(i);
  board.reset(game, index);
  clear();
  hover = undefined;
  paused = false;
  speed = 1;
  debt = 0;
  el("home").hidden = true;
  el("battle").hidden = false;
  action("home").hidden = false;
  el("number").textContent = "Realm " + pad(i + 1);
  el("level").textContent = game.level.name;
  render(
    "shop",
    kinds
      .map((k) =>
        button(
          "buy-" + k,
          `${img(k)}<b>${towers[k].name}</b><span class="gold">${towers[k].cost}</span>`,
        ),
      )
      .join(""),
  );
  refresh();
  window.scrollTo(0, 0);
  cue("build");
}
function guide() {
  dialog(
    "Field guide",
    `<p>Keep at least one life through wave 20. The Champion arrives on wave 10 and the King on wave 20. Stop the King at all costs.</p>
  <h3>Build your defense</h3><p>Choose a building, then tap grass or road. Towers fire automatically. Tap a building to upgrade it, move it for free or sell it for 75% of its total cost. You can build while paused. Earn gold from defeats and each wave’s optional challenge.</p>
  <h3>Read the roads</h3><p>Enemies travel from the cave to the castle. Roads are preferred. Walls change the route. If a detour exceeds an enemy’s tolerance, or you seal the road entirely, that enemy can smash through buildings.</p>
  <p>Turn on Agent paths to see the planned route in cyan, individual paths in white and breaches in red. A blue enemy is chilled. A red exclamation mark warns of a breach.</p>
  <h3>Enemy weaknesses</h3>${(Object.keys(foes) as EnemyKind[]).map((k) => `<article>${img(k)}<div><b>${foes[k].name}</b> · Weak to ${towers[foes[k].weak].name} · ${foes[k].tolerance}× detour<p>${foes[k].description}</p></div></article>`).join("")}
  <p>Keyboard · 1–5 select buildings, Escape clears selection, P pauses. Focus the map and use arrows and Enter to build.</p>`,
  );
}
function refresh() {
  dirty = true;
  const g = game;
  if (!g) return;
  const b = g.buildings.find((b) => b.id === selected);
  if (selected !== undefined && !b) clear();
  const active = g.status === "playing",
    wave = g.wave + Number(g.status === "ready");
  hud.gold.value = g.gold;
  hud.lives.value = g.lives;
  hud.wave.value = wave;
  hud.remaining.value = active ? g.remaining + " left" : "";
  for (const k of kinds) {
    const btn = action("buy-" + k);
    btn.setAttribute("aria-pressed", String(build === k));
    btn.classList.toggle("costly", g.gold < towers[k].cost);
    btn.title = towers[k].description;
  }
  const cost = b ? g.upgradeCost(b.id) : 0;
  render(
    "detail",
    b
      ? `<p><b>${towers[b.kind].name} · Rank ${b.rank}</b><br>${moving ? "Choose a destination tile." : towers[b.kind].description}</p>
    <div class="actions">${cost ? button("upgrade", "Upgrade · " + cost) : ""}${button("move", moving ? "Cancel move" : "Move free")}${button("sell", "Sell · " + g.refund(b.id))}${button("clear", "Done")}</div>`
      : build
        ? `<p>${towers[build].description} Choose a tile.</p>${button("clear", "Cancel")}`
        : "<p>Choose a building, then tap grass or road. Tap a placed building to manage it.</p>",
  );
  action("pause").textContent = paused ? "Resume" : "Pause";
  action("speed").textContent = speed + "× speed";
  action("routes").setAttribute("aria-pressed", String(routes));
  el("legend").textContent = routes
    ? g.route.length
      ? "Cyan · planned route     White · agent paths     Red · breaching"
      : "Route blocked. Enemies will breach your defenses."
    : "Defend the castle from enemies arriving at the cave.";
  el("incoming").textContent = active ? "Under attack" : "Wave " + wave;
  const counts = new Map<EnemyKind, number>();
  for (const k of g.lineup ?? []) counts.set(k, (counts.get(k) ?? 0) + 1);
  render(
    "lineup",
    [...counts].map(([k, n]) => button("foe-" + k, img(k) + " ×" + n)).join(""),
  );
  for (const k of counts.keys())
    action("foe-" + k).setAttribute(
      "aria-label",
      foes[k].name + " ×" + counts.get(k),
    );
  el("challenge").textContent = "Bonus · " + g.challenge;
  action("start").disabled = g.status !== "ready";
  action("start").textContent = active
    ? paused
      ? "Wave paused"
      : "Wave in progress"
    : "Start wave " + wave + "   →";
}
function perform(error: string) {
  if (error) {
    toast(error);
    return false;
  }
  cue("build");
  return true;
}
function place(p: Point) {
  const g = game;
  if (!g) return;
  const b = g.buildings.find((b) => b.x === p.x && b.y === p.y);
  if (moving && selected !== undefined) {
    if (perform(g.move(selected, p.x, p.y))) moving = false;
  } else if (b) {
    clear();
    selected = b.id;
  } else if (build) perform(g.build(build, p.x, p.y));
  else clear();
  refresh();
}
function choose(cmd: string) {
  unlock();
  const [op, arg] = cmd.split("-");
  if (op === "level") {
    void enter(Number(arg));
    return;
  }
  if (op === "sound") {
    toggleSound();
    action("sound").textContent = soundOn() ? "Sound on" : "Sound off";
    return;
  }
  if (op === "close") {
    modal.close();
    return;
  }
  if (op === "guide") {
    guide();
    return;
  }
  if (op === "leave") {
    home();
    return;
  }
  const g = game;
  if (!g) return;
  switch (op) {
    case "home":
    case "restart":
      if (g.status === "won" || g.status === "lost") {
        if (op === "home") home();
        else void enter(index);
        return;
      }
      dialog(
        op === "home" ? "Leave this realm?" : "Restart this realm?",
        "<p>Your best completed wave is saved. The current battle will end.</p>",
        button("close", "Cancel") +
          button(
            op === "home" ? "leave" : "level-" + index,
            "Continue",
            "primary",
          ),
      );
      return;
    case "buy": {
      const same = build === arg;
      clear();
      if (!same) build = arg as Kind;
      break;
    }
    case "clear":
      clear();
      break;
    case "move":
      moving = !moving;
      break;
    case "sell":
      if (selected !== undefined && perform(g.sell(selected))) clear();
      break;
    case "upgrade":
      if (selected !== undefined) perform(g.upgrade(selected));
      break;
    case "pause":
      paused = !paused;
      break;
    case "speed":
      speed = speed === 1 ? 2 : speed === 2 ? 4 : 1;
      break;
    case "routes":
      routes = !routes;
      break;
    case "start":
      if (!g.start()) {
        paused = false;
        cue("start");
      }
      break;
    case "foe": {
      const f = foes[arg as EnemyKind];
      dialog(
        f.name,
        `<article>${img(arg)}<p>${f.description}</p></article><p>Weak to ${towers[f.weak].name} · Detour limit ${f.tolerance}× · ${f.bounty} gold bounty</p>`,
      );
      return;
    }
  }
  refresh();
}
document.addEventListener("click", (e) => {
  const cmd = (e.target as Element).closest("button")?.dataset.act;
  if (cmd) choose(cmd);
});
const field = el("board");
function point(e: MouseEvent) {
  const r = field.getBoundingClientRect();
  return {
    x: Math.floor(((e.clientX - r.left) * W) / r.width),
    y: Math.floor(((e.clientY - r.top) * H) / r.height),
  };
}
field.onpointermove = (e) => {
  hover = point(e);
  dirty = true;
};
field.onpointerleave = () => {
  hover = undefined;
  dirty = true;
};
field.onclick = (e) => {
  unlock();
  place(point(e));
  if (e.detail) hover = undefined;
};
field.oncontextmenu = (e) => {
  e.preventDefault();
  choose("clear");
};
document.addEventListener("keydown", (e) => {
  if (!game || modal.open || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === "Escape") choose("clear");
  if (e.key.toLowerCase() === "p") choose("pause");
  if (kinds[Number(e.key) - 1]) choose("buy-" + kinds[Number(e.key) - 1]);
  if (document.activeElement !== field) return;
  if (e.key.startsWith("Arrow")) {
    e.preventDefault();
    hover ??= { x: 0, y: 0 };
    hover.x = Math.min(
      W - 1,
      Math.max(
        0,
        hover.x +
          Number(e.key === "ArrowRight") -
          Number(e.key === "ArrowLeft"),
      ),
    );
    hover.y = Math.min(
      H - 1,
      Math.max(
        0,
        hover.y + Number(e.key === "ArrowDown") - Number(e.key === "ArrowUp"),
      ),
    );
    dirty = true;
  }
  if (e.key === "Enter" && hover) place(hover);
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden && game?.status === "playing") {
    paused = true;
    refresh();
  }
});
function endWave(g: Game) {
  const cleared = g.wave - Number(g.status === "lost");
  best[index] = Math.max(best[index], cleared);
  try {
    localStorage.setItem("crownwatch." + index, String(best[index]));
  } catch {
    /* Storage may be unavailable. */
  }
  if (g.status === "playing") return;
  cue(g.status);
  if (g.status === "ready") {
    toast(
      "Wave " +
        g.wave +
        " held" +
        (g.effects.some((e) => e.type === "reward") ? " · Bonus earned" : ""),
    );
    return;
  }
  const won = g.status === "won";
  dialog(
    won ? "Realm defended" : "The keep has fallen",
    `<p>${g.level.name} · ${cleared} of 20 waves held · ${g.lives} lives left</p>`,
    button("leave", "Realms") +
      button("level-" + index, "Play again") +
      (won && index + 1 < levels.length
        ? button("level-" + (index + 1), "Next realm", "primary")
        : ""),
  );
}
function frame(now: number) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  const g = game;
  if (!g || !board) return;
  const running = !paused && !modal.open;
  if (running && g.status === "playing") {
    debt += dt * speed;
    const gold = g.gold,
      lives = g.lives,
      count = g.buildings.length;
    while (debt >= 1 / 30 && g.status === "playing") {
      g.tick();
      debt -= 1 / 30;
    }
    if (g.status !== "playing") {
      debt = 0;
      endWave(g);
    }
    if (
      g.status !== "playing" ||
      gold !== g.gold ||
      lives !== g.lives ||
      count !== g.buildings.length
    )
      refresh();
    hud.remaining.value = g.status === "playing" ? g.remaining + " left" : "";
    dirty = true;
  }
  if (!dirty && now > animateUntil) return;
  const events = g.effects.splice(0);
  for (const e of events) cue(e.type, e.kind);
  if (events.length) animateUntil = now + 750;
  const selectedBuilding = g.buildings.find((b) => b.id === selected);
  board.draw(
    g,
    dt,
    events,
    routes,
    hover,
    moving ? selectedBuilding?.kind : build,
    selectedBuilding,
  );
  dirty = false;
}
requestAnimationFrame(frame);
