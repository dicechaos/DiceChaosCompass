"""
Hand-crafted Calligraphic Cubic Bezier Skeletons, Diacritic Builders, and
Cartographic Kerning Tables for the 3 Dice Chaos Compass Original Fonts:
  1. Compass Quill    (Hero Broad-Nib Title & Continent Display)
  2. Vellum Chancery  (Flowing Renaissance Chancery Italic for Seas & Regions)
  3. Wayfarer Nib     (Clean Humanist Surveyor's Hand for Settlements & Legends)

Every round glyph includes optical overshoot (+12..-12 UPEM) and distinct stroke
constructions per family so the trio harmonizes like one master cartographer
switching between a broad display quill, a slanted chancery pen, and a fine mapping nib.
"""
from __future__ import annotations

from typing import Dict, List, Optional, Tuple

from font_foundry.nib_engine import Dot, FontStyleParams, Point, Stroke

GlyphEntry = Tuple[List[Stroke | Dot], Optional[Tuple[int, int]]]


def S(*segs: Tuple[Point, ...], **kw) -> Stroke:
    return Stroke(list(segs), **kw)


def _scale_y(items: List[Stroke | Dot], sy: float) -> List[Stroke | Dot]:
    out: List[Stroke | Dot] = []
    for it in items:
        if isinstance(it, Dot):
            out.append(Dot(it.cx, it.cy * sy, it.rx, it.ry, it.angle_deg, it.diamond))
        else:
            new_segs = [tuple((x, y * sy) for (x, y) in seg) for seg in it.segments]
            out.append(
                Stroke(
                    new_segs,
                    weight_scale=it.weight_scale,
                    start_flare=it.start_flare,
                    end_flare=it.end_flare,
                    entasis=it.entasis,
                    taper_start=it.taper_start,
                    taper_end=it.taper_end,
                    nib_angle_override=it.nib_angle_override,
                    contrast_override=it.contrast_override,
                )
            )
    return out


def _transform_items(
    items: List[Stroke | Dot],
    sx: float = 1.0,
    sy: float = 1.0,
    dx: float = 0.0,
    dy: float = 0.0,
) -> List[Stroke | Dot]:
    out: List[Stroke | Dot] = []
    for it in items:
        if isinstance(it, Dot):
            out.append(Dot(it.cx * sx + dx, it.cy * sy + dy, it.rx, it.ry, it.angle_deg, it.diamond))
        else:
            new_segs = [tuple((x * sx + dx, y * sy + dy) for (x, y) in seg) for seg in it.segments]
            out.append(
                Stroke(
                    new_segs,
                    weight_scale=it.weight_scale,
                    start_flare=it.start_flare,
                    end_flare=it.end_flare,
                    entasis=it.entasis,
                    taper_start=it.taper_start,
                    taper_end=it.taper_end,
                    nib_angle_override=it.nib_angle_override,
                    contrast_override=it.contrast_override,
                )
            )
    return out


def _items_bounds(items: List[Stroke | Dot]) -> Tuple[float, float, float, float]:
    xs: List[float] = []
    ys: List[float] = []
    for it in items:
        if isinstance(it, Dot):
            xs.extend([it.cx - it.rx, it.cx + it.rx])
            ys.extend([it.cy - it.ry, it.cy + it.ry])
        else:
            for seg in it.segments:
                for x, y in seg:
                    xs.append(x)
                    ys.append(y)
    if not xs:
        return (0.0, 0.0, 300.0, 500.0)
    return (min(xs), min(ys), max(xs), max(ys))


# ---------------------------------------------------------------------------
# Uppercase Builders (Parameterized by Architectural Voice: display / chancery / hand)
# ---------------------------------------------------------------------------

