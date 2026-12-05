# Saboteur · Compañero de mesa

Aplicación en español para acompañar una partida física de **Saboteur 20 aniversario** (juego base, Saboteur 2, cartas del Campeonato, mini expansiones y variantes). Sin cuentas ni servidor de datos. Las reglas y las ilustraciones proceden del [reglamento oficial en inglés](https://blog.amigo-spiele.de/content/ap/rule/02402-GB-AmigoRule.pdf) de AMIGO, que la app enlaza en cada ficha (no se distribuye con ella).

## Abrir la aplicación

Requiere Node.js 20 o posterior.

```sh
npm start
```

Abre **http://localhost:5173**. No hace falta instalar dependencias para ejecutarla: el servidor local solo entrega archivos estáticos y recarga la página al editar.

La aplicación tiene tres secciones:

- **Preparar**, en dos pasos. Primero se elige qué se va a usar: el juego (base 3–10, Saboteur 2 2–12), el número de jugadores, los añadidos (Campeonato, Peaje del túnel, Vestuario, Fiesta en el túnel, Nuevos destinos, Cofres del tesoro) y las variantes del juego base (Enano saboteado, Torneo). Del Campeonato se eligen las cartas una a una (el reglamento permite cualquier combinación; el enano codicioso solo va con el juego base). Los añadidos que no encajan se desactivan con su motivo. Al confirmar con **Preparar la mesa** aparece la preparación exacta de esa mesa: qué cartas de enano repartir y cuántas sobran, el esquema de inicio y destinos, el mazo (con las cartas del Campeonato elegidas), la mano, el oro y quién empieza. **Cambiar** vuelve a la elección.
- **Turno**: las opciones del turno, el fin de la ronda, el reparto del oro y la siguiente ronda, solo del juego y los añadidos confirmados.
- **Cartas**: solo las cartas y reglas que usa la mesa confirmada (enanos, caminos, acciones y, si se eligieron, nuevos destinos y cofres; las cartas del Campeonato aparecen entre los enanos o las acciones, bajo su propio subtítulo), con búsqueda en español o en inglés.

Hasta que se confirma una mesa, Turno y Cartas piden prepararla. Cada carta, regla o paso abre la regla completa en español y, plegado debajo, el texto original en inglés con su página del PDF. La elección y la mesa confirmada se guardan en `localStorage` (`saboteur.table.v1`).

El aspecto sigue al del reglamento: páginas de pergamino sobre piedra azul, rótulos granates (negros en Saboteur 2) y el logotipo de la página 4; las texturas y el logotipo se extraen del propio PDF.

En el móvil puede instalarse desde el navegador (**Añadir a pantalla de inicio**) y funciona sin conexión.

## Organización

```text
src/
  main.js              Arranque, secciones (#preparar, #turno, #cartas) y despacho de data-action
  lib/                 Ayudantes puros: HTML (esc, sheet, tabBar), texto, iconos
  ui/                  Diálogo (hoja inferior en móvil) y memoria de scroll
  styles/              Variables (tokens.css), base, marco de la app y piezas comunes
  features/
    consult/           Ficha de cualquier carta o regla: texto, original plegado, chips
    setup/
      model.js         Tablas del reglamento y plan de preparación (funciones puras)
      store.js         Elección y mesa confirmada, guardadas y sincronizadas entre pestañas
      views.js         Pantalla Preparar
    turn/              Pantalla Turno
    cards/             Pantalla Cartas
  data/
    cards.json         Cartas, mini expansiones y variantes
    rules.json         Temas del reglamento
    turn.json          Puntos del turno; `when` dice a qué juego o añadido se aplican
assets/
  cards/  sets/  branding/  texture/   Imágenes extraídas del PDF
  manifest.json              Página y región (o imagen) de origen de cada archivo
scripts/
  extract_content.py   Extracción reproducible de las imágenes
  build.mjs            Distribución estática
tests/
  *.test.mjs           Unitarias (node:test) del modelo de preparación
  browser/             Flujos reales en escritorio y móvil (Playwright)
```

Cada entrada de `src/data` tiene `text` (español), `original` (inglés, literal del reglamento) y `page` (página del PDF, igual a la impresa). Un punto de `turn.json` con `"when": ["s2", "!torneo"]` solo aparece en Saboteur 2 y sin la variante de torneo.

La app no inventa lo que el reglamento no dice: por ejemplo, no indica cuántas copias hay de cada carta de acción del juego base, porque el manual no lo detalla.

## Comprobaciones

```sh
npm install
npm test
npm run test:e2e
npm run format:check
npm run build
```

Las pruebas de navegador usan Chrome instalado en el equipo, con viewport de escritorio y emulación móvil de Chromium.

Publicada en **https://argedia.github.io/saboteur/**: cada push a `main` pasa formato, pruebas unitarias y de navegador, y publica en GitHub Pages (`.github/workflows/deploy.yml`).

`npm run build` genera `dist/`, listo para un alojamiento estático; `BASE_PATH` fija la ruta base (por ejemplo `/saboteur/`). El service worker (`sw.js`) guarda la app y sus imágenes la primera vez que se abre; en `localhost` no se registra.

## Imágenes

Para regenerarlas, descarga el reglamento como `Saboteur20_rules_english.pdf` en la raíz del proyecto (está en `.gitignore`), instala **PyMuPDF** y **Pillow** y ejecuta:

```sh
python scripts/extract_content.py
```

Las cartas del reglamento están dibujadas en capas (ilustración, iconos de esquina, marca de Saboteur 2), así que la mayoría se obtiene renderizando su región de la página; las esquinas se recortan redondeadas y los iconos redondos en círculo. El esquema de la mesa no es una imagen: se dibuja con las cartas reales para cada combinación.

La versión anterior (generada con Codex) se conserva solo en local, en `.tools/codex-version/` (fuera de git).

Reglas e ilustraciones © AMIGO Spiel + Freizeit GmbH, 2004–2024. La inclusión de imágenes extraídas del reglamento no concede una licencia para redistribuirlas.
