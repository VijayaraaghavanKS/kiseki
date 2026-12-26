"""Adds kerning, contextual alternates and the naming and licence records to the baked font, then writes the .woff2."""
from fontTools.ttLib import TTFont
from fontTools.feaLib.builder import addOpenTypeFeatures

SRC = "fonts/Kiseki-Regular.otf"
font = TTFont(SRC)
addOpenTypeFeatures(font, "tools/.features.fea")
names = {
    0: "Copyright 2026 Vijayaraaghavan K S. Kiseki is a Reserved Font Name.",
    5: "Version 0.300",
    8: "Vijayaraaghavan K S",
    9: "Vijayaraaghavan K S",
    10: "Kiseki: the trace left behind. A brush display face drawn in code.",
    11: "https://github.com/VijayaraaghavanKS/running-blade",
    12: "https://github.com/VijayaraaghavanKS",
    13: "This Font Software is licensed under the SIL Open Font License, Version 1.1. This license is available with a FAQ at: https://openfontlicense.org",
    14: "https://openfontlicense.org",
}
for nid, text in names.items():
    font["name"].setName(text, nid, 3, 1, 0x409)
# Windows-platform names only, none empty or with stray spaces; no Apple-only (AAT) tables
font["name"].names = [n for n in font["name"].names if n.platformID == 3 and str(n).strip()]
for n in font["name"].names:
    n.string = str(n).strip()
for tag in ("ltag", "meta", "morx", "feat"):
    if tag in font:
        del font[tag]
font["head"].fontRevision = 0.3
# Windows clips anything outside winAscent/winDescent: make them cover the tallest accent and the deepest tail
font["OS/2"].usWinAscent = max(font["head"].yMax, 900)
font["OS/2"].usWinDescent = max(-font["head"].yMin, 300)
font.save(SRC)
font.flavor = "woff2"
font.save(SRC.replace(".otf", ".woff2"))
print("features:", sorted({f.FeatureTag for t in ("GSUB", "GPOS") for f in font[t].table.FeatureList.FeatureRecord}))
