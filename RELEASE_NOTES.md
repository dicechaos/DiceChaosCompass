## Dice Chaos Compass — Public Beta (`v1.0.0-beta.4`)

Welcome to **Public Beta 4 (`v1.0.0-beta.4`)** of **Dice Chaos Compass** by **[Dice Chaos](https://dicechaos.com)**!

**Dice Chaos Compass** is a free, open-source (**GPL-3.0**), offline-first high-resolution TTRPG Battlemap & World Atlas cartography studio built to pair seamlessly alongside **[Dice Chaos Display](https://github.com/dicechaos/DiceChaosDisplay)**, **[Dice Chaos Connections](https://github.com/dicechaos/DiceChaosConnections)**, and **[Dice Chaos Masters](https://github.com/dicechaos/DiceChaosMasters)** in the **Dice Chaos Tabletop Suite**—engineered for Dungeon Masters, Game Masters, worldbuilders, and in-person tabletop groups rolling real **[Dice Chaos](https://dicechaos.com)** polyhedral dice.

---

### Downloads
- **Windows (x64):**
  - **[dice-chaos-compass-1.0.0-beta.4-setup.exe](https://github.com/dicechaos/DiceChaosCompass/releases/download/v1.0.0-beta.4/dice-chaos-compass-1.0.0-beta.4-setup.exe)** *(One-click NSIS installer with signed in-app auto-updating — Recommended)*
  - **[dice-chaos-compass-1.0.0-beta.4-win-x64-portable.zip](https://github.com/dicechaos/DiceChaosCompass/releases/download/v1.0.0-beta.4/dice-chaos-compass-1.0.0-beta.4-win-x64-portable.zip)** *(Portable zip — extract anywhere and run `dice-chaos-compass.exe`)*
- **macOS (Apple Silicon & Intel):**
  - **[dice-chaos-compass-1.0.0-beta.4-arm64.dmg](https://github.com/dicechaos/DiceChaosCompass/releases/download/v1.0.0-beta.4/dice-chaos-compass-1.0.0-beta.4-arm64.dmg)** *(Apple Silicon disk image installer with signed in-app auto-updating)*
  - **[dice-chaos-compass-1.0.0-beta.4-x64.dmg](https://github.com/dicechaos/DiceChaosCompass/releases/download/v1.0.0-beta.4/dice-chaos-compass-1.0.0-beta.4-x64.dmg)** *(Intel disk image installer with signed in-app auto-updating)*
- **Linux (x64):**
  - **[dice-chaos-compass-1.0.0-beta.4.AppImage](https://github.com/dicechaos/DiceChaosCompass/releases/download/v1.0.0-beta.4/dice-chaos-compass-1.0.0-beta.4.AppImage)** *(Portable AppImage with signed in-app auto-updating)*
  - **[dice-chaos-compass_1.0.0-beta.4_amd64.deb](https://github.com/dicechaos/DiceChaosCompass/releases/download/v1.0.0-beta.4/dice-chaos-compass_1.0.0-beta.4_amd64.deb)** *(Debian / Ubuntu `.deb` package)*
- **SHA-256 Checksums & Signed Updater Manifest:** Per-platform checksum manifests (`SHA256SUMS-*.txt`), Ed25519 `.sig` files, and `latest.json` are attached directly to this release.

> **OS Gatekeeper / SmartScreen Note:** Because Public Beta builds are not yet signed with commercial code-signing certificates:
> - **Windows:** If *"Windows protected your PC"* appears on first launch, click **More info** -> **Run anyway**.
> - **macOS:** Right-click (or Control-click) the app -> **Open** on first launch.
> - **In-App Update Verification:** All in-app updates downloaded from GitHub Releases are cryptographically verified with **Ed25519** signatures before installation.

---

### What's New in `v1.0.0-beta.4`

- **New Flagship 4-Level Coastal Showcase: *Coralbreak Atoll — Smuggler's Cove & Sunlit Beach (4F)* (`48×32`, 13 Total Built-In Showcases):**
  - A full 360° sunlit tropical island and underground smuggler lair spanning `B1 · 1F · 2F · ROOF`: 3-depth meshed turquoise lagoon + freshwater pools, beached galleon wreck, tiki cantina & wooden boardwalk pier, 3-level working coastal lighthouse, ancient temple cliff ruins, and an interconnected **B1** bioluminescent sea-cave smuggler vault.
  - Ships with **239 hand-placed props**, **28 lights** (including sunlit beach & starlight bioluminescent presets), **7 water regions**, **3 roofs**, **7 cave operations**, and **18 interconnected DM secret notes** with Read-Aloud boxes.
- **+68 Bespoke Coralbreak Island Harmony CC0 Assets (`6,466` Total Bundled Assets):**
  - Added **4 seamless coastal terrains**, **32 core hero props**, and **32 individual modular split props** (`cb_split_*`) decomposed from composite clusters (tiki drinks, feast platters, castaway clutter, smuggler contraband, shells & coral heads) for fine-grained tabletop set dressing—all indexed and searchable in the Asset Vault.
- **Core Rendering, Multi-Realm, Vectorizer & Export Fixes:**
  - **City Ley College B1 Schema & Export Fix:** Normalized `B1` (`lv-b1`) to schema-valid `"underground"` so it renders with the underground slate backdrop, solo-isolates cleanly, and exports as an opaque floor in multi-floor and `.dcvtt` exports—plus automatic self-healing for any previously saved `.dcmap` or local autosave using legacy `"basement"`.
  - **World Atlas Cracked Earth, Blend Modes & Print Parity:** Fixed `cracked_earth` Pass 1 micro-bevel compositing (`preOverlayPaintCanvas`), mapped `"add"` → `"lighter"` on World symbols and ornaments, and matched `printOverOverlays === false` layering during interactive foreground caching.
  - **Image Map Vectorizer Theme & Ocean Palette Fix:** Fixed `buildWorldAtlasDocumentFromImage` to use canonical `"parchment"` and apply extracted `oceanColorHex` / `oceanDeepColorHex` directly onto the generated World Atlas theme.
  - **Multi-Realm Canvas Resize & Custom Font Portability:** `Resize Map`, crop-impact warnings, Fit-to-Content, `.dcmap` custom font embedding, and export font warm-up now cover **all** World Realms (not only the active Realm) as well as `fontFamilyRegion` and `fontFamilyOcean`.
  - **Battlemap Lightmap Caching & Dev HMR Hygiene:** Isolated interactive vs settled lightmap cache signatures on small maps and added full tile-cache eviction on Dev HMR asset reloads.
- **Documentation & Showcase Gallery:**
  - Added 12 high-resolution feature screenshots (`docs/screenshots/`) and updated the project `README.md`.

---

### Beta Feedback, Companion Tools & Handmade Dice
Building maps with **Dice Chaos Compass** for your table or VTT? Let us know how it runs!
- **Report bugs / request features:** [GitHub Issues](https://github.com/dicechaos/DiceChaosCompass/issues)
- **Companion 4K/8K TV battlemap display:** [Dice Chaos Display](https://github.com/dicechaos/DiceChaosDisplay)
- **Companion campaign mind-map studio:** [Dice Chaos Connections](https://github.com/dicechaos/DiceChaosConnections)
- **Companion 3D dice master CAD studio:** [Dice Chaos Masters](https://github.com/dicechaos/DiceChaosMasters)
- **Handmade dice & tabletop tools:** [dicechaos.com](https://dicechaos.com)
