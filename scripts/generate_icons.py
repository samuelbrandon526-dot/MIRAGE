#!/usr/bin/env python3
"""Génère les icônes de MIRAGE (PNG web + ressources Android) à partir de la géométrie du logo.

Usage : npm run icons      (nécessite Python 3 et Pillow : pip install pillow)
Les icônes générées sont versionnées ; ce script ne sert qu'à les régénérer.
"""
import os
from PIL import Image, ImageDraw

BLUE = (37, 99, 235, 255)
WHITE = (255, 255, 255, 255)
REFLECT = (255, 255, 255, 102)
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SS = 4  # sur-échantillonnage pour des bords nets


def logo(size, background=True, scale=1.0, bg=BLUE, fg=WHITE, refl=REFLECT, radius=0.09):
    """Carré bleu, triangle blanc et son reflet. `scale` réduit le motif (zone sûre des icônes adaptatives)."""
    n = size * SS
    img = Image.new("RGBA", (n, n), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    if background:
        d.rounded_rectangle([0, 0, n - 1, n - 1], radius=int(n * radius), fill=bg)
    k = n / 64.0
    c = n / 2.0

    def p(x, y):
        return (c + (x - 32) * k * scale, c + (y - 32) * k * scale)

    d.polygon([p(32, 12), p(52, 38), p(12, 38)], fill=fg)
    layer = Image.new("RGBA", (n, n), (0, 0, 0, 0))
    ImageDraw.Draw(layer).polygon([p(32, 52), p(46, 40), p(18, 40)], fill=refl)
    img = Image.alpha_composite(img, layer)
    return img.resize((size, size), Image.LANCZOS)


def save(img, *parts):
    path = os.path.join(ROOT, *parts)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    img.save(path)
    print("écrit", os.path.relpath(path, ROOT))


# ── Web ──
for s in (192, 512):
    save(logo(s), "public", "icons", f"icon-{s}.png")
save(logo(512, scale=0.78, radius=0.0), "public", "icons", "icon-maskable-512.png")

# ── Android (mipmaps) : s'appliquent après `npx cap add android` ──
android_res = os.path.join("android", "app", "src", "main", "res")
densities = {"mdpi": 48, "hdpi": 72, "xhdpi": 96, "xxhdpi": 144, "xxxhdpi": 192}
fg_sizes = {"mdpi": 108, "hdpi": 162, "xhdpi": 216, "xxhdpi": 324, "xxxhdpi": 432}
stat_sizes = {"mdpi": 24, "hdpi": 36, "xhdpi": 48, "xxhdpi": 72, "xxxhdpi": 96}
if os.path.isdir(os.path.join(ROOT, "android")):
    for dens, px in densities.items():
        icon = logo(px)
        save(icon, android_res, f"mipmap-{dens}", "ic_launcher.png")
        save(icon, android_res, f"mipmap-{dens}", "ic_launcher_round.png")
        # Avant-plan adaptatif : motif seul, dans la zone sûre (66 %)
        save(logo(fg_sizes[dens], background=False, scale=0.62), android_res, f"mipmap-{dens}", "ic_launcher_foreground.png")
        # Icône de notification : silhouette blanche sur fond transparent
        save(logo(stat_sizes[dens], background=False, scale=0.9, refl=(255, 255, 255, 255)), android_res, f"drawable-{dens}", "ic_stat_mirage.png")
else:
    print("Dossier android/ absent : icônes Android ignorées (relancez après `npx cap add android`).")
