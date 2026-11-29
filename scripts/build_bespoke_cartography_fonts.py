"""
Compiles the 3 Dice Chaos Compass Original Bespoke Cartography Fonts into
public/fonts/*.woff2 (Regular 400 + Bold 700 = 6 files) and renders high-DPI
specimen proof sheets for Art Director visual inspection.
"""
from __future__ import annotations

import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))

from font_foundry.glyph_designs import build_all_three_font_specs
from font_foundry.nib_engine import compile_font_binaries, render_specimen_proof_sheet

PUBLIC_FONTS = ROOT / "public" / "fonts"
PROOF_DIR = Path(
    r"C:\Users\alexb\.gemini\antigravity\brain\0480803f-3e03-4bb2-804a-59d906e78757\scratch\font_proofs"
)


def main():
    PROOF_DIR.mkdir(parents=True, exist_ok=True)
    families = build_all_three_font_specs()

    for fam in families:
        reg_ttf = PROOF_DIR / f"{fam['reg_style'].file_stem}.ttf"
        reg_woff2 = PUBLIC_FONTS / f"{fam['reg_style'].file_stem}.woff2"
        bold_ttf = PROOF_DIR / f"{fam['bold_style'].file_stem}.ttf"
        bold_woff2 = PUBLIC_FONTS / f"{fam['bold_style'].file_stem}.woff2"

        compile_font_binaries(
            fam["reg_style"],
            fam["glyphs"],
            fam["cmap"],
            fam["kern"],
            str(reg_woff2),
            str(reg_ttf),
        )
        compile_font_binaries(
            fam["bold_style"],
            fam["glyphs"],
            fam["cmap"],
            fam["kern"],
            str(bold_woff2),
            str(bold_ttf),
        )

        proof_png = PROOF_DIR / f"proof_{fam['id']}.png"
        render_specimen_proof_sheet(
            str(reg_ttf),
            str(bold_ttf),
            fam["proof_title"],
            fam["proof_subtitle"],
            str(proof_png),
        )
        print(
            f"Built {fam['reg_style'].family_name}: "
            f"{reg_woff2.name} ({reg_woff2.stat().st_size:,} B), "
            f"{bold_woff2.name} ({bold_woff2.stat().st_size:,} B) | "
            f"Proof -> {proof_png}"
        )


if __name__ == "__main__":
    main()
