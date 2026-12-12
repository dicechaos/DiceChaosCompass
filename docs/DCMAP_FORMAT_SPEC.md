# `.dcmap` Open Project File Format Specification (`v1.0.0`)

> **Specification License — CC0-1.0 (Public Domain):**  
> This specification and its companion schema [`docs/schemas/dcmap-v1.schema.json`](./schemas/dcmap-v1.schema.json) are dedicated to the public domain under **CC0-1.0**. Any cartography tool, campaign manager (including **DiceChaosConnections**), converter, or script may read, inspect, or generate `.dcmap` files freely.

---

## 1. Choosing `.dcmap` vs `.dcvtt`

- **Read/Write `.dcmap`** when you want **editable source geometry, asset IDs, World Atlas heightfields, DM notes, and `[[Wiki-Links]]` campaign metadata** (for authoring tools, importers/exporters, or campaign wiki tools).
- **Read `.dcvtt`** *(see [`DCVTT_FORMAT_SPEC.md`](./DCVTT_FORMAT_SPEC.md))* when you want a **ready-to-display multi-floor runtime package** with pre-rendered WebP/PNG floor plates and zero dependency on Compass's 6,198-asset vault.

---

## 2. File Structure & Supported Versions

A `.dcmap` file is a **UTF-8 JSON** document conforming to `DcMapDocument` (`src/types/map.ts`).

- `schemaVersion`: Currently `"1.0.0"`. Loaders should also normalize `"1.4.0"` legacy showcase saves by coercing missing `levels` / `lighting.presets` / `recolor` blocks to sensible defaults and normalizing `schemaVersion` to `"1.0.0"`.
- `mode`: `"battlemap" | "world"`

### Top-Level Fields
```jsonc
{
  "schemaVersion": "1.0.0",
  "id": "map-harvest-hollow-manor",
  "mode": "battlemap", // or "world"
  "meta": {
    "title": "Harvest_Hollow_Manor.dcmap",
    "author": "Dice Chaos Compass",
    "createdAt": "2026-11-26T07:26:27.158Z",
    "updatedAt": "2026-11-29T22:55:00.000Z"
  },
  "customFonts": [],      // Optional embedded Base64 .woff2/.ttf fonts
  "canvas": { ... },      // Grid dimensions, base terrain, PPI, targetProfile, grid overlay
  "levels": [ ... ],      // Floors (B3..5F, ROOF, SKY) or World Realms
  "activeLevelId": "lvl-1f",
  "layers": [ ... ],      // Ordered bottom-to-top layer tree across all levels
  "activeLayerId": "layer-objects",
  "lighting": { ... },    // Dynamic lighting toggle, ambient presets, shadowSoftness
  "world": { ... },       // Populated when mode === "world" (mirrors active Realm)
  "worldRealms": { ... }, // Optional Record<levelId, WorldMapData> for multi-realm World Atlases
  "hierarchy": { ... },   // Optional parent/child scale tree (World -> Region -> City -> Battlemap)
  "referenceOverlay": {}  // Optional editor-only tracing image (omit or ignore on VTT import)
}
```

---

## 3. Coordinate System & Units

- Every geometric point `{ "x": number, "y": number }` (`Point2D`) uses **grid-cell coordinates** with `(0, 0)` at the **top-left corner** of the map and `(canvas.widthCells, canvas.heightCells)` at the **bottom-right corner**.
- Pixel size at a given resolution is simply `cellCoord * pixelsPerCell` (or `cellCoord * canvas.ppi`).
- Angles (`rotationRad`, `directionRad`) are in **radians**, clockwise in screen space (`0` = East `+X`, `π/2` = South `+Y`). Properties suffixed `Deg` (`rotationDeg`, `sunAngleDeg`, `coneAngleDeg`) are in **degrees**.

---

## 4. `canvas`, `levels`, and `lighting`

