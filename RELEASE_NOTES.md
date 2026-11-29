## Dice Chaos Compass — Public Beta (`v1.0.0-beta.2`)

Welcome to **Public Beta 2 (`v1.0.0-beta.2`)** of **Dice Chaos Compass** by **[Dice Chaos](https://dicechaos.com)**!

**Dice Chaos Compass** is a free, open-source (**GPL-3.0**), offline-first high-resolution TTRPG Battlemap & World Atlas cartography studio built to pair seamlessly alongside **[Dice Chaos Display](https://github.com/dicechaos/DiceChaosDisplay)**, **[Dice Chaos Connections](https://github.com/dicechaos/DiceChaosConnections)**, and **[Dice Chaos Masters](https://github.com/dicechaos/DiceChaosMasters)** in the **Dice Chaos Tabletop Suite**—engineered for Dungeon Masters, Game Masters, worldbuilders, and in-person tabletop groups rolling real **[Dice Chaos](https://dicechaos.com)** polyhedral dice.

> **Part of the Dice Chaos Tabletop Suite:** Forge custom polyhedral dice masters & matched insert blanks in **[Dice Chaos Masters](https://github.com/dicechaos/DiceChaosMasters)**, map out your campaign's NPCs, factions, and conspiracy webs in **[Dice Chaos Connections](https://github.com/dicechaos/DiceChaosConnections)**, craft multi-story battlemaps & hand-inked World Atlases calibrated to exact 1-inch scale in **Dice Chaos Compass**, and run them at locked 60 FPS under physical miniatures on your table TV in **[Dice Chaos Display](https://github.com/dicechaos/DiceChaosDisplay)**!

---

### Downloads
- **Windows (x64):**
  - **[dice-chaos-compass-1.0.0-beta.2-setup.exe](https://github.com/dicechaos/DiceChaosCompass/releases/download/v1.0.0-beta.2/dice-chaos-compass-1.0.0-beta.2-setup.exe)** *(One-click NSIS installer — Recommended)*
  - **[dice-chaos-compass-1.0.0-beta.2-win-x64-portable.zip](https://github.com/dicechaos/DiceChaosCompass/releases/download/v1.0.0-beta.2/dice-chaos-compass-1.0.0-beta.2-win-x64-portable.zip)** *(Portable zip — extract anywhere and run `dice-chaos-compass.exe`)*
- **macOS (Apple Silicon & Intel):**
  - **[dice-chaos-compass-1.0.0-beta.2-arm64.dmg](https://github.com/dicechaos/DiceChaosCompass/releases/download/v1.0.0-beta.2/dice-chaos-compass-1.0.0-beta.2-arm64.dmg)** *(Apple Silicon disk image installer)*
  - **[dice-chaos-compass-1.0.0-beta.2-x64.dmg](https://github.com/dicechaos/DiceChaosCompass/releases/download/v1.0.0-beta.2/dice-chaos-compass-1.0.0-beta.2-x64.dmg)** *(Intel disk image installer)*
- **Linux (x64):**
  - **[dice-chaos-compass-1.0.0-beta.2.AppImage](https://github.com/dicechaos/DiceChaosCompass/releases/download/v1.0.0-beta.2/dice-chaos-compass-1.0.0-beta.2.AppImage)** *(Portable AppImage)*
  - **[dice-chaos-compass_1.0.0-beta.2_amd64.deb](https://github.com/dicechaos/DiceChaosCompass/releases/download/v1.0.0-beta.2/dice-chaos-compass_1.0.0-beta.2_amd64.deb)** *(Debian / Ubuntu `.deb` package)*
- **SHA-256 Checksums:** Per-platform checksum manifests (`SHA256SUMS-Windows.txt`, `SHA256SUMS-macOS-arm64.txt`, `SHA256SUMS-macOS-x64.txt`, `SHA256SUMS-Linux.txt`) generated directly from the release binaries are attached to this release.

> **OS Gatekeeper / SmartScreen Note:** Because Public Beta builds are not yet signed with commercial code-signing certificates:
> - **Windows:** If *"Windows protected your PC"* appears on first launch, click **More info** -> **Run anyway**.
> - **macOS:** Right-click (or Control-click) the app -> **Open** on first launch.

---

### What's New in `v1.0.0-beta.2`

- **6,198 Bundled Clean-Room CC0 Assets (+2,147 New Vault Entries / +1,000 Unique Harmony Artworks) & 54 Prefab Templates:**
  - **Battlemap Expansion (`modular-suite-cc0` → `3,266` assets):** Added 600+ unique Harmony props, seamless `512×512` terrains, smart walls, paths, portals, and `dd_red` colorables spanning *Underdark Fungal Realms*, *Astral & Spelljammer*, *Siege & War Camps*, *Volcanic Infernal*, *Hag's Swamp Bog*, *Dwarven Runic Holds*, *Dragon Lairs & Traps*, *Gothic Vampire Crypts*, *Arctic Tundra & Nordic Longhalls*, *Pirate Cove & Jungle Ruins*, *Eastern Monasteries*, *Feywild Glades*, *Tavern & Guildhalls*, *Pharaoh's Tombs*, *Clockwork & Alchemy Labs*, and *Tactical Spell AoE Overlays*—plus **54 built-in Prefab Templates** with live composite previews.
  - **World Atlas Expansion (`world-atlas-cc0` → `2,639` assets):** Added 400 unique cartography artworks (`368 × 3` automatic **Full Color**, Wonderdraft **`sample_color` Paintable**, and **Engraved Sepia Ink** styles plus `32` seamless World Paper & Ocean textures) and **11 new species-locked World filter families** (*City Wards*, *City Monuments*, *Underdark Realms*, *Giant Fungal Forests*, *Storms/Rifts/Omens*, *Dwarven Great Works*, *Dungeon Entrances*, *Eastern Realms*, *Nordic & Frost Holds*, *Jungle & Desert Realms*, and *Sky-Ports & Airships*).
- **60 FPS World Atlas Landmass Sculpting, Spatial Rivers & Drag Performance Engine:**
  - Incremental dirty-rect bounded Chamfer SDF landmass sculpting with full-plate seam parity across all 5 brush modes and instant `Escape` rollback.
  - Spatial river culling with 100% `riverGeomCache` reuse across 150+ rivers, HiDPI detail plate caching with automatic deep-zoom upgrade, and dual-patching of Detail + Overview plates on zoomed-in sculpt commit for zero post-sculpt pan stalls.
  - Battlemap drag performance overhaul with texture pooling, cached cut-wall segments, and drag backdrop exclusion.
- **World Crop Studio, Per-Realm Map Hierarchy & `[[Wiki-Links]]` Campaign Spine:**
  - Non-destructive **World Crop Studio** converts any regional crop into a linked Region, City, or Battlemap child document—tracked cleanly in the per-realm hierarchical map tree in the side rail.
  - App-wide **`[[Wiki-Links]]`** and Campaign Dossier Popovers connect maps, DM pins, labels, NPCs, and factions seamlessly with **[Dice Chaos Connections](https://github.com/dicechaos/DiceChaosConnections)**.
- **Raster-to-Vector World Atlas Importer, Reference Trace Overlays & Unified Open/Import Hub:**
  - Convert PNG/JPG fantasy maps into editable World Atlases with **1-Click Magic Island Fill**, **2-Click Livewire Coastline Trace**, and **Magic Trace River Wand**, or align semi-transparent **Reference Trace Overlays** for manual redrawing.
  - Unified drag-and-drop **Open & Import Studio Hub** routes `.dcmap`, `.wonderdraft_map`, `.dungeondraft_map`, raw images (Vectorize vs. Reference chooser), and `.zip` asset packs—plus one-click local **Autosave Session Recovery**.
- **Offline Cartography Font Foundry (`21` Bundled SIL OFL `.woff2` Families + Custom Font Embedding):**
  - Ships 100% offline with 21 curated cartography typefaces led by 3 bespoke *Dice Chaos Compass Originals* (**Compass Quill**, **Vellum Chancery**, **Wayfarer Nib**), a Visual Font Picker, custom `.ttf`/`.otf`/`.woff2` font import, and automatic font embedding inside `.dcmap` files.
- **Export Studio Ghost Blueprints, Multi-Realm Batching & Studio UX Upgrades:**
  - **Ghost Blueprint / Reference Realm Export** with Intensity presets (`Subtle 20%`, `Balanced 45%`, `Strong 75%`), Tint presets, toggleable Ghost Labels, and live **Player vs. DM/VTT split comparison previews**.
  - Coalescing **Studio Toast Notification Stack** dynamically anchored cleanly above open or collapsed Asset Vault drawers.
  - **2-Axis Asset Vault Taxonomy**, Tool-to-Vault auto-sync, Quick-Look popovers, batch curation, fixed drag-to-reorder across multiple custom **Map Labels** layers, destructive layer impact confirmations, **New Map & Canvas Resize Studios**, 6-pass architectural **Smart Scatter**, **Auto-Lighting**, **Tactical AoE Spell Ruler**, **Group Transforms**, **Object Morph**, **Polyline Split**, **DM Notes Studio**, and 14-culture × 8-place **World Name Generator v2**.
- **11 Built-In Interactive Showcases (+5 Brand-New Multi-Floor Maps):**
  - Added **Bramblebrook Mill & Homestead** (`3F`), **Heartwood Glade of the Elder Dryad** (`3F`), **Sunspire Oasis Bazaar & Sunken Djinn Vault** (`B1/1F/2F`), **Sovereign's Ley College Courtyard** (`3F`), and **Harvest-Hollow Manor & Feast Grounds** (`4F`), alongside the restored canonical **Tro'fraderra World Atlas** (with original Reference Wipe) and upgraded **Cathedral of the Sovereign** & **Berlin Magi-Punk Funicular**.

---

### Beta Feedback, Companion Tools & Handmade Dice
Building maps with **Dice Chaos Compass** for your table or VTT? Let us know how it runs!
- **Report bugs / request features:** [GitHub Issues](https://github.com/dicechaos/DiceChaosCompass/issues)
- **Companion 4K/8K TV battlemap display:** [Dice Chaos Display](https://github.com/dicechaos/DiceChaosDisplay)
- **Companion campaign mind-map studio:** [Dice Chaos Connections](https://github.com/dicechaos/DiceChaosConnections)
- **Companion 3D dice master CAD studio:** [Dice Chaos Masters](https://github.com/dicechaos/DiceChaosMasters)
- **Handmade dice & tabletop tools:** [dicechaos.com](https://dicechaos.com)
