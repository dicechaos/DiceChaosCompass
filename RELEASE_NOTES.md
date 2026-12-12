## Dice Chaos Compass — Public Beta (`v1.0.0-beta.3`)

Welcome to **Public Beta 3 (`v1.0.0-beta.3`)** of **Dice Chaos Compass** by **[Dice Chaos](https://dicechaos.com)**!

**Dice Chaos Compass** is a free, open-source (**GPL-3.0**), offline-first high-resolution TTRPG Battlemap & World Atlas cartography studio built to pair seamlessly alongside **[Dice Chaos Display](https://github.com/dicechaos/DiceChaosDisplay)**, **[Dice Chaos Connections](https://github.com/dicechaos/DiceChaosConnections)**, and **[Dice Chaos Masters](https://github.com/dicechaos/DiceChaosMasters)** in the **Dice Chaos Tabletop Suite**—engineered for Dungeon Masters, Game Masters, worldbuilders, and in-person tabletop groups rolling real **[Dice Chaos](https://dicechaos.com)** polyhedral dice.

---

### Downloads
- **Windows (x64):**
  - **[dice-chaos-compass-1.0.0-beta.3-setup.exe](https://github.com/dicechaos/DiceChaosCompass/releases/download/v1.0.0-beta.3/dice-chaos-compass-1.0.0-beta.3-setup.exe)** *(One-click NSIS installer with signed in-app auto-updating — Recommended)*
  - **[dice-chaos-compass-1.0.0-beta.3-win-x64-portable.zip](https://github.com/dicechaos/DiceChaosCompass/releases/download/v1.0.0-beta.3/dice-chaos-compass-1.0.0-beta.3-win-x64-portable.zip)** *(Portable zip — extract anywhere and run `dice-chaos-compass.exe`)*
- **macOS (Apple Silicon & Intel):**
  - **[dice-chaos-compass-1.0.0-beta.3-arm64.dmg](https://github.com/dicechaos/DiceChaosCompass/releases/download/v1.0.0-beta.3/dice-chaos-compass-1.0.0-beta.3-arm64.dmg)** *(Apple Silicon disk image installer with signed in-app auto-updating)*
  - **[dice-chaos-compass-1.0.0-beta.3-x64.dmg](https://github.com/dicechaos/DiceChaosCompass/releases/download/v1.0.0-beta.3/dice-chaos-compass-1.0.0-beta.3-x64.dmg)** *(Intel disk image installer with signed in-app auto-updating)*
- **Linux (x64):**
  - **[dice-chaos-compass-1.0.0-beta.3.AppImage](https://github.com/dicechaos/DiceChaosCompass/releases/download/v1.0.0-beta.3/dice-chaos-compass-1.0.0-beta.3.AppImage)** *(Portable AppImage with signed in-app auto-updating)*
  - **[dice-chaos-compass_1.0.0-beta.3_amd64.deb](https://github.com/dicechaos/DiceChaosCompass/releases/download/v1.0.0-beta.3/dice-chaos-compass_1.0.0-beta.3_amd64.deb)** *(Debian / Ubuntu `.deb` package)*
- **SHA-256 Checksums & Signed Updater Manifest:** Per-platform checksum manifests (`SHA256SUMS-*.txt`), Ed25519 `.sig` files, and `latest.json` are attached directly to this release.

> **OS Gatekeeper / SmartScreen Note:** Because Public Beta builds are not yet signed with commercial code-signing certificates:
> - **Windows:** If *"Windows protected your PC"* appears on first launch, click **More info** -> **Run anyway**.
> - **macOS:** Right-click (or Control-click) the app -> **Open** on first launch.
> - **In-App Update Verification:** Starting with `v1.0.0-beta.3`, all in-app updates downloaded from GitHub Releases are cryptographically verified with **Ed25519** signatures before installation.

---

### What's New in `v1.0.0-beta.3`

- **Built-In Signed GitHub Auto-Updater (Stable & Public Beta Channels):**
  - Checks GitHub Releases silently on launch (completely toggleable in **Studio Preferences → Software Updates & GitHub Releases** for strict offline setups) or on-demand via the clickable version badge on the status bar.
  - Supports **one-click in-app download, Ed25519 cryptographic signature verification, install, and restart** on Windows (NSIS), macOS, and Linux AppImage—with automatic **Unsaved Work Protection** prompting you to save open `.dcmap` edits before restarting.
  - Supports switching between **Public Beta (Pre-releases + Stable)** and **Stable Releases Only**, plus graceful manual GitHub download guidance for Windows Portable ZIP and `.deb` installations.
- **New Double-Tall 55" 4K TV Showcase: *Sovereign's Ley College — City Quarter (4F)* (`48×54`):**
  - A full 4-level (`B1 · 1F · 2F · ROOF`) urban campus and Magipunk university district featuring the walled Ley College (West Academic Hall, Arcane Conservatory, Central Ley Fountain Quad, Circular Wizard Rotunda, Dueling Sanctum, Caretaker's Lodge), **Akademie-Allee** streetcar boulevard, **The Copper Alembic** bierhalle + 2F student boardinghouse flats, **Silberblatt Antiquariat** & **Vane's Clockwork Apothecary**, **Scholars' Pocket Park**, **The Gilded Scone** bakery + **Municipal Watch Substation**, 2F student broadsheet printshop, interconnected **B1** municipal sewer canal & ley-tap vaults, and **ROOF** catwalk/searchlight stealth encounters.
  - Ships with **14 live editable Smart Scatter v2 rooms**, **555 hand-dressed props**, **98 portals**, **9 roofs**, **103 lights**, and **22 interconnected campaign DM secret notes**.
- **+200 Bespoke Studio Harmony CC0 Assets (`6,398` Total Bundled Assets):**
  - Added `200` new 2×-supersampled hand-inked **City Ley College Quarter** assets (`modular-suite-cc0` → `3,466` assets) spanning Academic & Cloister, Akademie-Allee Boulevard, Tavern, Bookshop & Bindery, Apothecary & Horology, Student Dorms, Scholars' Pocket Park, Bakery/Printshop/Watch, Subterranean Sewers, and Rooftop Silhouettes & Catwalks—all indexed and searchable in the Asset Vault.
- **Native `.dcvtt` Multi-Floor Export & Open Format Specifications:**
  - Export complete multi-floor `.dcvtt` bundles calibrated for **Dice Chaos Display** and VTT workflows, backed by documented JSON schemas (`docs/DCMAP_FORMAT_SPEC.md`, `docs/DCVTT_FORMAT_SPEC.md`).
- **World Atlas & Studio Quality-of-Life Fixes:**
  - **Biomes & Oceans Brush Undo/Redo Fix:** Painting biomes and ocean depths now cleanly snapshots and restores via `Ctrl+Z` / `Ctrl+Y`.
  - **World Map Labels Layer & Context Menu Overhaul:** Integrated World Compass Rose, Scale Bar, and Legend cleanly with the Labels layer and upgraded right-click context menus (`WorldOverlayEditor`).
  - **Native Desktop Unsaved Close Guard:** Intercepts OS window close (`X` / `Alt+F4` / `Cmd+Q`) with a themed **Save / Discard / Cancel** confirmation when maps have unsaved changes, plus wall/portal rotation and Tro'fraderra harmonization polish.

---

### Beta Feedback, Companion Tools & Handmade Dice
Building maps with **Dice Chaos Compass** for your table or VTT? Let us know how it runs!
- **Report bugs / request features:** [GitHub Issues](https://github.com/dicechaos/DiceChaosCompass/issues)
- **Companion 4K/8K TV battlemap display:** [Dice Chaos Display](https://github.com/dicechaos/DiceChaosDisplay)
- **Companion campaign mind-map studio:** [Dice Chaos Connections](https://github.com/dicechaos/DiceChaosConnections)
- **Companion 3D dice master CAD studio:** [Dice Chaos Masters](https://github.com/dicechaos/DiceChaosMasters)
- **Handmade dice & tabletop tools:** [dicechaos.com](https://dicechaos.com)