### `canvas`
- `widthCells` (`number`), `heightCells` (`number`): Integer grid dimensions.
- `ppi` (`number`): Authoring/default export pixels-per-inch (e.g. `256` or `80.11`).
- `baseTerrainAssetId` (`string`): Seamless ground tile or world parchment asset ID (see Section 8).
- `baseTerrainTransparent` (`boolean`, optional): When `true`, renders `1F` background with transparent alpha (ships, airships, floating islands).
- `targetProfile` *(optional)*: `{ kind: "vtt" | "tv" | "print" | "custom", label?, cellScaleValue?, cellScaleUnit?: "ft" | "m" | "yd", tvDiagonalInches?, tvResWidth?, tvResHeight?, paperSize?, paperOrientation? }`.
- `grid`: `{ type: "square" | "hex_flat" | "hex_pointy" | "none", visible: boolean, colorHex: string, opacity: number }`.

### `levels[]` (`MapLevel`)
Each entry defines a **Floor** (Battlemap) or **Realm** (World Atlas):
- `id`: Unique string ID (e.g. `"lvl-b1"`, `"lvl-1f"`, `"lvl-2f"`, `"lvl-roof"`, `"lvl-world"`).
- `shortCode`: Short badge displayed in rails/filenames (`"B1"`, `"1F"`, `"2F"`, `"ROOF"`, `"SKY"`, `"MAP"`, `"UND"`).
- `name`: Human-readable floor/realm name.
- `kind`: `"underground" | "ground" | "upper" | "roof" | "sky"`.
- `elevationFt`: Vertical offset in feet (`-12`, `0`, `+12`, etc.).
- `visible`: Boolean layer visibility flag.
- `accentColorHex` *(optional)*: Hex pill accent color (used primarily for World Atlas Realms).

### `lighting`
- `enabled` (`boolean`), `activePresetId` (`string`), `ambientColorHex` (`string`), `ambientIntensity` (`0..1`), `shadowSoftness` (`0..1`).
- `presets[]`: `Array<{ id, name, ambientColorHex, ambientIntensity }>`.

---

## 5. `layers[]` & Battlemap Entity Schemas

`layers` is an ordered array of `MapLayer` objects. Layers are scoped to a floor/realm via `layer.levelId` referencing a `MapLevel.id`.

### All 17 `LayerKind` Values
- **Battlemap Kinds:** `"group"`, `"terrain"`, `"caves"`, `"water"`, `"walls"`, `"paths"`, `"roofs"`, `"objects"`, `"scatter_zone"`, `"lights"`, `"dm_notes"`.
- **World Atlas Kinds:** `"world_biomes"`, `"world_regions"`, `"world_rivers"`, `"world_trails"`, `"world_fog"`, `"world_labels"` (plus `"objects"` with optional `worldBand: "underlay" | "main" | "overhead"`, and `"dm_notes"`).

Common `MapLayer` fields:
- `id`, `name`, `kind`, `visible`, `locked`, `dmOnly`, `opacity` (`0..1`), `blendMode` (`"normal" | "multiply" | "screen" | "overlay" | "add" | "darken"`), `levelId`.

