"""
Calligraphic Dip-Pen Nib Expansion, Boolean Contour Unioning, TrueType Quadratic
Spline Emitter, OpenType/WOFF2 Compiler, and Visual Proof Sheet Renderer.

Produces 100% original, clean-room vector TrueType/WOFF2 fonts with:
  - Analytical Minkowski broad-nib & pointed-quill stroke envelopes
  - Organic entry/exit terminal flares, subtle entasis waist taper, and hand rhythm
  - Exact Shapely Boolean unioning & TrueType winding normalization (CW outer, CCW holes)
  - Smooth quadratic B-spline curve emission (zero polygonal faceting at 800% zoom)
  - Full kerning tables (classic kern + optical bounding-box sidebearings)
"""
from __future__ import annotations

import math
import os
from dataclasses import dataclass, field
from typing import Dict, List, Optional, Sequence, Tuple

import numpy as np
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import newTable
from PIL import Image, ImageDraw, ImageFont
from shapely.geometry import MultiPolygon, Polygon, box as shapely_box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

Point = Tuple[float, float]


@dataclass
class Stroke:
    """
    A multi-segment cubic Bezier calligraphic pen stroke.
    segments: list of tuples:
      - 2 points (p0, p1): straight/organic line segment
      - 3 points (p0, p1, p2): quadratic Bezier segment
      - 4 points (p0, p1, p2, p3): cubic Bezier segment
    """
    segments: List[Tuple[Point, ...]]
    weight_scale: float = 1.0
    start_flare: float = 0.14
    end_flare: float = 0.14
    entasis: float = 0.08
    taper_start: float = 0.0   # 0..0.95 (0 = full nib, 0.85 = sharp pointed entry)
    taper_end: float = 0.0     # 0..0.95 (0 = full nib, 0.85 = sharp pointed exit)
    nib_angle_override: Optional[float] = None
    contrast_override: Optional[float] = None


@dataclass
class Dot:
    """Calligraphic ink dot / diamond / teardrop (for i, j, :, ;, !, ?, dieresis)."""
    cx: float
    cy: float
    rx: float = 42.0
    ry: float = 34.0
    angle_deg: float = 32.0
    diamond: float = 0.18  # 0 = smooth oval, 0.3 = crisp quill lozenge


@dataclass
class FontStyleParams:
    family_name: str
    style_name: str           # "Regular" or "Bold"
    file_stem: str            # e.g. "compass-quill-400"
    weight_class: int         # 400 or 700
    is_italic: bool
    nib_angle_deg: float      # broad/pointed nib tilt (e.g. 32..38 deg)
    nib_rx: float             # half-width along nib major axis (UPEM)
    nib_ry: float             # half-width along nib minor axis (UPEM)
    slant_deg: float          # natural writing forward lean (0..12 deg)
    cap_height: int
    x_height: int
    ascender: int
    descender: int
    default_lsb: int
    default_rsb: int
    organic_jitter: float     # subtle hand-drawn curve asymmetry (UPEM)
    baseline_dance: float     # subtle organic vertical glyph rhythm (UPEM)
    tracking_adjust: int = 0
    description: str = ""
    extra_bold_spread: float = 0.0


def eval_segment(seg: Sequence[Point], t: float) -> Point:
    n = len(seg)
    if n == 2:
        (x0, y0), (x1, y1) = seg
        return (x0 + (x1 - x0) * t, y0 + (y1 - y0) * t)
    if n == 3:
        (x0, y0), (x1, y1), (x2, y2) = seg
        u = 1.0 - t
        return (
            u * u * x0 + 2 * u * t * x1 + t * t * x2,
            u * u * y0 + 2 * u * t * y1 + t * t * y2,
        )
    (x0, y0), (x1, y1), (x2, y2), (x3, y3) = seg
    u = 1.0 - t
    u2 = u * u
    t2 = t * t
    return (
        u2 * u * x0 + 3 * u2 * t * x1 + 3 * u * t2 * x2 + t2 * t * x3,
        u2 * u * y0 + 3 * u2 * t * y1 + 3 * u * t2 * y2 + t2 * t * y3,
    )


