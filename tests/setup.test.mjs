import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  CHAMPIONSHIP,
  confirmed,
  inUse,
  toggleCard,
  dwarfCards,
  handSize,
  layout,
  goldKind,
  plan,
  normalizeConfig,
  toggleAddon,
  setGame,
  unavailable,
} from "../src/features/setup/model.js";

const config = (game, players, addons = []) => ({ game, players, addons });
const count = (cards, id) => cards.roles.find((r) => r.id === id)?.count ?? 0;

test("base game roles follow the table on p. 4, one card aside", () => {
  const table = {
    3: [1, 3],
    4: [1, 4],
    5: [2, 4],
    6: [2, 5],
    7: [3, 5],
    8: [3, 6],
    9: [3, 7],
    10: [4, 7],
  };
  for (const [players, [saboteurs, miners]] of Object.entries(table)) {
    const cards = dwarfCards(config("base", Number(players)));
    assert.equal(count(cards, "saboteador"), saboteurs, `${players} players`);
    assert.equal(count(cards, "buscador"), miners, `${players} players`);
    assert.equal(cards.aside, 1);
  }
});

test("hand size: 6 / 5 / 4 in the base game, 6 in Saboteur 2", () => {
  assert.deepEqual(
    [3, 5, 6, 7, 8, 10].map((players) => handSize(config("base", players))),
    [6, 6, 5, 5, 4, 4],
  );
  assert.equal(handSize(config("s2", 12)), 6);
});

test("Greedy Dwarf replaces a Gold Miner, only in the base game", () => {
  const base = dwarfCards(config("base", 5, ["campeonato"]));
  assert.equal(count(base, "buscador"), 3);
  assert.equal(count(base, "enano-codicioso"), 1);
  assert.equal(base.aside, 1);
  const s2 = dwarfCards(config("s2", 5, ["campeonato"]));
  assert.equal(count(s2, "enano-codicioso"), 0);
});

test("tournament: table on p. 26, no card aside, 5–9 players", () => {
  const seven = dwarfCards(config("base", 7, ["torneo"]));
  assert.deepEqual(
    [
      count(seven, "saboteador"),
      count(seven, "buscador"),
      count(seven, "enano-codicioso"),
    ],
    [2, 3, 2],
  );
  assert.equal(seven.aside, 0);
  assert.ok(unavailable(config("base", 4), "torneo"));
  assert.ok(unavailable(config("s2", 6), "torneo"));
  // Out of range, the variant is kept but does not apply.
  assert.equal(
    count(dwarfCards(config("base", 4, ["torneo"])), "enano-codicioso"),
    0,
  );
  assert.equal(goldKind(config("base", 6, ["torneo"])), "pieces");
});

test("Saboteur 2 deals from all 15 dwarf cards", () => {
  const cards = dwarfCards(config("s2", 2));
  assert.equal(cards.total, 15);
  assert.equal(cards.aside, 13);
  assert.equal(count(cards, "saboteador"), 3);
});

test("the postcard has one side at a time; variants exclude each other", () => {
  let c = toggleAddon(config("base", 5), "vestuario");
  c = toggleAddon(c, "fiesta");
  assert.deepEqual(c.addons, ["fiesta"]);
  c = toggleAddon(toggleAddon(c, "torneo"), "enano-saboteado");
  assert.deepEqual(c.addons, ["fiesta", "enano-saboteado"]);
  assert.deepEqual(toggleAddon(c, "fiesta").addons, ["enano-saboteado"]);
});

test("layout: 3 goals, or 5 with New Goals; postcards in place", () => {
  assert.equal(layout(config("base", 4)).goals.length, 3);
  const goals = layout(config("s2", 4, ["nuevos-destinos", "vestuario"]));
  assert.equal(goals.goals.length, 5);
  assert.equal(goals.columns, 10);
  assert.deepEqual(goals.postcard, {
    id: "vestuario",
    col: 5,
    row: 0,
    span: 2,
  });
});

