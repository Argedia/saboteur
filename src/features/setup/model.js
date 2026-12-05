// What the table needs for one game: which game, how many players and which
// extras. Pure functions, straight from the rulebook's tables; the views only
// draw what `plan()` returns.

export const GAMES = {
  base: { id: "base", name: "Juego base", min: 3, max: 10 },
  s2: { id: "s2", name: "Saboteur 2", min: 2, max: 12 },
};

/**
 * Extras that can join a game. `group`: only one of a group at a time (the
 * two sides of the same postcard; the two ways of scoring).
 */
export const ADDONS = [
  { id: "campeonato", section: "extras" },
  { id: "peaje", section: "extras" },
  { id: "vestuario", section: "extras", group: "postal" },
  { id: "fiesta", section: "extras", group: "postal" },
  { id: "nuevos-destinos", section: "extras" },
  { id: "cofres", section: "extras" },
  { id: "enano-saboteado", section: "variants", group: "variante" },
  { id: "torneo", section: "variants", group: "variante" },
];

/**
 * The World Championship cards, one per year (p. 18): used on their own or in
 * any combination, so each one is chosen. The 2016 one, the Greedy Dwarf, is
 * a dwarf card and only joins the base game.
 */
export const CHAMPIONSHIP = [
  "enano-codicioso",
  "cambio-destinos",
  "filon",
  "veto",
  "cambio-sentido",
  "maestro-artesano",
  "explorador",
  "desvio",
];
const GREEDY = "enano-codicioso";

export const DEFAULT_CONFIG = {
  game: "base",
  players: 4,
  addons: [],
  championship: CHAMPIONSHIP,
};

// Base game, p. 4: [saboteurs, gold miners]. Always one card more than
// players; the extra one is put aside.
const BASE_ROLES = {
  3: [1, 3],
  4: [1, 4],
  5: [2, 4],
  6: [2, 5],
  7: [3, 5],
  8: [3, 6],
  9: [3, 7],
  10: [4, 7],
};
// Tournament variant, p. 26: [saboteurs, gold miners, greedy dwarves]; one
// card per player, none aside.
const TOURNAMENT_ROLES = {
  5: [1, 3, 1],
  6: [2, 3, 1],
  7: [2, 3, 2],
  8: [3, 3, 2],
  9: [3, 4, 2],
};
// Saboteur 2, pp. 10–11: the 15 dwarf cards, all shuffled together.
const S2_ROLES = [
  ["buscador-azul", 4],
  ["buscador-verde", 4],
  ["jefe", 1],
  ["aprovechado", 1],
  ["geologo", 2],
  ["saboteador", 3],
];

/** Why an extra can't join this game, or "" when it can. */
export function unavailable(config, id) {
  const base = config.game === "base";
  if (id === "enano-saboteado" && !base) return "Solo con el juego base.";
  if (id === "torneo") {
    if (!base) return "Solo con el juego base.";
    if (config.players < 5 || config.players > 9) return "De 5 a 9 jugadores.";
  }
  return "";
}

/** Why a Championship card can't join this game, or "" when it can. */
export const cardUnavailable = (config, id) =>
  id === GREEDY && config.game !== "base" ? "Solo con el juego base." : "";

/** The Championship cards chosen that this game can use. */
export const championshipCards = (config) =>
  (config.championship ?? CHAMPIONSHIP).filter(
    (id) => !cardUnavailable(config, id),
  );

/**
 * The extras chosen that apply to this game. The Championship counts only
 * with at least one of its cards.
 */
export const activeAddons = (config) =>
  config.addons.filter(
    (id) =>
      !unavailable(config, id) &&
      (id !== "campeonato" || championshipCards(config).length > 0),
  );

/** The table as confirmed: only the extras and cards that apply to it. */
export const confirmed = (config) => {
  const addons = activeAddons(config);
  return {
    ...config,
    addons,
    championship: addons.includes("campeonato")
      ? championshipCards(config)
      : [],
  };
};