def sample_stroke_centerline(stroke: Stroke, samples_per_seg: int = 24) -> List[Point]:
    pts: List[Point] = []
    for si, seg in enumerate(stroke.segments):
        # Estimate arc length for adaptive sampling
        coarse = [eval_segment(seg, k / 6.0) for k in range(7)]
        arc = sum(
            math.hypot(coarse[k + 1][0] - coarse[k][0], coarse[k + 1][1] - coarse[k][1])
            for k in range(6)
        )
        n_sub = max(8, min(36, int(arc / 22.0) + 6))
        start_k = 0 if si == 0 else 1
        for k in range(start_k, n_sub + 1):
            pts.append(eval_segment(seg, k / n_sub))
    return pts


def _apply_slant_and_jitter(
    pts: List[Point],
    slant_tan: float,
    jitter: float,
    seed: int,
    base_y_shift: float,
) -> List[Point]:
    if not pts:
        return pts
    out: List[Point] = []
    n = len(pts)
    for i, (x, y) in enumerate(pts):
        t = i / max(1, n - 1)
        # Smooth organic micro-wave along stroke (zero high-frequency jaggedness!)
        env = math.sin(math.pi * t)
        jx = math.sin(seed * 1.7 + t * 4.3 + y * 0.008) * jitter * (0.45 + 0.55 * env)
        jy = math.cos(seed * 2.3 + t * 3.9 + x * 0.008) * jitter * 0.65 * (0.45 + 0.55 * env)
        ny = y + jy + base_y_shift
        nx = x + jx + ny * slant_tan
        out.append((nx, ny))
    return out