def build_uppercase(mode: str, cap: float) -> Dict[str, GlyphEntry]:
    g: Dict[str, GlyphEntry] = {}
    is_disp = mode == "display"
    is_chan = mode == "chancery"
    is_hand = mode == "hand"

    # Subtle calligraphic terminal / serif flick helpers
    f_hi = 0.24 if is_disp else (0.14 if is_chan else 0.07)
    ent = 0.12 if is_disp else (0.08 if is_chan else 0.05)
    ws = 0.94 if is_chan else 1.0  # chancery capitals slightly narrower & more graceful

    def X(v: float) -> float:
        return v * ws

    def Y(frac: float) -> float:
        return frac * cap

    # --- Subtle calligraphic head-serif spur helper for Compass Quill hero display capitals ---
    def cap_head_spur(x: float, y: float) -> Stroke:
        return S(((x - 42, y - 16), (x + 2, y + 4)), weight_scale=0.62, taper_start=0.65, start_flare=0, end_flare=0)

    def cap_foot_spur(x: float, y: float) -> Stroke:
        return S(((x - 36, y), (x + 36, y)), weight_scale=0.58, taper_start=0.45, taper_end=0.45, start_flare=0, end_flare=0)

    # A — Calligraphic apex, slight organic curve on legs, gently rising crossbar
    a_strokes = [
        S(((X(30), 0), (X(135), Y(0.38)), (X(225), Y(0.74)), (X(292), Y(1.01))),
          weight_scale=0.84, start_flare=f_hi, end_flare=0.05, entasis=ent),
        S(((X(286), Y(1.01)), (X(370), Y(0.68)), (X(455), Y(0.32)), (X(555), 0)),
          weight_scale=1.04, start_flare=0.08, end_flare=f_hi * 1.15, entasis=ent),
        S(((X(132), Y(0.34)), (X(275), Y(0.36)), (X(432), Y(0.39))),
          weight_scale=0.74, start_flare=0.06, end_flare=0.08, entasis=0.0),
    ]
    if is_disp:
        a_strokes.append(S(((X(232), Y(0.98)), (X(290), Y(1.03))), weight_scale=0.68, taper_start=0.75, start_flare=0, end_flare=0))
        a_strokes.append(cap_foot_spur(X(30), 2))
        a_strokes.append(cap_foot_spur(X(555), 2))
    elif is_chan:
        a_strokes.append(S(((X(6), Y(0.05)), (X(52), Y(-0.01)), (X(102), Y(0.02))), weight_scale=0.58, taper_start=0.7, taper_end=0.5, start_flare=0, end_flare=0))
    g["A"] = (a_strokes, (22, 22))

    # B — Graceful stem + slightly larger lower bowl
    b_cap = [
        S(((X(65), Y(0.99)), (X(62), Y(0.50)), (X(65), 0)), weight_scale=1.02, start_flare=f_hi, end_flare=f_hi, entasis=ent),
        S(((X(55), Y(0.98)), (X(220), Y(1.02)), (X(395), Y(0.96)), (X(395), Y(0.76))), weight_scale=0.92, start_flare=0.06, end_flare=0.0),
        S(((X(395), Y(0.76)), (X(395), Y(0.57)), (X(255), Y(0.52)), (X(75), Y(0.52))), weight_scale=0.86, start_flare=0.0, end_flare=0.0),
        S(((X(75), Y(0.53)), (X(290), Y(0.55)), (X(455), Y(0.45)), (X(455), Y(0.24))), weight_scale=0.96, start_flare=0.0, end_flare=0.0),
        S(((X(455), Y(0.24)), (X(455), Y(0.02)), (X(280), Y(-0.02)), (X(55), Y(0.01))), weight_scale=0.92, start_flare=0.0, end_flare=0.08),
    ]
    if is_disp:
        b_cap.append(cap_head_spur(X(65), Y(0.98)))
        b_cap.append(S(((X(26), 2), (X(82), 2)), weight_scale=0.60, taper_start=0.55, start_flare=0, end_flare=0))
    g["B"] = (b_cap, (40, 32))

    # C — Wide humanist open calligraphic bowl with subtle upper beak
    g["C"] = ([
        S(
            ((X(468), Y(0.84)), (X(412), Y(0.99)), (X(295), Y(1.02)), (X(198), Y(0.96))),
            ((X(198), Y(0.96)), (X(72), Y(0.88)), (X(26), Y(0.68)), (X(26), Y(0.49))),
            ((X(26), Y(0.49)), (X(26), Y(0.22)), (X(108), Y(-0.02)), (X(272), Y(-0.02))),
            ((X(272), Y(-0.02)), (X(375), Y(-0.02)), (X(442), Y(0.05)), (X(486), Y(0.15))),
            weight_scale=1.0, start_flare=0.16 if is_disp else 0.08, end_flare=0.06, entasis=0.04,
            taper_end=0.25 if is_chan else 0.08,
        ),
    ], (34, 28))

    # D — Strong calligraphic spine + generous full D-bowl
    d_cap = [
        S(((X(68), Y(0.99)), (X(65), Y(0.50)), (X(68), 0)), weight_scale=1.04, start_flare=f_hi, end_flare=f_hi, entasis=ent),
        S(
            ((X(58), Y(0.98)), (X(245), Y(1.02)), (X(475), Y(0.90)), (X(482), Y(0.50))),
            ((X(482), Y(0.50)), (X(486), Y(0.12)), (X(278), Y(-0.02)), (X(58), Y(0.01))),
            weight_scale=0.98, start_flare=0.06, end_flare=0.06, entasis=0.04,
        ),
    ]
    if is_disp:
        d_cap.append(cap_head_spur(X(68), Y(0.98)))
        d_cap.append(S(((X(28), 2), (X(84), 2)), weight_scale=0.60, taper_start=0.55, start_flare=0, end_flare=0))
    g["D"] = (d_cap, (40, 32))

    # E — Subtle calligraphic wave on top/bottom arms
    e_strokes = [
        S(((X(72), Y(0.99)), (X(68), Y(0.50)), (X(72), 0)), weight_scale=1.04, start_flare=f_hi, end_flare=f_hi, entasis=ent),
        S(((X(66), Y(0.98)), (X(220), Y(1.01)), (X(392), Y(0.99))), weight_scale=0.88, start_flare=0.04, end_flare=0.20 if is_disp else 0.10, entasis=0.04),
        S(((X(72), Y(0.52)), (X(205), Y(0.53)), (X(338), Y(0.54))), weight_scale=0.82, start_flare=0.04, end_flare=0.14, entasis=0.02),
        S(((X(66), Y(0.01)), (X(230), Y(-0.01)), (X(416), Y(0.02))), weight_scale=0.90, start_flare=0.04, end_flare=0.20 if is_disp else 0.10, entasis=0.04),
    ]
    if is_disp:
        e_strokes.append(cap_head_spur(X(72), Y(0.98)))
        e_strokes.append(S(((X(392), Y(0.99)), (X(402), Y(0.89))), weight_scale=0.60, taper_end=0.70, start_flare=0, end_flare=0))
    g["E"] = (e_strokes, (40, 28))

    # F — Graceful tall bar + slight upper wave + crisp mid bar
    f_cap = [
        S(((X(72), Y(0.99)), (X(68), Y(0.50)), (X(72), 0)), weight_scale=1.04, start_flare=f_hi, end_flare=f_hi, entasis=ent),
        S(((X(66), Y(0.98)), (X(225), Y(1.01)), (X(396), Y(0.98))), weight_scale=0.88, start_flare=0.04, end_flare=0.20 if is_disp else 0.10),
        S(((X(72), Y(0.52)), (X(205), Y(0.53)), (X(332), Y(0.54))), weight_scale=0.82, start_flare=0.04, end_flare=0.12),
    ]
    if is_disp:
        f_cap.append(cap_head_spur(X(72), Y(0.98)))
        f_cap.append(cap_foot_spur(X(72), 2))
        f_cap.append(S(((X(396), Y(0.98)), (X(406), Y(0.89))), weight_scale=0.60, taper_end=0.70, start_flare=0, end_flare=0))
    g["F"] = (f_cap, (40, 22))

    # G — Open C bowl + confident ink spur & inner bar
    g["G"] = ([
        S(
            ((X(476), Y(0.84)), (X(418), Y(0.99)), (X(298), Y(1.02)), (X(198), Y(0.96))),
            ((X(198), Y(0.96)), (X(72), Y(0.88)), (X(26), Y(0.68)), (X(26), Y(0.49))),
            ((X(26), Y(0.49)), (X(26), Y(0.20)), (X(108), Y(-0.02)), (X(278), Y(-0.02))),
            ((X(278), Y(-0.02)), (X(382), Y(-0.02)), (X(454), Y(0.04)), (X(486), Y(0.11))),
            weight_scale=1.0, start_flare=0.14, end_flare=0.08, entasis=0.04,
        ),
        S(((X(478), Y(0.44)), (X(476), Y(0.24)), (X(478), Y(0.06))), weight_scale=0.96, start_flare=0.14, end_flare=0.10, entasis=0.05),
        S(((X(308), Y(0.44)), (X(400), Y(0.45)), (X(484), Y(0.44))), weight_scale=0.82, start_flare=0.10, end_flare=0.06),
    ], (34, 34))

    # H — Twin stately calligraphic stems + slight rising crossbar
    h_cap = [
        S(((X(68), Y(0.99)), (X(65), Y(0.50)), (X(68), 0)), weight_scale=1.02, start_flare=f_hi, end_flare=f_hi, entasis=ent),
        S(((X(452), Y(0.99)), (X(449), Y(0.50)), (X(452), 0)), weight_scale=1.02, start_flare=f_hi, end_flare=f_hi, entasis=ent),
        S(((X(68), Y(0.51)), (X(260), Y(0.53)), (X(452), Y(0.55))), weight_scale=0.80, start_flare=0.04, end_flare=0.04),
    ]
    if is_disp:
        h_cap.extend([cap_head_spur(X(68), Y(0.98)), cap_head_spur(X(452), Y(0.98)), cap_foot_spur(X(68), 2), cap_foot_spur(X(452), 2)])
    g["H"] = (h_cap, (40, 40))

    # I — Stately entasis pillar with crisp small head/foot brackets on display/chancery
    i_strokes = [
        S(((X(92), Y(0.99)), (X(89), Y(0.50)), (X(92), 0)), weight_scale=1.04, start_flare=f_hi * 1.1, end_flare=f_hi * 1.1, entasis=ent),
    ]
    if is_disp or is_chan:
        i_strokes.append(S(((X(24), Y(0.99)), (X(160), Y(0.99))), weight_scale=0.68, taper_start=0.35, taper_end=0.35, start_flare=0, end_flare=0))
        i_strokes.append(S(((X(22), Y(0.01)), (X(162), Y(0.01))), weight_scale=0.68, taper_start=0.35, taper_end=0.35, start_flare=0, end_flare=0))
    g["I"] = (i_strokes, (44, 44))

    # J — Graceful downward stem sweeping cleanly left below baseline
    j_desc = -125 if is_chan else (-85 if is_disp else -45)
    j_strokes = [
        S(
            ((X(245), Y(0.99)), (X(242), Y(0.55)), (X(240), Y(0.18)), (X(226), Y(0.02))),
            ((X(226), Y(0.02)), (X(202), j_desc * 0.72), (X(132), j_desc), (X(42), j_desc * 0.65)),
            weight_scale=1.02, start_flare=f_hi, end_flare=0.08, entasis=ent, taper_end=0.45,
        ),
    ]
    if is_disp:
        j_strokes.append(S(((X(172), Y(0.99)), (X(316), Y(0.99))), weight_scale=0.66, taper_start=0.4, taper_end=0.4, start_flare=0, end_flare=0))
    g["J"] = (j_strokes, (24, 42))

    # K — Stately stem + graceful curved upper arm & sweeping calligraphic leg
    k_cap = [
        S(((X(68), Y(0.99)), (X(65), Y(0.50)), (X(68), 0)), weight_scale=1.04, start_flare=f_hi, end_flare=f_hi, entasis=ent),
        S(((X(435), Y(0.99)), (X(325), Y(0.84)), (X(198), Y(0.65)), (X(74), Y(0.47))), weight_scale=0.86, start_flare=f_hi, end_flare=0.04, entasis=0.06),
        S(((X(178), Y(0.57)), (X(282), Y(0.38)), (X(368), Y(0.14)), (X(475), Y(-0.01))), weight_scale=1.04, start_flare=0.04, end_flare=f_hi * 1.1, entasis=0.06, taper_end=0.18 if is_chan else 0.0),
    ]
    if is_disp:
        k_cap.extend([cap_head_spur(X(68), Y(0.98)), cap_foot_spur(X(68), 2)])
    g["K"] = (k_cap, (40, 24))

    # L — Stately stem + subtle undulating foot stroke
    l_cap = [
        S(((X(72), Y(0.99)), (X(68), Y(0.50)), (X(72), 0)), weight_scale=1.04, start_flare=f_hi, end_flare=0.08, entasis=ent),
        S(((X(66), Y(0.01)), (X(225), Y(-0.01)), (X(402), Y(0.03))), weight_scale=0.90, start_flare=0.04, end_flare=0.20 if is_disp else 0.10),
    ]
    if is_disp:
        l_cap.append(cap_head_spur(X(72), Y(0.98)))
        l_cap.append(S(((X(400), Y(0.02)), (X(416), Y(0.12))), weight_scale=0.60, taper_end=0.70, start_flare=0, end_flare=0))
    g["L"] = (l_cap, (40, 22))

    # M — Noble deep center apex (Y(0.06)) + slightly splayed Trajan/cartographer poise
    m_cap = [
        S(((X(34), 0), (X(56), Y(0.50)), (X(80), Y(0.99))), weight_scale=0.92, start_flare=f_hi, end_flare=0.08, entasis=ent),
        S(((X(84), Y(0.99)), (X(198), Y(0.54)), (X(312), Y(0.06))), weight_scale=0.98, start_flare=0.06, end_flare=0.04, entasis=0.04),
        S(((X(312), Y(0.06)), (X(426), Y(0.54)), (X(540), Y(0.99))), weight_scale=0.84, start_flare=0.04, end_flare=0.06, entasis=0.04),
        S(((X(544), Y(0.99)), (X(566), Y(0.50)), (X(588), 0)), weight_scale=1.04, start_flare=0.08, end_flare=f_hi * 1.1, entasis=ent),
    ]
    if is_disp:
        m_cap.extend([cap_foot_spur(X(34), 2), cap_foot_spur(X(588), 2)])
    g["M"] = (m_cap, (30, 32))

    # N — Clean upright stems + sweeping strong diagonal
    n_cap = [
        S(((X(68), 0), (X(65), Y(0.50)), (X(68), Y(0.99))), weight_scale=0.92, start_flare=f_hi, end_flare=0.10, entasis=ent),
        S(((X(72), Y(0.98)), (X(218), Y(0.64)), (X(348), Y(0.32)), (X(462), Y(0.01))), weight_scale=1.04, start_flare=0.08, end_flare=0.08, entasis=0.05),
        S(((X(464), 0), (X(461), Y(0.50)), (X(464), Y(0.99))), weight_scale=0.92, start_flare=0.08, end_flare=f_hi, entasis=ent),
    ]
    if is_disp:
        n_cap.extend([cap_head_spur(X(68), Y(0.98)), cap_foot_spur(X(68), 2)])
    g["N"] = (n_cap, (38, 38))

    # O — Generous humanist oval with optical overshoot & calligraphy stress axis
    g["O"] = ([
        S(
            ((X(278), Y(1.02)), (X(118), Y(1.02)), (X(28), Y(0.78)), (X(28), Y(0.50))),
            ((X(28), Y(0.50)), (X(28), Y(0.20)), (X(118), Y(-0.02)), (X(278), Y(-0.02))),
            ((X(278), Y(-0.02)), (X(438), Y(-0.02)), (X(528), Y(0.20)), (X(528), Y(0.50))),
            ((X(528), Y(0.50)), (X(528), Y(0.78)), (X(438), Y(1.02)), (X(278), Y(1.02))),
            weight_scale=1.0, start_flare=0.0, end_flare=0.0, entasis=0.0,
        ),
    ], (32, 32))

    # P — Stately stem + balanced calligraphic upper bowl
    p_cap = [
        S(((X(68), Y(0.99)), (X(65), Y(0.50)), (X(68), 0)), weight_scale=1.04, start_flare=f_hi, end_flare=f_hi, entasis=ent),
        S(
            ((X(58), Y(0.98)), (X(245), Y(1.02)), (X(428), Y(0.94)), (X(428), Y(0.72))),
            ((X(428), Y(0.72)), (X(428), Y(0.49)), (X(265), Y(0.44)), (X(74), Y(0.45))),
            weight_scale=0.95, start_flare=0.06, end_flare=0.04,
        ),
    ]
    if is_disp:
        p_cap.extend([cap_head_spur(X(68), Y(0.98)), cap_foot_spur(X(68), 2)])
    g["P"] = (p_cap, (40, 26))

    # Q — Full O bowl + iconic sweeping calligraphic cartographer's tail!
    q_tail_end = (X(615), -118) if (is_disp or is_chan) else (X(545), -78)
    g["Q"] = ([
        S(
            ((X(278), Y(1.02)), (X(118), Y(1.02)), (X(28), Y(0.78)), (X(28), Y(0.50))),
            ((X(28), Y(0.50)), (X(28), Y(0.20)), (X(118), Y(-0.02)), (X(278), Y(-0.02))),
            ((X(278), Y(-0.02)), (X(438), Y(-0.02)), (X(528), Y(0.20)), (X(528), Y(0.50))),
            ((X(528), Y(0.50)), (X(528), Y(0.78)), (X(438), Y(1.02)), (X(278), Y(1.02))),
            weight_scale=1.0, start_flare=0.0, end_flare=0.0, entasis=0.0,
        ),
        S(
            ((X(295), Y(0.14)), (X(385), Y(0.06)), (X(475), -92), q_tail_end),
            weight_scale=0.92, start_flare=0.06, end_flare=0.0, taper_start=0.25, taper_end=0.65,
        ),
    ], (32, 24))

    # R — Stately P + graceful curved leg extending cleanly with calligraphic flick
    r_cap = [
        S(((X(68), Y(0.99)), (X(65), Y(0.50)), (X(68), 0)), weight_scale=1.04, start_flare=f_hi, end_flare=f_hi, entasis=ent),
        S(
            ((X(58), Y(0.98)), (X(245), Y(1.02)), (X(422), Y(0.94)), (X(422), Y(0.73))),
            ((X(422), Y(0.73)), (X(422), Y(0.50)), (X(262), Y(0.46)), (X(74), Y(0.47))),
            weight_scale=0.94, start_flare=0.06, end_flare=0.04,
        ),
        S(
            ((X(252), Y(0.48)), (X(325), Y(0.32)), (X(395), Y(0.08)), (X(498), Y(-0.01))),
            weight_scale=1.02, start_flare=0.04, end_flare=f_hi * 0.9, taper_end=0.30 if is_chan else 0.10,
        ),
    ]
    if is_disp:
        r_cap.extend([cap_head_spur(X(68), Y(0.98)), cap_foot_spur(X(68), 2)])
    g["R"] = (r_cap, (40, 22))

    # S — Balanced fluid double-curve calligraphic spine
    g["S"] = ([
        S(
            ((X(408), Y(0.87)), (X(365), Y(1.00)), (X(258), Y(1.02)), (X(178), Y(0.97))),
            ((X(178), Y(0.97)), (X(74), Y(0.91)), (X(56), Y(0.75)), (X(76), Y(0.64))),
            ((X(76), Y(0.64)), (X(102), Y(0.51)), (X(228), Y(0.52)), (X(325), Y(0.44))),
            ((X(325), Y(0.44)), (X(432), Y(0.36)), (X(455), Y(0.18)), (X(385), Y(0.06))),
            ((X(385), Y(0.06)), (X(322), Y(-0.03)), (X(165), Y(-0.04)), (X(48), Y(0.09))),
            weight_scale=1.0, start_flare=0.10, end_flare=0.12, entasis=0.04,
            taper_start=0.15 if is_chan else 0.0, taper_end=0.22 if is_chan else 0.0,
        ),
    ], (30, 28))

    # T — Central stem + expressive gently arched calligraphic top bar with subtle drop terminals
    t_strokes = [
        S(((X(265), Y(0.98)), (X(261), Y(0.50)), (X(265), 0)), weight_scale=1.04, start_flare=0.06, end_flare=f_hi * 1.1, entasis=ent),
        S(
            ((X(18), Y(0.95)), (X(145), Y(1.01)), (X(385), Y(1.01)), (X(512), Y(0.96))),
            weight_scale=0.92, start_flare=0.16 if is_disp else 0.08, end_flare=0.16 if is_disp else 0.08,
            taper_start=0.25 if is_chan else 0.0, taper_end=0.25 if is_chan else 0.0,
        ),
    ]
    if is_disp:
        # Tiny calligraphic hanging serif ticks on display T
        t_strokes.append(S(((X(24), Y(0.96)), (X(14), Y(0.86))), weight_scale=0.62, taper_end=0.65, start_flare=0, end_flare=0))
        t_strokes.append(S(((X(506), Y(0.96)), (X(516), Y(0.86))), weight_scale=0.62, taper_end=0.65, start_flare=0, end_flare=0))
    g["T"] = (t_strokes, (16, 16))

    # U — Wide open graceful U with strong left stem & crisp right stem
    g["U"] = ([
        S(
            ((X(62), Y(0.99)), (X(60), Y(0.55)), (X(62), Y(0.24)), (X(118), Y(0.08))),
            ((X(118), Y(0.08)), (X(176), Y(-0.03)), (X(342), Y(-0.03)), (X(416), Y(0.10))),
            ((X(416), Y(0.10)), (X(462), Y(0.22)), (X(462), Y(0.58)), (X(462), Y(0.99))),
            weight_scale=0.98, start_flare=f_hi, end_flare=f_hi, entasis=0.04,
        ),
    ], (38, 38))

    # V — Strong calligraphic downstroke + lighter buoyant upstroke
    g["V"] = ([
        S(((X(34), Y(0.99)), (X(128), Y(0.62)), (X(218), Y(0.22)), (X(264), Y(-0.01))), weight_scale=1.04, start_flare=f_hi, end_flare=0.04, entasis=ent),
        S(((X(264), Y(-0.01)), (X(322), Y(0.24)), (X(412), Y(0.64)), (X(504), Y(0.99))), weight_scale=0.84, start_flare=0.04, end_flare=f_hi, entasis=ent),
    ], (16, 16))

    # W — Balanced cartographer's W with subtle organic sweep
    g["W"] = ([
        S(((X(28), Y(0.99)), (X(95), Y(0.52)), (X(165), Y(-0.01))), weight_scale=1.02, start_flare=f_hi, end_flare=0.04, entasis=0.06),
        S(((X(165), Y(-0.01)), (X(248), Y(0.44)), (X(326), Y(0.86))), weight_scale=0.82, start_flare=0.04, end_flare=0.04),
        S(((X(326), Y(0.86)), (X(406), Y(0.42)), (X(482), Y(-0.01))), weight_scale=1.02, start_flare=0.04, end_flare=0.04),
        S(((X(482), Y(-0.01)), (X(562), Y(0.48)), (X(644), Y(0.99))), weight_scale=0.82, start_flare=0.04, end_flare=f_hi, entasis=0.06),
    ], (16, 16))

    # X — Graceful curved calligraphic crossing strokes (NOT rigid straight X!)
    g["X"] = ([
        S(((X(48), Y(0.99)), (X(180), Y(0.66)), (X(320), Y(0.32)), (X(462), 0)), weight_scale=1.04, start_flare=f_hi, end_flare=f_hi, entasis=0.06),
        S(((X(446), Y(0.99)), (X(328), Y(0.68)), (X(188), Y(0.34)), (X(44), 0)), weight_scale=0.84, start_flare=f_hi, end_flare=f_hi, entasis=0.06),
    ], (22, 22))

    # Y — Graceful fork + rooted vertical tail
    g["Y"] = ([
        S(((X(34), Y(0.99)), (X(132), Y(0.72)), (X(246), Y(0.46))), weight_scale=1.02, start_flare=f_hi, end_flare=0.04),
        S(((X(462), Y(0.99)), (X(358), Y(0.72)), (X(246), Y(0.46))), weight_scale=0.82, start_flare=f_hi, end_flare=0.04),
        S(((X(246), Y(0.47)), (X(243), Y(0.24)), (X(246), 0)), weight_scale=1.02, start_flare=0.04, end_flare=f_hi * 1.1, entasis=ent),
    ], (16, 16))

    # Z — Subtle calligraphic top/bottom wave + strong diagonal
    g["Z"] = ([
        S(((X(56), Y(0.97)), (X(235), Y(1.01)), (X(442), Y(0.98))), weight_scale=0.88, start_flare=0.14, end_flare=0.06),
        S(((X(438), Y(0.98)), (X(255), Y(0.50)), (X(56), Y(0.01))), weight_scale=1.02, start_flare=0.04, end_flare=0.04, entasis=0.05),
        S(((X(52), Y(0.01)), (X(250), Y(-0.02)), (X(458), Y(0.02))), weight_scale=0.90, start_flare=0.06, end_flare=0.16),
    ], (28, 28))

    return g


