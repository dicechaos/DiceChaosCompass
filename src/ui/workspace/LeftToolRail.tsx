import React from "react";
import {
  BrickWall,
  CloudFog,
  Crop,
  DoorOpen,
  Droplets,
  Flag,
  Home,
  Image as ImageIcon,
  LayoutGrid,
  Lightbulb,
  MapPin,
  Mountain,
  MousePointer2,
  PaintBucket,
  Paintbrush,
  Palette,
  Route,
  Ruler,
  Sparkles,
  Spline,
  Stamp,
  Type,
  Waves,
} from "lucide-react";
import { useDocumentStore } from "@/store/documentStore";
import type { ToolId } from "@/types/map";

interface ToolDef {
  id: ToolId;
  terrainSubMode?: "brush" | "fill";
  worldBiomeSubMode?: "ground" | "atmosphere";
  label: string;
  key: string;
  icon: React.ReactNode;
  dividerAfter?: boolean;
}

const BATTLEMAP_TOOLS: ToolDef[] = [
  { id: "select", label: "Select & Transform", key: "V", icon: <MousePointer2 size={17} />, dividerAfter: true },
  { id: "terrain", terrainSubMode: "brush", label: "Terrain Splat Brush", key: "B", icon: <Paintbrush size={17} /> },
  { id: "terrain", terrainSubMode: "fill", label: "Smart Terrain Fill (Room / Replace / Rect / Poly / Erase)", key: "K", icon: <PaintBucket size={17} /> },
  { id: "cave", label: "Cave & Dungeon Builder (Auto-Walls + Entrances)", key: "H", icon: <Mountain size={17} /> },
  { id: "water", label: "Water Studio (Lakes, Rivers, Islands & Biomes)", key: "W", icon: <Droplets size={17} />, dividerAfter: true },
  { id: "wall", label: "Smart Vector Wall", key: "L", icon: <BrickWall size={17} /> },
  { id: "portal", label: "Snapping Door / Window Portal", key: "D", icon: <DoorOpen size={17} /> },
  { id: "path", label: "Textured Spline Path (Rails / Cables / Cliffs)", key: "P", icon: <Spline size={17} /> },
  { id: "roof", label: "Roof Studio (Ridge Path / Box / Turret / Auto-Room)", key: "O", icon: <Home size={17} />, dividerAfter: true },
  { id: "stamp", label: "Object Stamp Brush", key: "S", icon: <Stamp size={17} /> },
  { id: "template", label: "Object Templates (Saved Premade Groups)", key: "T", icon: <LayoutGrid size={17} /> },
  { id: "scatter", label: "Smart Scatter Zone (Poisson Foliage)", key: "Z", icon: <Sparkles size={17} />, dividerAfter: true },
  { id: "light", label: "2D Raycast Light Source", key: "G", icon: <Lightbulb size={17} /> },
  { id: "dm_note", label: "DM-Only Secret Note Pin", key: "N", icon: <MapPin size={17} /> },
  { id: "measure", label: "Tactical Ruler (Squares / ft / 55\" TV in)", key: "M", icon: <Ruler size={17} /> },
];

const WORLD_TOOLS: ToolDef[] = [
  // 1. Navigate
  { id: "select", label: "Select & Navigate World Entities", key: "V", icon: <MousePointer2 size={17} />, dividerAfter: true },
  // 2. Geography & Base Terrain
  { id: "world_land", label: "Landmass Sculpt & Coastlines (Raise / Lower / Lake / Wizard)", key: "B", icon: <Mountain size={17} /> },
  { id: "world_biome", worldBiomeSubMode: "ground", label: "Biomes & Oceans Watercolor Brush (Land / Ocean / Both)", key: "G", icon: <Paintbrush size={17} /> },
  { id: "world_river", label: "Meandering Tapered River Tool", key: "R", icon: <Waves size={17} />, dividerAfter: true },
  // 3. World Dressing (Bottom -> Top Z-Order: Symbols, Trails, Realms, Overhead Atmosphere, Labels)
  { id: "stamp", label: "World Symbols & Atlas Assets (Place / Sweep-Eraser)", key: "S", icon: <Stamp size={17} /> },
  { id: "world_trail", label: "Trails, Imperial Roads & Sea Lanes", key: "P", icon: <Route size={17} /> },
  { id: "world_region", label: "Political Regions & Kingdoms (Coastline-Clipped)", key: "K", icon: <Flag size={17} /> },
  { id: "world_biome", worldBiomeSubMode: "atmosphere", label: "Atmosphere, Fog & Weather Brush (Overhead Mist & Clouds)", key: "A", icon: <CloudFog size={17} /> },
  { id: "world_label", label: "Curved Map Labels, Scrolls & Name Generator", key: "T", icon: <Type size={17} />, dividerAfter: true },
  // 4. Atlas Style & Ornaments
  { id: "world_theme", label: "Atlas Themes, Coastlines, Compass, Legend & Frame", key: "H", icon: <Palette size={17} />, dividerAfter: true },
  // 5. Campaign & Reference Utilities (followed directly by \ Reference Trace)
  { id: "world_crop", label: "Sub-Region Detail / City / Battlemap Crop & Map Linker", key: "C", icon: <Crop size={17} /> },
  { id: "dm_note", label: "DM-Only Secret Campaign Pin", key: "N", icon: <MapPin size={17} /> },
  { id: "measure", label: "Overland Travel-Time Ruler & Hex / Lat-Lon Grid", key: "M", icon: <Ruler size={17} /> },
];