test("stored settings are made valid", () => {
  assert.deepEqual(
    normalizeConfig({
      game: "x",
      players: 40,
      addons: ["nope", "fiesta", "vestuario", "fiesta"],
      championship: ["veto", "nope", "filon"],
    }),
    {
      game: "base",
      players: 10,
      addons: ["fiesta"],
      championship: ["filon", "veto"],
    },
  );
  // Stored before the Championship cards could be chosen: all of them.
  assert.equal(normalizeConfig({}).championship.length, 8);
  assert.deepEqual(setGame(config("s2", 2), "base").players, 3);
});

test("plan: steps in order, with the extras' own steps", () => {
  const ids = plan(config("base", 5, ["cofres", "peaje"])).steps.map(
    (s) => s.id,
  );
  assert.deepEqual(ids, [
    "enanos",
    "mesa",
    "mazo",
    "cofres",
    "peaje",
    "oro",
    "empezar",
  ]);
  const s2 = plan(config("s2", 6, ["campeonato"]));
  assert.match(s2.steps[2].lines.join(" "), /Aparta las 10 primeras/);
  assert.match(s2.steps[2].lines.join(" "), /las 7 cartas del Campeonato/);
  assert.equal(s2.steps[2].cards.length, 7);
  // Base game with New Goals still scores with gold cards, plus the pieces.
  const goals = plan(config("base", 4, ["nuevos-destinos"]));
  assert.match(
    goals.steps.find((s) => s.id === "oro").lines.join(" "),
    /piezas de oro/,
  );
});

test("a confirmed table keeps only the extras it can use", () => {
  const table = confirmed(config("s2", 4, ["cofres", "torneo"]));
  assert.deepEqual(table.addons, ["cofres"]);
});

test("Turno and Cartas show only what the table uses", () => {
  const read = (file) =>
    JSON.parse(readFileSync(new URL(`../src/data/${file}`, import.meta.url)));
  const all = [...read("cards.json"), ...read("rules.json")];
  const used = (table) =>
    new Set(all.filter((entity) => inUse(entity, table)).map((e) => e.id));

  const base = used(config("base", 4));
  for (const id of ["buscador", "saboteador", "derrumbe", "turno-base"])
    assert.ok(base.has(id), id);
  for (const id of ["jefe", "veto", "dragon", "cofre-oro", "peaje", "turno-s2"])
    assert.ok(!base.has(id), id);

  // Saboteur 2 replaces the base rules and the base Gold Miner.
  const s2 = used(config("s2", 4, ["nuevos-destinos"]));
  for (const id of ["jefe", "turno-s2", "saboteador", "derrumbe", "dragon"])
    assert.ok(s2.has(id), id);
  for (const id of ["buscador", "turno-base", "enano-codicioso"])
    assert.ok(!s2.has(id), id);

  // The Greedy Dwarf comes with the championship cards or the tournament.
  assert.ok(used(config("base", 4, ["campeonato"])).has("enano-codicioso"));
  assert.ok(used(config("base", 5, ["torneo"])).has("enano-codicioso"));
});

test("Championship cards: any combination; none means no Championship", () => {
  const only = (ids) => ({
    ...config("base", 4, ["campeonato"]),
    championship: ids,
  });
  // Without the Greedy Dwarf, no dwarf card changes.
  const veto = plan(only(["veto"]));
  assert.equal(count(dwarfCards(only(["veto"])), "enano-codicioso"), 0);
  assert.deepEqual(veto.steps[2].cards, ["veto"]);
  assert.match(veto.steps[2].lines[0], /la carta del Campeonato elegida/);
  // Only the Greedy Dwarf: a dwarf card, nothing for the deck.
  const greedy = plan(only(["enano-codicioso"]));
  assert.equal(
    count(dwarfCards(only(["enano-codicioso"])), "enano-codicioso"),
    1,
  );
  assert.deepEqual(greedy.steps[2].cards, []);
  // In Saboteur 2 the Greedy Dwarf alone leaves nothing to use.
  const s2 = { ...only(["enano-codicioso"]), game: "s2" };
  assert.deepEqual(confirmed(s2).addons, []);
  // Toggling keeps the order of the years.
  assert.deepEqual(toggleCard(only(["desvio"]), "filon").championship, [
    "filon",
    "desvio",
  ]);
  assert.equal(toggleCard(only(CHAMPIONSHIP), "veto").championship.length, 7);
});
