// Turno: the turn, the end of a round and the gold, for the table confirmed
// in Preparar (its game and its extras). Every row is a short summary that opens its rule.
import { GAMES, activeAddons } from "../setup/model.js";

/**
 * Whether a point applies: every token of `when` must hold. "base" and "s2"
 * name the game, anything else an extra; "!" negates.
 */
export function applies(when = [], { game, addons }) {
  return when.every((token) => {
    const negated = token.startsWith("!");
    const name = negated ? token.slice(1) : token;
    const holds = name in GAMES ? game === name : addons.includes(name);
    return negated ? !holds : holds;
  });
}

export function createTurnViews({ turn, esc, byId }) {
  const chevron = '<span class="chevron" aria-hidden="true">›</span>';
  const pageLink = (id) => {
    const rule = byId(id);
    return `<button class="page-link" data-action="detail" data-id="${id}" aria-label="${esc(rule.name)}: regla completa, página ${rule.page}">p. ${rule.page} <span aria-hidden="true">↗</span></button>`;
  };

  const point = (
    item,
  ) => `<li><button class="aid-point${item.note ? " note" : ""}" data-action="detail" data-id="${item.rule}">
      <span>${item.label ? `<strong>${esc(item.label)}</strong>` : ""}${esc(item.summary)}</span>${chevron}
    </button></li>`;
  const points = (items, ctx, className = "") => {
    const shown = items.filter((item) => applies(item.when, ctx));
    return shown.length
      ? `<ul class="aid-points ${className}">${shown.map(point).join("")}</ul>`
      : "";
  };

  // Drawing is a step of its own, after the options; an option only says so
  // when it draws something else.
  const USUAL_DRAW = "Roba 1";
  function options(ctx) {
    return turn.options
      .filter((option) => applies(option.when, ctx))
      .map(
        (option, index) => `<div class="turn-option">
          <div class="step-head">
            <span class="step-number" aria-hidden="true">${String.fromCharCode(65 + index)}</span>
            <h3>${esc(option.title)}</h3>
            ${pageLink(option.rule)}
          </div>
          ${option.draw === USUAL_DRAW ? "" : `<p class="draw-badge">${esc(option.draw)}</p>`}
          ${points(option.points, ctx)}
          ${option.browse ? `<button class="text-button small step-cta" data-action="browse" data-tab="${option.browse.tab}">${esc(option.browse.label)} <span aria-hidden="true">→</span></button>` : ""}
        </div>`,
      )
      .join("");
  }

  const goldTable = () => `<table class="gold-table">
      <caption>Oro para cada enano del grupo ganador</caption>
      <tbody>${turn.goldTable.map(([group, gold]) => `<tr><th scope="row">${esc(group)}</th><td>${esc(gold)}</td></tr>`).join("")}</tbody>
    </table>`;

  /** The turn of the confirmed table: its game and its extras only. */
  function turnView(table, summary) {
    const ctx = { game: table.game, addons: activeAddons(table) };
    return `
      <div class="page-heading"><span class="eyebrow">DURANTE LA PARTIDA</span><h1>Turno</h1></div>
      <div class="aid-main">
        <div class="table-card compact"><p class="table-extras">${esc(summary)}</p><button class="button small" data-action="edit">Cambiar</button></div>
        ${points([turn.intro], ctx, "intro-points")}
        <section class="turn-section" aria-labelledby="your-turn">
          <h2 class="banner" id="your-turn">En tu turno</h2>
          <p class="step-lead">Elige solo una opción:</p>
          <div class="turn-options">${options(ctx)}</div>
          ${points(turn.draw, ctx, "outro-points draw-points")}
          ${points(turn.after, ctx, "outro-points")}
        </section>
        <section class="turn-section" aria-labelledby="round-end">
          <h2 class="banner" id="round-end">Fin de la ronda</h2>
          ${points(turn.end, ctx, "intro-points")}
        </section>
        <section class="turn-section" aria-labelledby="gold">
          <h2 class="banner" id="gold">Reparto del oro</h2>
          ${table.game === "s2" ? goldTable() : ""}
          ${points(turn.gold, ctx, "intro-points")}
        </section>
        <section class="turn-section" aria-labelledby="next-round">
          <h2 class="banner" id="next-round">Siguiente ronda</h2>
          ${points(turn.next, ctx, "intro-points")}
        </section>
      </div>`;
  }

  return { turnView };
}
