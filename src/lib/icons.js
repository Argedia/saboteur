// Every line icon of the app, drawn on the same 24×24 grid with the current
// text color, so they match wherever they appear.

const svg = (paths, { size = 22, stroke = 1.8 } = {}) =>
  `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;

export const ICONS = {
  // Sections.
  preparar: svg(
    '<path d="M4 7h16M4 12h16M4 17h10"/><circle cx="18" cy="17" r="2.2"/>',
  ),
  turno: svg(
    '<path d="M20 12a8 8 0 1 1-2.3-5.7M20 4v4h-4"/><path d="M12 8v4l2.5 2"/>',
  ),
  cartas: svg(
    '<rect x="8" y="3" width="11" height="16" rx="2"/><path d="M5 6.5v12A2.5 2.5 0 0 0 7.5 21H15"/>',
  ),
  // Cards tab for the rules, modules and variants.
  rules: svg(
    '<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4M9 11h7M9 14.5h7M9 18h4"/>',
    { size: 28, stroke: 1.6 },
  ),
  info: svg('<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.01"/>', {
    size: 20,
  }),
};
