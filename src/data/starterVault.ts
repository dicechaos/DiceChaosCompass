import { resolveBundledAssetUrl } from "@/engine/bundledAssetBase";
import type {
  AssetPlacementProfile,
  BiomeKit,
  VaultAsset,
  VaultSource,
  WorldAssetGroup,
} from "@/types/map";

interface RawManifestAsset {
  path: string;
  displayName: string;
  category: VaultAsset["category"];
  tags: string[];
  drawMode: VaultAsset["drawMode"];
  defaultPpi: number;
  castsShadow: boolean;
  dominantHex: string;
  widthPx: number;
  heightPx: number;
  worldGroup?: WorldAssetGroup;
  anchorOffsetX?: number;
  anchorOffsetY?: number;
  placement?: Partial<AssetPlacementProfile>;
}

interface RawManifest {
  id: string;
  name: string;
  assets: RawManifestAsset[];
}

export const STARTER_SOURCE_ID = "src-starter-berlin-magipunk";
export const CORE_FANTASY_SOURCE_ID = "src-core-fantasy-cc0";
export const MODULAR_WORLD_SOURCE_ID = "src-modular-world-cc0";
export const WORLD_ATLAS_SOURCE_ID = "src-world-atlas-cc0";

const DEV_VAULT_BOOT_TS = Date.now();
const IS_DEV_BROWSER =
  Boolean(import.meta.env?.DEV) &&
  import.meta.env?.MODE !== "test" &&
  typeof window !== "undefined";

function resolveDevThumbUrl(subpath: string): string {
  const url = resolveBundledAssetUrl(subpath);
  if (!IS_DEV_BROWSER || !url.startsWith("/assets/")) return url;
  return `${url}?dev_v=${DEV_VAULT_BOOT_TS}`;
}

function devFetchInit(): RequestInit | undefined {
  return IS_DEV_BROWSER ? { cache: "no-store" } : undefined;
}