def expand_calligraphic_stroke(
    stroke: Stroke,
    style: FontStyleParams,
    seed: int,
    base_y_shift: float = 0.0,
) -> Optional[Polygon]:
    """
    Analytical Minkowski broad/pointed calligraphic nib expansion along a curved path,
    including natural entry/exit flares, entasis waist narrowing, and rounded angled nib caps.
    """
    raw_pts = sample_stroke_centerline(stroke)
    if len(raw_pts) < 2:
        return None

    slant_tan = math.tan(math.radians(style.slant_deg))
    pts = _apply_slant_and_jitter(raw_pts, slant_tan, style.organic_jitter, seed, base_y_shift)

    # Deduplicate near-identical consecutive points
    clean_pts = [pts[0]]
    for p in pts[1:]:
        if math.hypot(p[0] - clean_pts[-1][0], p[1] - clean_pts[-1][1]) > 0.8:
            clean_pts.append(p)
    if len(clean_pts) < 2:
        return None
    pts = clean_pts
    n = len(pts)

    # Cumulative arc-length fraction t in [0, 1]
    cum = [0.0]
    for i in range(1, n):
        cum.append(cum[-1] + math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]))
    total_len = cum[-1]
    if total_len < 1.0:
        return None

    nib_deg = stroke.nib_angle_override if stroke.nib_angle_override is not None else style.nib_angle_deg
    theta = math.radians(nib_deg)
    ux, uy = math.cos(theta), math.sin(theta)
    vx, vy = -uy, ux

    base_rx = style.nib_rx * stroke.weight_scale
    base_ry = style.nib_ry * stroke.weight_scale
    if stroke.contrast_override is not None and stroke.contrast_override > 0:
        base_ry = max(5.0, base_rx / stroke.contrast_override)

    left_pts: List[Point] = []
    right_pts: List[Point] = []
    rx_at_end: List[float] = []
    ry_at_end: List[float] = []

    for i in range(n):
        t = cum[i] / total_len
        if i == 0:
            tx = pts[1][0] - pts[0][0]
            ty = pts[1][1] - pts[0][1]
        elif i == n - 1:
            tx = pts[-1][0] - pts[-2][0]
            ty = pts[-1][1] - pts[-2][1]
        else:
            tx = pts[i + 1][0] - pts[i - 1][0]
            ty = pts[i + 1][1] - pts[i - 1][1]
        tlen = math.hypot(tx, ty)
        if tlen < 1e-6:
            tx, ty = 0.0, 1.0
        else:
            tx /= tlen
            ty /= tlen
        nx, ny = -ty, tx

        # Pressure profile: gentle entasis waist + calligraphic terminal flare - pointed tapering
        prof = 1.0 - stroke.entasis * math.sin(math.pi * t)
        if stroke.start_flare > 0.0 and stroke.taper_start < 0.05:
            prof += stroke.start_flare * math.exp(-t * 8.5)
        if stroke.end_flare > 0.0 and stroke.taper_end < 0.05:
            prof += stroke.end_flare * math.exp(-(1.0 - t) * 8.5)
        if stroke.taper_start > 0.0 and t < 0.34:
            u_t = t / 0.34
            prof *= (1.0 - stroke.taper_start) + stroke.taper_start * (u_t * (2.0 - u_t))
        if stroke.taper_end > 0.0 and t > 0.66:
            u_t = (1.0 - t) / 0.34
            prof *= (1.0 - stroke.taper_end) + stroke.taper_end * (u_t * (2.0 - u_t))

        prof = max(0.18, prof)
        rx = base_rx * prof
        ry = base_ry * prof
        if i == 0 or i == n - 1:
            rx_at_end.append(rx)
            ry_at_end.append(ry)

        # Analytical Minkowski contact point on rotated nib ellipse for normal (nx, ny)
        nu = nx * ux + ny * uy
        nv = nx * vx + ny * vy
        denom = math.sqrt((rx * nu) ** 2 + (ry * nv) ** 2)
        if denom < 1e-6:
            ox, oy = nx * rx, ny * rx
        else:
            cu = (rx * rx * nu) / denom
            cv = (ry * ry * nv) / denom
            ox = cu * ux + cv * vx
            oy = cu * uy + cv * vy

        px, py = pts[i]
        left_pts.append((px + ox, py + oy))
        right_pts.append((px - ox, py - oy))

    # Build clean angled calligraphic nib caps at start and end via unioning end ellipses
    # AND tracing the exact ribbon polygon (handles sharp loops & self-crossing curls like 'g', '8', '&'!)
    segs_polys: List[Polygon] = []

    # Build sequential overlapping quads so self-intersecting strokes (like 'S', '8', '&', 'e') union cleanly!
    for i in range(n - 1):
        quad = Polygon([left_pts[i], left_pts[i + 1], right_pts[i + 1], right_pts[i]])
        if not quad.is_valid:
            quad = quad.buffer(0)
        if not quad.is_empty and quad.area > 0.5:
            segs_polys.append(quad)

    # Add smooth rotated calligraphic nib ellipses at joints & endpoints
    def nib_ellipse(center: Point, rx: float, ry: float, steps: int = 14) -> Polygon:
        cx, cy = center
        ring = []
        for k in range(steps):
            a = (k / steps) * 2.0 * math.pi
            ca = math.cos(a) * rx
            sa = math.sin(a) * ry
            ring.append((cx + ca * ux + sa * vx, cy + ca * uy + sa * vy))
        return Polygon(ring)

    # Add nib stamps at start, end, and sharp-curvature vertices so corners stay organically rounded/chiseled!
    segs_polys.append(nib_ellipse(pts[0], rx_at_end[0], ry_at_end[0], 16))
    segs_polys.append(nib_ellipse(pts[-1], rx_at_end[-1], ry_at_end[-1], 16))
    # Also stamp at every 3rd vertex to eliminate any concave gaps on tight bends (e.g. 'a', 'e', 's')
    for i in range(1, n - 1, 2):
        t = cum[i] / total_len
        prof = max(0.18, 1.0 - stroke.entasis * math.sin(math.pi * t))
        if stroke.taper_start > 0.0 and t < 0.34:
            u_t = t / 0.34
            prof *= (1.0 - stroke.taper_start) + stroke.taper_start * (u_t * (2.0 - u_t))
        if stroke.taper_end > 0.0 and t > 0.66:
            u_t = (1.0 - t) / 0.34
            prof *= (1.0 - stroke.taper_end) + stroke.taper_end * (u_t * (2.0 - u_t))
        segs_polys.append(nib_ellipse(pts[i], base_rx * prof, base_ry * prof, 10))

    merged = unary_union(segs_polys)
    if merged.is_empty:
        return None
    if not merged.is_valid:
        merged = merged.buffer(0)
    return merged