### Key Layer Payloads
1. **`terrainStrokes[]` (`TerrainStroke`):** Brush/polygon fills (`assetId`, `points[]`, `radiusCells`, `opacity`, `softness`, `shape?: "brush" | "polygon"`, `holes?`, `segmentCurves?`, `erase?`, `textureScale?`, `rotationDeg?`, `slopeShade?`, `recolor?`).
2. **`caveSystem` (`CaveDungeonSystem`):** Procedural cave/dungeon operations (`operations[]` with `brush`/`rect`/`polygon`/`erase_brush`/`erase_rect`, `seed`, `organicRoughness`; `entrances[]` openings along outer wall perimeter; `blocksLight`, `wallThicknessCells`).
3. **`waterRegions[]` (`WaterRegion`):** `kind` (`"water" | "swamp" | "ice" | "lava" | "chasm"`), `shape` (`"polygon" | "river"`), `points[]`, `segmentCurves?`, `cutouts?`, `deepColorHex`, `shallowColorHex?`, `rimColorHex`, `opacity`.
4. **`walls[]` (`WallSegment`):** `assetId`, `points[]`, `closed`, `curved` (Catmull-Rom when `segmentCurves` absent), `segmentCurves?`, `thicknessCells`, `blocksLight`, `recolor?`.
5. **`portals[]` (`PortalNode`):** `assetId`, `kind` (`"door" | "gate" | "window" | "hatch"`), `wallId?`, `x`, `y`, `rotationRad`, `widthCells`, `closed`, `locked`, `blocksLightWhenClosed`, `swingInvert?`, `hingeFlip?`.
6. **`paths[]` (`SplinePath`):** Roads/bridges/ledges (`assetId`, `points[]`, `widthCells`, `curved?`, `segmentCurves?`, `flipSide?`, `taperEnds`, `fadeEnds`, `opacity`, `blocksScatter`).
7. **`roofs[]` (`RoofStructure`):** `style` (`"gable" | "hip" | "shed" | "mansard" | "cone"`), `assetId`, `points[]`, `widthCells`, `curved?`, `segmentCurves?`, `sunAngleDeg`, `slopeShade`, `ridgeCapStyle`, `eaveTrim`, `dropShadow`, `opacity`, `recolor?`.
8. **`objects[]` (`ObjectStamp`):** `assetId`, `x`, `y`, `widthCells`, `heightCells`, `rotationRad`, `flipX`, `flipY`, `opacity`, `castsShadow`, `locked`, `recolor: RgbRecolor`, `zOrder`, `morph?: { mode: "bend" | "pull", dx, dy, axis? }`, `blendMode?: "normal" | "multiply" | "overlay"`.
9. **`scatterZones[]` (`ScatterZone`):** Procedural room/forest dressing (`polygon[]`, `assetIds[]`, `seed`, `layoutMode?`, `placements: ScatterPlacement[]`).
10. **`lights[]` (`LightNode`):** `x`, `y`, `radiusCells`, `intensity` (`0.1..2.0`), `colorHex`, `castShadows`, `coneAngleDeg`, `directionRad`, `flicker`.
11. **`dmNotes[]` (`DmNotePin`):** `x`, `y`, `pinNumber?`, `badge` (`"NOTE" | "TRAP" | "SECRET" | "HAZARD" | "AMBUSH" | "TREASURE" | "NPC" | "LORE"`), `title`, `body`, `readAloud?`, `aliases?`, `tags?`, `colorHex`, `revealedToPlayers?`, `linkedDocId?`.

---

## 6. Geometry Formulas (Per-Segment Curves & `ObjectMorph`)

### Per-Segment Circular-Arc `segmentCurves`
Across all 7 polyline engines (`WallSegment`, `SplinePath`, `RoofStructure`, `WaterRegion`, `TerrainStroke`, `WorldRiver`, `WorldTrail`, `WorldRegion`), an optional `segmentCurves?: Array<number | null>` array runs parallel to edges:
- Edge `i` connects `points[i]` (`a`) to `points[i + 1]` (or `points[(i + 1) % n]` when `closed === true`).
- `null` / `0` / `|s| < 0.04` = razor-straight segment.
- Non-zero signed `s` (`sagitta` in grid cells) bends along the **left unit normal** `n = (-dy / chord, dx / chord)`:
  ```text
  chord      = hypot(b.x - a.x, b.y - a.y)
  clampedS   = clamp(s, -1.15 * chord, +1.15 * chord)
  apex       = chordMid + n * clampedS
  radius     = (|clampedS|² + (chord / 2)²) / (2 * |clampedS|)
  center     = chordMid - n * sign(clampedS) * (radius - |clampedS|)
  ```
  Trace the minor/major circular arc from `atan2(a.y - center.y, a.x - center.x)` through `atan2(apex.y - center.y, apex.x - center.x)` to `b`.

### `RgbRecolor` Shader Modes
`recolor`: `{ enabled, mode?: "auto" | "dd_red" | "rgb_channels" | "tint" | "universal", tintHex, channelR, channelG, channelB, strength?, hueShift, saturation, brightness, contrast? }`.
- `"dd_red"` replaces strong red-dominant Dungeondraft/Wonderdraft channels with `tintHex` (or `channelR`) preserving shading luminance.
- `"rgb_channels"` maps R/G/B weights to `channelR`, `channelG`, `channelB`.
- `"tint"` / `"universal"` blends luminance-aware colorization weighted by `strength`.

---

## 7. World Atlas (`mode === "world"`) & Binary Fields

When `mode === "world"`, `doc.world` holds the active Realm's `WorldMapData` (and for Multi-Realm maps, `doc.worldRealms[levelId]` stores each Realm's `WorldMapData`, with `doc.world` always mirroring `doc.worldRealms[doc.activeLevelId]`).