# ---------------------------------------------------------------------------
# Lowercase Builders (GENUINELY DISTINCT CALLIGRAPHIC DNA FOR EACH OF THE 3 FONTS!)
# ---------------------------------------------------------------------------

def build_lowercase(mode: str, xh: float, asc: float, desc: float) -> Dict[str, GlyphEntry]:
    g: Dict[str, GlyphEntry] = {}
    is_disp = mode == "display"
    is_chan = mode == "chancery"
    is_hand = mode == "hand"

    ws = 0.88 if is_chan else (1.02 if is_hand else 0.96)
    f_stem = 0.20 if is_disp else (0.12 if is_chan else 0.06)
    ent = 0.10 if is_disp else (0.07 if is_chan else 0.04)

    def X(v: float) -> float:
        return v * ws

    def Y(frac: float) -> float:
        return frac * xh

    # --- a ---
    if is_disp:
        # Classic two-story hand-penned broad-nib 'a' (noble bookhand cartography!)
        g["a"] = ([
            S(
                ((X(74), Y(0.84)), (X(158), Y(1.02)), (X(318), Y(1.02)), (X(354), Y(0.76))),
                ((X(354), Y(0.76)), (X(362), Y(0.52)), (X(356), Y(0.18)), (X(368), Y(0.02))),
                ((X(368), Y(0.02)), (X(384), Y(-0.02)), (X(416), Y(0.04))),
                weight_scale=0.96, start_flare=0.10, end_flare=0.0, taper_start=0.22, taper_end=0.55,
            ),
            S(
                ((X(352), Y(0.58)), (X(225), Y(0.61)), (X(48), Y(0.51)), (X(38), Y(0.26))),
                ((X(38), Y(0.26)), (X(32), Y(0.03)), (X(142), Y(-0.04)), (X(248), Y(0.02))),
                ((X(248), Y(0.02)), (X(312), Y(0.06)), (X(344), Y(0.16)), (X(356), Y(0.26))),
                weight_scale=0.90, start_flare=0.0, end_flare=0.0,
            ),
        ], (30, 24))
    else:
        # Single-story cursive chancery / clean humanist hand 'a' with graceful exit flick!
        exit_end = (X(428), Y(0.16)) if is_chan else (X(406), Y(0.04))
        g["a"] = ([
            S(
                ((X(355), Y(0.78)), (X(305), Y(0.99)), (X(198), Y(1.02)), (X(116), Y(0.92))),
                ((X(116), Y(0.92)), (X(32), Y(0.80)), (X(24), Y(0.50)), (X(38), Y(0.24))),
                ((X(38), Y(0.24)), (X(56), Y(-0.02)), (X(174), Y(-0.04)), (X(268), Y(0.06))),
                ((X(268), Y(0.06)), (X(318), Y(0.14)), (X(344), Y(0.28)), (X(358), Y(0.42))),
                weight_scale=0.94, start_flare=0.0, end_flare=0.0,
            ),
            S(
                ((X(362), Y(0.96)), (X(354), Y(0.52)), (X(350), Y(0.14)), (X(366), Y(0.01))),
                ((X(366), Y(0.01)), (X(388), Y(-0.03)), exit_end),
                weight_scale=0.98, start_flare=0.08, end_flare=0.0, taper_end=0.58 if is_chan else 0.35,
            ),
        ], (30, 22))

    # --- b ---
    b_strokes = [
        S(((X(64), asc), (X(60), Y(0.55)), (X(62), 0)), weight_scale=1.0, start_flare=f_stem, end_flare=0.08, entasis=ent),
        S(
            ((X(66), Y(0.68)), (X(128), Y(0.98)), (X(255), Y(1.02)), (X(346), Y(0.90))),
            ((X(346), Y(0.90)), (X(424), Y(0.78)), (X(432), Y(0.44)), (X(398), Y(0.20))),
            ((X(398), Y(0.20)), (X(358), Y(-0.03)), (X(176), Y(-0.04)), (X(64), Y(0.12))),
            weight_scale=0.95, start_flare=0.0, end_flare=0.0,
        ),
    ]
    if is_chan:
        b_strokes.append(S(((X(18), asc - 52), (X(64), asc)), weight_scale=0.60, taper_start=0.75, start_flare=0, end_flare=0))
    g["b"] = (b_strokes, (34, 28))

    # --- c ---
    g["c"] = ([
        S(
            ((X(364), Y(0.83)), (X(318), Y(0.99)), (X(225), Y(1.02)), (X(142), Y(0.95))),
            ((X(142), Y(0.95)), (X(42), Y(0.86)), (X(28), Y(0.56)), (X(34), Y(0.32))),
            ((X(34), Y(0.32)), (X(44), Y(0.04)), (X(146), Y(-0.03)), (X(258), Y(-0.02))),
            ((X(258), Y(-0.02)), (X(322), Y(-0.01)), (X(366), Y(0.06)), (X(392), Y(0.15))),
            weight_scale=0.96, start_flare=0.10 if is_disp else 0.06, end_flare=0.0, taper_end=0.35 if is_chan else 0.12,
        ),
    ], (30, 22))

    # --- d ---
    d_exit = (X(446), Y(0.16)) if is_chan else (X(416), Y(0.04))
    d_strokes = [
        S(
            ((X(364), Y(0.78)), (X(312), Y(0.99)), (X(202), Y(1.02)), (X(116), Y(0.92))),
            ((X(116), Y(0.92)), (X(32), Y(0.80)), (X(26), Y(0.46)), (X(44), Y(0.20))),
            ((X(44), Y(0.20)), (X(68), Y(-0.03)), (X(198), Y(-0.04)), (X(292), Y(0.06))),
            ((X(292), Y(0.06)), (X(335), Y(0.14)), (X(356), Y(0.28)), (X(368), Y(0.42))),
            weight_scale=0.94, start_flare=0.0, end_flare=0.0,
        ),
        S(
            ((X(372), asc), (X(366), Y(0.55)), (X(362), Y(0.12)), (X(378), Y(0.01))),
            ((X(378), Y(0.01)), (X(398), Y(-0.02)), d_exit),
            weight_scale=1.0, start_flare=f_stem, end_flare=0.0, entasis=ent, taper_end=0.58 if is_chan else 0.35,
        ),
    ]
    if is_chan:
        d_strokes.append(S(((X(322), asc - 48), (X(372), asc)), weight_scale=0.60, taper_start=0.75, start_flare=0, end_flare=0))
    g["d"] = (d_strokes, (30, 22))

    # --- e --- (Warm tilted crossbar — unmistakable humanist calligraphy!)
    g["e"] = ([
        S(
            ((X(44), Y(0.49)), (X(165), Y(0.51)), (X(305), Y(0.56)), (X(386), Y(0.61))),
            ((X(386), Y(0.61)), (X(396), Y(0.84)), (X(322), Y(1.02)), (X(218), Y(1.02))),
            ((X(218), Y(1.02)), (X(88), Y(1.02)), (X(28), Y(0.76)), (X(30), Y(0.44))),
            ((X(30), Y(0.44)), (X(32), Y(0.10)), (X(126), Y(-0.03)), (X(246), Y(-0.02))),
            ((X(246), Y(-0.02)), (X(320), Y(-0.01)), (X(368), Y(0.08)), (X(398), Y(0.17))),
            weight_scale=0.95, start_flare=0.0, end_flare=0.0, taper_end=0.35 if is_chan else 0.14,
        ),
    ], (30, 24))

    # --- f ---
    if is_chan:
        # Expressive sweeping chancery italic 'f' dipping below the baseline!
        g["f"] = ([
            S(
                ((X(352), asc - 18), (X(305), asc + 18), (X(228), asc + 12), (X(194), asc - 65)),
                ((X(194), asc - 65), (X(158), Y(0.42)), (X(128), -65), (X(94), desc * 0.72)),
                ((X(94), desc * 0.72), (X(72), desc * 0.90), (X(32), desc * 0.85), (X(8), desc * 0.65)),
                weight_scale=0.98, start_flare=0.08, end_flare=0.0, taper_start=0.25, taper_end=0.55,
            ),
            S(((X(56), Y(0.95)), (X(202), Y(0.98)), (X(328), Y(0.97))), weight_scale=0.76, taper_start=0.35, taper_end=0.35, start_flare=0, end_flare=0),
        ], (14, 6))
    else:
        g["f"] = ([
            S(
                ((X(312), asc - 26), (X(268), asc + 14), (X(182), asc + 10), (X(148), asc - 64)),
                ((X(148), asc - 64), (X(140), Y(0.55)), (X(142), 0)),
                weight_scale=0.98, start_flare=0.10, end_flare=f_stem, entasis=ent, taper_start=0.20,
            ),
            S(((X(34), Y(0.96)), (X(168), Y(0.98)), (X(282), Y(0.97))), weight_scale=0.78, taper_start=0.25, taper_end=0.25, start_flare=0, end_flare=0),
        ], (16, 14))

    # --- g --- (Graceful calligraphic open-tail hand 'g' — clean & unmistakable at every size!)
    g_tail_x = X(24) if is_chan else X(44)
    g["g"] = ([
        S(
            ((X(358), Y(0.80)), (X(305), Y(0.99)), (X(198), Y(1.02)), (X(116), Y(0.92))),
            ((X(116), Y(0.92)), (X(34), Y(0.80)), (X(26), Y(0.46)), (X(48), Y(0.20))),
            ((X(48), Y(0.20)), (X(74), Y(-0.02)), (X(204), Y(-0.04)), (X(298), Y(0.08))),
            ((X(298), Y(0.08)), (X(338), Y(0.16)), (X(358), Y(0.30)), (X(366), Y(0.46))),
            weight_scale=0.94, start_flare=0.0, end_flare=0.0,
        ),
        S(
            ((X(368), Y(0.97)), (X(362), Y(0.45)), (X(356), -48), (X(336), desc * 0.72)),
            ((X(336), desc * 0.72), (X(308), desc * 1.02), (X(180), desc * 1.06), (g_tail_x, desc * 0.78)),
            weight_scale=0.98, start_flare=0.08, end_flare=0.0, taper_end=0.52,
        ),
    ], (30, 26))

    # --- h ---
    h_exit = (X(456), Y(0.16)) if is_chan else (X(416), Y(0.02))
    h_strokes = [
        S(((X(64), asc), (X(60), Y(0.55)), (X(62), 0)), weight_scale=1.0, start_flare=f_stem, end_flare=f_stem, entasis=ent),
        S(
            ((X(66), Y(0.66)), (X(132), Y(0.98)), (X(268), Y(1.03)), (X(348), Y(0.88))),
            ((X(348), Y(0.88)), (X(386), Y(0.76)), (X(382), Y(0.36)), (X(384), Y(0.04))),
            ((X(384), Y(0.04)), (X(396), Y(-0.02)), h_exit),
            weight_scale=0.96, start_flare=0.0, end_flare=0.0 if is_chan else f_stem * 0.6, taper_end=0.58 if is_chan else 0.22,
        ),
    ]
    if is_chan:
        h_strokes.append(S(((X(18), asc - 52), (X(64), asc)), weight_scale=0.60, taper_start=0.75, start_flare=0, end_flare=0))
    g["h"] = (h_strokes, (34, 24))

    # --- i ---
    i_strokes: List[Stroke | Dot] = [
        S(
            ((X(84), Y(0.98)), (X(80), Y(0.50)), (X(82), Y(0.06)), (X(96), Y(0.01))),
            ((X(96), Y(0.01)), (X(124), Y(-0.02)), (X(158), Y(0.14)) if is_chan else (X(134), Y(0.03))),
            weight_scale=0.98, start_flare=f_stem * 0.8, end_flare=0.0, entasis=ent, taper_end=0.55 if is_chan else 0.35,
        ),
        Dot(X(82), Y(1.26), rx=44 if is_disp else 38, ry=34 if is_disp else 30, angle_deg=35, diamond=0.25 if is_disp else 0.12),
    ]
    if is_chan:
        i_strokes.append(S(((X(34), Y(0.86)), (X(84), Y(0.98))), weight_scale=0.58, taper_start=0.75, start_flare=0, end_flare=0))
    g["i"] = (i_strokes, (34, 26))

    # --- j ---
    g["j"] = ([
        S(
            ((X(148), Y(0.98)), (X(144), Y(0.45)), (X(140), -58), (X(122), desc * 0.76)),
            ((X(122), desc * 0.76), (X(96), desc * 1.02), (X(42), desc * 1.02), (X(2), desc * 0.80)),
            weight_scale=0.98, start_flare=f_stem * 0.8, end_flare=0.0, taper_end=0.55,
        ),
        Dot(X(146), Y(1.26), rx=44 if is_disp else 38, ry=34 if is_disp else 30, angle_deg=35, diamond=0.25 if is_disp else 0.12),
    ], (18, 34))

    # --- k ---
    k_strokes = [
        S(((X(64), asc), (X(60), Y(0.55)), (X(62), 0)), weight_scale=1.0, start_flare=f_stem, end_flare=f_stem, entasis=ent),
        S(((X(368), Y(0.98)), (X(255), Y(0.76)), (X(145), Y(0.56)), (X(70), Y(0.44))), weight_scale=0.82, start_flare=0.10, end_flare=0.0, taper_start=0.22 if is_chan else 0.0),
        S(((X(158), Y(0.54)), (X(246), Y(0.34)), (X(322), Y(0.08)), (X(396), Y(0.01))), weight_scale=0.98, start_flare=0.0, end_flare=0.12 if is_disp else 0.0, taper_end=0.45 if is_chan else 0.15),
    ]
    if is_chan:
        k_strokes.append(S(((X(18), asc - 52), (X(64), asc)), weight_scale=0.60, taper_start=0.75, start_flare=0, end_flare=0))
    g["k"] = (k_strokes, (34, 18))

    # --- l ---
    l_strokes = [
        S(
            ((X(84), asc), (X(80), Y(0.55)), (X(82), Y(0.06)), (X(98), Y(0.01))),
            ((X(98), Y(0.01)), (X(126), Y(-0.02)), (X(166), Y(0.15)) if is_chan else (X(138), Y(0.04))),
            weight_scale=1.0, start_flare=f_stem, end_flare=0.0, entasis=ent, taper_end=0.55 if is_chan else 0.35,
        ),
    ]
    if is_chan:
        l_strokes.append(S(((X(34), asc - 52), (X(84), asc)), weight_scale=0.60, taper_start=0.75, start_flare=0, end_flare=0))
    g["l"] = (l_strokes, (34, 24))

    # --- m ---
    m_exit = (X(672), Y(0.15)) if is_chan else (X(638), Y(0.03))
    g["m"] = ([
        S(((X(60), Y(0.98)), (X(56), Y(0.50)), (X(58), 0)), weight_scale=0.96, start_flare=f_stem * 0.8, end_flare=f_stem * 0.8, entasis=ent),
        S(
            ((X(62), Y(0.68)), (X(116), Y(0.98)), (X(224), Y(1.03)), (X(292), Y(0.88))),
            ((X(292), Y(0.88)), (X(322), Y(0.76)), (X(320), Y(0.36)), (X(322), 0)),
            weight_scale=0.95, start_flare=0.0, end_flare=f_stem * 0.7,
        ),
        S(
            ((X(326), Y(0.68)), (X(380), Y(0.98)), (X(488), Y(1.03)), (X(556), Y(0.88))),
            ((X(556), Y(0.88)), (X(588), Y(0.76)), (X(584), Y(0.32)), (X(588), Y(0.04))),
            ((X(588), Y(0.04)), (X(604), Y(-0.02)), m_exit),
            weight_scale=0.95, start_flare=0.0, end_flare=0.0, taper_end=0.58 if is_chan else 0.25,
        ),
    ], (32, 22))

    # --- n ---
    n_exit = (X(456), Y(0.15)) if is_chan else (X(416), Y(0.03))
    n_strokes = [
        S(((X(62), Y(0.98)), (X(58), Y(0.50)), (X(60), 0)), weight_scale=0.98, start_flare=f_stem * 0.8, end_flare=f_stem * 0.8, entasis=ent),
        S(
            ((X(66), Y(0.68)), (X(130), Y(0.98)), (X(264), Y(1.03)), (X(344), Y(0.88))),
            ((X(344), Y(0.88)), (X(382), Y(0.76)), (X(378), Y(0.34)), (X(382), Y(0.04))),
            ((X(382), Y(0.04)), (X(398), Y(-0.02)), n_exit),
            weight_scale=0.96, start_flare=0.0, end_flare=0.0, taper_end=0.58 if is_chan else 0.25,
        ),
    ]
    if is_chan:
        n_strokes.append(S(((X(18), Y(0.84)), (X(62), Y(0.98))), weight_scale=0.58, taper_start=0.75, start_flare=0, end_flare=0))
    g["n"] = (n_strokes, (32, 22))

    # --- o ---
    g["o"] = ([
        S(
            ((X(218), Y(1.02)), (X(96), Y(1.02)), (X(28), Y(0.78)), (X(28), Y(0.50))),
            ((X(28), Y(0.50)), (X(28), Y(0.20)), (X(96), Y(-0.03)), (X(218), Y(-0.03))),
            ((X(218), Y(-0.03)), (X(340), Y(-0.03)), (X(408), Y(0.20)), (X(408), Y(0.50))),
            ((X(408), Y(0.50)), (X(408), Y(0.78)), (X(340), Y(1.02)), (X(218), Y(1.02))),
            weight_scale=0.96, start_flare=0.0, end_flare=0.0, entasis=0.0,
        ),
    ], (28, 28))

    # --- p ---
    g["p"] = ([
        S(((X(64), Y(0.98)), (X(60), Y(0.35)), (X(62), desc)), weight_scale=1.0, start_flare=f_stem * 0.8, end_flare=f_stem, entasis=ent),
        S(
            ((X(66), Y(0.70)), (X(128), Y(0.99)), (X(255), Y(1.02)), (X(346), Y(0.90))),
            ((X(346), Y(0.90)), (X(422), Y(0.78)), (X(430), Y(0.42)), (X(392), Y(0.18))),
            ((X(392), Y(0.18)), (X(350), Y(-0.03)), (X(174), Y(-0.04)), (X(64), Y(0.12))),
            weight_scale=0.94, start_flare=0.0, end_flare=0.0,
        ),
    ], (32, 28))

    # --- q ---
    g["q"] = ([
        S(
            ((X(364), Y(0.78)), (X(310), Y(0.99)), (X(202), Y(1.02)), (X(116), Y(0.92))),
            ((X(116), Y(0.92)), (X(34), Y(0.80)), (X(26), Y(0.46)), (X(48), Y(0.18))),
            ((X(48), Y(0.18)), (X(76), Y(-0.03)), (X(208), Y(-0.04)), (X(302), Y(0.08))),
            ((X(302), Y(0.08)), (X(342), Y(0.16)), (X(360), Y(0.30)), (X(368), Y(0.44))),
            weight_scale=0.94, start_flare=0.0, end_flare=0.0,
        ),
        S(((X(372), Y(0.98)), (X(368), Y(0.35)), (X(370), desc)), weight_scale=1.0, start_flare=0.06, end_flare=f_stem, entasis=ent),
    ], (28, 34))

    # --- r ---
    r_strokes = [
        S(((X(64), Y(0.98)), (X(60), Y(0.50)), (X(62), 0)), weight_scale=0.98, start_flare=f_stem * 0.8, end_flare=f_stem, entasis=ent),
        S(
            ((X(66), Y(0.66)), (X(112), Y(0.92)), (X(198), Y(1.03)), (X(282), Y(0.96))),
            weight_scale=0.92, start_flare=0.0, end_flare=0.14 if is_disp else 0.08, taper_end=0.25 if is_chan else 0.0,
        ),
    ]
    if is_chan:
        r_strokes.append(S(((X(22), Y(0.84)), (X(64), Y(0.98))), weight_scale=0.58, taper_start=0.75, start_flare=0, end_flare=0))
    g["r"] = (r_strokes, (34, 14))

    # --- s ---
    g["s"] = ([
        S(
            ((X(322), Y(0.86)), (X(282), Y(1.00)), (X(196), Y(1.02)), (X(126), Y(0.96))),
            ((X(126), Y(0.96)), (X(48), Y(0.88)), (X(42), Y(0.70)), (X(66), Y(0.60))),
            ((X(66), Y(0.60)), (X(96), Y(0.49)), (X(198), Y(0.49)), (X(268), Y(0.42))),
            ((X(268), Y(0.42)), (X(348), Y(0.33)), (X(354), Y(0.14)), (X(298), Y(0.04))),
            ((X(298), Y(0.04)), (X(244), Y(-0.04)), (X(126), Y(-0.04)), (X(36), Y(0.08))),
            weight_scale=0.95, start_flare=0.08, end_flare=0.10, taper_start=0.15 if is_chan else 0.0, taper_end=0.22 if is_chan else 0.0,
        ),
    ], (26, 24))

    # --- t ---
    t_top = min(asc - 35, xh * 1.36)
    g["t"] = ([
        S(
            ((X(142), t_top), (X(136), Y(0.62)), (X(134), Y(0.16)), (X(158), Y(0.02))),
            ((X(158), Y(0.02)), (X(186), Y(-0.04)), (X(254), Y(-0.01)), (X(302), Y(0.09))),
            weight_scale=0.98, start_flare=0.06, end_flare=0.0, taper_start=0.30, taper_end=0.45,
        ),
        S(((X(34), Y(0.95)), (X(165), Y(0.97)), (X(286), Y(0.98))), weight_scale=0.78, taper_start=0.22, taper_end=0.25, start_flare=0, end_flare=0),
    ], (14, 16))

    # --- u ---
    u_exit = (X(442), Y(0.15)) if is_chan else (X(412), Y(0.03))
    g["u"] = ([
        S(
            ((X(60), Y(0.98)), (X(56), Y(0.55)), (X(58), Y(0.16)), (X(104), Y(0.03))),
            ((X(104), Y(0.03)), (X(158), Y(-0.04)), (X(278), Y(-0.02)), (X(346), Y(0.18))),
            ((X(346), Y(0.18)), (X(362), Y(0.26)), (X(370), Y(0.34))),
            weight_scale=0.96, start_flare=f_stem * 0.8, end_flare=0.0,
        ),
        S(
            ((X(374), Y(0.98)), (X(368), Y(0.52)), (X(368), Y(0.08)), (X(384), Y(0.01))),
            ((X(384), Y(0.01)), (X(402), Y(-0.02)), u_exit),
            weight_scale=0.98, start_flare=0.08, end_flare=0.0, taper_end=0.58 if is_chan else 0.28,
        ),
    ], (30, 22))

    # --- v ---
    g["v"] = ([
        S(((X(34), Y(0.98)), (X(118), Y(0.52)), (X(198), Y(-0.01))), weight_scale=0.98, start_flare=f_stem * 0.8, end_flare=0.04),
        S(((X(198), Y(-0.01)), (X(282), Y(0.48)), (X(368), Y(0.98))), weight_scale=0.80, start_flare=0.04, end_flare=f_stem * 0.8, taper_end=0.22 if is_chan else 0.0),
    ], (16, 16))

    # --- w ---
    g["w"] = ([
        S(((X(28), Y(0.98)), (X(88), Y(0.50)), (X(146), Y(-0.01))), weight_scale=0.96, start_flare=f_stem * 0.8, end_flare=0.04),
        S(((X(146), Y(-0.01)), (X(218), Y(0.44)), (X(282), Y(0.86))), weight_scale=0.78, start_flare=0.04, end_flare=0.04),
        S(((X(282), Y(0.86)), (X(348), Y(0.44)), (X(412), Y(-0.01))), weight_scale=0.96, start_flare=0.04, end_flare=0.04),
        S(((X(412), Y(-0.01)), (X(486), Y(0.48)), (X(556), Y(0.98))), weight_scale=0.78, start_flare=0.04, end_flare=f_stem * 0.8, taper_end=0.22 if is_chan else 0.0),
    ], (16, 16))

    # --- x ---
    g["x"] = ([
        S(((X(44), Y(0.98)), (X(155), Y(0.66)), (X(265), Y(0.32)), (X(374), 0)), weight_scale=0.98, start_flare=f_stem * 0.8, end_flare=f_stem * 0.8),
        S(((X(364), Y(0.98)), (X(255), Y(0.66)), (X(150), Y(0.32)), (X(38), 0)), weight_scale=0.80, start_flare=f_stem * 0.8, end_flare=f_stem * 0.8),
    ], (20, 20))

    # --- y ---
    g["y"] = ([
        S(((X(34), Y(0.98)), (X(118), Y(0.54)), (X(198), Y(0.02))), weight_scale=0.98, start_flare=f_stem * 0.8, end_flare=0.04),
        S(
            ((X(374), Y(0.98)), (X(288), Y(0.48)), (X(198), Y(0.02)), (X(132), desc * 0.72)),
            ((X(132), desc * 0.72), (X(94), desc * 1.02), (X(42), desc * 1.04), (X(12), desc * 0.82)),
            weight_scale=0.88, start_flare=f_stem * 0.8, end_flare=0.0, taper_end=0.52,
        ),
    ], (14, 16))

    # --- z ---
    g["z"] = ([
        S(((X(48), Y(0.96)), (X(195), Y(1.01)), (X(352), Y(0.97))), weight_scale=0.86, start_flare=0.10, end_flare=0.04),
        S(((X(348), Y(0.97)), (X(202), Y(0.48)), (X(46), Y(0.01))), weight_scale=0.98, start_flare=0.04, end_flare=0.04),
        S(((X(42), Y(0.01)), (X(202), Y(-0.02)), (X(368), Y(0.03))), weight_scale=0.88, start_flare=0.04, end_flare=0.14),
    ], (24, 24))

    return g


