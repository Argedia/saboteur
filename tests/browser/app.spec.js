import { test, expect } from "@playwright/test";

const isPhone = (info) => info.project.name.startsWith("mobile");
const noHorizontalScroll = (page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
});

/** Choose in Preparar (from the form) and confirm. */
async function prepare(page, { game, players, addons = [] } = {}) {
  await page.locator('.section-tab[data-view="preparar"]').click();
  // A table already confirmed: back to the form first.
  const change = page.locator('.setup-plan [data-action="edit"]');
  if (await change.isVisible()) await change.click();
  if (game)
    await page.locator(`[data-action="game"][data-game="${game}"]`).click();
  if (players)
    await page
      .locator(`[data-action="players"][data-players="${players}"]`)
      .click();
  for (const id of addons)
    await page.locator(`[data-action="addon"][data-id="${id}"]`).click();
  await page.locator('[data-action="confirm"]').click();
  await expect(page.locator(".setup-plan")).toBeVisible();
}

test("Preparar: choose, confirm, then the setup of that table", async ({
  page,
}, info) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  if (isPhone(info)) {
    // Bottom tab bar on phones.
    const bar = await page.locator(".sections").boundingBox();
    expect(Math.round(bar.y + bar.height)).toBe(page.viewportSize().height);
  }
  // First the choice: no setup until it is confirmed, the button in reach.
  await expect(page.locator(".setup-form")).toBeVisible();
  await expect(page.locator("[data-step]")).toHaveCount(0);
  const bar = await page.locator(".confirm-bar").boundingBox();
  expect(bar.y + bar.height).toBeLessThanOrEqual(page.viewportSize().height);

  await page.locator('[data-action="game"][data-game="s2"]').click();
  await page.locator('[data-action="players"][data-players="8"]').click();
  await page
    .locator('[data-action="addon"][data-id="nuevos-destinos"]')
    .click();
  // The postcard has one side at a time.
  await page.locator('[data-action="addon"][data-id="vestuario"]').click();
  await page.locator('[data-action="addon"][data-id="fiesta"]').click();
  await expect(
    page.locator('[data-action="addon"][data-id="vestuario"]'),
  ).toHaveAttribute("aria-pressed", "false");
  // Saboteur 2 offers no base-game variants and no Greedy Dwarf.
  await expect(
    page.locator('[data-action="addon"][data-id="torneo"]'),
  ).toHaveCount(0);
  await expect(page.locator(".confirm-summary")).toHaveText(
    "Saboteur 2 · 8 jugadores · Nuevos destinos, Fiesta en el túnel",
  );
  // The choice survives a reload, still unconfirmed.
  await page.reload();
  await expect(
    page.locator('[data-action="game"][data-game="s2"]'),
  ).toHaveAttribute("aria-pressed", "true");
  expect(await noHorizontalScroll(page)).toBe(true);

  // Confirmed: the setup of exactly that table.
  await page.locator('[data-action="confirm"]').click();
  await expect(page.locator(".table-title")).toHaveText(
    "Saboteur 2 · 8 jugadores",
  );
  await expect(page.locator('[data-step="enanos"] .role-tile')).toHaveCount(6);
  await expect(page.locator(".tunnel .goal")).toHaveCount(5);
  await expect(page.locator(".tunnel .postcard img")).toHaveAttribute(
    "src",
    /fiesta/,
  );
  expect(await noHorizontalScroll(page)).toBe(true);

  // Changing it and cancelling keeps the table as it was.
  await page.locator('.setup-plan [data-action="edit"]').click();
  await page.locator('[data-action="players"][data-players="5"]').click();
  await page.locator('[data-action="cancel"]').click();
  await expect(page.locator(".table-title")).toHaveText(
    "Saboteur 2 · 8 jugadores",
  );

  // A dwarf card opens its rule, with the original text folded.
  await page.locator('[data-step="enanos"] [data-id="jefe"]').click();
  await expect(page.locator("dialog h2")).toHaveText("Jefe");
  await expect(page.locator("dialog .official")).toContainText(
    "1 de oro menos",
  );
  const original = page.locator("dialog .original-rule").first();
  await expect(original).not.toBeVisible();
  await page.locator("dialog .rule-fold summary").click();
  await expect(original).toContainText("pathways");
  await page.keyboard.press("Escape");
  expect(errors).toEqual([]);
});

