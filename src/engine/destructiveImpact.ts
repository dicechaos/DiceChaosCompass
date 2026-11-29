import {
  countWorldEntitiesForLayer,
  getWorldDataForLevel,
  isWorldCartographyLayerKind,
} from "@/engine/layerMeta";
import type { DcMapDocument, MapLayer } from "@/types/map";

export interface LayerEntityBreakdown {
  total: number;
  parts: string[];
}

export function countLayerEntities(layer: MapLayer, doc?: DcMapDocument): LayerEntityBreakdown {
  const parts: string[] = [];
  let total = 0;

  const add = (n: number | undefined, singular: string, plural = `${singular}s`) => {
    if (!n || n <= 0) return;
    total += n;
    parts.push(`${n} ${n === 1 ? singular : plural}`);
  };

  if (isWorldCartographyLayerKind(layer.kind) && doc) {
    const cnt = countWorldEntitiesForLayer(doc, layer);
    if (layer.kind === "world_labels") add(cnt, "label");
    else if (layer.kind === "world_fog") add(cnt, "fog stroke");
    else if (layer.kind === "world_trails") add(cnt, "road/trail", "roads & trails");
    else if (layer.kind === "world_rivers") add(cnt, "river");
    else if (layer.kind === "world_regions") add(cnt, "political region");
    else if (layer.kind === "world_biomes") add(cnt, "biome wash", "biome washes");
  }
  add(layer.objects?.length, doc?.mode === "world" ? "symbol" : "prop");
  add(layer.walls?.length, "wall");
  add(layer.portals?.length, "door/window", "doors/windows");
  add(layer.paths?.length, "path");
  add(layer.waterRegions?.length, "water body", "water bodies");
  add(layer.roofs?.length, "roof");
  add(layer.lights?.length, "light");
  add(layer.terrainStrokes?.length, "terrain stroke");
  add(layer.caveSystem?.operations?.length, "cave carve");
  add(layer.dmNotes?.length, "DM note");
  add(layer.scatterZones?.length, "scatter zone");

  return { total, parts };
}

export interface LevelImpactSummary {
  layerCount: number;
  entityCount: number;
  summary: string;
}

export function summarizeLevelImpact(doc: DcMapDocument, levelId: string): LevelImpactSummary {
  const layers = doc.layers.filter((l) => l.levelId === levelId);
  let props = 0;
  let walls = 0;
  let portals = 0;
  let paths = 0;
  let water = 0;
  let roofs = 0;
  let lights = 0;
  let terrain = 0;
  let caves = 0;
  let notes = 0;
  let scatter = 0;

  for (const l of layers) {
    props += l.objects?.length ?? 0;
    walls += l.walls?.length ?? 0;
    portals += l.portals?.length ?? 0;
    paths += l.paths?.length ?? 0;
    water += l.waterRegions?.length ?? 0;
    roofs += l.roofs?.length ?? 0;
    lights += l.lights?.length ?? 0;
    terrain += l.terrainStrokes?.length ?? 0;
    caves += l.caveSystem?.operations?.length ?? 0;
    notes += l.dmNotes?.length ?? 0;
    scatter += l.scatterZones?.length ?? 0;
  }

  const realmWorld = doc.mode === "world" ? getWorldDataForLevel(doc, levelId) : undefined;
  const worldLabels = realmWorld?.labels.length ?? 0;
  const worldRivers = realmWorld?.rivers.length ?? 0;
  const worldTrails = realmWorld?.trails.length ?? 0;
  const worldRegions = realmWorld?.regions.length ?? 0;
  const worldStrokes = realmWorld?.biomeStrokes.length ?? 0;

  const entityCount =
    props +
    walls +
    portals +
    paths +
    water +
    roofs +
    lights +
    terrain +
    caves +
    notes +
    scatter +
    worldLabels +
    worldRivers +
    worldTrails +
    worldRegions +
    worldStrokes;

  const bits: string[] = [];
  const push = (n: number, singular: string, plural = `${singular}s`) => {
    if (n > 0) bits.push(`${n} ${n === 1 ? singular : plural}`);
  };
  push(props, doc.mode === "world" ? "symbol" : "prop");
  push(worldLabels, "label");
  push(worldRivers, "river");
  push(worldTrails, "trail");
  push(worldRegions, "region");
  push(worldStrokes, "biome/fog stroke");
  push(walls, "wall");
  push(portals, "door");
  push(lights, "light");
  push(water, "water body", "water bodies");
  push(roofs, "roof");
  push(paths, "path");
  push(terrain, "terrain stroke");
  push(caves, "cave carve");
  push(notes, "DM note");
  push(scatter, "scatter zone");

  const summary =
    bits.length > 0
      ? `${layers.length} layer${layers.length === 1 ? "" : "s"} (${bits.slice(0, 4).join(", ")}${bits.length > 4 ? ", …" : ""})`
      : `${layers.length} empty layer${layers.length === 1 ? "" : "s"}`;

  return { layerCount: layers.length, entityCount, summary };
}