# ---------------------------------------------------------------------------
# Numerals & Cartography Punctuation (0-9, quotes, dashes, symbols)
# ---------------------------------------------------------------------------

def build_numerals_and_punct(mode: str, cap: float, xh: float, desc: float) -> Dict[str, GlyphEntry]:
    g: Dict[str, GlyphEntry] = {}
    is_disp = mode == "display"
    is_chan = mode == "chancery"
    nh = cap * 0.94  # slightly refined lining numerals for crisp scale bars & legend keys!

    def Y(f: float) -> float:
        return f * nh

    # 0
    g["zero"] = ([
        S(
            ((210, Y(1.02)), (92, Y(1.02)), (28, Y(0.76)), (28, Y(0.50))),
            ((28, Y(0.50)), (28, Y(0.22)), (92, Y(-0.02)), (210, Y(-0.02))),
            ((210, Y(-0.02)), (328, Y(-0.02)), (392, Y(0.22)), (392, Y(0.50))),
            ((392, Y(0.50)), (392, Y(0.76)), (328, Y(1.02)), (210, Y(1.02))),
            weight_scale=0.96, start_flare=0.0, end_flare=0.0,
        ),
    ], (34, 34))

    # 1
    g["one"] = ([
        S(((68, Y(0.84)), (135, Y(0.92)), (192, Y(1.01))), weight_scale=0.80, taper_start=0.45, start_flare=0, end_flare=0),
        S(((192, Y(1.01)), (189, Y(0.50)), (192, 0)), weight_scale=1.0, start_flare=0.05, end_flare=0.14),
        S(((88, Y(0.01)), (296, Y(0.01))), weight_scale=0.72, taper_start=0.35, taper_end=0.35, start_flare=0, end_flare=0),
    ], (32, 32))

    # 2
    g["two"] = ([
        S(
            ((62, Y(0.82)), (112, Y(1.01)), (268, Y(1.04)), (344, Y(0.90))),
            ((344, Y(0.90)), (402, Y(0.79)), (386, Y(0.58)), (296, Y(0.42))),
            ((296, Y(0.42)), (212, Y(0.27)), (116, Y(0.14)), (52, Y(0.01))),
            weight_scale=0.96, start_flare=0.08, end_flare=0.04,
        ),
        S(((48, Y(0.01)), (225, Y(-0.01)), (402, Y(0.02))), weight_scale=0.92, start_flare=0.04, end_flare=0.14),
    ], (30, 28))

    # 3
    g["three"] = ([
        S(
            ((72, Y(0.85)), (134, Y(1.01)), (286, Y(1.03)), (348, Y(0.89))),
            ((348, Y(0.89)), (396, Y(0.78)), (368, Y(0.56)), (185, Y(0.53))),
            weight_scale=0.94, start_flare=0.08, end_flare=0.0,
        ),
        S(
            ((185, Y(0.54)), (332, Y(0.53)), (418, Y(0.39)), (392, Y(0.18))),
            ((392, Y(0.18)), (366, Y(-0.02)), (192, Y(-0.04)), (54, Y(0.09))),
            weight_scale=0.96, start_flare=0.0, end_flare=0.10,
        ),
    ], (30, 30))

    # 4
    g["four"] = ([
        S(((316, Y(1.00)), (178, Y(0.64)), (36, Y(0.30))), weight_scale=0.88, start_flare=0.04, end_flare=0.04),
        S(((34, Y(0.30)), (236, Y(0.31)), (428, Y(0.31))), weight_scale=0.86, start_flare=0.04, end_flare=0.10),
        S(((316, Y(1.00)), (312, Y(0.50)), (316, 0)), weight_scale=1.0, start_flare=0.06, end_flare=0.16),
    ], (24, 24))

    # 5
    g["five"] = ([
        S(((374, Y(0.98)), (225, Y(0.99)), (94, Y(0.98))), weight_scale=0.88, start_flare=0.10, end_flare=0.04),
        S(((96, Y(0.98)), (86, Y(0.74)), (78, Y(0.52))), weight_scale=0.92, start_flare=0.04, end_flare=0.04),
        S(
            ((78, Y(0.54)), (198, Y(0.62)), (378, Y(0.55)), (394, Y(0.28))),
            ((394, Y(0.28)), (406, Y(0.04)), (242, Y(-0.04)), (54, Y(0.08))),
            weight_scale=0.96, start_flare=0.04, end_flare=0.10,
        ),
    ], (30, 28))

    # 6
    g["six"] = ([
        S(
            ((338, Y(0.98)), (210, Y(1.02)), (92, Y(0.84)), (54, Y(0.54))),
            ((54, Y(0.54)), (26, Y(0.30)), (48, Y(-0.02)), (215, Y(-0.02))),
            ((215, Y(-0.02)), (358, Y(-0.02)), (406, Y(0.16)), (396, Y(0.36))),
            ((396, Y(0.36)), (386, Y(0.56)), (244, Y(0.62)), (62, Y(0.46))),
            weight_scale=0.96, start_flare=0.08, end_flare=0.0, taper_start=0.20,
        ),
    ], (32, 30))

    # 7
    g["seven"] = ([
        S(((48, Y(0.96)), (225, Y(1.01)), (408, Y(0.98))), weight_scale=0.90, start_flare=0.12, end_flare=0.04),
        S(((404, Y(0.98)), (298, Y(0.62)), (204, Y(0.28)), (152, 0)), weight_scale=1.0, start_flare=0.04, end_flare=0.12, entasis=0.06),
    ], (24, 24))

    # 8
    g["eight"] = ([
        S(
            ((216, Y(0.54)), (328, Y(0.62)), (372, Y(0.76)), (344, Y(0.91))),
            ((344, Y(0.91)), (312, Y(1.03)), (122, Y(1.03)), (84, Y(0.89))),
            ((84, Y(0.89)), (52, Y(0.75)), (98, Y(0.60)), (216, Y(0.54))),
            ((216, Y(0.54)), (358, Y(0.46)), (412, Y(0.28)), (382, Y(0.10))),
            ((382, Y(0.10)), (348, Y(-0.04)), (92, Y(-0.04)), (56, Y(0.12))),
            ((56, Y(0.12)), (26, Y(0.29)), (78, Y(0.47)), (216, Y(0.54))),
            weight_scale=0.92, start_flare=0.0, end_flare=0.0,
        ),
    ], (30, 30))

    # 9
    g["nine"] = ([
        S(
            ((368, Y(0.52)), (226, Y(0.38)), (56, Y(0.46)), (46, Y(0.70))),
            ((46, Y(0.70)), (38, Y(0.92)), (144, Y(1.03)), (248, Y(1.01))),
            ((248, Y(1.01)), (368, Y(0.99)), (402, Y(0.76)), (382, Y(0.46))),
            ((382, Y(0.46)), (356, Y(0.18)), (258, Y(-0.02)), (108, Y(-0.01))),
            weight_scale=0.96, start_flare=0.0, end_flare=0.08, taper_end=0.25,
        ),
    ], (30, 32))

    # --- Punctuation (tuned especially for fantasy apostrophes & cartographic titles!) ---
    g["period"] = ([Dot(62, 46, rx=46, ry=38, angle_deg=34, diamond=0.22 if is_disp else 0.10)], (44, 48))
    g["comma"] = ([
        Dot(74, 52, rx=44, ry=38, angle_deg=32, diamond=0.18),
        S(((96, 48), (88, -12), (48, -96), (14, -128)), weight_scale=0.66, taper_end=0.72, start_flare=0, end_flare=0),
    ], (36, 44))
    g["colon"] = ([
        Dot(64, xh * 0.72, rx=42, ry=36, angle_deg=34, diamond=0.2),
        Dot(64, 48, rx=42, ry=36, angle_deg=34, diamond=0.2),
    ], (44, 48))
    g["semicolon"] = ([
        Dot(74, xh * 0.72, rx=42, ry=36, angle_deg=34, diamond=0.2),
        Dot(74, 52, rx=42, ry=36, angle_deg=32, diamond=0.18),
        S(((96, 48), (86, -12), (46, -96), (14, -128)), weight_scale=0.66, taper_end=0.72, start_flare=0, end_flare=0),
    ], (38, 44))
    g["exclam"] = ([
        S(((86, cap), (84, 380), (80, 178)), weight_scale=0.96, start_flare=0.14, taper_end=0.45, end_flare=0),
        Dot(80, 48, rx=46, ry=38, angle_deg=34, diamond=0.22),
    ], (46, 46))
    g["question"] = ([
        S(
            ((54, Y(0.84)), (108, Y(1.02)), (268, Y(1.04)), (332, Y(0.90))),
            ((332, Y(0.90)), (382, Y(0.79)), (358, Y(0.58)), (242, Y(0.46))),
            ((242, Y(0.46)), (188, Y(0.39)), (178, Y(0.30)), (180, Y(0.21))),
            weight_scale=0.92, start_flare=0.06, end_flare=0.0, taper_end=0.35,
        ),
        Dot(182, 48, rx=46, ry=38, angle_deg=34, diamond=0.22),
    ], (34, 34))

    # Apostrophe & curly quotes (slanted calligraphic quill comma — gorgeous in Tro'fraderra & Gale's Landing!)
    apos_items = [
        Dot(78, cap - 56, rx=40, ry=34, angle_deg=32, diamond=0.20),
        S(((96, cap - 62), (88, cap - 122), (56, cap - 196), (26, cap - 224)), weight_scale=0.62, taper_end=0.75, start_flare=0, end_flare=0),
    ]
    g["quotesingle"] = (apos_items, (24, 24))
    g["quoteright"] = (apos_items, (24, 24))
    g["quoteleft"] = ([
        Dot(52, cap - 178, rx=40, ry=34, angle_deg=32, diamond=0.20),
        S(((34, cap - 172), (42, cap - 112), (74, cap - 40), (104, cap - 12)), weight_scale=0.62, taper_end=0.75, start_flare=0, end_flare=0),
    ], (24, 24))
    g["quotedbl"] = (apos_items + _transform_items(apos_items, dx=118), (24, 24))
    g["quotedblright"] = (apos_items + _transform_items(apos_items, dx=118), (24, 24))
    g["quotedblleft"] = (g["quoteleft"][0] + _transform_items(g["quoteleft"][0], dx=118), (24, 24))

    # Hyphen, en-dash, em-dash, middle dot (cartography bullet ·), ellipsis
    hy_y = xh * 0.54
    g["hyphen"] = ([S(((28, hy_y), (145, hy_y + 6), (262, hy_y + 2)), weight_scale=0.84, start_flare=0.06, end_flare=0.06)], (34, 34))
    g["endash"] = ([S(((24, hy_y), (218, hy_y + 7), (412, hy_y + 2)), weight_scale=0.82, start_flare=0.06, end_flare=0.06)], (34, 34))
    g["emdash"] = ([S(((20, hy_y), (335, hy_y + 8), (650, hy_y + 2)), weight_scale=0.82, start_flare=0.06, end_flare=0.06)], (30, 30))
    g["periodcentered"] = ([Dot(80, xh * 0.56, rx=48, ry=40, angle_deg=35, diamond=0.28)], (68, 68))
    g["bullet"] = ([Dot(96, xh * 0.56, rx=64, ry=56, angle_deg=35, diamond=0.20)], (64, 64))
    g["ellipsis"] = ([
        Dot(56, 46, rx=42, ry=34, angle_deg=34, diamond=0.20),
        Dot(216, 46, rx=42, ry=34, angle_deg=34, diamond=0.20),
        Dot(376, 46, rx=42, ry=34, angle_deg=34, diamond=0.20),
    ], (42, 42))

    # Parentheses, brackets, slash, backslash, bar, ampersand, plus, equal, asterisk, degree
    g["parenleft"] = ([S(((198, cap + 35), (76, cap * 0.68), (54, cap * 0.30), (198, desc * 0.85)), weight_scale=0.84, taper_start=0.35, taper_end=0.35, start_flare=0, end_flare=0)], (36, 20))
    g["parenright"] = ([S(((42, cap + 35), (164, cap * 0.68), (186, cap * 0.30), (42, desc * 0.85)), weight_scale=0.84, taper_start=0.35, taper_end=0.35, start_flare=0, end_flare=0)], (20, 36))
    g["bracketleft"] = ([
        S(((175, cap + 25), (68, cap + 25)), weight_scale=0.78),
        S(((68, cap + 25), (68, desc * 0.80)), weight_scale=0.86),
        S(((68, desc * 0.80), (175, desc * 0.80)), weight_scale=0.78),
    ], (38, 22))
    g["bracketright"] = ([
        S(((35, cap + 25), (142, cap + 25)), weight_scale=0.78),
        S(((142, cap + 25), (142, desc * 0.80)), weight_scale=0.86),
        S(((142, desc * 0.80), (35, desc * 0.80)), weight_scale=0.78),
    ], (22, 38))
    g["slash"] = ([S(((325, cap + 25), (182, cap * 0.44), (36, desc * 0.72)), weight_scale=0.84, taper_start=0.25, taper_end=0.25)], (24, 24))
    g["backslash"] = ([S(((36, cap + 25), (182, cap * 0.44), (325, desc * 0.72)), weight_scale=0.84, taper_start=0.25, taper_end=0.25)], (24, 24))
    g["bar"] = ([S(((76, cap + 40), (76, desc * 0.90)), weight_scale=0.84)], (58, 58))
    g["underscore"] = ([S(((18, -95), (442, -95)), weight_scale=0.78)], (18, 18))
    g["plus"] = ([
        S(((220, xh * 0.95), (220, xh * 0.12)), weight_scale=0.84),
        S(((32, xh * 0.54), (408, xh * 0.54)), weight_scale=0.84),
    ], (36, 36))
    g["equal"] = ([
        S(((32, xh * 0.70), (408, xh * 0.70)), weight_scale=0.82),
        S(((32, xh * 0.36), (408, xh * 0.36)), weight_scale=0.82),
    ], (36, 36))
    g["asterisk"] = ([
        S(((140, cap + 12), (140, cap - 210)), weight_scale=0.66, taper_start=0.25, taper_end=0.25),
        S(((44, cap - 44), (236, cap - 154)), weight_scale=0.66, taper_start=0.25, taper_end=0.25),
        S(((236, cap - 44), (44, cap - 154)), weight_scale=0.66, taper_start=0.25, taper_end=0.25),
    ], (30, 30))
    g["degree"] = ([
        S(
            ((112, cap + 4), (48, cap + 4), (28, cap - 46), (28, cap - 96)),
            ((28, cap - 96), (28, cap - 146), (48, cap - 196), (112, cap - 196)),
            ((112, cap - 196), (176, cap - 196), (196, cap - 146), (196, cap - 96)),
            ((196, cap - 96), (196, cap - 46), (176, cap + 4), (112, cap + 4)),
            weight_scale=0.68, start_flare=0, end_flare=0,
        ),
    ], (28, 28))

    # Hash (#), Percent (%), Dollar ($), At (@), Tilde (~)
    g["numbersign"] = ([
        S(((152, Y(0.98)), (112, Y(0.49)), (74, 0)), weight_scale=0.82),
        S(((338, Y(0.98)), (298, Y(0.49)), (260, 0)), weight_scale=0.82),
        S(((48, Y(0.68)), (386, Y(0.68))), weight_scale=0.78),
        S(((22, Y(0.32)), (360, Y(0.32))), weight_scale=0.78),
    ], (30, 30))
    g["percent"] = ([
        S(
            ((118, Y(1.00)), (60, Y(1.00)), (44, Y(0.84)), (44, Y(0.70))),
            ((44, Y(0.70)), (44, Y(0.56)), (60, Y(0.46)), (118, Y(0.46))),
            ((118, Y(0.46)), (176, Y(0.46)), (192, Y(0.56)), (192, Y(0.70))),
            ((192, Y(0.70)), (192, Y(0.84)), (176, Y(1.00)), (118, Y(1.00))),
            weight_scale=0.68, start_flare=0, end_flare=0,
        ),
        S(((420, Y(0.98)), (258, Y(0.48)), (96, 0)), weight_scale=0.80, taper_start=0.22, taper_end=0.22),
        S(
            ((396, Y(0.50)), (338, Y(0.50)), (322, Y(0.34)), (322, Y(0.20))),
            ((322, Y(0.20)), (322, Y(0.06)), (338, Y(-0.02)), (396, Y(-0.02))),
            ((396, Y(-0.02)), (454, Y(-0.02)), (470, Y(0.06)), (470, Y(0.20))),
            ((470, Y(0.20)), (470, Y(0.34)), (454, Y(0.50)), (396, Y(0.50))),
            weight_scale=0.68, start_flare=0, end_flare=0,
        ),
    ], (32, 32))
    g["dollar"] = ([
        S(
            ((346, Y(0.84)), (298, Y(0.98)), (185, Y(1.00)), (108, Y(0.92))),
            ((108, Y(0.92)), (38, Y(0.84)), (36, Y(0.66)), (72, Y(0.56))),
            ((72, Y(0.56)), (118, Y(0.45)), (255, Y(0.46)), (318, Y(0.37))),
            ((318, Y(0.37)), (388, Y(0.28)), (384, Y(0.10)), (312, Y(0.03))),
            ((312, Y(0.03)), (242, Y(-0.03)), (118, Y(-0.03)), (38, Y(0.08))),
            weight_scale=0.90, start_flare=0.06, end_flare=0.08,
        ),
        S(((212, Y(1.10)), (210, Y(0.48)), (212, Y(-0.12))), weight_scale=0.72),
    ], (30, 30))
    g["at"] = ([
        S(
            ((468, Y(0.18)), (412, Y(0.00)), (275, Y(-0.06)), (158, Y(0.06))),
            ((158, Y(0.06)), (48, Y(0.18)), (24, Y(0.46)), (58, Y(0.74))),
            ((58, Y(0.74)), (96, Y(0.98)), (242, Y(1.04)), (362, Y(0.94))),
            ((362, Y(0.94)), (476, Y(0.84)), (504, Y(0.58)), (466, Y(0.34))),
            ((466, Y(0.34)), (438, Y(0.18)), (372, Y(0.18)), (354, Y(0.32))),
            weight_scale=0.74, start_flare=0, end_flare=0,
        ),
        S(
            ((352, Y(0.68)), (298, Y(0.78)), (192, Y(0.74)), (168, Y(0.50))),
            ((168, Y(0.50)), (152, Y(0.30)), (225, Y(0.22)), (302, Y(0.28))),
            ((302, Y(0.28)), (342, Y(0.34)), (356, Y(0.52)), (364, Y(0.72))),
            weight_scale=0.72, start_flare=0, end_flare=0,
        ),
    ], (30, 30))
    g["asciitilde"] = ([
        S(
            ((34, xh * 0.48), (96, xh * 0.72), (176, xh * 0.66), (222, xh * 0.54)),
            ((222, xh * 0.54), (268, xh * 0.42), (344, xh * 0.44), (402, xh * 0.68)),
            weight_scale=0.78, taper_start=0.35, taper_end=0.35, start_flare=0, end_flare=0,
        ),
    ], (30, 30))

    # Calligraphic Ampersand (&)
    g["ampersand"] = ([
        S(
            ((486, Y(0.06)), (388, Y(0.08)), (266, Y(0.32)), (178, Y(0.56))),
            ((178, Y(0.56)), (106, Y(0.75)), (118, Y(0.98)), (214, Y(1.01))),
            ((214, Y(1.01)), (306, Y(1.03)), (342, Y(0.86)), (286, Y(0.68))),
            ((286, Y(0.68)), (214, Y(0.48)), (46, Y(0.38)), (38, Y(0.18))),
            ((38, Y(0.18)), (32, Y(-0.02)), (182, Y(-0.05)), (298, Y(0.06))),
            ((298, Y(0.06)), (372, Y(0.14)), (424, Y(0.28)), (468, Y(0.46))),
            weight_scale=0.92, start_flare=0.0, end_flare=0.08, taper_start=0.25, taper_end=0.35,
        ),
    ], (30, 26))

    # Ligatures Æ, æ, Œ, œ, ß
    # Build clean calligraphic versions so Norse/Old-English/Fantasy names (Æthel, Cœur, Weiß) shine!
    g["germandbls"] = ([
        S(
            ((64, 0), (62, Y(0.52)), (68, Y(0.86)), (148, Y(1.00))),
            ((148, Y(1.00)), (242, Y(1.04)), (322, Y(0.94)), (308, Y(0.76))),
            ((308, Y(0.76)), (296, Y(0.60)), (226, Y(0.54)), (174, Y(0.52))),
            ((174, Y(0.52)), (292, Y(0.48)), (382, Y(0.36)), (364, Y(0.16))),
            ((364, Y(0.16)), (344, Y(-0.02)), (236, Y(-0.04)), (148, Y(0.04))),
            weight_scale=0.94, start_flare=0.14, end_flare=0.06, taper_end=0.30,
        ),
    ], (34, 28))

    return g