test("Turno and Cartas wait for a table", async ({ page }) => {
  for (const view of ["turno", "cartas"]) {
    await page.locator(`.section-tab[data-view="${view}"]`).click();
    await expect(page.locator(".empty-state")).toContainText(
      "Primero, la mesa",
    );
  }
  await page.getByRole("button", { name: "Ir a Preparar" }).click();
  await expect(page).toHaveURL(/#preparar$/);
  await expect(page.locator(".setup-form")).toBeVisible();
});

test("Turno shows the turn of the confirmed game only", async ({ page }) => {
  await prepare(page);
  await page.locator('.section-tab[data-view="turno"]').click();
  await expect(page).toHaveURL(/#turno$/);
  await expect(page.locator(".turn-option")).toHaveCount(3);
  await expect(page.locator(".gold-table")).toHaveCount(0);

  // Changing the table from Turno goes back to the form.
  await page.locator('.table-card [data-action="edit"]').click();
  await expect(page).toHaveURL(/#preparar$/);
  await page.locator('[data-action="game"][data-game="s2"]').click();
  await page.locator('[data-action="confirm"]').click();
  await page.locator('.section-tab[data-view="turno"]').click();
  await expect(page.locator(".turn-option")).toHaveCount(4);
  await expect(page.locator(".gold-table")).toContainText("5 o más");

  await page.locator('.turn-option [data-action="detail"]').first().click();
  await expect(page.locator("dialog .eyebrow")).toHaveText("REGLA · P. 6");
  await page.keyboard.press("Escape");
  // From an option to its cards.
  await page.getByRole("button", { name: "Ver cartas de acción" }).click();
  await expect(page).toHaveURL(/#cartas$/);
  await expect(page.locator('[data-panel="acciones"]')).toBeVisible();
  expect(await noHorizontalScroll(page)).toBe(true);
});

test("Cartas shows only what the table uses", async ({ page }) => {
  await prepare(page);
  await page.locator('.section-tab[data-view="cartas"]').click();
  const tabs = page.locator('[data-action="cards-tab"]');
  await expect(tabs).toHaveCount(4);
  await expect(page.locator('[data-tab="cofres"]')).toHaveCount(0);
  await page.locator("#cards-query").fill("araña");
  await expect(page.locator(".card-tile")).toHaveCount(0);
  await expect(page.locator("#cards-body")).toContainText(
    "No hay coincidencias",
  );
  await page.locator("#cards-query").fill("");

  await prepare(page, { addons: ["nuevos-destinos", "cofres"] });
  await page.locator('.section-tab[data-view="cartas"]').click();
  await expect(tabs).toHaveCount(6);
  await page.locator('[data-action="cards-tab"][data-tab="cofres"]').click();
  await expect(page.locator(".card-tile")).toHaveCount(10);
  await page.locator("#cards-query").fill("push a goal");
  await expect(page.locator(".card-tile")).toHaveCount(1);
  await expect(page.locator(".card-tile")).toContainText("Alejar un destino");
  await page.locator("#cards-query").fill("araña");
  await page.locator(".card-tile").first().click();
  await expect(page.locator("dialog .official")).toContainText(
    "ganan los saboteadores",
  );
  expect(await noHorizontalScroll(page)).toBe(true);
});

test("Campeonato: the players choose which cards", async ({ page }) => {
  await page.locator('[data-action="addon"][data-id="campeonato"]').click();
  const picks = page.locator('[data-action="card"]');
  await expect(picks).toHaveCount(8);
  await page.locator('[data-action="game"][data-game="s2"]').click();
  await expect(picks).toHaveCount(7);
  await page.locator('[data-action="game"][data-game="base"]').click();
  await expect(
    page.locator('[data-action="card"][aria-pressed="true"]'),
  ).toHaveCount(8);
  // Keep only the veto.
  for (const id of [
    "enano-codicioso",
    "cambio-destinos",
    "filon",
    "cambio-sentido",
    "maestro-artesano",
    "explorador",
    "desvio",
  ])
    await page.locator(`[data-action="card"][data-id="${id}"]`).click();
  await expect(page.locator(".confirm-summary")).toContainText(
    "Cartas del Campeonato (1)",
  );
  expect(await noHorizontalScroll(page)).toBe(true);
  await page.locator('[data-action="confirm"]').click();
  // No Greedy Dwarf among the dwarf cards; the veto goes into the deck.
  await expect(page.locator('[data-step="enanos"] .role-tile')).toHaveCount(2);
  await expect(page.locator('[data-step="mazo"] .role-tile')).toHaveText(
    /Veto/,
  );
  await page.locator('.section-tab[data-view="cartas"]').click();
  // No Championship tab: the veto is among the actions, under its heading.
  await expect(page.locator('[data-tab="campeonato"]')).toHaveCount(0);
  await page.locator('[data-action="cards-tab"][data-tab="acciones"]').click();
  await expect(page.locator(".picker-group").last()).toContainText(
    "Campeonato",
  );
  await expect(page.locator('.card-tile[data-id="veto"] .set-chip')).toHaveText(
    "2019",
  );
});
