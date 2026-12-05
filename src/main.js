// Start-up and the frame of the app: loads the data, builds the views, draws
// the section shown (Preparar, Turno, Cartas) and sends every click on a
// `data-action` to the module that handles it.
import { esc } from "./lib/html.js";
import { ICONS } from "./lib/icons.js";
import { dialogActions, closeDialog } from "./ui/dialog.js";
import { createScroll } from "./ui/scroll.js";
import { createParts, PDF } from "./features/consult/parts.js";
import { createConsultation } from "./features/consult/actions.js";
import { createSetupStore } from "./features/setup/store.js";
import { createSetupViews } from "./features/setup/views.js";
import { createTurnViews } from "./features/turn/views.js";
import { createCardsViews } from "./features/cards/views.js";

const app = document.querySelector("#app");

async function loadJson(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`No se pudo cargar ${url}`);
  return response.json();
}
let cards, rules, turn;
try {
  [cards, rules, turn] = await Promise.all(
    ["src/data/cards.json", "src/data/rules.json", "src/data/turn.json"].map(
      loadJson,
    ),
  );
} catch {
  app.innerHTML =
    '<main><p class="warning" role="alert">No se pudieron cargar las reglas. Recarga la página.</p></main>';
  throw new Error("Datos no disponibles");
}
const content = [...cards, ...rules];
const byId = (id) => content.find((entity) => entity.id === id);
// What every view needs, built once and handed to each of them.
const context = { content, turn, esc, byId };
context.parts = createParts(context);
const setupViews = createSetupViews(context);
const turnViews = createTurnViews(context);
const cardViews = createCardsViews(context);

// ---- Sections, addressed by URL hash so the back button and links work.
const SECTIONS = [
  { id: "preparar", label: "Preparar", icon: ICONS.preparar },
  { id: "turno", label: "Turno", icon: ICONS.turno },
  { id: "cartas", label: "Cartas", icon: ICONS.cartas },
];
const sectionFromHash = () =>
  SECTIONS.find((item) => `#${item.id}` === location.hash)?.id ?? "preparar";
let section = sectionFromHash();

// Card group: none (everything) or one; kept across sections and reloads.
const CARDS_TAB_KEY = "saboteur.cards.tab";
let cardsTab = null;
try {
  const stored = localStorage.getItem(CARDS_TAB_KEY);
  if (cardViews.tabs.includes(stored)) cardsTab = stored;
} catch {
  // Storage blocked: start with everything.
}
function setCardsTab(tab) {
  cardsTab = tab;
  try {
    if (tab) localStorage.setItem(CARDS_TAB_KEY, tab);
    else localStorage.removeItem(CARDS_TAB_KEY);
  } catch {
    // The filter still works for this visit.
  }
}
let cardsQuery = "";

const scroll = createScroll(app, () =>
  section === "cartas" ? `cartas:${cardsTab ?? "todo"}` : section,
);
const setup = createSetupStore(() => render());
const consultation = createConsultation(context);

// Turno and Cartas show only what the confirmed table uses.
function page() {
  if (section === "preparar") return setupViews.setupView(setup);
  const table = setup.table;
  if (!table) return setupViews.noTable();
  const summary = setupViews.summary(table);
  return section === "turno"
    ? turnViews.turnView(table, summary)
    : cardViews.cardsView(table, summary, cardsTab, cardsQuery);
}

function render() {
  // Saboteur 2 pages have dark banners, as in its part of the rulebook.
  document.body.dataset.game = (
    setup.choosing ? setup.draft : setup.table
  ).game;
  app.innerHTML = `
    <header class="header"><div class="header-inner">
      <img class="logo" src="assets/branding/logo.webp" alt="Saboteur" width="532" height="94">
      <nav class="sections" aria-label="Secciones">${SECTIONS.map(
        (item) =>
          `<button class="section-tab" data-action="view" data-view="${item.id}" ${item.id === section ? 'aria-current="page"' : ""}>${item.icon}<span>${item.label}</span></button>`,
      ).join("")}</nav>
    </div></header>
    <main data-section="${section}">
      ${page()}
    </main>
    <footer><span title="Reglas e ilustraciones originales">© AMIGO 2004–2024</span><a href="${PDF}" target="_blank" rel="noopener" title="El reglamento completo (PDF, en inglés)">Reglamento ↗</a></footer>`;
  scroll.revealBoardTab();
  scroll.measureHeader();
}

function goTo(target) {
  if (target === section) return;
  // pushState keeps the current path (and <base>) intact; back/forward fire hashchange.
  window.history.pushState(
    null,
    "",
    `${location.pathname}${location.search}#${target}`,
  );
  scroll.remember();
  section = target;
  render();
  scroll.restore();
}

// ---- Actions: one handler per `data-action`, from every module.
const actions = {
  ...dialogActions,
  ...consultation.actions,
  ...setup.actions,
  view: (element) => {
    closeDialog();
    goTo(element.dataset.view);
  },
  // From Turno or Cartas: change what the table uses.
  edit: () => {
    closeDialog();
    setup.edit();
    goTo("preparar");
    window.scrollTo(0, 0);
  },
  // From the turn to one group of cards.
  browse: (element) => {
    setCardsTab(element.dataset.tab);
    cardsQuery = "";
    goTo("cartas");
  },
  "cards-tab": (element) => {
    const strip = element.parentElement.scrollLeft;
    scroll.remember();
    // Tapping the chosen group again shows everything.
    const tapped = element.dataset.tab;
    setCardsTab(cardsTab === tapped ? null : tapped);
    render();
    scroll.restore(scroll.toPanelStart);
    // The redrawn strip keeps where it had been scrolled.
    scroll.revealBoardTab(strip);
    app
      .querySelector(`[data-action="cards-tab"][data-tab="${tapped}"]`)
      .focus({ preventScroll: true });
  },
};

// The data attribute that tells apart the buttons of each choice.
const CHOICE_KEYS = {
  game: "game",
  players: "players",
  addon: "id",
  card: "id",
};

document.addEventListener("click", (event) => {
  const element = event.target.closest("[data-action]");
  if (!element || element.disabled) return;
  const handler = actions[element.dataset.action];
  if (!handler) return;
  // A choice redraws the page: focus goes back to the same control.
  const key = CHOICE_KEYS[element.dataset.action];
  handler(element);
  if (key)
    app
      .querySelector(
        `[data-action="${element.dataset.action}"][data-${key}="${element.dataset[key]}"]`,
      )
      ?.focus({ preventScroll: true });
});
window.addEventListener("hashchange", () => {
  scroll.remember();
  section = sectionFromHash();
  render();
  scroll.restore();
});

// Search: redraw the results only, so the field keeps focus.
app.addEventListener("input", (event) => {
  if (event.target.id !== "cards-query") return;
  cardsQuery = event.target.value;
  app.querySelector("#cards-body").innerHTML = cardViews.body(
    setup.table,
    cardsTab,
    cardsQuery,
  );
  scroll.revealBoardTab();
});
app.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && event.target.id === "cards-query")
    event.target.blur();
});

render();
// Works offline once opened. Skipped on the local dev server so edited files
// show up on the next live reload instead of the cached copy.
if (
  "serviceWorker" in navigator &&
  !["localhost", "127.0.0.1"].includes(location.hostname)
)
  navigator.serviceWorker.register("sw.js").catch(() => {});
