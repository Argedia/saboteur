"""Reproducible extraction of every image the app shows, from the rulebook PDF.

Run from the project root (needs PyMuPDF and Pillow):

    python scripts/extract_content.py

Each image is either an embedded image taken as is (`xref`) or a region of a
page rendered at about the resolution of the art it contains (`clip`, in PDF
points). The rulebook draws most cards in layers (the art, then the corner
icons and the Saboteur 2 mark), so a rendered region is the faithful copy.
`assets/manifest.json` records where every file comes from.
"""

import io
import json
from pathlib import Path

import pymupdf
from PIL import Image, ImageChops, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
PDF = ROOT / "Saboteur20_rules_english.pdf"
ASSETS = ROOT / "assets"

# (output path, PDF page, source, zoom). Source: ("xref", n) or ("clip", rect).
# Zoom for rendered regions, and the shape cut out of the result: cards get
# rounded corners (no parchment showing), round icons a circle (no part of the
# neighbouring icon). Cards are ~38 pt wide: 4x keeps their ~80 px art sharp.
CARD = (4, "card")
ICON = (4, "circle")
DIAGRAM = (5, None)
# The rulebook's page backgrounds (parchment, navy stone), made into tiles
# that repeat without seams.
TEXTURE = (1, "tile")

IMAGES = [
    # Base game: roles, path cards, action cards.
    ("cards/buscador.webp", 3, ("xref", 513), CARD),
    ("cards/saboteador.webp", 3, ("xref", 515), CARD),
    ("cards/inicio.webp", 5, ("clip", [15, 147, 43, 191]), CARD),
    ("cards/destino.webp", 5, ("clip", [242, 148, 270, 191]), CARD),
    ("cards/destino-oro.webp", 8, ("clip", [51, 176, 83, 226]), CARD),
    ("cards/sabotaje.webp", 7, ("clip", [14, 14, 81, 64]), CARD),
    ("cards/reparacion.webp", 7, ("clip", [14, 92, 81, 142]), CARD),
    ("cards/reparacion-doble.webp", 7, ("clip", [14, 149, 81, 199]), CARD),
    ("cards/derrumbe.webp", 7, ("clip", [14, 221, 46, 271]), CARD),
    ("cards/mapa.webp", 7, ("clip", [15, 284, 46, 333]), CARD),
    # Saboteur 2: roles.
    ("cards/buscador-azul.webp", 10, ("xref", 746), CARD),
    ("cards/buscador-verde.webp", 10, ("xref", 758), CARD),
    ("cards/jefe.webp", 11, ("clip", [11, 47, 49, 103]), CARD),
    ("cards/aprovechado.webp", 11, ("clip", [11, 136, 49, 191]), CARD),
    ("cards/geologo.webp", 11, ("clip", [11, 244, 49, 300]), CARD),
    # Saboteur 2: path cards.
    ("cards/puente.webp", 13, ("clip", [11, 77, 49, 133]), CARD),
    ("cards/doble-curva.webp", 13, ("clip", [11, 134, 49, 190]), CARD),
    ("cards/escalera.webp", 13, ("clip", [11, 191, 49, 246]), CARD),
    ("cards/puerta.webp", 13, ("clip", [11, 257, 49, 312]), CARD),
    ("cards/cristal.webp", 13, ("clip", [14, 319, 46, 350]), CARD),
    # Saboteur 2: action cards.
    ("cards/robo.webp", 14, ("clip", [11, 29, 49, 85]), CARD),
    ("cards/manos-quietas.webp", 14, ("clip", [11, 100, 49, 156]), CARD),
    ("cards/atrapado.webp", 14, ("clip", [11, 156, 49, 212]), CARD),
    ("cards/libertad.webp", 14, ("clip", [11, 220, 49, 275]), CARD),
    ("cards/inspeccion.webp", 14, ("clip", [11, 279, 49, 334]), CARD),
    ("cards/cambio-sombrero.webp", 15, ("clip", [11, 11, 49, 67]), CARD),
    ("cards/cambio-manos.webp", 15, ("clip", [11, 69, 49, 124]), CARD),
    # World Championship cards 2016–2023.
    ("cards/enano-codicioso.webp", 18, ("clip", [16, 138, 44, 185]), CARD),
    ("cards/cambio-destinos.webp", 18, ("clip", [14, 307, 46, 356]), CARD),
    ("cards/filon.webp", 19, ("clip", [16, 16, 45, 62]), CARD),
    ("cards/veto.webp", 19, ("clip", [16, 82, 44, 129]), CARD),
    ("cards/cambio-sentido.webp", 19, ("clip", [16, 147, 45, 194]), CARD),
    ("cards/maestro-artesano.webp", 19, ("clip", [16, 205, 45, 251]), CARD),
    ("cards/explorador.webp", 19, ("clip", [16, 261, 45, 308]), CARD),
    ("cards/desvio.webp", 19, ("clip", [16, 315, 45, 361]), CARD),
    # New Goals.
    ("cards/saco-oro.webp", 22, ("clip", [13, 191, 46, 224]), ICON),
    ("cards/dragon.webp", 22, ("clip", [139, 192, 171, 225]), ICON),
    ("cards/arana.webp", 22, ("clip", [13, 235, 46, 268]), ICON),
    # Treasure Chests: the ten effects.
    ("cards/cofre-oro.webp", 24, ("clip", [11, 127, 54, 169]), ICON),
    ("cards/cofre-sin-mapas.webp", 24, ("clip", [11, 164, 54, 206]), ICON),
    ("cards/cofre-sin-robar.webp", 24, ("clip", [11, 200, 54, 243]), ICON),
    ("cards/cofre-carta-extra.webp", 24, ("clip", [11, 237, 54, 280]), ICON),
    ("cards/cofre-alejar.webp", 24, ("clip", [11, 275, 54, 317]), ICON),
    ("cards/cofre-robar-mano.webp", 24, ("clip", [11, 312, 54, 354]), ICON),
    ("cards/cofre-elegir.webp", 25, ("clip", [11, 11, 54, 54]), ICON),
    ("cards/cofre-espiar.webp", 25, ("clip", [11, 49, 54, 91]), ICON),
    ("cards/cofre-rebuscar.webp", 25, ("clip", [11, 87, 54, 129]), ICON),
    ("cards/cofre-descartar.webp", 25, ("clip", [11, 138, 54, 180]), ICON),
    # Mini expansions and set emblems.
    ("cards/peaje.webp", 20, ("clip", [211, 84, 271, 138]), CARD),
    ("sets/saboteur-2.webp", 10, ("clip", [238, 109, 271, 142]), ICON),
    ("sets/nuevos-destinos.webp", 22, ("clip", [238, 36, 271, 69]), ICON),
    ("sets/cofres.webp", 23, ("clip", [238, 60, 271, 93]), ICON),
    # The postcard of Costume Department and Tunnel Party (one per side).
    ("cards/vestuario.webp", 21, ("xref", 1273), CARD),
    ("cards/fiesta.webp", 21, ("xref", 1277), CARD),
    # Page backgrounds.
    ("texture/parchment.webp", 2, ("xref", 1762), TEXTURE),
    ("texture/stone.webp", 3, ("xref", 1845), TEXTURE),
    # Branding: the title of page 4, on a transparent background.
    ("branding/logo.webp", 4, ("xref", 644), DIAGRAM),
]

