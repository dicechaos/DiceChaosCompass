# `.dcvtt` Open Multi-Floor VTT Bundle Specification (`v1.0.0`)

> **Specification License — CC0-1.0 (Public Domain):**  
> To maximize tabletop interoperability, this specification and its companion schema [`docs/schemas/dcvtt-manifest-v1.schema.json`](./schemas/dcvtt-manifest-v1.schema.json) are dedicated to the public domain under **CC0-1.0**. Any VTT, tabletop display, campaign manager, or script (open-source or commercial) may freely implement `.dcvtt` readers and writers without licensing obligations.

---

## 1. Purpose & Comparison

The **Dice Chaos Multi-Floor VTT Bundle (`.dcvtt`)** is a single-file, zero-asset-dependency runtime distribution package for multi-story Battlemaps and multi-realm World Atlases exported by **Dice Chaos Compass**.

Unlike legacy `.dd2vtt` (`0.3`) files — which are limited to **1 floor per file**, embed bloated **base64 PNGs** (+33% text overhead), carry **no elevation hierarchy**, and omit **DM Notes** — `.dcvtt` packages every floor/realm, binary **WebP/PNG** plates, per-floor VTT geometry, ambient lighting presets, 1-inch TV calibration, and structured DM encounter notes inside one compact standard ZIP archive (**~80–88% smaller**).

| Feature | `.dcmap` | `.dd2vtt` (Legacy UVTT `0.3`) | `.dcvtt` (`1.0.0`) |
| :--- | :--- | :--- | :--- |
| **Role** | Editable Authoring Project | Legacy 1-Floor VTT Exchange | **Compiled Runtime & Multi-Floor VTT Pack** |
| **Floors / Realms** | All floors in 1 file | **1 floor per file** | **All floors / realms in 1 file** |
| **Container** | Pretty JSON | JSON + base64 PNG string | **Standard PKWARE ZIP** (DEFLATE JSON + binary WebP/PNG) |
| **Image Encoding** | Requires Compass Asset Vault | Base64 PNG only | **Binary WebP (`0.90` w/ alpha) or PNG** (no vault needed) |
| **VTT Walls, Doors & Lights** | Editable vectors + procedural caves | Single flat array | **Strictly per-floor isolated** (`walls`, `portals`, `lights`) |
| **DM Notes & Read-Alouds** | Full editor pins | None | **Full per-floor DM Notes (`pinNumber`, `readAloud`, `[[Wiki-Links]]`)** |
| **1-Inch TV Calibration** | Target profile | Only `pixels_per_grid` | **Full `tvCalibration` + `cellScaleValue`/`Unit` + `grid`** |

---

## 2. ZIP Container Layout

A `.dcvtt` file **is a standard PKWARE ZIP archive** (UTF-8 filenames, IEEE CRC-32):

```text
My_Multi_Story_Dungeon.dcvtt   (Standard ZIP)
├── manifest.json              (DEFLATE method 8 — UTF-8 JSON, placed first in archive)
├── thumb.webp                 (STORE method 0 — <=512px instant gallery thumbnail; .png if imageFormat="png")
├── floors/
│   ├── 01_B1_-12ft.webp       (STORE method 0 — opaque underground floor)
│   ├── 02_1F_+0ft.webp        (STORE method 0 — opaque ground floor)
│   ├── 02_1F_+0ft_daylight.webp  (optional — alternate daylight lighting pass)
│   ├── 02_1F_+0ft_dm.webp        (optional — pre-baked DM reference plate)
│   ├── 03_2F_+12ft.webp       (STORE method 0 — RGBA WebP with alpha transparency when plateMode="separate")
│   └── 04_ROOF_+24ft.webp     (STORE method 0 — RGBA WebP roof overlay)
└── source/
    └── My_Multi_Story_Dungeon.dcmap   (optional DEFLATE — embedded editable source project)
```

### Implementer Rules for Unpacking
1. Read `manifest.json` from the ZIP root (UTF-8). Verify `manifest.format === "dcvtt"` and inspect `manifest.schemaVersion` (SemVer `"1.0.0"` — tolerate additive unknown properties for forward compatibility).
2. Always resolve `manifest.thumbnail` and every `level.images.*` path relative to the ZIP root using forward slashes (`/`), stripping any accidental leading `/`.
3. Never attempt to `decode` binary WebP/PNG plates as UTF-8 text; decode directly from `Uint8Array` / `Blob`.

