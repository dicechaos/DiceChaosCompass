<p align="center">
  <img src="public/icon.svg" width="96" height="96" alt="Dice Chaos Compass D20 Cartographer's Rose Emblem" />
</p>

<h1 align="center">Dice Chaos Compass</h1>

<p align="center">
  <strong>Free, Open-Source Offline TTRPG Battlemap &amp; World Atlas Cartography Studio with True 1-Inch Tabletop TV Export</strong>
</p>

<p align="center">
  <a href="https://github.com/dicechaos/DiceChaosCompass/releases"><img src="https://img.shields.io/github/v/release/dicechaos/DiceChaosCompass?include_prereleases&style=flat-square&label=download" alt="Latest Release" /></a>
  <a href="https://github.com/dicechaos/DiceChaosCompass/actions"><img src="https://img.shields.io/github/actions/workflow/status/dicechaos/DiceChaosCompass/release.yml?branch=main&style=flat-square&label=build" alt="Build Status" /></a>
  <a href="https://dicechaos.com"><img src="https://img.shields.io/badge/website-dicechaos.com-4f46e5?style=flat-square" alt="dicechaos.com" /></a>
  <a href="https://github.com/dicechaos/DiceChaosDisplay"><img src="https://img.shields.io/badge/companion%20app-Dice%20Chaos%20Display-10b981?style=flat-square" alt="Dice Chaos Display" /></a>
  <a href="https://github.com/dicechaos/DiceChaosConnections"><img src="https://img.shields.io/badge/companion%20app-Dice%20Chaos%20Connections-0ea5e9?style=flat-square" alt="Dice Chaos Connections" /></a>
  <a href="https://github.com/dicechaos/DiceChaosMasters"><img src="https://img.shields.io/badge/companion%20app-Dice%20Chaos%20Masters-8b5cf6?style=flat-square" alt="Dice Chaos Masters" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/github/license/dicechaos/DiceChaosCompass?style=flat-square" alt="GPL-3.0 License" /></a>
</p>

---