- **`heightmapB64` (required):** Base64-encoded raw bytes (`Uint8Array`) of length `world.gridW * world.gridH` in **row-major order** (`index = row * gridW + col`).  
  - Value `>= world.seaLevel` (default `128`) = **Land** (higher = higher elevation).  
  - Value `< world.seaLevel` = **Ocean / Sea**.
- **`freshwaterB64` (optional):** Base64-encoded `Uint8Array(world.gridW * world.gridH)`. Value `> 127` = **Freshwater inland lake** (rendered with `theme.freshwaterColorHex`).
- **`biomeRasterB64` (optional):** Base64 Image Data URL (`data:image/webp;base64,...` or `data:image/png;base64,...`) containing an imported painted ground biome wash clipped strictly to land over `[0..widthCells] x [0..heightCells]` (or `biomeRasterBounds` if padded/cropped).
- **Vector World Collections:** `biomeStrokes[]`, `rivers[]`, `trails[]`, `regions[]`, `labels[]`, `subMapPins[]`, plus `overlays` (`compass`, `scaleBar`, `grid`, `frame`, `travelMode`, `legend`).
- **World Scoped Asset Layers:** World Asset `MapLayer` rows (`kind: "objects"`) use `worldBand?: "underlay" | "main" | "overhead"`, and `world_biomes` / `world_regions` / `world_rivers` / `world_trails` / `world_fog` / `world_labels` layers organize z-ordering alongside items linked by optional `layerId`.

---

## 8. Asset IDs & Third-Party Loader Guidance

Bundled offline CC0-1.0 asset IDs are relative paths under Compass's `public/assets/` vault:
- `terrain/<name>.png` · `berlin-cc0/...`
- `core-fantasy/<category>/<name>.png`
- `modular-cc0/<suite>/<category>/<name>.png`
- `world-atlas/<group>/<name>.png`

External importers creating `.dcmap` files from Wonderdraft/Dungeondraft or custom tools can store standard asset IDs and record the original path in `importedSourceRef` so Compass users can bulk-re-swap assets inside the studio.

### Minimal Valid Battlemap `.dcmap` Example
```json
{
  "schemaVersion": "1.0.0",
  "id": "map-minimal-tavern",
  "mode": "battlemap",
  "meta": {
    "title": "Minimal_Tavern.dcmap",
    "author": "Example Tool",
    "createdAt": "2026-11-29T00:00:00.000Z",
    "updatedAt": "2026-11-29T00:00:00.000Z"
  },
  "canvas": {
    "widthCells": 24,
    "heightCells": 16,
    "ppi": 256,
    "baseTerrainAssetId": "terrain/herringbone_parquet.png",
    "grid": { "type": "square", "visible": true, "colorHex": "#FFFFFF", "opacity": 0.25 }
  },
  "levels": [
    { "id": "lvl-1f", "shortCode": "1F", "name": "1F: Common Room", "kind": "ground", "elevationFt": 0, "visible": true }
  ],
  "activeLevelId": "lvl-1f",
  "layers": [
    { "id": "layer-walls", "name": "Walls", "kind": "walls", "visible": true, "locked": false, "dmOnly": false, "opacity": 1, "blendMode": "normal", "levelId": "lvl-1f", "walls": [], "portals": [] },
    { "id": "layer-objects", "name": "Objects", "kind": "objects", "visible": true, "locked": false, "dmOnly": false, "opacity": 1, "blendMode": "normal", "levelId": "lvl-1f", "objects": [] },
    { "id": "layer-dm-notes", "name": "DM Notes", "kind": "dm_notes", "visible": true, "locked": false, "dmOnly": true, "opacity": 1, "blendMode": "normal", "levelId": "lvl-1f", "dmNotes": [] }
  ],
  "activeLayerId": "layer-objects",
  "lighting": {
    "enabled": false,
    "activePresetId": "daylight",
    "ambientColorHex": "#DCE8F7",
    "ambientIntensity": 0.9,
    "shadowSoftness": 0.5,
    "presets": [
      { "id": "daylight", "name": "Overcast Daylight", "ambientColorHex": "#DCE8F7", "ambientIntensity": 0.9 }
    ]
  }
}
```
