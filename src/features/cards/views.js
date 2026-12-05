// Cartas: the cards, extras and rules the confirmed table uses, one group at a
// time (or all of them), with a search across them. Each card shows a short
// summary and opens the full rule.
import { normalize } from "../../lib/text.js";
import { tabBar } from "../../lib/html.js";
import { ICONS } from "../../lib/icons.js";
import { SETS } from "../consult/parts.js";
import { inUse } from "../setup/model.js";

// The groups, in the order of the box. A group the table doesn't use is not
// shown. The Championship cards are not a group of their own: each joins its
// kind (the Greedy Dwarf the dwarves, the rest the actions), under its own
// heading.
const TABS = [
  {
    id: "roles",
    label: "Enanos",
    icon: "assets/cards/saboteador.webp",
    test: (entity) => entity.kind === "role",
  },
  {
    id: "caminos",
    label: "Caminos",
    icon: "assets/cards/puerta.webp",
    test: (entity) => entity.kind === "path",
  },
  {
    id: "acciones",
    label: "Acciones",
    icon: "assets/cards/derrumbe.webp",
    test: (entity) => ["action", "special"].includes(entity.kind),
  },
  {
    id: "destinos",
    label: "Destinos",
    icon: "assets/cards/dragon.webp",
    round: true,
    test: (entity) => entity.kind === "goal",
  },
  {
    id: "cofres",
    label: "Cofres",
    icon: "assets/sets/cofres.webp",
    round: true,
    test: (entity) => entity.kind === "chest",
  },
  {
    id: "reglas",
    label: "Reglas",
    svg: ICONS.rules,
    rules: true,
    test: (entity) => ["module", "rule"].includes(entity.kind),
  },
];

export function createCardsViews({ content, esc, parts }) {
  const chevron = '<span class="chevron" aria-hidden="true">›</span>';
  const round = (entity) =>
    ["goal", "chest"].includes(entity.kind) || entity.image?.includes("/sets/");

  // Under a heading per set, the set chip would repeat it: `set: false`.
  const card = (entity, { set = true } = {}) => {
    const meta = parts.meta(entity, { set });
    return `
    <button class="card-tile" data-action="detail" data-id="${entity.id}">
      ${entity.image ? `<img class="${round(entity) ? "art-round" : "art-card"}" src="${entity.image}" alt="" loading="lazy" decoding="async">` : ""}<span><strong>${esc(entity.name)}</strong>${meta ? `<small>${meta}</small>` : ""}<span>${esc(entity.summary)}</span></span>
    </button>`;
  };
  const grid = (items, options) =>
    `<div class="card-grid">${items.map((item) => card(item, options)).join("")}</div>`;
  const ruleRow = (rule) =>
    `<li><button class="aid-point" data-action="detail" data-id="${rule.id}"><span><strong>${esc(rule.name)}</strong>${esc(rule.summary)}</span>${chevron}</button></li>`;
  const ruleList = (items) =>
    `<ul class="aid-points rule-results">${items.map(ruleRow).join("")}</ul>`;
  const heading = (label, count) =>
    `<h3 class="picker-group">${esc(label)} <span class="tab-count">${count}</span></h3>`;

  // Cards under a heading per set (the Championship's last), when there is
  // more than one.
  function bySet(items) {
    const sets = [...new Set(items.map((item) => item.set))].sort(
      (a, b) => (a === "campeonato") - (b === "campeonato"),
    );
    if (sets.length === 1) return grid(items, { set: false });
    return sets
      .map((set) => {
        const members = items.filter((item) => item.set === set);
        return `${heading(SETS[set].label, members.length)}${grid(members, { set: false })}`;
      })
      .join("");
  }
  // Extras and variants first, then the rules in rulebook order.
  function rulesPanel(items) {
    const extras = items.filter((item) => item.kind === "module");
    const rules = items
      .filter((item) => item.kind === "rule")
      .sort((a, b) => a.page - b.page);
    return `${extras.length ? `${heading("Añadidos y variantes", extras.length)}${ruleList(extras)}` : ""}${heading("Reglas", rules.length)}${ruleList(rules)}`;
  }
  const panel = (tab) => (tab.rules ? rulesPanel : bySet)(tab.items);

  /** The groups this table uses, each with its cards. */
  const tabsFor = (table) =>
    TABS.map((tab) => ({
      ...tab,
      items: content.filter(
        (entity) => tab.test(entity) && inUse(entity, table),
      ),
    })).filter((tab) => tab.items.length);

  // Search: names in Spanish and English, summaries and sets.
  const searchText = (entity) =>
    normalize(
      `${entity.name} ${entity.alias} ${entity.summary} ${SETS[entity.set]?.label ?? ""} ${entity.year ?? ""}`,
    );
  function results(tabs, query) {
    const terms = normalize(query).trim().split(/\s+/);
    const matches = (item) =>
      terms.every((term) => searchText(item).includes(term));
    const html = tabs
      .map((tab) => {
        const items = tab.items.filter(matches);
        if (!items.length) return "";
        return `${heading(tab.label, items.length)}${tab.rules ? ruleList(items) : grid(items)}`;
      })
      .join("");
    return (
      html ||
      '<p class="muted">No hay coincidencias en lo que usa esta mesa. Prueba con otro nombre, en español o en inglés.</p>'
    );
  }

  /**
   * Tabs and the chosen group, or every group one after another when none is
   * chosen (tapping the chosen tab again goes back to everything). With a
   * query, search results instead.
   */
  function body(table, selected, query) {
    const tabs = tabsFor(table);
    if (query.trim()) return results(tabs, query);
    const tab = tabs.find((item) => item.id === selected);
    const strip = tabBar({
      action: "cards-tab",
      label: "Filtrar las cartas",
      className: "cards-tabs",
      tabs: tabs.map(({ id, label, svg, icon, round: isRound }) => ({
        id,
        label,
        icon: svg
          ? `<span class="tab-svg">${svg}</span>`
          : `<img ${isRound ? 'class="round" ' : ""}src="${icon}" alt="" width="22" height="30">`,
      })),
      selected: tab?.id,
    });
    if (tab)
      return `${strip}<section class="board-panel" data-panel="${tab.id}"><h2 class="visually-hidden">${tab.label}</h2>${panel(tab)}</section>`;
    return `${strip}<div class="board-panel" data-panel="todo">${tabs
      .map(
        (item) =>
          `<section class="cards-group" aria-labelledby="group-${item.id}"><h2 class="banner" id="group-${item.id}">${item.label}</h2>${panel(item)}</section>`,
      )
      .join("")}</div>`;
  }

  function cardsView(table, summary, selected, query) {
    return `
      <div class="page-heading"><span class="eyebrow">CONSULTA</span><h1>Cartas y reglas</h1></div>
      <div class="aid-main">
        <div class="table-card compact"><p class="table-extras">${esc(summary)}</p><button class="button small" data-action="edit">Cambiar</button></div>
        <div class="sticky-bar"><div class="cards-search">
          <label class="visually-hidden" for="cards-query">Buscar cartas y reglas, en español o en inglés</label>
          <input id="cards-query" type="search" enterkeyhint="search" placeholder="Buscar carta o regla…" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(query)}">
        </div></div>
        <div id="cards-body">${body(table, selected, query)}</div>
      </div>`;
  }

  return { cardsView, body, tabs: TABS.map((tab) => tab.id) };
}