# ---------------------------------------------------------------------------
# Diacritic & Extended Latin Composition (ÁÀÂÄÃÅ ÉÈÊË ÍÌÎÏ ÓÒÔÖÕ ÚÙÛÜ Ñ Ç Ý + lowercase)
# ---------------------------------------------------------------------------

def _make_accent_items(accent_kind: str, cx: float, top_y: float) -> List[Stroke | Dot]:
    y0 = top_y + 52
    if accent_kind == "acute":
        return [S(((cx + 76, y0 + 112), (cx + 18, y0 + 52), (cx - 42, y0)), weight_scale=0.72, start_flare=0.14, taper_end=0.65, end_flare=0)]
    if accent_kind == "grave":
        return [S(((cx - 76, y0 + 112), (cx - 18, y0 + 52), (cx + 42, y0)), weight_scale=0.72, start_flare=0.14, taper_end=0.65, end_flare=0)]
    if accent_kind == "circumflex":
        return [
            S(((cx - 98, y0 + 4), (cx - 42, y0 + 62), (cx + 2, y0 + 104)), weight_scale=0.68, taper_start=0.35, start_flare=0, end_flare=0),
            S(((cx - 2, y0 + 104), (cx + 42, y0 + 62), (cx + 98, y0 + 4)), weight_scale=0.72, taper_end=0.35, start_flare=0, end_flare=0),
        ]
    if accent_kind == "dieresis":
        return [
            Dot(cx - 76, y0 + 52, rx=38, ry=32, angle_deg=34, diamond=0.18),
            Dot(cx + 76, y0 + 52, rx=38, ry=32, angle_deg=34, diamond=0.18),
        ]
    if accent_kind == "tilde":
        return [
            S(
                ((cx - 115, y0 + 26), (cx - 65, y0 + 98), (cx - 10, y0 + 82), (cx + 10, y0 + 54)),
                ((cx + 10, y0 + 54), (cx + 35, y0 + 24), (cx + 85, y0 + 28), (cx + 120, y0 + 86)),
                weight_scale=0.68, taper_start=0.45, taper_end=0.45, start_flare=0, end_flare=0,
            ),
        ]
    if accent_kind == "ring":
        ry = y0 + 62
        return [
            S(
                ((cx, ry + 52), (cx - 52, ry + 52), (cx - 52, ry - 52), (cx, ry - 52)),
                ((cx, ry - 52), (cx + 52, ry - 52), (cx + 52, ry + 52), (cx, ry + 52)),
                weight_scale=0.58, start_flare=0, end_flare=0,
            )
        ]
    if accent_kind == "cedilla":
        return [
            S(
                ((cx + 6, 4), (cx - 14, -46), (cx + 38, -62), (cx + 46, -112)),
                ((cx + 46, -112), (cx + 48, -158), (cx - 12, -172), (cx - 56, -148)),
                weight_scale=0.64, taper_end=0.55, start_flare=0, end_flare=0,
            )
        ]
    return []