// Base-game cards and rules that Saboteur 2 replaces with its own: its dwarf
// cards, setup, turn, passing, end of round, gold and new round. The path and
// action cards of the base game are still used.
const REPLACED_IN_S2 = new Set([
  "buscador",
  "preparacion-base",
  "turno-base",
  "pasar-base",
  "fin-ronda-base",
  "oro-base",
  "nueva-ronda-base",
]);

/** Whether a card, extra or rule is used at this table. */
export function inUse(entity, config) {
  const addons = activeAddons(config);
  const base = config.game === "base";
  if (entity.kind === "module") return addons.includes(entity.id);
  // The Greedy Dwarf comes with the Championship (base game only, when
  // chosen) and is part of the tournament variant.
  if (entity.id === GREEDY)
    return base && (greedyChosen(config) || addons.includes("torneo"));
  // The other Championship cards, when chosen; its rule, with any of them.
  if (entity.set === "campeonato" && entity.kind !== "rule")
    return (
      addons.includes("campeonato") &&
      championshipCards(config).includes(entity.id)
    );
  switch (entity.set) {
    case "base":
      return base || !REPLACED_IN_S2.has(entity.id);
    case "s2":
      return !base;
    case "campeonato":
    case "nuevos-destinos":
    case "cofres":
      return addons.includes(entity.set);
    default:
      return false;
  }
}

/** A valid configuration from anything stored (old or edited by hand). */
export function normalizeConfig(value) {
  const game = GAMES[value?.game] ? value.game : DEFAULT_CONFIG.game;
  const { min, max } = GAMES[game];
  const players = Number.isInteger(value?.players)
    ? Math.min(max, Math.max(min, value.players))
    : Math.min(max, Math.max(min, DEFAULT_CONFIG.players));
  const known = new Set(ADDONS.map((addon) => addon.id));
  const addons = [];
  for (const id of Array.isArray(value?.addons) ? value.addons : []) {
    if (!known.has(id) || addons.includes(id)) continue;
    const group = ADDONS.find((addon) => addon.id === id).group;
    if (group && addons.some((other) => groupOf(other) === group)) continue;
    addons.push(id);
  }
  const championship = Array.isArray(value?.championship)
    ? CHAMPIONSHIP.filter((id) => value.championship.includes(id))
    : CHAMPIONSHIP;
  return { game, players, addons, championship };
}
const groupOf = (id) => ADDONS.find((addon) => addon.id === id)?.group;

/** Turn one extra on or off; turning one on turns off the rest of its group. */
export function toggleAddon(config, id) {
  if (config.addons.includes(id))
    return { ...config, addons: config.addons.filter((other) => other !== id) };
  const group = groupOf(id);
  const kept = config.addons.filter(
    (other) => !group || groupOf(other) !== group,
  );
  const next = { ...config, addons: [...kept, id] };
  // The Championship with none of its cards chosen: all of them.
  if (id === "campeonato" && !championshipCards(config).length)
    next.championship = CHAMPIONSHIP;
  return next;
}

/** Choose or drop one Championship card. */
export function toggleCard(config, id) {
  const chosen = config.championship ?? CHAMPIONSHIP;
  return {
    ...config,
    championship: chosen.includes(id)
      ? chosen.filter((other) => other !== id)
      : CHAMPIONSHIP.filter((other) => other === id || chosen.includes(other)),
  };
}

/** Another game: the players are kept inside its range. */
export function setGame(config, game) {
  const { min, max } = GAMES[game];
  return {
    ...config,
    game,
    players: Math.min(max, Math.max(min, config.players)),
  };
}

/** Cards in each starting hand. */
export function handSize(config) {
  if (config.game === "s2") return 6;
  const players = config.players;
  return players <= 5 ? 6 : players <= 7 ? 5 : 4;
}

/**
 * The dwarf cards for this game: `roles` [{ id, count }], `dealt` (one per
 * player) and `aside` (the ones left over, face down).
 */