def expand_dot(dot: Dot, style: FontStyleParams, base_y_shift: float = 0.0) -> Polygon:
    slant_tan = math.tan(math.radians(style.slant_deg))
    cy = dot.cy + base_y_shift
    cx = dot.cx + cy * slant_tan
    theta = math.radians(dot.angle_deg)
    ux, uy = math.cos(theta), math.sin(theta)
    vx, vy = -uy, ux
    scale = style.nib_rx / 38.0
    rx = dot.rx * max(0.75, min(1.35, scale))
    ry = dot.ry * max(0.75, min(1.35, scale))
    ring = []
    steps = 16
    for k in range(steps):
        a = (k / steps) * 2.0 * math.pi
        # Superellipse-like subtle calligraphic diamond lozenge
        c = math.cos(a)
        s = math.sin(a)
        exp = 1.0 - dot.diamond * 0.45
        ca = math.copysign(abs(c) ** exp, c) * rx
        sa = math.copysign(abs(s) ** exp, s) * ry
        ring.append((cx + ca * ux + sa * vx, cy + ca * uy + sa * vy))
    return Polygon(ring)


def _smooth_ring_for_truetype(coords: Sequence[Point], min_dist: float = 3.5) -> List[Tuple[int, int]]:
    """
    Removes near-duplicate vertices and emits clean rounded integer TrueType spline points.
    Using pure quadratic off-curve points (with implicit on-curve midpoints!) gives
    C1-continuous silky Bezier curves with compact file size and zero polygon faceting!
    """
    pts = list(coords)
    if len(pts) > 1 and math.hypot(pts[0][0] - pts[-1][0], pts[0][1] - pts[-1][1]) < 0.5:
        pts = pts[:-1]
    if len(pts) < 3:
        return []

    filtered: List[Point] = [pts[0]]
    for p in pts[1:]:
        if math.hypot(p[0] - filtered[-1][0], p[1] - filtered[-1][1]) >= min_dist:
            filtered.append(p)
    while len(filtered) > 3 and math.hypot(filtered[0][0] - filtered[-1][0], filtered[0][1] - filtered[-1][1]) < min_dist:
        filtered.pop()
    if len(filtered) < 3:
        return []

    return [(int(round(x)), int(round(y))) for x, y in filtered]