DIACRITIC_TABLE = [
    (0x00C0, "Agrave", "A", "grave"),
    (0x00C1, "Aacute", "A", "acute"),
    (0x00C2, "Acircumflex", "A", "circumflex"),
    (0x00C3, "Atilde", "A", "tilde"),
    (0x00C4, "Adieresis", "A", "dieresis"),
    (0x00C5, "Aring", "A", "ring"),
    (0x00C7, "Ccedilla", "C", "cedilla"),
    (0x00C8, "Egrave", "E", "grave"),
    (0x00C9, "Eacute", "E", "acute"),
    (0x00CA, "Ecircumflex", "E", "circumflex"),
    (0x00CB, "Edieresis", "E", "dieresis"),
    (0x00CC, "Igrave", "I", "grave"),
    (0x00CD, "Iacute", "I", "acute"),
    (0x00CE, "Icircumflex", "I", "circumflex"),
    (0x00CF, "Idieresis", "I", "dieresis"),
    (0x00D1, "Ntilde", "N", "tilde"),
    (0x00D2, "Ograve", "O", "grave"),
    (0x00D3, "Oacute", "O", "acute"),
    (0x00D4, "Ocircumflex", "O", "circumflex"),
    (0x00D5, "Otilde", "O", "tilde"),
    (0x00D6, "Odieresis", "O", "dieresis"),
    (0x00D9, "Ugrave", "U", "grave"),
    (0x00DA, "Uacute", "U", "acute"),
    (0x00DB, "Ucircumflex", "U", "circumflex"),
    (0x00DC, "Udieresis", "U", "dieresis"),
    (0x00DD, "Yacute", "Y", "acute"),
    (0x00E0, "agrave", "a", "grave"),
    (0x00E1, "aacute", "a", "acute"),
    (0x00E2, "acircumflex", "a", "circumflex"),
    (0x00E3, "atilde", "a", "tilde"),
    (0x00E4, "adieresis", "a", "dieresis"),
    (0x00E5, "aring", "a", "ring"),
    (0x00E7, "ccedilla", "c", "cedilla"),
    (0x00E8, "egrave", "e", "grave"),
    (0x00E9, "eacute", "e", "acute"),
    (0x00EA, "ecircumflex", "e", "circumflex"),
    (0x00EB, "edieresis", "e", "dieresis"),
    (0x00EC, "igrave", "dotlessi", "grave"),
    (0x00ED, "iacute", "dotlessi", "acute"),
    (0x00EE, "icircumflex", "dotlessi", "circumflex"),
    (0x00EF, "idieresis", "dotlessi", "dieresis"),
    (0x00F1, "ntilde", "n", "tilde"),
    (0x00F2, "ograve", "o", "grave"),
    (0x00F3, "oacute", "o", "acute"),
    (0x00F4, "ocircumflex", "o", "circumflex"),
    (0x00F5, "otilde", "o", "tilde"),
    (0x00F6, "odieresis", "o", "dieresis"),
    (0x00F9, "ugrave", "u", "grave"),
    (0x00FA, "uacute", "u", "acute"),
    (0x00FB, "ucircumflex", "u", "circumflex"),
    (0x00FC, "udieresis", "u", "dieresis"),
    (0x00FD, "yacute", "y", "acute"),
    (0x00FF, "ydieresis", "y", "dieresis"),
]