export async function loadStarterVaultData(): Promise<{
  sources: VaultSource[];
  assets: VaultAsset[];
  biomeKits: BiomeKit[];
}> {
  const res = await fetch(resolveBundledAssetUrl("starter-cc0/manifest.json"), devFetchInit());
  if (!res.ok) {
    throw new Error(`Failed loading starter manifest: ${res.status}`);
  }
  const manifest = (await res.json()) as RawManifest;
  const now = Math.floor(Date.now() / 1000);

  const assets: VaultAsset[] = manifest.assets.map((item) => ({
    id: item.path,
    sourceId: STARTER_SOURCE_ID,
    sourceName: "DiceChaos_Berlin_Magipunk_Starter.dcpack",
    sourceKind: "dcpack",
    internalPath: item.path,
    url: resolveBundledAssetUrl(`starter-cc0/${item.path}`),
    thumbUrl: resolveDevThumbUrl(`starter-cc0/${item.path}`),
    displayName: item.displayName,
    category: item.category,
    widthPx: item.widthPx,
    heightPx: item.heightPx,
    defaultPpi: item.defaultPpi,
    drawMode: item.drawMode,
    dominantHex: item.dominantHex,
    castsShadow: item.castsShadow,
    placement: item.placement,
    isFavorite:
      item.path.includes("magipunk_funicular") ||
      item.path.includes("magirail_funicular") ||
      item.path.includes("aether_core_dynamo") ||
      item.path.includes("hochbahn_steel"),
    tags: item.tags,
  }));

  const sources: VaultSource[] = [
    {
      id: STARTER_SOURCE_ID,
      kind: "dcpack",
      name: "DiceChaos_Berlin_Magipunk_Starter.dcpack",
      rootPath: "public/assets/DiceChaos_Berlin_Magipunk_Starter.dcpack",
      enabled: true,
      assetCount: assets.length,
      ramEstimateMb: 9.8,
      lastIndexedAt: now,
    },
  ];

  // Load our clean-room CC0 Core Fantasy Essentials Suite (Tavern, Dungeon, Wilderness, Mansion & Castle)
  try {
    const cfRes = await fetch(resolveBundledAssetUrl("core-fantasy-cc0/manifest.json"), devFetchInit());
    if (cfRes.ok) {
      const cfManifest = (await cfRes.json()) as RawManifest;
      const cfAssets: VaultAsset[] = cfManifest.assets.map((item) => ({
        id: `core-fantasy/${item.path}`,
        sourceId: CORE_FANTASY_SOURCE_ID,
        sourceName: "DiceChaos_Core_Fantasy_CC0.dcpack",
        sourceKind: "dcpack",
        internalPath: item.path,
        url: resolveBundledAssetUrl(`core-fantasy-cc0/${item.path}`),
        thumbUrl: resolveDevThumbUrl(`core-fantasy-cc0/${item.path}`),
        displayName: item.displayName,
        category: item.category,
        widthPx: item.widthPx,
        heightPx: item.heightPx,
        defaultPpi: item.defaultPpi,
        drawMode: item.drawMode,
        dominantHex: item.dominantHex,
        castsShadow: item.castsShadow,
        placement: item.placement,
        isFavorite:
          item.path.includes("hero_tavern_bar") ||
          item.path.includes("hero_oak_tree") ||
          item.path.includes("hero_royal_throne") ||
          item.path.includes("pavilion_tent_colorable"),
        tags: item.tags,
      }));
      sources.push({
        id: CORE_FANTASY_SOURCE_ID,
        kind: "dcpack",
        name: "DiceChaos_Core_Fantasy_CC0.dcpack",
        rootPath: "public/assets/DiceChaos_Core_Fantasy_CC0.dcpack",
        enabled: true,
        assetCount: cfAssets.length,
        ramEstimateMb: Math.round((cfAssets.length * 0.08 + 1.2) * 10) / 10,
        lastIndexedAt: now,
      });
      assets.push(...cfAssets);
    }
  } catch {
    // Optional fallback if core fantasy pack is absent
  }

  // Load our clean-room CC0 Modular World & Everyday Scenes Suite (730+ atomic individual props, multi-variant trees/bushes/bare furniture & 150 dd_red colorables)
  try {
    const modRes = await fetch(resolveBundledAssetUrl("modular-suite-cc0/manifest.json"), devFetchInit());
    if (modRes.ok) {
      const modManifest = (await modRes.json()) as RawManifest;
      const modAssets: VaultAsset[] = modManifest.assets.map((item) => ({
        id: `modular-suite/${item.path}`,
        sourceId: MODULAR_WORLD_SOURCE_ID,
        sourceName: "DiceChaos_Modular_Suite_CC0.dcpack",
        sourceKind: "dcpack",
        internalPath: item.path,
        url: resolveBundledAssetUrl(`modular-suite-cc0/${item.path}`),
        thumbUrl: resolveDevThumbUrl(`modular-suite-cc0/${item.path}`),
        displayName: item.displayName,
        category: item.category,
        widthPx: item.widthPx,
        heightPx: item.heightPx,
        defaultPpi: item.defaultPpi,
        drawMode: item.drawMode,
        dominantHex: item.dominantHex,
        castsShadow: item.castsShadow,
        placement: item.placement,
        isFavorite:
          item.path.includes("ship_wheel_brass_oak") ||
          item.path.includes("sky_aether_turbine_pod") ||
          item.path.includes("sky_propeller_4blade") ||
          item.path.includes("sky_figurehead_winged_serpent") ||
          item.path.includes("tree_oak_broad") ||
          item.path.includes("bare_blotter_desk") ||
          item.path.includes("doc_exam_table") ||
          item.path.includes("bak_brick_bread_oven") ||
          item.path.includes("po_green_banker_lamp") ||
          item.path.includes("fun_closed_coffin"),
        tags: item.tags,
      }));
      sources.push({
        id: MODULAR_WORLD_SOURCE_ID,
        kind: "dcpack",
        name: "DiceChaos_Modular_Suite_CC0.dcpack",
        rootPath: "public/assets/DiceChaos_Modular_Suite_CC0.dcpack",
        enabled: true,
        assetCount: modAssets.length,
        ramEstimateMb: Math.round((modAssets.length * 0.055 + 1.5) * 10) / 10,
        lastIndexedAt: now,
      });
      assets.push(...modAssets);
    }
  } catch {
    // Optional fallback if modular suite pack is absent
  }

  // Load our clean-room CC0 World Atlas Cartography Suite (544 hand-inked watercolor world symbols & paper/ocean textures)
  try {
    const waRes = await fetch(resolveBundledAssetUrl("world-atlas-cc0/manifest.json"), devFetchInit());
    if (waRes.ok) {
      const waManifest = (await waRes.json()) as RawManifest;
      const waAssets: VaultAsset[] = waManifest.assets.map((item) => ({
        id: `world-atlas/${item.path}`,
        sourceId: WORLD_ATLAS_SOURCE_ID,
        sourceName: "DiceChaos_World_Atlas_CC0.dcpack",
        sourceKind: "dcpack",
        internalPath: item.path,
        url: resolveBundledAssetUrl(`world-atlas-cc0/${item.path}`),
        thumbUrl: resolveDevThumbUrl(`world-atlas-cc0/${item.path}`),
        displayName: item.displayName,
        category: item.category,
        worldGroup: item.worldGroup,
        widthPx: item.widthPx,
        heightPx: item.heightPx,
        defaultPpi: item.defaultPpi,
        drawMode: item.drawMode,
        dominantHex: item.dominantHex,
        castsShadow: item.castsShadow,
        anchorOffsetX: item.anchorOffsetX,
        anchorOffsetY: item.anchorOffsetY,
        isFavorite:
          item.path.includes("hero_walled_capital_city.png") ||
          item.path.includes("hero_alpine_massif_peak.png") ||
          item.path.includes("hero_ornate_compass_rose.png") ||
          item.path.includes("hero_sailing_galleon_ship.png") ||
          item.path.includes("hero_elven_spire_citadel.png") ||
          item.path.includes("hero_dwarven_mountain_gate.png"),
        tags: item.tags,
      }));
      sources.push({
        id: WORLD_ATLAS_SOURCE_ID,
        kind: "dcpack",
        name: "DiceChaos_World_Atlas_CC0.dcpack",
        rootPath: "public/assets/DiceChaos_World_Atlas_CC0.dcpack",
        enabled: true,
        assetCount: waAssets.length,
        ramEstimateMb: Math.round((waAssets.length * 0.085 + 2.0) * 10) / 10,
        lastIndexedAt: now,
      });
      assets.push(...waAssets);
    }
  } catch {
    // Optional fallback if world atlas pack is absent
  }

  // Gracefully load local user Dungeondraft & Wonderdraft packs indexed from ExtraAsses/
  try {
    const extraRes = await fetch("/assets/user-packs/extra_manifest.json");
    if (extraRes.ok) {
      const extraData = (await extraRes.json()) as {
        sources?: Array<{
          id: string;
          kind: VaultSource["kind"];
          name: string;
          rootPath: string;
          enabled: boolean;
          assetCount: number;
          ramEstimateMb: number;
        }>;
        assets?: Array<{
          id: string;
          sourceId: string;
          sourceName: string;
          sourceKind: VaultAsset["sourceKind"];
          internalPath: string;
          displayName: string;
          category: VaultAsset["category"];
          worldGroup?: WorldAssetGroup;
          widthPx: number;
          heightPx: number;
          defaultPpi: number;
          drawMode: VaultAsset["drawMode"];
          dominantHex: string;
          castsShadow: boolean;
          anchorOffsetX?: number;
          anchorOffsetY?: number;
          tags: string[];
        }>;
      };
      for (const src of extraData.sources ?? []) {
        sources.push({
          ...src,
          lastIndexedAt: now,
        });
      }
      for (const item of extraData.assets ?? []) {
        const streamUrl = `/user-pack-asset?id=${encodeURIComponent(item.id)}`;
        assets.push({
          ...item,
          url: streamUrl,
          thumbUrl: streamUrl,
          isFavorite: false,
        });
      }
    }
  } catch {
    // Extra user packs are optional in clean open-source checkouts
  }

  // Built-in Scene Themes & World Region Biomes now live deterministically in src/engine/vaultTaxonomy.ts;
  // biomeKits is reserved for user-owned persistent "My Collections" hydrated in vaultStore.
  const biomeKits: BiomeKit[] = [];

  return { sources, assets, biomeKits };
}