---

## 3. Coordinate System & Scale Math

All spatial coordinates (`walls`, `portals`, `lights`, `dmNotes`, `world.subMapPins`, `world.labels`) use **grid-cell units** matching `.dd2vtt` conventions:

- Origin `(0, 0)` is the **top-left corner** of the map plate.
- `+X` points **East (right)** across `0 .. canvas.widthCells`.
- `+Y` points **South (down)** across `0 .. canvas.heightCells`.
- **Pixel Conversion:**
  ```ts
  const scaleX = plateImage.width / manifest.canvas.widthCells;   // equals pixelsPerCell
  const scaleY = plateImage.height / manifest.canvas.heightCells;
  const pixelX = cellX * scaleX;
  const pixelY = cellY * scaleY;
  ```
- **Light / Physical Distance Conversion:**  
  `1.0 grid cell = canvas.cellScaleValue` in `canvas.cellScaleUnit` (typically `5 ft`). So a light with `range: 6` casts `6 * 5 = 30 ft` of illumination.
- **Rotation Convention:** `rotationRad` and `directionRad` are in **radians**, clockwise in screen space (`0` = East `+X`, `π/2` = South `+Y`, `π` = West `-X`, `-π/2` = North `-Y`). `coneAngleDeg` `360` indicates an omnidirectional point light; `< 360` indicates a directional spotlight centered on `directionRad`.

---

## 4. `manifest.json` Schema Reference (`v1.0.0`)

Machine-readable schema: [`docs/schemas/dcvtt-manifest-v1.schema.json`](./schemas/dcvtt-manifest-v1.schema.json).

### Top-Level Fields
- `format` (`"dcvtt"`, required): Magic format identifier.
- `schemaVersion` (`"1.0.0"`, required): SemVer specification version.
- `generator` (`{ app, version, exportedAt }`, required): Exporter provenance and ISO-8601 UTC timestamp.
- `id` (`string`, required): Stable map identifier from `.dcmap`.
- `mode` (`"battlemap" | "world"`, required): Rendering/gameplay mode.
- `title` (`string`, required): Display title (stripped of `.dcmap` suffix).
- `author` (`string`, required): Map author string.
- `thumbnail` (`string`, required): ZIP-relative path to `<=512px` opaque preview image (`thumb.webp` or `thumb.png`).
- `plateMode` (`"separate" | "stacked"`, required):
  - `"separate"`: `underground` and `ground` floors have opaque backgrounds; `upper`, `roof`, and `sky` floors carry **transparent alpha backgrounds** so runtimes can composite upper stories dynamically over lower floors.
  - `"stacked"`: Every floor plate is pre-composited with visible lower floors baked beneath it.
- `imageFormat` (`"webp" | "png"`, required): Default binary raster format used for floor plates.
- `sourceDcmap` (`string`, optional): ZIP-relative path to embedded editable `.dcmap` source if included.
- `canvas` (required):
  - `widthCells`, `heightCells` (`number`): Map grid dimensions.
  - `pixelWidth`, `pixelHeight` (`number`): Exported plate dimensions in pixels.
  - `pixelsPerCell` (`number`): Exact pixels per grid square (`pixelWidth / widthCells`).
  - `cellScaleValue` (`number`): Physical tabletop scale per cell (default `5`).
  - `cellScaleUnit` (`"ft" | "m" | "yd"`): Cell measurement unit (default `"ft"`).
  - `grid`: `{ baked: boolean, type: "square" | "hex_flat" | "hex_pointy" | "lat_lon" | "none", colorHex: string, opacity: number }`.  
    *Runtime Hint:* When `grid.baked === false`, DiceChaosDisplay / VTTs can draw a live interactive overlay grid using `grid.type`, `grid.colorHex`, and `grid.opacity`.
  - `tvCalibration` *(optional)*: `{ diagonalInches, resolutionWidth, resolutionHeight, exactPpi }` for automatic `1.00 inch = 1 grid cell` tabletop TV scaling.