**Dice Chaos Compass** is a free, open-source (**GPL-3.0**), offline-first TTRPG cartography studio built by **[Dice Chaos](https://dicechaos.com)** for Dungeon Masters, Game Masters, worldbuilders, and in-person tabletop groups rolling real handcrafted polyhedral dice. Paint multi-story tactical battlemaps with real-time 2D raycast lighting, architectural curved-section walls, smart room fill & terrain replacement, subterranean basements & caverns, and **6,198 bundled clean-room CC0 assets**—or switch seamlessly into **World Atlas Studio** for 60 FPS hand-inked parchment continents, coastlines, nested regional sub-maps, raster-to-vector map importing, and `[[Wiki-Links]]` campaign integration—then export at **exact 1.00-inch physical miniature scale** straight into **[Dice Chaos Display](https://github.com/dicechaos/DiceChaosDisplay)** or Universal VTT (`.dd2vtt`), with zero accounts and zero subscriptions.

> **Part of the Dice Chaos Tabletop Suite:** Built side-by-side with **[Dice Chaos Display](https://github.com/dicechaos/DiceChaosDisplay)** (4K/8K tabletop TV battlemap display with feathered Fog of War & true 1-inch physical miniature calibration), **[Dice Chaos Connections](https://github.com/dicechaos/DiceChaosConnections)** (offline TTRPG campaign mind-map, conspiracy board & zero-spoiler 2nd-screen lore display), and **[Dice Chaos Masters](https://github.com/dicechaos/DiceChaosMasters)** (free offline parametric 3D polyhedral dice master, matched insert blank & MSLA resin support CAD studio). Forge custom dice masters in *Masters*, organize your NPCs and factions in *Connections*, craft multi-story battlemaps & world atlases in *Compass*, and run them under physical miniatures on your table TV in *Display*—or equip your party at **[dicechaos.com](https://dicechaos.com)**. Found a bug or have a feature request? [Open an issue on GitHub](https://github.com/dicechaos/DiceChaosCompass/issues).

---

## Download & Install

Grab the latest **Public Beta (`v1.0.0-beta.2`)** installers or portable packages from **[GitHub Releases](https://github.com/dicechaos/DiceChaosCompass/releases)**:

- **Windows (x64):**
  - `dice-chaos-compass-1.0.0-beta.2-setup.exe` *(NSIS installer with Start Menu & Desktop shortcuts — Recommended)*
  - `dice-chaos-compass-1.0.0-beta.2-win-x64-portable.zip` *(Self-contained portable zip — extract anywhere and run `dice-chaos-compass.exe`)*
- **macOS (Apple Silicon & Intel):**
  - `dice-chaos-compass-1.0.0-beta.2-arm64.dmg` *(Apple Silicon disk image installer)*
  - `dice-chaos-compass-1.0.0-beta.2-x64.dmg` *(Intel disk image installer)*
- **Linux (x64):**
  - `dice-chaos-compass-1.0.0-beta.2.AppImage` *(Portable AppImage)*
  - `dice-chaos-compass_1.0.0-beta.2_amd64.deb` *(Debian / Ubuntu `.deb` package)*

> **Windows SmartScreen / macOS Gatekeeper Note:** Because Public Beta builds are not yet signed with commercial code-signing certificates:
> - **Windows:** If *"Windows protected your PC"* appears on first launch, click **More info** -> **Run anyway**.
> - **macOS:** Right-click (or Control-click) the app -> **Open** on first launch.

---

## Key Features

### Dual-Mode Cartography Studio (Battlemap + 60 FPS World Atlas Studio)
- **6-Mode Architectural Wall Studio (`L`), Polyline Split & Unified Per-Segment Curves (`C`):** Build freehand walls, box rooms, circular towers, true circular arcs, corridors, or split/breach existing walls with automatic miter joinery. Curve or straighten **any individual section** (`Shift + Drag` or double-click `+` midpoint handles) across all 7 polyline engines: Walls, Lines/Paths, Roofs, Water rivers/lakes, World Rivers, World Trails, and Political Realms.
- **6-Mode Terrain & Smart Fill Studio (`B` / `K` / `Shift+K`):** Paint feathered terrain brushes, run sub-grid precision **Smart Fill** around straight and curved walls/caves/water, **Replace Existing Terrain** across a patch, layer, floor, or whole map, draw Rectangles & Curved Polygons, or carve non-destructive **Layer-Scoped Terrain Eraser** cutouts—plus `Alt+Click` terrain eyedropper, live tile scaling, and auto-refitting room fills when bending curved walls.
- **Multi-Story Floor, Realm Hierarchy & Layer Architecture:** Photoshop-style drag-reorderable Layer Tree (`Alt+↑/↓`, `Alt+Click` solo eye, `F2` inline rename, stackable multi-Labels layers) across multi-story floor stacks (`B3`–`5F` + `ROOF` + skyship decks), onion-skin floor blueprints (`Shift+G`), solo floor view (`Shift+I`), **6-Pass Architectural Smart Scatter**, **Group Transforms**, **Object Morph**, **New Map & Canvas Resize Studios**, and **Tactical AoE Spell Templates**.
- **60 FPS World Atlas Studio & Nested Sub-Map Hierarchy:** Real-time incremental Chamfer SDF landmass sculpting (`Raise / Lower / Smooth / Lake Carve` with zero-seam dirty-rect updates & `Escape` rollback), spatially culled curved rivers, painted biomes, trade trails, political regions, **World Crop Studio** (non-destructively spin regional crops into linked Region, City, or Battlemap child maps in the per-realm hierarchy rail), **Raster-to-Vector World Atlas Importer** (1-Click Magic Island Fill, 2-Click Livewire Coast, Magic River Wand) & Reference Trace Overlays, **21 bundled SIL OFL `.woff2` cartography font families** (led by bespoke Originals *Compass Quill*, *Vellum Chancery*, and *Wayfarer Nib* plus custom font embedding), 9+ customizable Atlas Themes, and a **14-Culture × 8-Place Name Generator**.

### 6,198 Bundled Clean-Room CC0 Assets + Hybrid Asset Vault
- **4 Built-In CC0 Libraries Out of the Box:** Ships 100% offline with **6,198 original CC0-1.0 assets** spanning *Modular World & Studio Harmony* (`3,266` props, walls, portals, paths, stairs, terrains, lighting fixtures, grime overlays, and TTRPG encounter suites from Underdark, Astral/Spelljammer, Siege, Volcanic, Swamp, Dwarven, Dragon Lair, Gothic, Arctic/Nordic, Pirate/Jungle, Eastern, Feywild, Tavern, Desert Tomb, Clockwork/Alchemy, and Tactical AoE FX), *World Atlas Cartography* (`2,639` hand-inked watercolor symbols in automatic Full Color, Wonderdraft `sample_color` Paintable, and Engraved Sepia Ink styles + seamless paper/ocean textures), *Core Fantasy Essentials* (`170`), and *Berlin Magi-Punk Starter* (`123`).
- **2-Axis Taxonomy Asset Vault & 54 Premade Prefab Templates:** Instant fuzzy search (`/`), Battlemap Scene Themes & World Biomes facets, species-locked Multi-Variant Paint-In brushes, Tool-to-Vault auto-sync, Quick-Look popovers, batch curation, dominant-color filtering, Favorites & Recently Used, live `dd_red` RGB recoloring with custom saved swatches, and **54 built-in multi-object Prefab Templates** with live composite previews (plus save your own custom room/prop prefabs!).
- **Unified Open & Import Studio Hub (Read-Only Local Library Mounting):** Drag-and-drop or browse `.dcmap`, `.wonderdraft_map`, `.dungeondraft_map`, raw PNG/JPG maps (Vectorize vs. Reference Overlay), loose folders, `.dcpack`/`.zip` bundles, `.dungeondraft_pack`, or Wonderdraft symbol folders locally—plus one-click local **Autosave Session Recovery**.

### Multi-Story Architecture, Caves, Water, Real-Time Lighting & `[[Wiki-Links]]`
- **4-Mode Roof Studio (`O`):** Draw hip/gable ridge paths, box roofs, circular turrets, or 1-click Auto-Room roofs with directional sun shading, per-segment curved eaves, and detachable `ROOF` layers.
- **5-Mode Cave & Dungeon Builder (`H`):** Carve organic caverns, rectangular dungeon chambers, polygons, and carved cave entrances with automated rocky walls, shadow rims, and multi-level subterranean basements (`B1`–`B3`).
- **4-Mode Water & Shoreline Engine (`W`):** Paint lakes, rivers, and chasms with smooth shoreline transitions, ripples, curved channels, piers, and bridges.
- **Dynamic 2D Raycast Lighting (`G`), Auto-Lighting & `[[Wiki-Links]]` Data Spine (`N`):** Real-time soft shadows clipped cleanly by closed doors and walls, smart prop Auto-Lighting classification (fire, lamp, magic), ambient time-of-day presets, flickering flames, spotlights, **DM-Only Secret Note Pins** stripped from Player exports, and app-wide **`[[Wiki-Links]]`** with Campaign Dossier Popovers compatible with **[Dice Chaos Connections](https://github.com/dicechaos/DiceChaosConnections)**.

### 4K / 8K / 16K Export Studio & `DiceChaosDisplay` Companion Pipeline
- **True 1-Inch Physical Miniature TV Calibration:** Built-in presets (`43"`, `50"`, `55"`, `65"` 4K/8K UHD — e.g. `48×27` grid on a 55" 4K TV at exact `80.11 PPI`) so exported maps drop straight into **[Dice Chaos Display](https://github.com/dicechaos/DiceChaosDisplay)** at `1.00 inch = 1 grid square` underneath physical miniatures.
- **Ghost Blueprint Exports, Universal VTT & Print-Ready Tiled PDF:** Export **Ghost Reference Floor / Realm** overlays (`20%`/`45%`/`75%` intensity & tints) with live **Player vs. DM/VTT split comparison previews**, **`.dd2vtt` / `.uvtt`** (walls, doors, windows, and lights embedded for Foundry VTT, Roll20, Owlbear Rodeo, and *Dice Chaos Display*), **1-Inch Print-Ready Tiled PDF** with cut marks and tile labels (`A1`, `B1`), or **Ultra-Res PNG / WebP / JPEG** up to 16K via tiled stitching.
- **Batch Multi-Floor / Multi-Realm & Spoiler-Free Exports:** Export Active Floor/Realm, **All Floors · Separate** (transparent upper/roof/airship PNGs for pixel-perfect re-stacking), or **All Floors · Stacked**, with automated Player vs. DM, Day/Night, and organized Folder or `.ZIP` packaging.

### 11 Built-In Interactive Showcases & Local-First Reliability
- Explore **11 ready-to-play showcases** straight from the `+` tab menu: **Bramblebrook Mill & Homestead** (`3F`), **Heartwood Glade of the Elder Dryad** (`3F`), **Sunspire Oasis Bazaar & Sunken Djinn Vault** (`B1/1F/2F`), **Sovereign's Ley College Courtyard** (`3F`), **Harvest-Hollow Manor** (`4F`), **Cathedral of the Sovereign** (`B3`–`5F` + `ROOF`), **Berlin Magi-Punk Funicular**, **Hidden Cove & Stolen Sloop**, **Lake Shore Sky-Yacht**, **Tro'fraderra World Atlas** (restored with Reference Wipe), and **The Shattered Reach**.
- Crash-safe local **`.dcmap`** project files with 60-step per-tab Undo/Redo (`Ctrl+Z` / `Ctrl+Y`), embedded custom fonts, and smart debounced Auto-Save (`Ctrl+S`).

---

## Quick Shortcuts

| Shortcut / Gesture | Action |
| :--- | :--- |
| **`V` · `B` / `K` / `Shift+K`** | Select & Transform · Terrain Brush (`1`–`6`) · Smart Fill · Replace Existing Terrain |
| **`H` · `W` · `O`** | Cave & Dungeon Builder (`1`–`5`) · Water & Chasm (`1`–`4`) · Roof Studio (`1`–`4`) |
| **`L` · `D` · `P` · `C`** | Smart Wall (`1`–`6`) · Door/Window Portal · Spline Path · Toggle Straight ↔ Curved Section |
| **`Shift + Drag` / Dbl-Click `+`** | Bend or straighten any individual section across Walls, Lines, Roofs, Water & World |
| **`S` · `Z` · `G` · `N` · `M`** | Object Stamp · Smart Scatter · 2D Raycast Light · DM Note · Tactical Ruler & AoE |
| **`Q` / `E` or `Shift + Wheel`** | Rotate stamp preview, selected prop, roof sun angle, or spotlight |
| **`[` / `]` or `Alt + Wheel`** | Scale stamp, brush radius, wall thickness, portal width, or light radius |
| **`X` / `Y` · `U`** | Flip Horizontal / Vertical (or Door Swing / Hinge) · Stamp Above / Below |
| **`PageUp` / `PageDown`** | Step Up / Down building floors, roofs, and subterranean basements |
| **`Shift + G` / `Shift + I`** | Toggle Onion-Skin Blueprint / Solo Active Floor vs Stacked Floors |
| **`Alt + ↑/↓` · `Alt + Eye` · `F2`** | Cycle Active Layer · Solo Layer · Inline Rename Layer |
| **`Shift + S` (or Hold `Alt`)** | Toggle Grid Snapping ON / OFF (`Alt` temporarily snaps free; `Alt+Click` picks terrain) |
| **`/` · `F` · `Space + Drag`** | Focus Asset Vault search · Fit map to screen · Pan viewport |
| **`Ctrl + N` / `Ctrl + O`** | New Map Studio · Open & Import Studio Hub |
| **`Ctrl + S` / `Ctrl + Shift + S`** | Save `.dcmap` (with Auto-Save) / Save As… |
| **`Ctrl + Z` / `Ctrl + Y`** | Undo / Redo (60 steps per tab) |
| **`Ctrl + E` / `Ctrl + ,` / `?`** | Open Export Studio / Preferences / Shortcuts & Dice Chaos Suite guide |

---

## Development & Building From Source

Requires **Node.js 20+** and **npm** (plus **Rust stable** for native Tauri v2 desktop builds).

```bash
# Install dependencies
npm install

# Start Vite frontend dev server (browser preview + full CC0 Vault)
npm run dev

# Start native Tauri v2 desktop studio (Rust + WebView)
npm run tauri dev

# Run TypeScript typecheck + Vitest test suite
npm run check

# Run Rust backend unit tests
cargo test --manifest-path src-tauri/Cargo.toml

# Build production web bundle & launch standalone local desktop window
npm run app:local

# Build native Tauri v2 desktop installers
npm run tauri build
```

---

## Links, Feedback & License

- **Handmade Dice & Tabletop Gear:** [dicechaos.com](https://dicechaos.com)
- **Companion 4K/8K TV Battlemap Studio:** [Dice Chaos Display](https://github.com/dicechaos/DiceChaosDisplay)
- **Companion Campaign & Conspiracy Studio:** [Dice Chaos Connections](https://github.com/dicechaos/DiceChaosConnections)
- **Companion 3D Dice Master CAD Studio:** [Dice Chaos Masters](https://github.com/dicechaos/DiceChaosMasters)
- **Bug Reports & Feature Requests:** [GitHub Issues](https://github.com/dicechaos/DiceChaosCompass/issues)
- **License:** Source code is licensed under **GNU General Public License v3.0 (GPL-3.0)** — see [LICENSE](./LICENSE). Bundled studio assets under `public/assets/*-cc0/` are dedicated **CC0-1.0**, and bundled cartography fonts under `public/fonts/` are **SIL OFL 1.1**. Maps, renders, and exports you create with Dice Chaos Compass belong **100% to you** for personal or commercial publication.
