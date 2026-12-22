"""Kafmonde : les versions « téléphone » des grandes illustrations (…-tel.webp, 2000 px de large au lieu de 3344).

Décompressée, une image de 3344 × 1882 pèse 25 Mo ; en 2000 px, 9 Mo, et la toile d'un téléphone est toujours plus petite.
maps.js (TEL) dit lesquelles existent. À relancer quand une illustration change :  python scripts/monde-images-tel.py
Écrit aussi scripts/monde-images-tel.json (empreinte de chaque source), que tests/monde-images-tel.test.mjs relit.
"""
import hashlib, json, re
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from PIL import Image

PUBLIC = Path(__file__).resolve().parent.parent / "public"
ASSETS = PUBLIC / "assets" / "monde"
WIDTH = 2000

listing = re.search(r"const TEL = new Set\(\[(.*?)\]\)", (PUBLIC / "monde" / "maps.js").read_text("utf8"), re.S).group(1)
names = re.findall(r'"([^"]+)"', listing)

def make(name):
    source = ASSETS / f"{name}.webp"
    with Image.open(source) as image:
        small = image.resize((WIDTH, round(image.height * WIDTH / image.width)), Image.LANCZOS)
        small.save(ASSETS / f"{name}-tel.webp", quality=86, method=6)
    return name, hashlib.sha256(source.read_bytes()).hexdigest()[:16]

with ThreadPoolExecutor(6) as pool:
    prints = dict(pool.map(make, names))
(PUBLIC.parent / "scripts" / "monde-images-tel.json").write_text(json.dumps(prints, indent=1) + "\n", "utf8")
print(len(prints), "images")