- `lighting` (required): `{ enabled, activePresetId, ambientColorHex, ambientIntensity, shadowSoftness, presets: Array<{ id, name, ambientColorHex, ambientIntensity }> }`.
- `activeLevelId` (`string`, required): ID of the map's active starting floor/realm.
- `levels` (`DcvttLevelEntry[]`, required): Ordered **bottom-up** (`order: 0` = lowest underground/ground floor or first realm).
- `world` (`DcvttWorldMeta`, optional): Present when `mode === "world"`.

### `levels[]` Entry (`DcvttLevelEntry`)
- `id`, `shortCode` (e.g. `"B1"`, `"1F"`, `"2F"`, `"ROOF"`, `"MAP"`), `name`, `kind` (`"underground" | "ground" | "upper" | "roof" | "sky"`), `order` (`0..N-1`), `accentColorHex` (optional).
- `elevationFt` (`number`) & `elevationTopFt` (`number`): Closed vertical slice `[elevationFt, elevationTopFt)` computed bottom-up (`top` = next higher floor's `elevationFt`, or `elevationFt + 12` on the topmost floor).
- `isTransparent` (`boolean`): `true` when `plateMode === "separate"` and the plate has an alpha channel background.
- `defaultVisible` (`boolean`): Initial visibility suggestion (`true` on `activeLevelId` or `ground`).
- `images`:
  - `player` (`string`, required): Clean spoiler-free raster plate path.
  - `daylight` (`string`, optional): Alternate daylight-lit plate path.
  - `dmReference` (`string`, optional): Pre-baked DM view plate path.
  - `ghost` (`string`, optional): Reserved optional ghost plate path.
- `vtt` *(optional, omitted when disabled or `mode === "world"`)*:
  - **Strict Isolation Guarantee:** Contains geometry belonging **exclusively** to this `level.id` (from visible, non-`dmOnly` layers). Lower-floor walls/doors/lights are **never** duplicated onto upper floors.
  - `walls[]`: `{ a: { x, y }, b: { x, y }, blocksLight: boolean, blocksMove: boolean, source: "wall" | "cave" }` — pre-carved around doors/windows/gates/hatches!
  - `portals[]`: `{ id, kind: "door" | "gate" | "window" | "hatch", position: { x, y }, bounds: [{ x, y }, { x, y }], rotationRad, widthCells, closed, locked, blocksLightWhenClosed, swingInvert?, hingeFlip? }`.
  - `lights[]`: `{ id, name, position: { x, y }, range, intensity, colorHex, castShadows, coneAngleDeg, directionRad, flicker }`.
- `dmNotes` *(optional)*:
  - `{ id, pinNumber, floorNumber, x, y, badge, title, body, readAloud?, aliases?, tags?, colorHex, revealedToPlayers, linkedDocId? }[]`
  - `pinNumber` is Compass's global deterministic encounter number (`#1..#N`).
  - `revealedToPlayers === false` MUST **never** be drawn on the Player TV display; render DM Notes exclusively on the DM Controller / DM Overlay unless `revealedToPlayers === true`.

### `world` Object (when `mode === "world"`)
- `themeId`: Atlas theme identifier.
- `scaleBar?`: `{ unit: "miles" | "km" | "leagues", milesPerCell: number }`.
- `travelMode?`, `travelCustomMilesPerDay?`: Overland travel speed settings.
- `subMapPins[]`: `{ id, label, x, y, targetKind, targetDocId?, linkedDocTitle?, colorHex, levelId?, notes?, aliases? }` — allows clicking a city/dungeon pin to navigate to linked bundles or dossiers.
- `labels[]`: `{ id, text, x, y, category, dmOnly, levelId? }` — enables map search & location jumping.

---

## 5. Multi-Floor Compositing & Elevation Rules

### DiceChaosDisplay Stack Semantics
When switching active floor to `target` in `"separate"` plate mode:
- **Underground (`kind === "underground"`):** Render **only** `target`'s plate (`floors/01_B1_-12ft.webp`), plus `target.vtt` & `target.dmNotes`. (Basements do not show ground outdoors beneath them.)
- **Ground (`kind === "ground"`):** Render all visible `ground` plates bottom-up + `ground` VTT/notes.
- **Upper (`kind === "upper"`):** Composite `ground` + all `upper` plates with `elevationFt <= target.elevationFt` bottom-up! Use `target.vtt` for active lighting/walls/doors (or allow GM toggle for lower-floor stairwells/atrium sightlines).
- **Roof (`kind === "roof"`):** Composite `ground` + `roof` (and any `upper` floors below if viewing exterior!).
- **Sky (`kind === "sky"`):** Composite `ground` + `roof` + visible lower `sky` deck + `target`.

### Foundry VTT (`Levels` + `Wall Height` + `Better Roofs`) Mapping
To import a `.dcvtt` into **1 single Foundry VTT Scene**:
1. Create 1 Scene sized `(widthCells * pixelsPerCell) x (heightCells * pixelsPerCell)` with `grid.size = pixelsPerCell`.
2. For each `level` in `manifest.levels`:
   - Place `level.images.player` as a Background/Overhead `Tile` covering `(0, 0, pixelWidth, pixelHeight)` with `flags["levels"] = { rangeTop: level.elevationTopFt, rangeBottom: level.elevationFt }`.
   - Import `level.vtt.walls` as Foundry `Wall` documents with `flags["wall-height"] = { bottom: level.elevationFt, top: level.elevationTopFt }`.
   - Import `level.vtt.portals` as Foundry `Wall` doors (`door: 1` for door/gate/hatch, `sense: 0` / window flags for `"window"`, `ds: closed ? 0 : 1` or `2` if `locked`) with the same `wall-height` range.
   - Import `level.vtt.lights` as `AmbientLight` documents with `flags["levels"] = { rangeBottom: level.elevationFt, rangeTop: level.elevationTopFt }`.
   - Import `level.dmNotes` as Foundry `JournalEntry` + `Note` map pins (with boxed `readAloud` at top of journal page!).

---

## 6. Reference Reader Snippets

### TypeScript / Browser (`fflate`)
```ts
import { unzipSync, strFromU8 } from "fflate";
import type { DcvttManifestV1 } from "./dcvttTypes";

export async function loadDcvttArchive(file: File | ArrayBuffer) {
  const bytes = file instanceof ArrayBuffer ? new Uint8Array(file) : new Uint8Array(await file.arrayBuffer());
  const entries = unzipSync(bytes);
  const manifestRaw = entries["manifest.json"];
  if (!manifestRaw) throw new Error("Invalid .dcvtt: missing manifest.json");

  const manifest = JSON.parse(strFromU8(manifestRaw)) as DcvttManifestV1;
  if (manifest.format !== "dcvtt") throw new Error(`Unsupported format: ${manifest.format}`);

  const readImageUrl = (relPath: string, format = manifest.imageFormat) => {
    const clean = relPath.replace(/^\/+/, "");
    const data = entries[clean];
    if (!data) return null;
    const copy = new Uint8Array(data.byteLength);
    copy.set(data);
    return URL.createObjectURL(new Blob([copy], { type: `image/${format}` }));
  };

  return {
    manifest,
    thumbUrl: readImageUrl(manifest.thumbnail),
    floors: manifest.levels.map((lv) => ({
      level: lv,
      playerUrl: readImageUrl(lv.images.player),
      daylightUrl: lv.images.daylight ? readImageUrl(lv.images.daylight) : null,
      dmReferenceUrl: lv.images.dmReference ? readImageUrl(lv.images.dmReference) : null,
    })),
  };
}
```

### Python (`zipfile`)
```python
import json, zipfile

def read_dcvtt(path: str):
    with zipfile.ZipFile(path, "r") as zf:
        manifest = json.loads(zf.read("manifest.json").decode("utf-8"))
        assert manifest["format"] == "dcvtt"
        thumb_bytes = zf.read(manifest["thumbnail"])
        floor_plates = {
            lv["shortCode"]: zf.read(lv["images"]["player"])
            for lv in manifest["levels"]
        }
        return manifest, thumb_bytes, floor_plates
```
