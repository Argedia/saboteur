// A card, extra or rule in the dialog: what it is (eyebrow), its art and
// name, chips, the rule in Spanish and, folded, the original text.
import { sheet } from "../../lib/html.js";
import { openDialog } from "../../ui/dialog.js";
import { KINDS } from "./parts.js";

export function createConsultation({ esc, byId, parts }) {
  function showDetail(id) {
    const entity = byId(id);
    if (!entity) return;
    const round =
      ["goal", "chest"].includes(entity.kind) ||
      !!entity.image?.includes("/sets/");
    const meta = parts.meta(entity);
    openDialog(
      sheet({
        heading: `<div class="detail-heading">${entity.image ? `<img class="${round ? "round" : "card"}" src="${entity.image}" alt="">` : ""}<div><h2>${esc(entity.name)}</h2><p class="alias" lang="en">${esc(entity.alias)}</p></div></div>`,
        extra: meta ? `<p class="detail-meta">${meta}</p>` : "",
        body: parts.body(entity),
      }),
      "detail-drawer",
      `${KINDS[entity.kind].toUpperCase()} · P. ${entity.page}`,
    );
  }

  return {
    actions: { detail: (element) => showDetail(element.dataset.id) },
  };
}