export const LeftToolRail: React.FC = React.memo(() => {
  const activeTool = useDocumentStore((s) => s.activeTool);
  const terrainMode = useDocumentStore((s) => s.terrainMode);
  const worldBiomeTarget = useDocumentStore((s) => s.worldBiomeTarget);
  const setActiveTool = useDocumentStore((s) => s.setActiveTool);
  const setBrushParams = useDocumentStore((s) => s.setBrushParams);
  const selectWorldBiomeTarget = useDocumentStore((s) => s.selectWorldBiomeTarget);
  const docMode = useDocumentStore(
    (s) => (s.documents.find((d) => d.id === s.activeDocId) ?? s.documents[0]).mode,
  );
  const referencePanelOpen = useDocumentStore((s) => s.referencePanelOpen);
  const hasVisibleRef = useDocumentStore((s) => {
    const d = s.documents.find((x) => x.id === s.activeDocId) ?? s.documents[0];
    return Boolean(d.referenceOverlay?.visible);
  });

  const tools = docMode === "world" ? WORLD_TOOLS : BATTLEMAP_TOOLS;

  return (
    <aside
      className="dc-tool-rail dc-scroll"
      aria-label={docMode === "world" ? "World Atlas Cartography Tools" : "Cartography Tools"}
    >
      {tools.map((t) => {
        const isActive = t.terrainSubMode
          ? activeTool === "terrain" &&
            (t.terrainSubMode === "brush" ? terrainMode === "brush" : terrainMode !== "brush")
          : t.worldBiomeSubMode
            ? activeTool === "world_biome" &&
              (t.worldBiomeSubMode === "atmosphere"
                ? worldBiomeTarget === "atmosphere"
                : worldBiomeTarget !== "atmosphere")
            : activeTool === t.id;
        return (
          <React.Fragment key={`${docMode}-${t.id}-${t.terrainSubMode ?? t.worldBiomeSubMode ?? "main"}`}>
            <button
              type="button"
              className={`dc-tool-btn ${isActive ? "active" : ""}`}
              style={{ position: "relative" }}
              title={`${t.label} (${t.key})`}
              aria-label={`${t.label} (${t.key})`}
              aria-pressed={isActive}
              onClick={() => {
                if (t.terrainSubMode === "brush") {
                  setBrushParams({ terrainMode: "brush" });
                  setActiveTool("terrain");
                } else if (t.terrainSubMode === "fill") {
                  if (terrainMode === "brush") {
                    setBrushParams({ terrainMode: "flood" });
                  }
                  setActiveTool("terrain");
                } else if (t.worldBiomeSubMode === "atmosphere") {
                  selectWorldBiomeTarget("atmosphere");
                  setActiveTool("world_biome");
                } else if (t.worldBiomeSubMode === "ground") {
                  if (worldBiomeTarget === "atmosphere") {
                    selectWorldBiomeTarget("land");
                  }
                  setActiveTool("world_biome");
                } else {
                  setActiveTool(t.id);
                }
              }}
            >
              {t.icon}
              <span
                aria-hidden="true"
                style={{
                  position: "absolute",
                  right: 2,
                  bottom: 1,
                  fontSize: 8.5,
                  lineHeight: 1,
                  fontFamily: "var(--font-mono)",
                  fontWeight: 700,
                  opacity: isActive ? 0.9 : 0.45,
                  pointerEvents: "none",
                }}
              >
                {t.key}
              </span>
            </button>
            {t.dividerAfter && <div className="dc-tool-divider" />}
          </React.Fragment>
        );
      })}

      {/* Quick-toggle Reference & Trace Image Overlay Studio */}
      {docMode !== "world" && <div className="dc-tool-divider" />}
      <button
        type="button"
        className={`dc-tool-btn ${referencePanelOpen ? "active" : ""}`}
        style={{
          position: "relative",
          color: referencePanelOpen ? undefined : hasVisibleRef ? "#38BDF8" : undefined,
        }}
        title="Reference & Trace Overlay Studio (\\ to quick-blink)"
        aria-label="Reference & Trace Overlay Studio"
        aria-pressed={referencePanelOpen}
        onClick={() => useDocumentStore.getState().toggleReferencePanel()}
      >
        <ImageIcon size={17} />
        <span
          aria-hidden="true"
          style={{
            position: "absolute",
            right: 2,
            bottom: 1,
            fontSize: 8.5,
            lineHeight: 1,
            fontFamily: "var(--font-mono)",
            fontWeight: 700,
            opacity: referencePanelOpen || hasVisibleRef ? 0.9 : 0.45,
            pointerEvents: "none",
          }}
        >
          \
        </span>
      </button>
    </aside>
  );
});
