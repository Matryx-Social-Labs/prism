"""Cuts the pages' typefaces down to what the pages say. Run after build.mjs, from this folder:
    uv run --no-project --with fonttools --with brotli python fonts.py
Mona Sans, the Anek family and Noto Nastaliq Urdu are all under the SIL Open Font License. Full files are fetched once and kept outside the repository."""
import base64, json, os, unicodedata, urllib.parse, urllib.request
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

WORK = "../../../../../.context/tmp/t083d/"
CACHE = WORK + "fonts/"
os.makedirs(CACHE, exist_ok=True)
ASCII = "".join(chr(i) for i in range(32, 127)) + "“”‘’–—·…₹é"
SCRIPTS = {"devanagari": ("Anek Devanagari", "hi mr"), "malayalam": ("Anek Malayalam", "ml"), "kannada": ("Anek Kannada", "kn"), "tamil": ("Anek Tamil", "ta"),
           "telugu": ("Anek Telugu", "te"), "bangla": ("Anek Bangla", "bn as"), "gujarati": ("Anek Gujarati", "gu"), "gurmukhi": ("Anek Gurmukhi", "pa"),
           "odia": ("Anek Odia", "or"), "nastaliq": ("Noto Nastaliq Urdu", "ur")}


def fetch(family):
    """The whole variable font, from the Google Fonts repository."""
    name = family.replace(" ", "")
    path = f"{CACHE}{name}-VF.ttf"
    if not os.path.exists(path):
        file = urllib.parse.quote(f"{name}[{'wght' if 'Nastaliq' in family else 'wdth,wght'}].ttf")
        urllib.request.urlretrieve(f"https://raw.githubusercontent.com/google/fonts/main/ofl/{name.lower()}/{file}", path)
    return path


def cut(family, text, limits, out):
    font = instancer.instantiateVariableFont(TTFont(fetch(family)), limits)
    options = subset.Options()
    options.flavor, options.hinting, options.layout_features = "woff2", False, ["*"] if family != "Mona Sans" else ["kern", "calt", "ccmp", "locl", "mark", "mkmk"]
    cutter = subset.Subsetter(options)
    cutter.populate(text=text + unicodedata.normalize("NFD", text))  # Safari draws some vowel signs from their parts
    cutter.subset(font)
    font.flavor = "woff2"
    font.save(out)
    print(f"{out:28} {os.path.getsize(out) / 1024:6.1f} KB")


need = json.load(open(WORK + "need.json"))
cut("Mona Sans", ASCII, {"wdth": 100, "wght": (450, 800)}, "fonts/ui.woff2")
cut("Mona Sans", ASCII, {"wdth": 112, "wght": 330}, "fonts/display.woff2")
cut("Mona Sans", "Follow the story, not the headlines.", {"wdth": 112, "wght": 330}, CACHE + "promise.woff2")
faces = []
for name, (family, langs) in SCRIPTS.items():
    words = "".join(need.get(l, "") for l in langs.split())
    limits = {"wght": 500} if name == "nastaliq" else {"wdth": 100, "wght": 600}
    cut(family, words, limits, f"fonts/{name}.woff2")
    faces.append(f'@font-face{{font-family:"{family}";src:url(../fonts/{name}.woff2) format("woff2");font-weight:100 900;font-display:swap;unicode-range:U+900-DFF,U+600-6FF,U+FB50-FEFF,U+200C-200D}}')
open("css/scripts.css", "w").write("/* Written by fonts.py. */\n" + "\n".join(faces) + "\n")
open("fonts/promise.b64", "w").write(base64.b64encode(open(CACHE + "promise.woff2", "rb").read()).decode())
