"""Adds kerning and contextual alternates to the baked font, then writes the .woff2."""
from fontTools.ttLib import TTFont
from fontTools.feaLib.builder import addOpenTypeFeatures

SRC = "fonts/RunningBlade-Regular.otf"
font = TTFont(SRC)
addOpenTypeFeatures(font, "tools/.features.fea")
font.save(SRC)
font.flavor = "woff2"
font.save(SRC.replace(".otf", ".woff2"))
print("features:", sorted({f.FeatureTag for t in ("GSUB", "GPOS") for f in font[t].table.FeatureList.FeatureRecord}))