def _draw_smooth_contour_to_pen(pen: TTGlyphPen, ring_pts: List[Tuple[int, int]]) -> None:
    """
    Emits a closed contour into TTGlyphPen using adaptive corner preservation:
    - Sharp corners (turning angle > 42 deg) are emitted as explicit ON-CURVE vertices
      (preserving crisp calligraphic nib terminals & acute apexes like A, V, W, M, N, K!).
    - Smooth curved arcs are emitted as TrueType quadratic splines (off-curve control points
      with implicit midpoints) so bowls & swells look liquid-smooth at any zoom!
    """
    n = len(ring_pts)
    if n < 3:
        return

    is_corner: List[bool] = []
    for i in range(n):
        p_prev = ring_pts[(i - 1) % n]
        p_curr = ring_pts[i]
        p_next = ring_pts[(i + 1) % n]
        v1x, v1y = p_curr[0] - p_prev[0], p_curr[1] - p_prev[1]
        v2x, v2y = p_next[0] - p_curr[0], p_next[1] - p_curr[1]
        l1 = math.hypot(v1x, v1y)
        l2 = math.hypot(v2x, v2y)
        if l1 < 1e-4 or l2 < 1e-4:
            is_corner.append(False)
            continue
        dot = max(-1.0, min(1.0, (v1x * v2x + v1y * v2y) / (l1 * l2)))
        angle_deg = math.degrees(math.acos(dot))
        is_corner.append(angle_deg > 42.0)

    # Rotate so we start on a clean on-curve anchor (or midpoint of two off-curve points)
    first_corner = next((i for i, c in enumerate(is_corner) if c), -1)
    if first_corner >= 0:
        ordered = ring_pts[first_corner:] + ring_pts[:first_corner]
        corners = is_corner[first_corner:] + is_corner[:first_corner]
        pen.moveTo(ordered[0])
        i = 1
        while i < n:
            if corners[i]:
                pen.lineTo(ordered[i])
                i += 1
            else:
                # Collect consecutive smooth points up to the next corner (or wrap to ordered[0])
                off_pts: List[Tuple[int, int]] = []
                while i < n and not corners[i]:
                    off_pts.append(ordered[i])
                    i += 1
                end_pt = ordered[i] if i < n else ordered[0]
                pen.qCurveTo(*off_pts, end_pt)
                if i < n:
                    i += 1
        pen.closePath()
    else:
        # Pure smooth closed loop (like 'o' inner/outer oval or calligraphic dot):
        # Emit all vertices as TrueType quadratic off-curve points (implied on-curve midpoints!)
        pen.qCurveTo(*ring_pts, None)
        pen.closePath()


def geometry_to_ttglyph(geom, shift_x: float = 0.0):
    """Converts a Shapely Polygon / MultiPolygon into a TrueType TTGlyph with exact CW/CCW winding."""
    pen = TTGlyphPen(None)
    if geom is None or geom.is_empty:
        return pen.glyph()

    polys: List[Polygon] = []
    if isinstance(geom, Polygon):
        polys = [geom]
    elif isinstance(geom, MultiPolygon):
        polys = list(geom.geoms)
    else:
        for g in getattr(geom, "geoms", []):
            if isinstance(g, Polygon):
                polys.append(g)

    for poly in polys:
        if poly.is_empty or poly.area < 4.0:
            continue
        # Simplify tiny collinear artifacts while preserving crisp curves
        p_simp = poly.simplify(1.8, preserve_topology=True)
        if p_simp.is_empty:
            continue
        sub_polys = [p_simp] if isinstance(p_simp, Polygon) else list(getattr(p_simp, "geoms", []))
        for sp in sub_polys:
            if not isinstance(sp, Polygon) or sp.area < 4.0:
                continue
            # TrueType requires CW outer shell (sign=-1.0) and CCW inner holes (sign=+1.0)
            oriented = orient(sp, sign=-1.0)
            ext = [(x + shift_x, y) for x, y in oriented.exterior.coords]
            ext_pts = _smooth_ring_for_truetype(ext, min_dist=4.5)
            if len(ext_pts) >= 3:
                _draw_smooth_contour_to_pen(pen, ext_pts)
            for hole in oriented.interiors:
                hole_poly = Polygon(hole)
                if hole_poly.area < 6.0:
                    continue
                h_coords = [(x + shift_x, y) for x, y in hole.coords]
                h_pts = _smooth_ring_for_truetype(h_coords, min_dist=4.0)
                if len(h_pts) >= 3:
                    _draw_smooth_contour_to_pen(pen, h_pts)

    return pen.glyph()


def build_glyph_geometry(
    items: Sequence[Stroke | Dot],
    style: FontStyleParams,
    glyph_seed: int,
    apply_dance: bool = True,
):
    parts = []
    # Subtle natural baseline rhythm on letters (zero on punctuation/bars!)
    dance = (
        math.sin(glyph_seed * 3.17) * style.baseline_dance
        if apply_dance and style.baseline_dance > 0
        else 0.0
    )
    for idx, item in enumerate(items):
        if isinstance(item, Dot):
            poly = expand_dot(item, style, dance)
            if poly and not poly.is_empty:
                parts.append(poly)
        else:
            poly = expand_calligraphic_stroke(item, style, glyph_seed * 31 + idx * 17, dance)
            if poly and not poly.is_empty:
                parts.append(poly)
    if not parts:
        return None
    merged = unary_union(parts)
    if not merged.is_valid:
        merged = merged.buffer(0)
    return merged