export function dwarfCards(config) {
  const addons = activeAddons(config);
  if (config.game === "s2") {
    const total = S2_ROLES.reduce((sum, [, count]) => sum + count, 0);
    return {
      roles: S2_ROLES.map(([id, count]) => ({ id, count })),
      total,
      aside: total - config.players,
    };
  }
  if (addons.includes("torneo")) {
    const [saboteurs, miners, greedy] = TOURNAMENT_ROLES[config.players];
    return {
      roles: roles({ saboteurs, miners, greedy }),
      total: config.players,
      aside: 0,
    };
  }
  let [saboteurs, miners] = BASE_ROLES[config.players];
  // Championship 2016: one Gold Miner becomes the Greedy Dwarf (base only).
  const greedy = greedyChosen(config) ? 1 : 0;
  miners -= greedy;
  const total = saboteurs + miners + greedy;
  return {
    roles: roles({ saboteurs, miners, greedy }),
    total,
    aside: total - config.players,
  };
}
const greedyChosen = (config) =>
  activeAddons(config).includes("campeonato") &&
  championshipCards(config).includes(GREEDY);
const roles = ({ saboteurs, miners, greedy }) =>
  [
    { id: "buscador", count: miners },
    { id: "saboteador", count: saboteurs },
    { id: "enano-codicioso", count: greedy },
  ].filter((role) => role.count > 0);

/**
 * The tunnel network at the start: columns 0 (start) to 8 (goals) or 9 (the
 * second column of New Goals); rows -2 to 2, 0 being the start's row.
 */
export function layout(config) {
  const addons = activeAddons(config);
  const goals = addons.includes("nuevos-destinos")
    ? [
        [8, -2],
        [8, 0],
        [8, 2],
        [9, -1],
        [9, 1],
      ]
    : [
        [8, -2],
        [8, 0],
        [8, 2],
      ];
  // The postcard is two cards wide (p. 21).
  const postcard = addons.includes("vestuario")
    ? { id: "vestuario", col: 5, row: 0, span: 2 }
    : addons.includes("fiesta")
      ? { id: "fiesta", col: 4, row: 2, span: 2 }
      : null;
  // Tournament: one random path card, face up, halfway to the middle goal.
  const middlePath = addons.includes("torneo") ? [4, 0] : null;
  return {
    columns: goals.some(([col]) => col === 9) ? 10 : 9,
    goals,
    postcard,
    middlePath,
  };
}

/** How the gold is paid out: gold cards, or the pieces of Saboteur 2. */
export function goldKind(config) {
  const addons = activeAddons(config);
  return config.game === "s2" || addons.includes("torneo") ? "pieces" : "cards";
}

/**
 * Everything to set up, in order. Each step: `id`, `title`, `lines` (plain
 * text), `rule` (the topic it comes from) and, for the first two, the dwarf
 * cards and the tunnel network to draw; for the deck, the Championship cards
 * to shuffle in (`cards`).
 */