# App icons: the dwarf of the cover, square.
ICON_CLIP = (1, [82, 74, 202, 194])
ICON_SIZES = [512, 192, 180, 32]


def render(doc, page, source, zoom):
    kind, value = source
    if kind == "xref":
        pix = pymupdf.Pixmap(doc, value)
        # An image with its own transparency (the logo on page 4).
        mask = doc.xref_get_key(value, "SMask")
        if mask[0] == "xref":
            pix = pymupdf.Pixmap(pix, pymupdf.Pixmap(doc, int(mask[1].split()[0])))
        if pix.colorspace and pix.colorspace.n != 3:
            pix = pymupdf.Pixmap(pymupdf.csRGB, pix)
    else:
        pix = doc[page - 1].get_pixmap(
            matrix=pymupdf.Matrix(zoom, zoom), clip=pymupdf.Rect(value)
        )
    image = Image.open(io.BytesIO(pix.tobytes("png")))
    return image.convert("RGBA" if pix.alpha else "RGB")


def cut(image, shape):
    """Transparent outside the card's rounded corners or the icon's circle."""
    if not shape:
        return image
    if shape == "tile":
        # Seamless: blend the image with itself shifted by half (whose edges
        # meet without a seam), the original at the centre, the shifted copy
        # at the edges.
        w, h = image.size
        shifted = ImageChops.offset(image, w // 2, h // 2)
        weight = Image.new("L", (w, h))
        weight.putdata(
            [
                round(255 * min(1, 3 * min(x, w - x) / w) * min(1, 3 * min(y, h - y) / h))
                for y in range(h)
                for x in range(w)
            ]
        )
        return Image.composite(image, shifted, weight)
    scale = 4  # draw the mask larger, then shrink it: smooth edges
    w, h = image.size
    mask = Image.new("L", (w * scale, h * scale), 0)
    draw = ImageDraw.Draw(mask)
    box = [0, 0, w * scale - 1, h * scale - 1]
    if shape == "circle":
        draw.ellipse(box, fill=255)
    else:
        draw.rounded_rectangle(box, radius=round(min(w, h) * 0.07 * scale), fill=255)
    image = image.convert("RGBA")
    image.putalpha(mask.resize((w, h), Image.LANCZOS))
    return image


def main():
    doc = pymupdf.open(PDF)
    manifest = []
    for out, page, source, (zoom, shape) in IMAGES:
        path = ASSETS / out
        path.parent.mkdir(parents=True, exist_ok=True)
        image = cut(render(doc, page, source, zoom), shape)
        quality = 60 if shape == "tile" else 86
        image.save(path, "WEBP", quality=quality, method=6, exact=False)
        manifest.append(
            {
                "file": out,
                "pdfPage": page,
                source[0]: source[1],
                "size": list(image.size),
            }
        )
    icon_page, icon_rect = ICON_CLIP
    icon = render(doc, icon_page, ("clip", icon_rect), 10)  # opaque: the cover is the background
    for size in ICON_SIZES:
        target = ASSETS / "branding" / f"icon-{size}.png"
        icon.resize((size, size), Image.LANCZOS).save(target, optimize=True)
        manifest.append({"file": f"branding/icon-{size}.png", "pdfPage": icon_page, "clip": icon_rect})
    (ASSETS / "manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    print(f"{len(manifest)} imágenes en assets/")


if __name__ == "__main__":
    main()