def compile_font_binaries(
    style: FontStyleParams,
    glyph_specs: Dict[str, Tuple[List[Stroke | Dot], Optional[Tuple[int, int]]]],
    char_map: Dict[int, str],
    kern_pairs: Dict[Tuple[str, str], int],
    out_woff2_path: str,
    out_ttf_path: str,
) -> None:
    """
    Compiles a complete TrueType (.ttf) and compressed WOFF2 (.woff2) font binary
    with proper OpenType naming, OS/2 metrics, optical sidebearings, and kern table.
    """
    upem = 1000
    glyph_order = [".notdef", "space"] + [g for g in glyph_specs.keys() if g not in (".notdef", "space")]

    glyf_table = {}
    metrics: Dict[str, Tuple[int, int]] = {}

    # .notdef crisp calligraphic open box
    notdef_items = [
        Stroke([((70, 0), (70, 680)), ((70, 680), (470, 680)), ((470, 680), (470, 0)), ((470, 0), (70, 0))], weight_scale=0.65),
    ]
    nd_geom = build_glyph_geometry(notdef_items, style, 1, apply_dance=False)
    glyf_table[".notdef"] = geometry_to_ttglyph(nd_geom)
    metrics[".notdef"] = (540, 60)

    # Space advance width
    space_pen = TTGlyphPen(None)
    glyf_table["space"] = space_pen.glyph()
    space_w = int(round(275 + style.tracking_adjust))
    metrics["space"] = (space_w, 0)

    for gi, gname in enumerate(glyph_order[2:], start=2):
        items, custom_sb = glyph_specs[gname]
        is_letter = len(gname) == 1 and gname.isalpha()
        is_alpha_like = gname[0].isalpha() and gname not in ("comma", "semicolon", "underscore", "period", "colon")
        geom = build_glyph_geometry(items, style, gi * 13 + sum(ord(c) for c in gname), apply_dance=is_letter)
        if geom is None or geom.is_empty:
            glyf_table[gname] = TTGlyphPen(None).glyph()
            metrics[gname] = (300, 0)
            continue

        minx, _miny, maxx, _maxy = geom.bounds
        # Optical body-band sidebearings: clip below-baseline descender tails (f, y, g, j, J, Q)
        # so sweeping italic tails tuck gracefully under adjacent letters via true negative LSB!
        opt_minx, opt_maxx = minx, maxx
        if is_alpha_like:
            body_top = (style.x_height + 110) if (style.is_italic and gname == "f") else (style.cap_height + 60)
            body = geom.intersection(shapely_box(-2000.0, -16.0, 4000.0, body_top))
            if body is not None and not body.is_empty:
                opt_minx, _, opt_maxx, _ = body.bounds

        lsb = custom_sb[0] if custom_sb is not None else style.default_lsb
        rsb = custom_sb[1] if custom_sb is not None else style.default_rsb
        lsb = int(round(lsb + style.tracking_adjust * 0.45))
        rsb = int(round(rsb + style.tracking_adjust * 0.55))

        shift_x = lsb - opt_minx
        adv = max(120, int(round((opt_maxx - opt_minx) + lsb + rsb)))
        tt_glyph = geometry_to_ttglyph(geom, shift_x=shift_x)
        if tt_glyph.numberOfContours > 0:
            tt_glyph.recalcBounds(None)
            actual_lsb = int(tt_glyph.xMin)
        else:
            actual_lsb = int(round(minx + shift_x))
        glyf_table[gname] = tt_glyph
        metrics[gname] = (adv, actual_lsb)

    fb = FontBuilder(upem, isTTF=True)
    fb.setupGlyphOrder(glyph_order)

    # Filter char_map to built glyphs
    valid_cmap = {cp: gn for cp, gn in char_map.items() if gn in glyf_table}
    valid_cmap[0x20] = "space"
    valid_cmap[0xA0] = "space"
    fb.setupCharacterMap(valid_cmap)

    fb.setupGlyf(glyf_table)
    fb.setupHorizontalMetrics(metrics)
    fb.setupHorizontalHeader(ascent=style.ascender + 80, descent=style.descender - 40, lineGap=60)

    full_name = f"{style.family_name} {style.style_name}" if style.style_name != "Regular" else style.family_name
    ps_name = f"{style.family_name.replace(' ', '')}-{style.style_name}"
    fb.setupNameTable(
        {
            "familyName": style.family_name,
            "styleName": style.style_name,
            "uniqueFontIdentifier": f"1.000;DCC;{ps_name}",
            "fullName": full_name,
            "version": "Version 1.000",
            "psName": ps_name,
            "copyright": "Copyright (c) 2026 Dice Chaos Compass Studio (SIL OFL 1.1 / GPL-3.0)",
            "designer": "Dice Chaos Compass Art Direction Foundry",
            "description": style.description,
        }
    )

    fs_sel = 0
    if style.is_italic:
        fs_sel |= 1 << 0
    if style.weight_class >= 700:
        fs_sel |= 1 << 5
    if not style.is_italic and style.weight_class < 700:
        fs_sel |= 1 << 6

    fb.setupOS2(
        sTypoAscender=style.ascender + 60,
        sTypoDescender=style.descender - 30,
        sTypoLineGap=60,
        usWinAscent=style.ascender + 110,
        usWinDescent=abs(style.descender) + 60,
        sxHeight=style.x_height,
        sCapHeight=style.cap_height,
        usWeightClass=style.weight_class,
        fsSelection=fs_sel,
        fsType=0,  # Installable embedding
    )
    fb.setupPost(italicAngle=-style.slant_deg if style.is_italic else 0.0)
    fb.setupMaxp()
    # Match head.macStyle bits exactly to OS/2.fsSelection (zero fontTools validation warnings!)
    mac_style = (1 if style.weight_class >= 700 else 0) | (2 if style.is_italic else 0)
    fb.font["head"].macStyle = mac_style

    # Build classic TrueType 'kern' table (universally honored by Canvas2D, HarfBuzz, FreeType & browsers!)
    valid_kern = {
        (l, r): int(val)
        for (l, r), val in kern_pairs.items()
        if l in glyf_table and r in glyf_table and val != 0
    }
    if valid_kern:
        kern_table = newTable("kern")
        kern_table.version = 0
        from fontTools.ttLib.tables._k_e_r_n import KernTable_format_0

        sub = KernTable_format_0()
        sub.coverage = 1  # horizontal kerning
        sub.kernTable = valid_kern
        kern_table.kernTables = [sub]
        fb.font["kern"] = kern_table

    os.makedirs(os.path.dirname(out_ttf_path), exist_ok=True)
    os.makedirs(os.path.dirname(out_woff2_path), exist_ok=True)

    # Save TTF first (for PIL/FreeType proof sheet rendering!)
    fb.font.flavor = None
    fb.font.save(out_ttf_path)

    # Save compressed WOFF2 for production web/Tauri bundling!
    fb.font.flavor = "woff2"
    fb.font.save(out_woff2_path)


