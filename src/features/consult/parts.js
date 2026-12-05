// Pieces shared by every consultation (cards, extras and rules) and by the
// cards that open them, so all of them read the same way. Three levels of
// detail: the short summary on the card or row that opens a dialog; in the
// dialog, the full rule in Spanish; folded underneath, the rulebook's
// original English text and its page in the PDF.

// The rulebook as AMIGO publishes it (the same file the app's texts and
// images come from; not distributed with the app).
export const PDF =
  "https://blog.amigo-spiele.de/content/ap/rule/02402-GB-AmigoRule.pdf";

export const SETS = {
  base: { label: "Juego base" },
  s2: { label: "Saboteur 2", icon: "assets/sets/saboteur-2.webp" },
  campeonato: { label: "Campeonato" },
  "nuevos-destinos": {
    label: "Nuevos destinos",
    icon: "assets/sets/nuevos-destinos.webp",
  },
  cofres: { label: "Cofres del tesoro", icon: "assets/sets/cofres.webp" },
  peaje: { label: "Mini expansión" },
  postal: { label: "Mini expansión" },
  variante: { label: "Variante" },
};

export const KINDS = {
  role: "Carta de enano",
  path: "Carta de camino",
  action: "Carta de acción",
  special: "Carta del Campeonato",
  goal: "Nuevo destino",
  chest: "Cofre del tesoro",
  module: "Mini expansión",
  rule: "Regla",
};

export function createParts({ esc }) {
  /** The set a card belongs to (with its year for the Championship). */
  function setChip(entity) {
    const set = SETS[entity.set];
    if (!set || entity.set === "variante") return "";
    const label = entity.year ? `${set.label} ${entity.year}` : set.label;
    return `<span class="set-chip">${set.icon ? `<img src="${set.icon}" alt="" width="18" height="18" loading="lazy" decoding="async">` : ""}${esc(label)}</span>`;
  }
  /** How many copies there are, when the rulebook says. */
  const countChip = (entity) =>
    entity.count
      ? `<span class="count-chip" title="Copias en la caja">×${esc(entity.count)}</span>`
      : "";
  // Under a heading per set (`set: false`) the set chip would repeat it; a
  // Championship card keeps its year.
  const yearChip = (entity) =>
    entity.year ? `<span class="set-chip">${entity.year}</span>` : "";
  const meta = (entity, { set = true } = {}) => {
    const chips = `${countChip(entity)}${set ? setChip(entity) : yearChip(entity)}`;
    return chips ? `<span class="entity-meta">${chips}</span>` : "";
  };

  const paragraphs = (items, className) =>
    items.map((text) => `<p class="${className}">${esc(text)}</p>`).join("");

  const pdfLink = (page, label = `Abrir en el PDF · p. ${page}`) =>
    `<a class="source-link" href="${PDF}#page=${page}" target="_blank" rel="noopener" title="El reglamento completo (PDF, en inglés)">${label} ↗</a>`;

  /** The rule in Spanish, then the original English text folded. */
  const body = (entity) => `<section class="official">
      ${paragraphs(entity.text, "official-text")}
    </section>
    <details class="rule-fold">
      <summary>Texto original <span class="muted">· inglés · p. ${entity.page}</span></summary>
      <div lang="en">${paragraphs(entity.original, "original-rule")}</div>
      ${pdfLink(entity.page)}
    </details>`;

  return { meta, setChip, countChip, body, pdfLink };
}