export function plan(config) {
  const addons = activeAddons(config);
  const has = (id) => addons.includes(id);
  const s2 = config.game === "s2";
  const dwarves = dwarfCards(config);
  const hand = handSize(config);
  const steps = [];

  steps.push({
    id: "enanos",
    title: "Cartas de enano",
    rule: has("torneo") ? "torneo" : s2 ? "preparacion-s2" : "preparacion-base",
    dwarves,
    lines: s2
      ? [
          `Baraja las ${dwarves.total} cartas de enano de Saboteur 2 y reparte 1 a cada jugador.`,
          `Las ${dwarves.aside} que sobran forman un mazo boca abajo aparte.`,
        ]
      : [
          `Baraja estas ${dwarves.total} cartas de enano y reparte 1 a cada jugador; cada uno mira la suya en secreto.`,
          dwarves.aside
            ? "Aparta boca abajo la que sobra."
            : "No sobra ninguna.",
        ],
  });

  const tunnel = [
    has("nuevos-destinos")
      ? "Destinos: toma el del oro y 4 al azar de los otros 7; baraja los 5 y colócalos boca abajo. Aparta los 3 restantes para la siguiente ronda."
      : "Baraja los 3 destinos (dorso marrón) y colócalos boca abajo.",
    "Entre el inicio y la columna de destinos caben 7 cartas.",
  ];
  if (has("vestuario"))
    tunnel.push(
      "Coloca la postal por la cara del Vestuario, en los huecos 5 y 6.",
    );
  if (has("fiesta"))
    tunnel.push(
      "Coloca la postal por la cara de la Fiesta en el túnel, dos filas por debajo, bajo los huecos 4 y 5.",
    );
  if (has("torneo"))
    tunnel.push(
      "Roba 1 carta de camino al azar y colócala boca arriba en medio, en el hueco 4.",
    );
  steps.push({
    id: "mesa",
    title: "Inicio y destinos",
    rule: has("nuevos-destinos") ? "nuevos-destinos" : "preparacion-base",
    layout: layout(config),
    lines: tunnel,
  });

  // The Championship action cards chosen (the Greedy Dwarf is a dwarf card).
  const actions = has("campeonato")
    ? championshipCards(config).filter((id) => id !== GREEDY)
    : [];
  const championship = actions.length
    ? actions.length === 1
      ? " y la carta del Campeonato elegida"
      : ` y las ${actions.length} cartas del Campeonato elegidas`
    : "";
  steps.push({
    id: "mazo",
    title: "Mazo y mano",
    rule: s2 ? "preparacion-s2" : "preparacion-base",
    cards: actions,
    lines: s2
      ? [
          `Baraja todas las cartas de camino y de acción del juego base y de Saboteur 2${championship}.`,
          "Aparta las 10 primeras: se usan en la siguiente ronda.",
          `Reparte ${hand} cartas a cada jugador. El resto es el mazo de robo; deja sitio para el descarte.`,
        ]
      : [
          `Baraja las 40 cartas de camino que quedan con las 27 de acción${championship}.`,
          `Reparte ${hand} cartas a cada jugador. El resto es el mazo de robo; deja sitio para el descarte.`,
        ],
  });

  if (has("cofres"))
    steps.push({
      id: "cofres",
      title: "Cofres del tesoro",
      rule: "cofres",
      lines: [
        "Baraja por separado los 7 caminos y los 10 cofres de dorso oscuro.",
        "Pon 4 cofres boca abajo en la red de túneles, no adyacentes entre sí, y tapa cada uno con un camino boca abajo.",
        "Aparta los 6 cofres y los 3 caminos restantes para la siguiente ronda.",
      ],
    });

  if (has("peaje"))
    steps.push({
      id: "peaje",
      title: "Peaje del túnel",
      rule: "peaje",
      lines: [
        "Monta los 2 enanos en sus peanas y deja a mano sus 2 marcadores.",
        "Cada jugador toma 1 pieza de oro.",
      ],
    });

  const gold = [];
  if (goldKind(config) === "pieces")
    gold.push(
      has("torneo")
        ? "Usa las piezas de oro de Saboteur 2 en lugar de las cartas de oro."
        : "Deja a mano las piezas de oro.",
    );
  else {
    gold.push(
      "Baraja las 28 cartas de oro y déjalas boca abajo para el final de la ronda.",
    );
    const pieces = [
      has("peaje") && "el peaje",
      has("nuevos-destinos") && "los nuevos destinos",
    ].filter(Boolean);
    if (pieces.length)
      gold.push(
        `Deja también a mano las piezas de oro de Saboteur 2, para ${pieces.join(" y ")}.`,
      );
  }
  if (has("enano-saboteado"))
    gold.push(
      "Enano saboteado: los buscadores con un sabotaje delante no cobran esta ronda.",
    );
  steps.push({
    id: "oro",
    title: "Oro",
    rule: has("torneo") ? "torneo" : s2 ? "oro-s2" : "oro-base",
    lines: gold,
  });

  steps.push({
    id: "empezar",
    title: "Empezar",
    rule: s2 ? "turno-s2" : "turno-base",
    lines: [
      "Empieza el jugador más joven y se sigue en sentido horario.",
      "Se juegan 3 rondas. En las siguientes empieza quien esté a la izquierda de quien jugó la última carta.",
    ],
  });

  return { config: confirmed(config), hand, steps };
}