def build_complete_glyph_set(mode: str, cap: float, xh: float, asc: float, desc: float):
    glyphs: Dict[str, GlyphEntry] = {}
    glyphs.update(build_uppercase(mode, cap))
    glyphs.update(build_lowercase(mode, xh, asc, desc))
    glyphs.update(build_numerals_and_punct(mode, cap, xh, desc))

    # dotlessi for accented i glyphs
    i_items, i_sb = glyphs["i"]
    glyphs["dotlessi"] = ([it for it in i_items if not isinstance(it, Dot)], i_sb)

    # Ligatures AE, ae, OE, oe composed cleanly from our hand-drawn A/E/O/a/e/o!
    a_it, _ = glyphs["A"]
    e_it, _ = glyphs["E"]
    o_it, _ = glyphs["O"]
    la_it, _ = glyphs["a"]
    le_it, _ = glyphs["e"]
    lo_it, _ = glyphs["o"]
    glyphs["AE"] = (_transform_items(a_it, sx=0.86) + _transform_items(e_it, sx=0.86, dx=455), (24, 28))
    glyphs["ae"] = (_transform_items(la_it, sx=0.88) + _transform_items(le_it, sx=0.88, dx=352), (28, 24))
    glyphs["OE"] = (_transform_items(o_it, sx=0.84) + _transform_items(e_it, sx=0.86, dx=435), (30, 28))
    glyphs["oe"] = (_transform_items(lo_it, sx=0.88) + _transform_items(le_it, sx=0.88, dx=348), (28, 24))

    cmap: Dict[int, str] = {}
    for ch in "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz":
        cmap[ord(ch)] = ch
    digit_names = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"]
    for idx, dn in enumerate(digit_names):
        cmap[ord(str(idx))] = dn

    punct_map = {
        ".": "period", ",": "comma", ":": "colon", ";": "semicolon",
        "!": "exclam", "?": "question", "'": "quotesingle", '"': "quotedbl",
        "\u2019": "quoteright", "\u2018": "quoteleft",
        "\u201D": "quotedblright", "\u201C": "quotedblleft",
        "-": "hyphen", "\u2013": "endash", "\u2014": "emdash",
        "\u00B7": "periodcentered", "\u2022": "bullet", "\u2026": "ellipsis",
        "(": "parenleft", ")": "parenright", "[": "bracketleft", "]": "bracketright",
        "/": "slash", "\\": "backslash", "|": "bar", "_": "underscore",
        "+": "plus", "=": "equal", "*": "asterisk", "\u00B0": "degree",
        "#": "numbersign", "%": "percent", "$": "dollar", "@": "at", "~": "asciitilde",
        "&": "ampersand",
        "\u00C6": "AE", "\u00E6": "ae", "\u0152": "OE", "\u0153": "oe", "\u00DF": "germandbls",
    }
    for ch, gn in punct_map.items():
        if gn in glyphs:
            cmap[ord(ch)] = gn

    # Build all Western / Fantasy Latin diacritics
    for cp, gname, base_name, accent_kind in DIACRITIC_TABLE:
        base_items, base_sb = glyphs[base_name]
        bx0, _by0, bx1, by1 = _items_bounds(base_items)
        cx = (bx0 + bx1) * 0.5
        top_y = cap if base_name.isupper() else xh
        acc_items = _make_accent_items(accent_kind, cx, top_y)
        glyphs[gname] = (list(base_items) + acc_items, base_sb)
        cmap[cp] = gname

    return glyphs, cmap


