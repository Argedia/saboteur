// What the players choose (`draft`) and the table they confirmed (`table`),
// kept in localStorage so a reload keeps both, and shared with other open
// tabs. Turno and Cartas show only what the confirmed table uses; until there
// is one, they ask to prepare it.
import {
  DEFAULT_CONFIG,
  confirmed,
  normalizeConfig,
  setGame,
  toggleAddon,
  toggleCard,
} from "./model.js";

const KEY = "saboteur.table.v1";

function load() {
  try {
    const stored = JSON.parse(localStorage.getItem(KEY)) ?? {};
    const table = stored.table
      ? confirmed(normalizeConfig(stored.table))
      : null;
    return {
      table,
      draft: normalizeConfig(stored.draft ?? table ?? DEFAULT_CONFIG),
    };
  } catch {
    // Unreadable or blocked storage: start from the defaults.
    return { table: null, draft: normalizeConfig(DEFAULT_CONFIG) };
  }
}

export function createSetupStore(onChange) {
  let { table, draft } = load();
  // Changing the choice of a table already prepared: the form is shown again
  // until it is confirmed or cancelled. Not kept across reloads.
  let editing = false;

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify({ draft, table }));
    } catch {
      // Storage blocked: the choice still holds for this visit.
    }
    onChange();
  }
  const change = (next) => {
    draft = normalizeConfig(next);
    save();
  };

  // Another tab changed it.
  window.addEventListener("storage", (event) => {
    if (event.key !== KEY) return;
    ({ table, draft } = load());
    editing = false;
    onChange();
  });

  return {
    get draft() {
      return draft;
    },
    get table() {
      return table;
    },
    /** The form is shown: nothing confirmed yet, or changing the choice. */
    get choosing() {
      return !table || editing;
    },
    /** Back to the form, starting from the table as it is. */
    edit() {
      draft = table ?? draft;
      editing = true;
      save();
    },
    actions: {
      game: (element) => change(setGame(draft, element.dataset.game)),
      players: (element) =>
        change({ ...draft, players: Number(element.dataset.players) }),
      addon: (element) => change(toggleAddon(draft, element.dataset.id)),
      card: (element) => change(toggleCard(draft, element.dataset.id)),
      confirm: () => {
        table = confirmed(draft);
        draft = table;
        editing = false;
        save();
        window.scrollTo(0, 0);
      },
      cancel: () => {
        draft = table ?? draft;
        editing = false;
        save();
        window.scrollTo(0, 0);
      },
    },
  };
}