def render_specimen_proof_sheet(
    ttf_regular: str,
    ttf_bold: str,
    title: str,
    subtitle: str,
    out_png_path: str,
) -> None:
    """
    Renders a crisp, warm aged-parchment typography proof sheet using FreeType/PIL
    loading the actual compiled font binaries so we can visually inspect every glyph
    and cartography phrase at title, region, city, and tiny village sizes.
    """
    W, H = 1600, 1220
    img = Image.new("RGB", (W, H), (229, 219, 194))
    draw = ImageDraw.Draw(img)

    # Subtle header rule
    ink = (28, 20, 12)
    muted = (96, 78, 54)
    draw.rectangle([28, 28, W - 28, H - 28], outline=(110, 88, 58), width=2)

    f_hero = ImageFont.truetype(ttf_bold, 74)
    f_reg_44 = ImageFont.truetype(ttf_regular, 44)
    f_bold_44 = ImageFont.truetype(ttf_bold, 44)
    f_reg_30 = ImageFont.truetype(ttf_regular, 30)
    f_bold_24 = ImageFont.truetype(ttf_bold, 24)
    f_reg_20 = ImageFont.truetype(ttf_regular, 20)
    f_reg_14 = ImageFont.truetype(ttf_regular, 14)
    f_bold_12 = ImageFont.truetype(ttf_bold, 12)

    y = 52
    draw.text((56, y), title, font=f_hero, fill=ink)
    y += 88
    draw.text((56, y), subtitle, font=f_reg_20, fill=muted)
    y += 38
    draw.line([(56, y), (W - 56, y)], fill=(140, 118, 86), width=2)
    y += 22

    # Full uppercase, lowercase, numerals & cartographic punctuation
    lines = [
        ("REGULAR 44px:", f_reg_44, "ABCDEFGHIJKLMNOPQRSTUVWXYZ"),
        ("", f_reg_44, "abcdefghijklmnopqrstuvwxyz"),
        ("", f_reg_44, "0123456789  .,:;!?  '\"’‘“”  -–— & / ()"),
        ("DIACRITICS:", f_reg_30, "ÁÀÂÄÉÈÊËÍÌÎÏÓÒÔÖÚÙÛÜÑÇ  áàâäéèêëíìîïóòôöúùûüñç  Ææ Œœ"),
        ("BOLD 44px:", f_bold_44, "Tro'fraderra · Northern Call · Patina Sea"),
        ("REG 30px:", f_reg_30, "The Jungle of Galerough · Leviathan's Expanse · Torn Stitch Ridges"),
        ("BOLD 24px:", f_bold_24, "Stannum  ·  Oscarbon  ·  Twirl'mire  ·  Gale's Landing  ·  Pewterlet  ·  Passerrim"),
        ("REG 20px:", f_reg_20, "1 Week Travel By Horse  |  5 Day Travel By Carpet  |  4 Day Travel By Boat  |  0 — 300"),
        ("SMALL 14px:", f_reg_14, "Barkhamstead · Blood Moon Village · Umbrathorn Forest · The Breathing Currents · Sabrefall Desert · Emberwake Island"),
        ("MICRO 12px:", f_bold_12, "Bridgewaters · Oakenfer · Rustcreek · Mulderlock · Tarsalden · Farhelm · Finshade · Creation Keys · Redalden Keys · Mooring Rings"),
        ("PANGRAM:", f_reg_30, "Sphinx of black quartz, judge my vow — Quick zephyrs blow, vexing daft Jim!"),
    ]

    for tag, font_obj, text in lines:
        if tag:
            draw.text((56, y + 6), tag, font=f_reg_14, fill=muted)
        draw.text((178, y), text, font=font_obj, fill=ink)
        bbox = draw.textbbox((0, 0), text, font=font_obj)
        lh = max(24, (bbox[3] - bbox[1]) + 22)
        y += lh + 10

    # Dark-sea legibility test strip at bottom (simulates golden ocean labels over slate sea!)
    sea_y0 = H - 185
    draw.rectangle([56, sea_y0, W - 56, H - 52], fill=(56, 72, 74), outline=(120, 102, 74), width=2)
    gold = (196, 170, 108)
    ivory = (238, 226, 198)
    draw.text((90, sea_y0 + 18), "Tragedy Ocean    ·    Somber Sea    ·    Leviathan's Expanse", font=f_bold_44, fill=gold)
    draw.text((90, sea_y0 + 78), "Tro'fraderra  —  The Breathing Currents  ·  Mooring Rings  ·  Northern Call", font=f_reg_30, fill=ivory)

    os.makedirs(os.path.dirname(out_png_path), exist_ok=True)
    img.save(out_png_path)
