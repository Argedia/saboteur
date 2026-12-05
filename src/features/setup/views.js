// Preparar, in two steps: choose the game, the players and the extras, and
// confirm; then the setup for exactly that table, step by step, each step
// opening its rule.
import {
  ADDONS,
  CHAMPIONSHIP,
  GAMES,
  activeAddons,
  cardUnavailable,
  championshipCards,
  plan,
  unavailable,
} from "./model.js";

export function createSetupViews({ esc, byId }) {
  const pageLink = (id) => {
    const rule = byId(id);
    return `<button class="page-link" data-action="detail" data-id="${id}" aria-label="${esc(rule.name)}: regla completa, página ${rule.page}">p. ${rule.page} <span aria-hidden="true">↗</span></button>`;
  };

  function gameChoice(config) {
    return Object.values(GAMES)
      .map(
        (game) =>
          `<button class="choice" data-action="game" data-game="${game.id}" aria-pressed="${config.game === game.id}"><strong>${game.name}</strong><small>${game.min}–${game.max} jugadores</small></button>`,
      )
      .join("");
  }

  function playerChoice(config) {
    const { min, max } = GAMES[config.game];
    const buttons = [];
    for (let players = min; players <= max; players++)
      buttons.push(
        `<button class="number" data-action="players" data-players="${players}" aria-pressed="${config.players === players}">${players}</button>`,
      );
    return buttons.join("");
  }

  function addonRow(config, addon) {
    const entity = byId(addon.id);
    const reason = unavailable(config, addon.id);
    const on = config.addons.includes(addon.id) && !reason;
    const art = entity.image
      ? `<img src="${entity.image}" alt="" loading="lazy" decoding="async">`
      : '<span class="addon-art-empty" aria-hidden="true"></span>';
    return `<li class="addon-item">
      <button class="addon" data-action="addon" data-id="${addon.id}" aria-pressed="${on}" ${reason ? "disabled" : ""}>
        ${art}<span class="addon-text"><strong>${esc(entity.name)}</strong><small>${esc(reason || entity.summary)}</small></span>
        <span class="switch" aria-hidden="true"></span>
      </button>
      <button class="icon-button addon-info" data-action="detail" data-id="${addon.id}" aria-label="Reglas de ${esc(entity.name)}" title="Reglas · p. ${entity.page}">i</button>
    </li>${addon.id === "campeonato" && on ? championshipPicker(config) : ""}`;
  }

  // The Championship cards, one by one: any combination can be used (p. 18).
  // Only the ones this game can use are offered (no Greedy Dwarf in
  // Saboteur 2).
  function championshipPicker(config) {
    const chosen = config.championship ?? CHAMPIONSHIP;
    const offered = CHAMPIONSHIP.filter((id) => !cardUnavailable(config, id));
    const count = championshipCards(config).length;
    return `<li class="card-picker">
      <p class="card-picker-head">Elegid las cartas <span>${count} de ${offered.length}</span></p>
      <ul class="card-picks">${offered
        .map((id) => {
          const card = byId(id);
          return `<li><button class="card-pick" data-action="card" data-id="${id}" aria-pressed="${chosen.includes(id)}">
          <img src="${card.image}" alt="" loading="lazy" decoding="async"><span><strong>${esc(card.name)}</strong><small>${card.year}</small></span>
        </button></li>`;
        })
        .join("")}</ul>
      ${count ? "" : '<p class="card-picker-note">Sin ninguna carta elegida, el Campeonato no se usa.</p>'}
    </li>`;
  }

  // Dwarf cards of this game: art, how many and the name; each opens its card.
  function dwarves({ roles }) {
    return `<ul class="role-row">${roles
      .map((role) => {
        const card = byId(role.id);
        return `<li><button class="role-tile" data-action="detail" data-id="${role.id}">
          <img src="${card.image}" alt="" width="54" height="80" loading="lazy" decoding="async">
          <span><strong class="role-count">×${role.count}</strong>${esc(card.name)}</span>
        </button></li>`;
      })
      .join("")}</ul>`;
  }

  // Cards to shuffle into the deck (the Championship cards chosen).
  const cardRow = (ids) =>
    `<ul class="role-row">${ids
      .map((id) => {
        const card = byId(id);
        return `<li><button class="role-tile" data-action="detail" data-id="${id}">
          <img src="${card.image}" alt="" width="54" height="80" loading="lazy" decoding="async">
          <span><strong class="role-count">${card.year}</strong>${esc(card.name)}</span>
        </button></li>`;
      })
      .join("")}</ul>`;

  // The tunnel network at the start, drawn with the cards of the rulebook:
  // start, the 7 gaps, the goals and, with extras, the postcard or the
  // tournament's path card.
  function tunnel({ columns, goals, postcard, middlePath }) {
    const cells = [];
    const at = (col, row, html, cls, span = 1) =>
      cells.push(
        `<div class="cell ${cls}" style="grid-column:${col + 1} / span ${span};grid-row:${row + 3}">${html}</div>`,
      );
    at(
      0,
      0,
      '<img src="assets/cards/inicio.webp" alt="Carta de inicio">',
      "start",
    );
    for (let col = 1; col <= 7; col++) {
      const covered =
        postcard?.row === 0 &&
        col >= postcard.col &&
        col < postcard.col + postcard.span;
      if (covered) continue;
      if (middlePath && middlePath[0] === col)
        at(col, 0, "<span>camino al azar</span>", "gap random-path");
      else at(col, 0, `<span>${col}</span>`, "gap");
    }
    for (const [col, row] of goals)
      at(
        col,
        row,
        '<img src="assets/cards/destino.webp" alt="Destino boca abajo">',
        "goal",
      );
    if (postcard)
      at(
        postcard.col,
        postcard.row,
        `<img src="assets/cards/${postcard.id}.webp" alt="${esc(byId(postcard.id).name)}">`,
        "postcard",
        postcard.span,
      );
    return `<div class="tunnel" style="--columns:${columns}" role="img" aria-label="Esquema de la mesa: inicio, 7 huecos y ${goals.length} destinos">${cells.join("")}</div>`;
  }

  function step(item, index) {
    return `<li class="turn-step setup-step" data-step="${item.id}">
      <div class="step-head">
        <span class="step-number" aria-hidden="true">${index + 1}</span>
        <h3>${esc(item.title)}</h3>
        ${pageLink(item.rule)}
      </div>
      ${item.dwarves ? dwarves(item.dwarves) : ""}
      ${item.cards?.length ? cardRow(item.cards) : ""}
      ${item.layout ? tunnel(item.layout) : ""}
      <ul class="setup-lines">${item.lines.map((line) => `<li>${esc(line)}</li>`).join("")}</ul>
    </li>`;
  }

  // Step 1: what will be used. Nothing below changes until it is confirmed.
  function formView(draft, { canCancel }) {
    const extras = ADDONS.filter((addon) => addon.section === "extras");
    const variants = ADDONS.filter((addon) => addon.section === "variants");
    const chosen = activeAddons(draft);
    return `
      <div class="page-heading"><span class="eyebrow">ANTES DE EMPEZAR</span><h1>¿Qué vais a usar?</h1></div>
      <div class="setup-form">
        <h2 class="banner">Juego</h2>
        <div class="choice-row">${gameChoice(draft)}</div>
        <h2 class="banner">Jugadores</h2>
        <div class="number-row">${playerChoice(draft)}</div>
        <h2 class="banner">Añadidos</h2>
        <ul class="addon-list">${extras.map((addon) => addonRow(draft, addon)).join("")}</ul>
        ${
          // The variants only exist for the base game.
          draft.game === "base"
            ? `<h2 class="banner">Variantes del juego base</h2>
        <ul class="addon-list">${variants.map((addon) => addonRow(draft, addon)).join("")}</ul>`
            : ""
        }
        <div class="confirm-bar">
          <p class="confirm-summary">${esc(summary({ ...draft, addons: chosen }))}</p>
          <div class="confirm-actions">
            ${canCancel ? '<button class="button" data-action="cancel">Cancelar</button>' : ""}
            <button class="button primary" data-action="confirm">Preparar la mesa</button>
          </div>
        </div>
      </div>`;
  }

  // Step 2: the setup for exactly that table.
  function planView(table) {
    const result = plan(table);
    return `
      <div class="page-heading"><span class="eyebrow">ANTES DE EMPEZAR</span><h1>Preparar la mesa</h1></div>
      <div class="setup-plan">
        <div class="table-card">
          <div><p class="table-title">${esc(GAMES[table.game].name)} · ${table.players} jugadores</p>
          <p class="table-extras">${table.addons.length ? esc(table.addons.map((id) => byId(id).name).join(" · ")) : "Sin añadidos"} · ${result.hand} cartas en mano · 3 rondas</p></div>
          <button class="button small" data-action="edit">Cambiar</button>
        </div>
        <ol class="turn-steps">${result.steps.map(step).join("")}</ol>
        <button class="button primary wide" data-action="view" data-view="turno">Empezar: ver el turno <span aria-hidden="true">→</span></button>
      </div>`;
  }

  /** One line: game, players and extras (with the Championship cards). */
  function summary(config) {
    const extras = config.addons.map((id) =>
      id === "campeonato"
        ? `${byId(id).name} (${championshipCards(config).length})`
        : byId(id).name,
    );
    return `${GAMES[config.game].name} · ${config.players} jugadores${extras.length ? ` · ${extras.join(", ")}` : " · sin añadidos"}`;
  }

  /** Preparar: the form while choosing, the setup once confirmed. */
  const setupView = (store) =>
    store.choosing
      ? formView(store.draft, { canCancel: Boolean(store.table) })
      : planView(store.table);

  /** Turno and Cartas before any table is confirmed. */
  const noTable = () => `
      <div class="empty-state">
        <h2 class="banner">Primero, la mesa</h2>
        <p>Elegid el juego, los jugadores y los añadidos en Preparar. Aquí aparecerán solo las reglas y cartas que vais a usar.</p>
        <button class="button primary" data-action="view" data-view="preparar">Ir a Preparar</button>
      </div>`;

  return { setupView, summary, noTable };
}