# ---------------------------------------------------------------------------
# Optical Cartography Kerning Table (140+ Hand-Tuned Pairs!)
# ---------------------------------------------------------------------------

def build_cartography_kerning(scale: float = 1.0) -> Dict[Tuple[str, str], int]:
    raw: Dict[Tuple[str, str], int] = {
        # Classic diagonal overhang pairs (essential for Tro'fraderra, Twirl'mire, Wayfarer, Valley!)
        ("T", "a"): -68, ("T", "e"): -66, ("T", "o"): -72, ("T", "r"): -54, ("T", "u"): -52,
        ("T", "w"): -48, ("T", "y"): -46, ("T", "i"): -16, ("T", "h"): -14, ("T", "A"): -54,
        ("V", "a"): -66, ("V", "e"): -62, ("V", "o"): -64, ("V", "i"): -22, ("V", "u"): -48, ("V", "A"): -62,
        ("W", "a"): -56, ("W", "e"): -52, ("W", "o"): -54, ("W", "i"): -20, ("W", "r"): -40, ("W", "A"): -56,
        ("Y", "a"): -68, ("Y", "e"): -64, ("Y", "o"): -68, ("Y", "u"): -52, ("Y", "A"): -58,
        ("F", "a"): -54, ("F", "e"): -48, ("F", "o"): -52, ("F", "r"): -32, ("F", "A"): -52,
        ("P", "a"): -48, ("P", "e"): -42, ("P", "o"): -44, ("P", "A"): -48,
        ("L", "T"): -56, ("L", "V"): -56, ("L", "W"): -48, ("L", "Y"): -62, ("L", "y"): -34, ("L", "o"): -22,
        ("A", "V"): -62, ("A", "W"): -54, ("A", "Y"): -60, ("A", "T"): -54, ("A", "v"): -36, ("A", "w"): -32, ("A", "y"): -34,
        ("K", "e"): -26, ("K", "o"): -30, ("K", "a"): -24, ("K", "u"): -22,
        ("R", "o"): -20, ("R", "a"): -18, ("R", "e"): -18, ("R", "y"): -22,
        ("G", "a"): -18, ("G", "e"): -16, ("G", "o"): -18,
        ("D", "a"): -18, ("D", "o"): -14, ("O", "a"): -16, ("O", "V"): -26, ("O", "T"): -24,
        # Lowercase optical kerning
        ("r", "a"): -28, ("r", "e"): -26, ("r", "o"): -28, ("r", "d"): -24, ("r", "g"): -24, ("r", "c"): -24, ("r", "y"): -22,
        ("r", "period"): -54, ("r", "comma"): -54,
        ("f", "a"): -38, ("f", "e"): -34, ("f", "o"): -36, ("f", "r"): -30, ("f", "u"): -24,
        ("v", "a"): -30, ("v", "e"): -28, ("v", "o"): -30, ("v", "period"): -48,
        ("w", "a"): -28, ("w", "e"): -26, ("w", "o"): -28, ("w", "period"): -44,
        ("y", "a"): -28, ("y", "e"): -26, ("y", "o"): -28, ("y", "period"): -48,
        ("a", "v"): -22, ("a", "w"): -20, ("a", "y"): -22,
        ("e", "v"): -20, ("e", "w"): -18, ("e", "y"): -20, ("e", "x"): -18,
        ("o", "v"): -24, ("o", "w"): -22, ("o", "y"): -22, ("o", "x"): -20,
        ("t", "a"): -16, ("t", "o"): -16, ("t", "e"): -14,
        # Fantasy Cartography Apostrophe Pairs (Tro'fraderra, Twirl'mire, Gale's, Leviathan's, Giant's!)
        ("o", "quotesingle"): -38, ("a", "quotesingle"): -30, ("e", "quotesingle"): -30,
        ("r", "quotesingle"): -34, ("l", "quotesingle"): -18, ("n", "quotesingle"): -24,
        ("t", "quotesingle"): -22, ("s", "quotesingle"): -24, ("d", "quotesingle"): -18,
        ("quotesingle", "f"): -30, ("quotesingle", "s"): -42, ("quotesingle", "m"): -26,
        ("quotesingle", "a"): -44, ("quotesingle", "e"): -42, ("quotesingle", "o"): -44,
        ("quotesingle", "r"): -28, ("quotesingle", "t"): -22, ("quotesingle", "d"): -36,
        ("T", "quotesingle"): -28, ("L", "quotesingle"): -48, ("A", "quotesingle"): -56,
    }
    # Mirror straight apostrophe pairs onto typographic curly apostrophe (quoteright) automatically!
    expanded = dict(raw)
    for (l, r), val in raw.items():
        if l == "quotesingle":
            expanded[("quoteright", r)] = val
        elif r == "quotesingle":
            expanded[(l, "quoteright")] = val
    return {k: int(round(v * scale)) for k, v in expanded.items()}


# ---------------------------------------------------------------------------
# Master Spec Builder for All 3 Bespoke Dice Chaos Compass Fonts
# ---------------------------------------------------------------------------

def build_all_three_font_specs():
    # 1. Compass Quill — Hero Broad-Nib Title & Continent Display
    cq_glyphs, cq_cmap = build_complete_glyph_set("display", cap=745, xh=495, asc=765, desc=-220)
    cq_reg = FontStyleParams(
        family_name="Compass Quill",
        style_name="Regular",
        file_stem="compass-quill-400",
        weight_class=400,
        is_italic=False,
        nib_angle_deg=33.0,
        nib_rx=46.0,
        nib_ry=16.5,
        slant_deg=1.2,
        cap_height=745,
        x_height=495,
        ascender=780,
        descender=-225,
        default_lsb=32,
        default_rsb=30,
        organic_jitter=2.2,
        baseline_dance=3.5,
        tracking_adjust=5,
        description="Bespoke broad-nib hand-inked cartography display font by Dice Chaos Compass.",
    )
    cq_bold = FontStyleParams(
        family_name="Compass Quill",
        style_name="Bold",
        file_stem="compass-quill-700",
        weight_class=700,
        is_italic=False,
        nib_angle_deg=33.0,
        nib_rx=59.0,
        nib_ry=21.5,
        slant_deg=1.2,
        cap_height=745,
        x_height=495,
        ascender=780,
        descender=-225,
        default_lsb=30,
        default_rsb=28,
        organic_jitter=2.4,
        baseline_dance=3.5,
        tracking_adjust=7,
        description="Bespoke broad-nib hand-inked cartography display font (Bold) by Dice Chaos Compass.",
    )

    # 2. Vellum Chancery — Flowing Renaissance Chancery Italic for Seas, Regions & Rivers
    vc_glyphs, vc_cmap = build_complete_glyph_set("chancery", cap=720, xh=470, asc=778, desc=-235)
    vc_reg = FontStyleParams(
        family_name="Vellum Chancery",
        style_name="Regular",
        file_stem="vellum-chancery-400",
        weight_class=400,
        is_italic=True,
        nib_angle_deg=36.0,
        nib_rx=39.0,
        nib_ry=14.5,
        slant_deg=11.5,
        cap_height=720,
        x_height=470,
        ascender=790,
        descender=-240,
        default_lsb=20,
        default_rsb=18,
        organic_jitter=2.6,
        baseline_dance=4.2,
        tracking_adjust=-4,
        description="Bespoke flowing Renaissance chancery italic for seas, rivers, and regions by Dice Chaos Compass.",
    )
    vc_bold = FontStyleParams(
        family_name="Vellum Chancery",
        style_name="Bold",
        file_stem="vellum-chancery-700",
        weight_class=700,
        is_italic=True,
        nib_angle_deg=36.0,
        nib_rx=50.0,
        nib_ry=19.5,
        slant_deg=11.5,
        cap_height=720,
        x_height=470,
        ascender=790,
        descender=-240,
        default_lsb=18,
        default_rsb=18,
        organic_jitter=2.8,
        baseline_dance=4.2,
        tracking_adjust=-2,
        description="Bespoke flowing Renaissance chancery italic (Bold) by Dice Chaos Compass.",
    )

    # 3. Wayfarer Nib — Clean Humanist Surveyor's Hand for Settlements, Villages & Legends
    wn_glyphs, wn_cmap = build_complete_glyph_set("hand", cap=720, xh=540, asc=765, desc=-215)
    wn_reg = FontStyleParams(
        family_name="Wayfarer Nib",
        style_name="Regular",
        file_stem="wayfarer-nib-400",
        weight_class=400,
        is_italic=False,
        nib_angle_deg=24.0,
        nib_rx=36.0,
        nib_ry=21.0,
        slant_deg=3.2,
        cap_height=720,
        x_height=540,
        ascender=775,
        descender=-220,
        default_lsb=30,
        default_rsb=28,
        organic_jitter=2.8,
        baseline_dance=4.8,
        tracking_adjust=6,
        description="Bespoke clean humanist surveyor's hand for towns, villages, and travel legends by Dice Chaos Compass.",
    )
    wn_bold = FontStyleParams(
        family_name="Wayfarer Nib",
        style_name="Bold",
        file_stem="wayfarer-nib-700",
        weight_class=700,
        is_italic=False,
        nib_angle_deg=24.0,
        nib_rx=48.0,
        nib_ry=28.0,
        slant_deg=3.2,
        cap_height=720,
        x_height=540,
        ascender=775,
        descender=-220,
        default_lsb=28,
        default_rsb=26,
        organic_jitter=2.8,
        baseline_dance=4.8,
        tracking_adjust=8,
        description="Bespoke clean humanist surveyor's hand (Bold) by Dice Chaos Compass.",
    )

    return [
        {
            "id": "compass_quill",
            "reg_style": cq_reg,
            "bold_style": cq_bold,
            "glyphs": cq_glyphs,
            "cmap": cq_cmap,
            "kern": build_cartography_kerning(1.05),
            "proof_title": "Compass Quill",
            "proof_subtitle": "DCC ORIGINAL #1  ·  Hero Broad-Nib Title & Continent Display Hand (400 / 700)",
        },
        {
            "id": "vellum_chancery",
            "reg_style": vc_reg,
            "bold_style": vc_bold,
            "glyphs": vc_glyphs,
            "cmap": vc_cmap,
            "kern": build_cartography_kerning(0.95),
            "proof_title": "Vellum Chancery",
            "proof_subtitle": "DCC ORIGINAL #2  ·  Flowing Renaissance Chancery Italic for Seas, Rivers & Regions (400 / 700)",
        },
        {
            "id": "wayfarer_nib",
            "reg_style": wn_reg,
            "bold_style": wn_bold,
            "glyphs": wn_glyphs,
            "cmap": wn_cmap,
            "kern": build_cartography_kerning(0.90),
            "proof_title": "Wayfarer Nib",
            "proof_subtitle": "DCC ORIGINAL #3  ·  Clean Humanist Surveyor's Hand for Towns, Villages & Legends (400 / 700)",
        },
    ]
