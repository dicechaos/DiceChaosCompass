import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDownToLine,
  ArrowUpToLine,
  Check,
  Circle,
  Dices,
  DoorOpen,
  Droplets,
  Eraser,
  Eye,
  EyeOff,
  Filter,
  FlipHorizontal2,
  FlipVertical2,
  Grid3x3,
  Image as ImageIcon,
  Layers,
  Lightbulb,
  Magnet,
  Maximize2,
  Mountain,
  PaintBucket,
  Paintbrush,
  Pentagon,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Scissors,
  Shield,
  Sparkles,
  Spline,
  Square,
  Sun,
  Waves,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  buildEntranceFadeApron,
  computeCaveGeometry,
  snapEntranceToCavePerimeter,
} from "@/engine/caveEngine";
import { planAutoLightsForDocument } from "@/engine/autoLightEngine";
import { resolveActiveStampAssetId } from "@/engine/vaultToolSync";
import {
  applyStampColorJitter,
  getProcessedTexture,
} from "@/engine/colorShader";
import { clampResizeDeltas } from "@/engine/canvasResize";
import {
  getFontLibraryVersion,
  subscribeFontLibrary,
} from "@/engine/fontLibraryEngine";
import {
  generateWorldName,
  loadCustomNameLists,
} from "@/engine/worldNameGen";
import { WORLD_LABEL_STYLE_PRESETS } from "@/engine/worldThemes";
import {
  magicFillRegionOnRaster,
  referencePixelToWorldCell,
  simplifyPolylineRdp,
  smoothPolyline3Pt,
  traceCoastlineLivewire,
  traceRiverOnRaster,
  worldCellToReferencePixel,
  type WorldMaskPatchAction,
} from "@/engine/worldVectorizeEngine";
import {
  applyGroupTransformToObject,
  collectMarqueeObjects,
  collectMarqueeWorldEntities,
  computeSafeGroupScale,
  describeMultiWorldEntities,
  getGroupBounds,
  getWorldEntitiesBounds,
  isMultiWorldEntityKind,
  resolveMultiSelectedObjects,
  type GroupRect2D,
  type MarqueeHitMode,
  type MultiWorldEntityRef,
} from "@/engine/groupTransform";
import {
  clampObjectMorphOffset,
  getObjectMorphGuideLocal,
  getObjectMorphHandleLocal,
  hasActiveObjectMorph,
  hitTestMorphedObjectPoint,
  normalizeObjectMorph,
  resolveObjectMorphAxis,
} from "@/engine/objectMorphEngine";
import {
  buildDmNoteNumberMap,
  computeDmNotePinBounds,
  DM_NOTE_BADGES,
  DM_NOTE_BADGE_META,
  drawDmNotePinCanvas,
  getDmNoteBadgeMeta,
  isDefaultBadgeColor,
} from "@/engine/dmNoteMeta";
import {
  computeDefaultWallEdgeBulge,
  convertLegacyWallCurveToSegments,
  distanceToWall,
  findNearestWallSnap,
  getSegmentMidpointPoint,
  getWallSegmentArcInfo,
  getWallSegmentCount,
  hasWallSegmentCurves,
  insertWallVertexWithCurves,
  normalizeWallSegmentCurves,
  pointInPolygon,
  removeWallVertexWithCurves,
  sampleCatmullRom,
  sampleWallPoints,
  sampleWallSegmentArc,
  snapPoint,
  snapWallSegmentSagitta,
} from "@/engine/geometry";
import {
  formatBattlemapRulerLabel,
  formatCanvasHudBadge,
} from "@/engine/mapPresets";
import { ROOM_ARCHETYPES } from "@/engine/smartScatterEngine";
import {
  buildUnsupportedFileToast,
  classifyImportFile,
} from "@/engine/importRouting";
import {
  computeCanvasExpansionForOverlay,
  drawReferenceOverlayCanvas,
  drawReferenceTransformHandles,
  ensureReferenceSurface,
  getOverlayScreenGeometry,
  hitTestCurtainDivider,
  hitTestReferenceOverlayHandles,
  importReferenceImageFile,
  subscribeReferenceSurfaces,
  type ReferenceHandleHit,
} from "@/engine/referenceOverlayEngine";
import {
  buildBoxRoofParams,
  computeAutoRoomRoof,
  computeRoofGeometry,
  getRoofWidthHandles,
  pointInRoof,
} from "@/engine/roofEngine";
import {
  collectAllDocAssetUrls,
  drawObjectStamp,
  drawRoofStructure,
  drawSinglePath,
  drawSinglePortal,
  drawSingleWall,
  getTerrainPreviewPattern,
  renderMapScene,
  resolveAssetUrl,
  stampTerrainLiveMaskSegment,
  texturePool,
} from "@/engine/sceneRenderer";
import { describeSelection } from "@/engine/selectionInfo";
import {
  findPreferredLayerForKind,
  getMoveTargetLayers,
  resolveWorldEntityLayerId,
  resolveWorldLabelLayerId,
  resolveWorldOverlayLayerId,
  type WorldCartographyLayerKind,
} from "@/engine/layerMeta";
import {
  computeTacticalAoEMetrics,
  computeTacticalPathMetrics,
} from "@/engine/tacticalMeasure";
import {
  buildFloorBarrierGrid,
  computeSmartFloodFill,
  hitTestTerrainAtPoint,
  makeRectPolygon,
  sampleTerrainStrokePolygon,
} from "@/engine/terrainFill";
import {
  buildBoxWallPoints,
  buildCircleOrPolygonWallPoints,
  buildCorridorWalls,
  buildThreePointArcWallPoints,
  computeArcLengthAtPoint,
  computeVertexArcLength,
  computeWallRotateGizmo,
  constrainAngle45Deg,
  findAttachedWallPortals,
  findWallCutHit,
  findWallSnapTarget,
  getWallBoundsAndPivot,
  rotateWallPointsAroundPivot,
  syncPortalsForWallEdit,
  type WallBoundsAndPivot,
} from "@/engine/wallEngine";
import {
  buildRiverPolygon,
  createLiveWaterSculptSession,
  pointInWaterRegion,
  stepLiveWaterSculptSession,
  type LiveWaterSculptSession,
} from "@/engine/waterEngine";
import {
  buildMeanderingRiverGeometry,
  buildWorldSymbolAutoWashStroke,
  createLiveWorldSculptSession,
  finalizeLiveWorldSculptSession,
  findWorldSymbolFamilyVariants,
  formatOverlandTravelMeasure,
  getWorldLabelBoundsCells,
  hitTestWorldLabel,
  hitTestWorldRegion,
  hitTestWorldRiver,
  hitTestWorldTrail,
  isPointOnLand,
  pickNextWorldVariant,
  sampleWorldBiomeColor,
  stepLiveWorldSculptSession,
  unionWorldGridDirtyRects,
  type LiveWorldSculptSession,
  type WorldGridDirtyRect,
} from "@/engine/worldEngine";
import {
  adoptCommittedWorldSculptOnPlate,
  areScaleBarAndLegendPaired,
  drawSingleWorldSubMapPin,
  drawWorldLabel,
  drawWorldSymbol,
  drawWorldTrail,
  getActiveWorldLandMask,
  getCachedWorldOverviewCanvas,
  getWorldCompassBoundsCells,
  getWorldLegendBoundsCells,
  getWorldScaleBarBoundsCells,
  hitTestWorldOverlay,
  patchActiveWorldPlateForLiveSculpt,
  renderWorldMapScene,
  restorePlateAfterAbortedSculpt,
  settleWorldSculptHighQuality,
  stampWorldBiomeLiveSegment,
  type WorldOverlayKind,
  type WorldOverlayRectCells,
} from "@/engine/worldRenderer";
import { expandTemplateAtPoint } from "@/data/objectTemplates";
import { useDocumentStore, type SelectionRef } from "@/store/documentStore";
import { useVaultStore } from "@/store/vaultStore";
import type { ContextMenuEntry } from "@/ui/common/ContextMenu";
import {
  DmNoteHoverCard,
  DmNoteQuickEditorPopover,
} from "@/ui/workspace/DmNotePopover";
import { ElevationRail } from "@/ui/workspace/ElevationRail";
import { ReferenceOverlayPanel } from "@/ui/workspace/ReferenceOverlayPanel";
import { WorldCropActionPopover } from "@/ui/workspace/WorldCropActionPopover";
import { WORLD_TRAVEL_LEGEND_PRESETS } from "@/ui/workspace/WorldOverlayEditor";
import type {
  CaveDrawMode,
  DcMapDocument,
  DmNotePin,
  LightNode,
  ObjectMorph,
  Point2D,
  PortalNode,
  RoofDrawMode,
  RoofStructure,
  RoofStyle,
  TerrainEraseShape,
  TerrainMode,
  TerrainReplaceScope,
  WorldTrail,
  TerrainStroke,
  WallDrawMode,
  WallPolygonShape,
  WallSplitSubMode,
  WaterDrawMode,
  WorldLabel,
  WorldLabelBoxStyle,
  WorldLabelCategory,
  WorldLandBrushMode,
} from "@/types/map";

const WORLD_LABEL_CATEGORY_OPTIONS: Array<{ id: WorldLabelCategory; label: string }> = [
  { id: "continent", label: "Continent" },
  { id: "ocean", label: "Ocean / Sea" },
  { id: "region", label: "Region / Kingdom" },
  { id: "city", label: "City / Settlement" },
  { id: "river", label: "River / Waterway" },
  { id: "mountain", label: "Mountain Range" },
  { id: "banner", label: "Title Banner" },
];

const WORLD_LABEL_BOX_STYLE_OPTIONS: Array<{ id: WorldLabelBoxStyle; label: string }> = [
  { id: "none", label: "None (Clean Text)" },
  { id: "scroll", label: "Scroll Cartouche" },
  { id: "banner", label: "Heraldic Banner" },
  { id: "ribbon", label: "Waving Ribbon" },
  { id: "plaque", label: "Engraved Plaque" },
];

interface WorldLabelGizmoScreen {
  anchorX: number;
  anchorY: number;
  cx: number;
  cy: number;
  halfWPx: number;
  halfHPx: number;
  rotRad: number;
  topEdgeX: number;
  topEdgeY: number;
  rotateX: number;
  rotateY: number;
  editPill: { cx: number; cy: number; w: number; h: number };
}

function getWorldLabelGizmoScreen(
  lb: WorldLabel,
  cam: { x: number; y: number; cellPx: number },
  overrides?: { x?: number; y?: number; rotationDeg?: number },
): WorldLabelGizmoScreen {
  const lx = overrides?.x ?? lb.x;
  const ly = overrides?.y ?? lb.y;
  const rotDeg = overrides?.rotationDeg ?? lb.rotationDeg;
  const bounds = getWorldLabelBoundsCells(lb, cam.cellPx);
  const anchorX = cam.x + lx * cam.cellPx;
  const anchorY = cam.y + ly * cam.cellPx;
  const rotRad = (rotDeg * Math.PI) / 180;
  const cos = Math.cos(rotRad);
  const sin = Math.sin(rotRad);
  const offYPx = bounds.centerOffsetYCells * cam.cellPx;
  const cx = anchorX - offYPx * sin;
  const cy = anchorY + offYPx * cos;
  const halfWPx = Math.max(16, bounds.halfWCells * cam.cellPx + 5);
  const halfHPx = Math.max(11, bounds.halfHCells * cam.cellPx + 4);
  const stalkPx = 22;
  const topEdgeX = cx + halfHPx * sin;
  const topEdgeY = cy - halfHPx * cos;
  const rotateX = cx + (halfHPx + stalkPx) * sin;
  const rotateY = cy - (halfHPx + stalkPx) * cos;
  const maxDeltaY = Math.abs(halfWPx * sin) + Math.abs(halfHPx * cos);
  return {
    anchorX,
    anchorY,
    cx,
    cy,
    halfWPx,
    halfHPx,
    rotRad,
    topEdgeX,
    topEdgeY,
    rotateX,
    rotateY,
    editPill: { cx, cy: cy + maxDeltaY + 16, w: 56, h: 20 },
  };
}

interface MapCanvasProps {
  onOpenContextMenu: (
    x: number,
    y: number,
    ariaLabel: string,
    entries: ContextMenuEntry[],
  ) => void;
}

interface CurveEditableShape {
  points: Point2D[];
  closed: boolean;
  curved: boolean;
  segmentCurves?: Array<number | null>;
  noun: string;
  minPoints: number;
  locked: boolean;
}

function resolveCurveEditableEntity(
  d: DcMapDocument,
  sel: SelectionRef | null,
): CurveEditableShape | null {
  if (!sel) return null;
  if (sel.kind === "world_river") {
    const r = d.world?.rivers.find((x) => x.id === sel.id);
    return r
      ? {
          points: r.points,
          closed: false,
          curved: r.curved,
          segmentCurves: r.segmentCurves,
          noun: "Span",
          minPoints: 2,
          locked: false,
        }
      : null;
  }
  if (sel.kind === "world_trail") {
    const t = d.world?.trails.find((x) => x.id === sel.id);
    return t
      ? {
          points: t.points,
          closed: false,
          curved: t.curved,
          segmentCurves: t.segmentCurves,
          noun: "Segment",
          minPoints: 2,
          locked: false,
        }
      : null;
  }
  if (sel.kind === "world_region") {
    const rg = d.world?.regions.find((x) => x.id === sel.id);
    return rg
      ? {
          points: rg.polygon,
          closed: true,
          curved: Boolean(rg.curved),
          segmentCurves: rg.segmentCurves,
          noun: "Border",
          minPoints: 3,
          locked: false,
        }
      : null;
  }
  const layer = d.layers.find((l) => l.id === sel.layerId);
  if (!layer) return null;
  if (sel.kind === "wall") {
    const w = layer.walls?.find((x) => x.id === sel.id);
    return w
      ? {
          points: w.points,
          closed: w.closed,
          curved: w.curved,
          segmentCurves: w.segmentCurves,
          noun: "Section",
          minPoints: 2,
          locked: layer.locked,
        }
      : null;
  }
  if (sel.kind === "path") {
    const p = layer.paths?.find((x) => x.id === sel.id);
    return p
      ? {
          points: p.points,
          closed: false,
          curved: p.curved !== false,
          segmentCurves: p.segmentCurves,
          noun: "Section",
          minPoints: 2,
          locked: layer.locked,
        }
      : null;
  }
  if (sel.kind === "roof") {
    const rf = layer.roofs?.find((x) => x.id === sel.id);
    if (!rf || rf.style === "cone") return null;
    return {
      points: rf.points,
      closed: false,
      curved: Boolean(rf.curved),
      segmentCurves: rf.segmentCurves,
      noun: "Ridge",
      minPoints: 2,
      locked: layer.locked,
    };
  }
  if (sel.kind === "water") {
    const wr = layer.waterRegions?.find((x) => x.id === sel.id);
    return wr
      ? {
          points: wr.points,
          closed: wr.shape !== "river",
          curved: wr.curved ?? wr.kind !== "chasm",
          segmentCurves: wr.segmentCurves,
          noun: wr.shape === "river" ? "Channel" : "Shore",
          minPoints: wr.shape !== "river" ? 3 : 2,
          locked: layer.locked,
        }
      : null;
  }
  return null;
}

function patchCurveEditablePoints(
  st: ReturnType<typeof useDocumentStore.getState>,
  sel: SelectionRef,
  points: Point2D[],
  segmentCurves: Array<number | null> | undefined,
  recordHistory: boolean,
) {
  if (sel.kind === "wall") {
    st.updateWall(sel.layerId, sel.id, { points, segmentCurves }, recordHistory);
  } else if (sel.kind === "path") {
    st.updatePath(sel.layerId, sel.id, { points, segmentCurves }, recordHistory);
  } else if (sel.kind === "roof") {
    st.updateRoof(sel.layerId, sel.id, { points, segmentCurves }, recordHistory);
  } else if (sel.kind === "water") {
    st.updateWaterRegion(sel.layerId, sel.id, { points, segmentCurves }, recordHistory);
  } else if (sel.kind === "world_river") {
    st.updateWorldRiver(sel.id, { points, segmentCurves }, recordHistory);
  } else if (sel.kind === "world_trail") {
    st.updateWorldTrail(sel.id, { points, segmentCurves }, recordHistory);
  } else if (sel.kind === "world_region") {
    st.updateWorldRegion(sel.id, { polygon: points, segmentCurves }, recordHistory);
  }
}

interface SectionContextOptions {
  vertexIndex?: number;
  insertPoint?: Point2D;
  splitArcLength?: number;
  splitKind?: "wall" | "path" | "world_river" | "world_trail";
  breachWidthCells?: number;
  locked?: boolean;
  wholeLabel?: string;
  wholeHasAnyCurve?: boolean;
  onToggleWholeCurve?: () => void;
}

function buildSectionCurveContextEntries(
  st: ReturnType<typeof useDocumentStore.getState>,
  sel: SelectionRef,
  shape: CurveEditableShape,
  clickedSegIdx: number,
  opts?: SectionContextOptions,
): ContextMenuEntry[] {
  const entries: ContextMenuEntry[] = [];
  const segCount = getWallSegmentCount(shape.points, shape.closed);
  const idx = segCount > 0 ? Math.max(0, Math.min(segCount - 1, clickedSegIdx)) : 0;
  const locked = Boolean(opts?.locked || shape.locked);
  const splitKind = opts?.splitKind;
  const splitLabelNoun =
    splitKind === "wall"
      ? "Wall"
      : splitKind === "path"
        ? "Line / Path"
        : splitKind === "world_river"
          ? "River"
          : splitKind === "world_trail"
            ? "Route"
            : "Shape";

  const triggerSplitAt = (arcLen: number) => {
    if (splitKind === "wall") {
      st.splitWallAt(sel.layerId, sel.id, arcLen);
    } else if (splitKind === "path") {
      st.splitPathAt(sel.layerId, sel.id, arcLen);
    } else if (splitKind === "world_river") {
      st.splitWorldVectorAt("world_river", sel.id, arcLen);
    } else if (splitKind === "world_trail") {
      st.splitWorldVectorAt("world_trail", sel.id, arcLen);
    }
  };

  if (!locked) {
    if (opts?.vertexIndex !== undefined) {
      const vIdx = opts.vertexIndex;
      const canSplitAtThisNode =
        Boolean(splitKind) &&
        (shape.closed || (vIdx > 0 && vIdx < shape.points.length - 1));
      if (canSplitAtThisNode) {
        const vArc = computeVertexArcLength(shape, vIdx);
        if (vArc) {
          entries.push({
            type: "item",
            id: "split-at-vtx",
            label: shape.closed
              ? "Open Loop Seam at This Node"
              : `Split ${splitLabelNoun} at This Node`,
            onSelect: () => triggerSplitAt(vArc.arcLength),
          });
        }
      }
      if (shape.points.length > shape.minPoints) {
        entries.push({
          type: "item",
          id: "rm-curve-vtx",
          label: "Remove This Node",
          shortcut: "Alt+Click",
          onSelect: () => {
            const removed = removeWallVertexWithCurves(shape, vIdx);
            patchCurveEditablePoints(st, sel, removed.points, removed.segmentCurves, true);
            st.setSelectedWallSegmentIndex(null);
            st.pushToast("Removed node");
          },
        });
      }
      if (entries.length > 0) {
        entries.push({ type: "separator" });
      }
    } else if (segCount > 0) {
      const insertPt = opts?.insertPoint ?? getSegmentMidpointPoint(shape, idx) ?? undefined;
      entries.push({
        type: "item",
        id: "add-curve-vtx",
        label: "Add Node Here",
        shortcut: "Drag +",
        onSelect: () => {
          st.insertEntityVertexAt(sel, idx, insertPt, true);
        },
      });
      if (splitKind && opts?.splitArcLength !== undefined) {
        const arcLen = opts.splitArcLength;
        entries.push({
          type: "item",
          id: "split-at-edge",
          label: shape.closed
            ? "Open Loop Seam Here"
            : `Split ${splitLabelNoun} Here`,
          onSelect: () => triggerSplitAt(arcLen),
        });
        if (splitKind === "wall") {
          const bw = opts.breachWidthCells ?? st.wallBreachWidthCells;
          entries.push({
            type: "item",
            id: "breach-at-edge",
            label: `Carve Breach Here (${bw.toFixed(1)} sq)`,
            onSelect: () => st.breachWallAt(sel.layerId, sel.id, arcLen, bw),
          });
        }
      }
      entries.push({ type: "separator" });
    }
  }

  if (segCount <= 0) return entries;
  const eff = convertLegacyWallCurveToSegments(shape);
  const segSag = eff[idx] ?? 0;
  const segIsCurved = Math.abs(segSag) >= 0.04;
  const segNum = idx + 1;
  const noun = shape.noun;

  entries.push({
    type: "item",
    id: "ent-seg-toggle",
    label: segIsCurved
      ? `Straighten ${noun} #${segNum}`
      : `Curve ${noun} #${segNum} (90° Arch)`,
    shortcut: "C",
    onSelect: () => {
      const nowCurved = st.toggleEntitySegmentCurve(sel, idx, "90");
      st.pushToast(
        nowCurved
          ? `Curved ${noun.toLowerCase()} #${segNum} — drag purple handle to reshape`
          : `Straightened ${noun.toLowerCase()} #${segNum}`,
        "success",
      );
    },
  });

  const moreCurveItems: Extract<ContextMenuEntry, { type: "submenu" }>["items"] = [];
  if (segIsCurved) {
    const segA = shape.points[idx];
    const segB = shape.points[(idx + 1) % shape.points.length];
    const segArcInfo = getWallSegmentArcInfo(segA, segB, segSag);
    const isAlreadySemi = Math.abs(segArcInfo.sweepDeg - 180) <= 4;
    moreCurveItems.push(
      {
        id: "ent-seg-flip",
        label: `Flip ${noun} #${segNum} Curve (Inward ↔ Outward)`,
        onSelect: () => {
          st.flipEntitySegmentCurve(sel, idx);
          st.pushToast(`Flipped ${noun.toLowerCase()} #${segNum} curve direction`);
        },
      },
      {
        id: isAlreadySemi ? "ent-seg-90" : "ent-seg-180",
        label: isAlreadySemi
          ? `Snap ${noun} #${segNum} to 90° Arch`
          : `Snap ${noun} #${segNum} to 180° Semicircle`,
        onSelect: () => {
          const sign = segSag >= 0 ? 1 : -1;
          const ratio = isAlreadySemi ? 0.20710678 : 0.5;
          st.setEntitySegmentCurve(sel, idx, sign * segArcInfo.chord * ratio, true);
          st.pushToast(
            isAlreadySemi
              ? `Snapped ${noun.toLowerCase()} #${segNum} to 90° arch`
              : `Snapped ${noun.toLowerCase()} #${segNum} to 180° semicircle`,
          );
        },
      },
    );
  } else {
    moreCurveItems.push({
      id: "ent-seg-180-new",
      label: `Curve ${noun} #${segNum} Into 180° Semicircle`,
      onSelect: () => {
        const bulge = computeDefaultWallEdgeBulge(shape, idx, "180");
        st.setEntitySegmentCurve(sel, idx, bulge, true);
        st.pushToast(`Curved ${noun.toLowerCase()} #${segNum} into 180° semicircle`, "success");
      },
    });
  }

  if (opts?.wholeLabel && opts?.onToggleWholeCurve) {
    moreCurveItems.push(
      { type: "separator" },
      {
        id: "ent-whole-curve",
        label: opts.wholeHasAnyCurve
          ? `Straighten Entire ${opts.wholeLabel}`
          : `Smooth Entire ${opts.wholeLabel} Into Curve`,
        onSelect: opts.onToggleWholeCurve,
      },
    );
  }

  entries.push({
    type: "submenu",
    id: "ent-more-curve",
    label: "More Curve Options",
    items: moreCurveItems,
  });
  entries.push({ type: "separator" });
  return entries;
}

const TOOL_HINTS: Record<string, string> = {
  select: "Click Prop, Wall, Line, Roof, Water or World Shape · Drag + or Right-click to Add Node / Split · Shift+Drag or Double-Click + to curve · Drag gold dots to reshape",
  terrain: "1 Brush · 2 Smart Fill · 3 Replace · 4 Rect · 5 Polygon · 6 Erase · Alt+Click samples existing floor texture · Alt+Wheel resizes",
  cave: "Paint organic Caves or drag Dungeon Rooms (auto-walls & shadows!) · Use Entrance mode to open mouths with fade-to-terrain · Alt+Wheel resizes",
  water: "Click points to trace Water / Abyss polygon · Double-click or Right-click to finish",
  wall: "Click points to draw Walls · C toggles Straight/Curved · Alt+Wheel thickness · Hold Alt to disable snap",
  portal: "Hover near any wall to inset Door/Window/Gate · X flips swing side (In/Out) · Y flips hinge (Left/Right) · Alt+Wheel width",
  path: "Click points to draw Lines/Tracks/Stairs · Press C mid-line to curve next section · Shift locks 45°/90° or snaps 90°/180° arc · Alt+Wheel width",
  roof: "Click ridge points (like Path), drag Box/Turret, or 1-click Auto-Roof Room · 1–4 Modes · Alt+Wheel span · Shift+Wheel sun · C Curve · X Flip Slope",
  stamp: "Click to stamp Asset · Alt+Wheel scales preview · Shift+Wheel (or Q/E) rotates · X flips · Hold Alt for free snap",
  template: "Click to stamp entire Premade Object Group · Alt+Wheel or [ / ] scales · Shift+Wheel (or Q/E) rotates · Pick or save groups in Templates",
  scatter: "Click polygon points to define Smart Scatter Zone · Double-click or Right-click to populate",
  light: "Click any light bulb to select & drag · Drag cyan arrow to aim · Drag cyan ring sliders to adjust cone angle · Drag gold ring knob to resize radius",
  dm_note: "Click map to pin & edit · Shift+Click quick-drop · Click/drag existing pin to move · 1–8 switch badge · Double-click any pin to edit",
  measure: "Click & drag to measure tactical distance (squares, feet/meters, and TV/Print physical inches)",
  world_land: "Drag to sculpt fractal coastlines (1 Raise · 2 Lower · 3 Smooth · 4 Lake · 5 Fill Lake) · Hold Alt to flip Raise/Lower · [ / ] or Alt+Wheel resizes",
  world_biome: "Drag to paint land-clipped watercolor biomes (never spills into ocean!) · Pick swatches in Inspector · [ / ] or Alt+Wheel resizes",
  world_river: "Click points from mountain spring to coast · Double-click or Enter to finish tapered meandering river",
  world_trail: "Click points for roads, caravan trails, railroads, or sea lanes · Double-click or Enter to finish",
  world_region: "Click vertices to outline a kingdom or realm (clips cleanly to coastlines!) · Click start dot or Double-click to close",
  world_label: "Click existing label to select/drag · Dbl-click (or Enter) to edit · Click empty space (or Alt+Click) to stamp · Right-click for options",
  world_crop: "Drag a rectangle over any region to create a Regional Atlas, City Map, Linked Battlemap, Link Existing Map, or Undoable Crop!",
  world_theme: "Customize Atlas Theme, Coastline Effects, Compass Rose, Scale Bar, Overland Grid & Ornamental Frame in the right Inspector",
};

function drawCanvasCroppedToScreen(
  ctx: CanvasRenderingContext2D,
  src: HTMLCanvasElement,
  destX: number,
  destY: number,
  destW: number,
  destH: number,
  cw: number,
  ch: number,
) {
  if (destW <= 0 || destH <= 0 || src.width <= 0 || src.height <= 0) return;
  const vx0 = Math.max(0, destX);
  const vy0 = Math.max(0, destY);
  const vx1 = Math.min(cw, destX + destW);
  const vy1 = Math.min(ch, destY + destH);
  const vw = vx1 - vx0;
  const vh = vy1 - vy0;
  if (vw <= 0 || vh <= 0) return;
  const sx = ((vx0 - destX) / destW) * src.width;
  const sy = ((vy0 - destY) / destH) * src.height;
  const sw = (vw / destW) * src.width;
  const sh = (vh / destH) * src.height;
  ctx.drawImage(src, sx, sy, sw, sh, vx0, vy0, vw, vh);
}

const ZoomControlsHud: React.FC<{
  isWorld: boolean;
  onAdjustZoom: (factor: number) => void;
  onSetZoomPercent: (pct: number) => void;
  onFitToScreen: () => void;
}> = React.memo(({ isWorld, onAdjustZoom, onSetZoomPercent, onFitToScreen }) => {
  const zoomPercent = useDocumentStore((s) => s.zoomPercent);
  return (
    <>
      <button
        type="button"
        className="dc-mini-icon-btn"
        aria-label="Zoom out"
        onClick={() => onAdjustZoom(0.8)}
      >
        <ZoomOut size={14} />
      </button>
      <button
        type="button"
        className="dc-mini-icon-btn"
        aria-label="Cycle zoom preset"
        title="Click to cycle crisp detail zoom (100% -> 250% -> 500% -> 900% -> Fit)"
        onClick={() => {
          if (zoomPercent < 95) onSetZoomPercent(100);
          else if (zoomPercent < 220) onSetZoomPercent(250);
          else if (zoomPercent < 460) onSetZoomPercent(500);
          else if (zoomPercent < 820) onSetZoomPercent(900);
          else onFitToScreen();
        }}
        style={{
          fontFamily: "var(--font-mono)",
          fontSize: 11,
          color: "var(--text-secondary)",
          minWidth: 46,
          padding: "0 6px",
          width: "auto",
        }}
      >
        {zoomPercent}%
      </button>
      <button
        type="button"
        className="dc-mini-icon-btn"
        aria-label="Zoom in"
        onClick={() => onAdjustZoom(1.25)}
      >
        <ZoomIn size={14} />
      </button>
      {isWorld && (
        <button
          type="button"
          className="dc-mini-icon-btn"
          aria-label="Detail zoom 400%"
          title="Jump to 400% Micro-Detail Editing Zoom"
          onClick={() => onSetZoomPercent(400)}
          style={{
            fontFamily: "var(--font-mono)",
            fontSize: 10,
            padding: "0 6px",
            width: "auto",
            color: zoomPercent >= 350 ? "var(--accent-gold)" : "var(--text-secondary)",
          }}
        >
          4×
        </button>
      )}
      <button
        type="button"
        className="dc-mini-icon-btn"
        aria-label="Fit map to screen"
        title="Fit Map to Screen (F)"
        onClick={onFitToScreen}
      >
        <Maximize2 size={13} />
      </button>
    </>
  );
});

export const MapCanvas: React.FC<MapCanvasProps> = React.memo(({ onOpenContextMenu }) => {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const battlemapOverviewRef = useRef<{
    canvas: HTMLCanvasElement;
    doc: typeof doc | null;
    docId: string;
    contentKey: string;
  } | null>(null);
  const worldOverviewCompositeRef = useRef<{
    canvas: HTMLCanvasElement;
    doc: typeof doc | null;
    docId: string;
    contentKey: string;
  } | null>(null);
  const viewportCacheRef = useRef<{
    canvas: HTMLCanvasElement;
    doc: typeof doc | null;
    mode: "battlemap" | "world";
    contentKey: string;
    cellX0: number;
    cellY0: number;
    cellX1: number;
    cellY1: number;
    cellPx: number;
    dpr: number;
    interactive: boolean;
  } | null>(null);
  const wheelZoomingRef = useRef(false);
  const wheelSettleTimerRef = useRef<number | null>(null);
  const lastZoomSyncMsRef = useRef(0);

  const doc = useDocumentStore((s) =>
    s.documents.find((d) => d.id === s.activeDocId) ?? s.documents[0],
  );
  const activeTool = useDocumentStore((s) => s.activeTool);
  const snapMode = useDocumentStore((s) => s.snapMode);
  const dmViewMode = useDocumentStore((s) => s.dmViewMode);
  const dmPinDisplayStyle = useDocumentStore((s) => s.dmPinDisplayStyle);
  const dmNoteDefaultBadge = useDocumentStore((s) => s.dmNoteDefaultBadge);
  const dmNoteDefaultColorHex = useDocumentStore((s) => s.dmNoteDefaultColorHex);
  const dmNoteEditorTarget = useDocumentStore((s) => s.dmNoteEditorTarget);
  const showVttOverlay = useDocumentStore((s) => s.showVttOverlay);
  const showScatterOutlines = useDocumentStore((s) => s.showScatterOutlines);
  const showOnionSkin = useDocumentStore((s) => s.showOnionSkin);
  const ghostOptions = useDocumentStore((s) => s.ghostOptions);
  const isolateActiveFloor = useDocumentStore((s) => s.isolateActiveFloor);
  const lockLowerFloors = useDocumentStore((s) => s.lockLowerFloors);
  const selection = useDocumentStore((s) => s.selection);
  const selectedWallSegmentIndex = useDocumentStore((s) => s.selectedWallSegmentIndex);
  const activeMorphObjectId = useDocumentStore((s) => s.activeMorphObjectId);
  const preferences = useDocumentStore((s) => s.preferences);
  const canvasEdgeResizeMode = useDocumentStore((s) => s.canvasEdgeResizeMode);
  const referencePanelOpen = useDocumentStore((s) => s.referencePanelOpen);
  const referencePeekHeld = useDocumentStore((s) => s.referencePeekHeld);
  const referenceAlignState = useDocumentStore((s) => s.referenceAlignState);
  const [refSurfaceVersion, setRefSurfaceVersion] = useState(0);
  const [fontLibVersion, setFontLibVersion] = useState(() => getFontLibraryVersion());
  const [inlineLabelEdit, setInlineLabelEdit] = useState<{
    id: string;
    text: string;
  } | null>(null);
  const inlineLabelInputRef = useRef<HTMLTextAreaElement>(null);
  const [hoveredRefHandle, setHoveredRefHandle] = useState<ReferenceHandleHit>(null);
  const [hoveredCurtain, setHoveredCurtain] = useState(false);
  const [pendingWorldCropRect, setPendingWorldCropRect] = useState<{
    x0: number;
    y0: number;
    x1: number;
    y1: number;
  } | null>(null);
  const pendingWorldCropRectRef = useRef<{
    x0: number;
    y0: number;
    x1: number;
    y1: number;
  } | null>(null);
  pendingWorldCropRectRef.current = pendingWorldCropRect;

  useEffect(() => {
    setPendingWorldCropRect(null);
  }, [doc.id, doc.activeLevelId, activeTool]);

  const activeReferenceOverlay = useMemo(() => {
    if (!dmViewMode) return null;
    const ov = doc.referenceOverlay;
    if (!ov || !ov.visible) return null;
    if (doc.mode !== "world" && ov.levelId && ov.levelId !== doc.activeLevelId) return null;
    return ov;
  }, [dmViewMode, doc.referenceOverlay, doc.mode, doc.activeLevelId]);

  const activeWallAssetId = useDocumentStore((s) => s.activeWallAssetId);
  const activePathAssetId = useDocumentStore((s) => s.activePathAssetId);
  const activePortalAssetId = useDocumentStore((s) => s.activePortalAssetId);
  const activeTerrainAssetId = useDocumentStore((s) => s.activeTerrainAssetId);
  const terrainMode = useDocumentStore((s) => s.terrainMode);
  const terrainTextureScale = useDocumentStore((s) => s.terrainTextureScale);
  const terrainPolygonCurved = useDocumentStore((s) => s.terrainPolygonCurved);
  const terrainReplaceScope = useDocumentStore((s) => s.terrainReplaceScope);
  const terrainEraseShape = useDocumentStore((s) => s.terrainEraseShape);
  const terrainBarrierWalls = useDocumentStore((s) => s.terrainBarrierWalls);
  const terrainBarrierCaves = useDocumentStore((s) => s.terrainBarrierCaves);
  const terrainBarrierWater = useDocumentStore((s) => s.terrainBarrierWater);
  const caveDrawMode = useDocumentStore((s) => s.caveDrawMode);
  const caveFloorAssetId = useDocumentStore((s) => s.caveFloorAssetId);
  const caveBrushRadiusCells = useDocumentStore((s) => s.caveBrushRadiusCells);
  const waterDrawMode = useDocumentStore((s) => s.waterDrawMode);
  const waterTextureAssetId = useDocumentStore((s) => s.waterTextureAssetId);
  const waterBrushRadiusCells = useDocumentStore((s) => s.waterBrushRadiusCells);
  const waterRiverWidthCells = useDocumentStore((s) => s.waterRiverWidthCells);
  const waterCurved = useDocumentStore((s) => s.waterCurved);
  const caveUndergroundFill = useDocumentStore((s) => s.caveUndergroundFill);
  const caveEntranceWidthCells = useDocumentStore((s) => s.caveEntranceWidthCells);
  const caveEntranceFadeCells = useDocumentStore((s) => s.caveEntranceFadeCells);
  const wallDrawMode = useDocumentStore((s) => s.wallDrawMode);
  const wallPolygonShape = useDocumentStore((s) => s.wallPolygonShape);
  const wallBoxRotationDeg = useDocumentStore((s) => s.wallBoxRotationDeg);
  const wallSnapToWalls = useDocumentStore((s) => s.wallSnapToWalls);
  const wallSplitSubMode = useDocumentStore((s) => s.wallSplitSubMode);
  const wallBreachWidthCells = useDocumentStore((s) => s.wallBreachWidthCells);
  const wallCorridorWidthCells = useDocumentStore((s) => s.wallCorridorWidthCells);
  const wallCorridorCapEnds = useDocumentStore((s) => s.wallCorridorCapEnds);
  const wallThicknessCells = useDocumentStore((s) => s.wallThicknessCells);
  const wallBlocksLight = useDocumentStore((s) => s.wallBlocksLight);
  const wallAutoFillClosed = useDocumentStore((s) => s.wallAutoFillClosed);
  const wallCurved = useDocumentStore((s) => s.wallCurved);
  const pathCurved = useDocumentStore((s) => s.pathCurved);
  const pathWidthCells = useDocumentStore((s) => s.pathWidthCells);
  const pathFlipSide = useDocumentStore((s) => s.pathFlipSide);
  const pathTaperEnds = useDocumentStore((s) => s.pathTaperEnds);
  const pathFadeEnds = useDocumentStore((s) => s.pathFadeEnds);
  const pathBlocksScatter = useDocumentStore((s) => s.pathBlocksScatter);
  const roofDrawMode = useDocumentStore((s) => s.roofDrawMode);
  const roofStyle = useDocumentStore((s) => s.roofStyle);
  const activeRoofAssetId = useDocumentStore((s) => s.activeRoofAssetId);
  const roofWidthCells = useDocumentStore((s) => s.roofWidthCells);
  const roofCurved = useDocumentStore((s) => s.roofCurved);
  const roofFlipSlope = useDocumentStore((s) => s.roofFlipSlope);
  const roofOverhangCells = useDocumentStore((s) => s.roofOverhangCells);
  const roofRotateBoxRidge = useDocumentStore((s) => s.roofRotateBoxRidge);
  const worldLandMode = useDocumentStore((s) => s.worldLandMode);
  const worldLandRadiusCells = useDocumentStore((s) => s.worldLandRadiusCells);
  const worldLandStrength = useDocumentStore((s) => s.worldLandStrength);
  const uiScrubbing = useDocumentStore((s) => s.uiScrubbing);
  const worldBiomeColorHex = useDocumentStore((s) => s.worldBiomeColorHex);
  const worldBiomeRadiusCells = useDocumentStore((s) => s.worldBiomeRadiusCells);
  const worldRiverStartWidth = useDocumentStore((s) => s.worldRiverStartWidth);
  const worldRiverEndWidth = useDocumentStore((s) => s.worldRiverEndWidth);
  const worldRiverCurved = useDocumentStore((s) => s.worldRiverCurved);
  const worldRiverClipToLand = useDocumentStore((s) => s.worldRiverClipToLand);
  const worldTrailCurved = useDocumentStore((s) => s.worldTrailCurved);
  const worldLabelText = useDocumentStore((s) => s.worldLabelText);
  const worldLabelFontSize = useDocumentStore((s) => s.worldLabelFontSize);
  const worldLabelCurveBend = useDocumentStore((s) => s.worldLabelCurveBend);
  const worldLabelBoxStyle = useDocumentStore((s) => s.worldLabelBoxStyle);
  const worldNameAutoRoll = useDocumentStore((s) => s.worldNameAutoRoll);
  const roofSunAngleDeg = useDocumentStore((s) => s.roofSunAngleDeg);
  const roofSlopeShade = useDocumentStore((s) => s.roofSlopeShade);
  const roofRidgeCapStyle = useDocumentStore((s) => s.roofRidgeCapStyle);
  const roofRidgeCapWidthCells = useDocumentStore((s) => s.roofRidgeCapWidthCells);
  const roofEaveTrim = useDocumentStore((s) => s.roofEaveTrim);
  const roofDropShadow = useDocumentStore((s) => s.roofDropShadow);
  const roofShadowDistanceCells = useDocumentStore((s) => s.roofShadowDistanceCells);
  const roofTextureScale = useDocumentStore((s) => s.roofTextureScale);
  const roofWeathering = useDocumentStore((s) => s.roofWeathering);
  const roofOpacity = useDocumentStore((s) => s.roofOpacity);
  const roofConeFacets = useDocumentStore((s) => s.roofConeFacets);
  const roofRidgeOffset = useDocumentStore((s) => s.roofRidgeOffset);
  const roofHipInsetRatio = useDocumentStore((s) => s.roofHipInsetRatio);
  const roofMansardCrownRatio = useDocumentStore((s) => s.roofMansardCrownRatio);
  const stampScale = useDocumentStore((s) => s.stampScale);
  const stampRotationRad = useDocumentStore((s) => s.stampRotationRad);
  const stampFlipX = useDocumentStore((s) => s.stampFlipX);
  const stampFlipY = useDocumentStore((s) => s.stampFlipY);
  const stampPlacementOrder = useDocumentStore((s) => s.stampPlacementOrder);
  const stampPaintDrag = useDocumentStore((s) => s.stampPaintDrag);
  const stampAutoRotate = useDocumentStore((s) => s.stampAutoRotate);
  const stampRotateMode = useDocumentStore((s) => s.stampRotateMode);
  const stampBlendMode = useDocumentStore((s) => s.stampBlendMode);
  const stampEraseMode = useDocumentStore((s) => s.stampEraseMode);
  const multiSelectedObjects = useDocumentStore((s) => s.multiSelectedObjects);
  const multiSelectedWorldEntities = useDocumentStore((s) => s.multiSelectedWorldEntities);
  const battlemapSelectFilter = useDocumentStore((s) => s.battlemapSelectFilter);
  const worldSelectFilter = useDocumentStore((s) => s.worldSelectFilter);
  const lastFilterHintAtRef = useRef<number>(0);
  const terrainEyedropper = useDocumentStore((s) => s.terrainEyedropper);
  const worldBiomeTarget = useDocumentStore((s) => s.worldBiomeTarget);
  const worldBiomePattern = useDocumentStore((s) => s.worldBiomePattern);
  const worldBiomeBlendMode = useDocumentStore((s) => s.worldBiomeBlendMode);
  const worldBiomeEraseMode = useDocumentStore((s) => s.worldBiomeEraseMode);
  const worldBiomeEyedropper = useDocumentStore((s) => s.worldBiomeEyedropper);
  const worldBiomeBlendSmudge = useDocumentStore((s) => s.worldBiomeBlendSmudge);
  const worldSymbolAutoWash = useDocumentStore((s) => s.worldSymbolAutoWash);
  const worldTrailStyle = useDocumentStore((s) => s.worldTrailStyle);
  const worldLabelCategory = useDocumentStore((s) => s.worldLabelCategory);
  const worldLabelBold = useDocumentStore((s) => s.worldLabelBold);
  const worldLabelItalic = useDocumentStore((s) => s.worldLabelItalic);
  const worldLabelUppercase = useDocumentStore((s) => s.worldLabelUppercase);
  const worldMeasureWaypoints = useDocumentStore((s) => s.worldMeasureWaypoints);
  const tacticalMeasureShape = useDocumentStore((s) => s.tacticalMeasureShape);
  const tacticalDiagonalRule = useDocumentStore((s) => s.tacticalDiagonalRule);
  const tacticalMoveSpeedUnits = useDocumentStore((s) => s.tacticalMoveSpeedUnits);
  const tacticalMeasureWaypoints = useDocumentStore((s) => s.tacticalMeasureWaypoints);
  const tacticalAoEOrigin = useDocumentStore((s) => s.tacticalAoEOrigin);
  const tacticalAoETarget = useDocumentStore((s) => s.tacticalAoETarget);
  const brushRadiusCells = useDocumentStore((s) => s.brushRadiusCells);
  const activePortalWidthCells = useDocumentStore((s) => s.activePortalWidthCells);
  const activePortalClosed = useDocumentStore((s) => s.activePortalClosed);
  const activePortalSwingInvert = useDocumentStore((s) => s.activePortalSwingInvert);
  const activePortalHingeFlip = useDocumentStore((s) => s.activePortalHingeFlip);
  const activePortalBlocksLight = useDocumentStore((s) => s.activePortalBlocksLight);
  const activeLightRadiusCells = useDocumentStore((s) => s.activeLightRadiusCells);
  const activeLightConeDeg = useDocumentStore((s) => s.activeLightConeDeg);
  const activeLightCastShadows = useDocumentStore((s) => s.activeLightCastShadows);
  const activeLightFlicker = useDocumentStore((s) => s.activeLightFlicker);
  const objectTemplates = useDocumentStore((s) => s.objectTemplates);
  const activeTemplateId = useDocumentStore((s) => s.activeTemplateId);
  const templateRotationRad = useDocumentStore((s) => s.templateRotationRad);
  const templateScale = useDocumentStore((s) => s.templateScale);
  const templateFlipX = useDocumentStore((s) => s.templateFlipX);
  const templateFlipY = useDocumentStore((s) => s.templateFlipY);
  const activeRecolor = useDocumentStore((s) => s.activeRecolor);
  const toolRecolors = useDocumentStore((s) => s.toolRecolors);
  const eyedropperTarget = useDocumentStore((s) => s.eyedropperTarget);
  const scatterDrawMode = useDocumentStore((s) => s.scatterDrawMode);
  const scatterPresetName = useDocumentStore((s) => s.scatterPresetName);

  const assetLookup = useVaultStore((s) => s.assetById);
  const selectedAssetId = useVaultStore((s) => s.selectedAssetId);
  const activeStampAssetId = useVaultStore((s) => s.activeStampAssetId);
  const activeWorldSymbolAssetId = useVaultStore((s) => s.activeWorldSymbolAssetId);
  const resolvedStampAssetId = resolveActiveStampAssetId(
    { activeStampAssetId, activeWorldSymbolAssetId, selectedAssetId },
    doc.mode,
  );

  // High-res sub-cell barrier grid combining active-floor Walls, Cave Auto-Walls & Water Shorelines (for 60 FPS Smart Fill, Room Erase & 1-Click Room Scatter!)
  const needsFloodBarrier =
    (activeTool === "terrain" &&
      (terrainMode === "flood" || (terrainMode === "erase" && terrainEraseShape === "room"))) ||
    (activeTool === "scatter" && scatterDrawMode === "room_fill");
  const wallBarrier = useMemo(() => {
    if (!needsFloodBarrier) return null;
    const isScatterRoom = activeTool === "scatter";
    return buildFloorBarrierGrid(
      doc,
      doc.activeLevelId,
      {
        walls: isScatterRoom ? true : terrainBarrierWalls,
        caves: isScatterRoom ? true : terrainBarrierCaves,
        water: isScatterRoom ? true : terrainBarrierWater,
      },
      6,
    );
  }, [
    needsFloodBarrier,
    activeTool,
    doc,
    terrainBarrierWalls,
    terrainBarrierCaves,
    terrainBarrierWater,
  ]);

  // Camera state: screenPx = originPx + gridCell * cellPx
  const camRef = useRef({ x: 32, y: 24, cellPx: 24 });
  const liveTileCacheRef = useRef<{
    cellPx: number;
    cache: Map<string, CanvasPattern | null>;
  }>({ cellPx: 0, cache: new Map() });
  const [, setOverlayCamTick] = useState(0);
  const [textureVersion, setTextureVersion] = useState(0);
  const [draftPoints, setDraftPoints] = useState<Point2D[]>([]);
  const [draftSegmentCurves, setDraftSegmentCurves] = useState<Array<number | null>>([]);
  const [pendingFreeArcEnd, setPendingFreeArcEnd] = useState<Point2D | null>(null);
  const [measurePts, setMeasurePts] = useState<{ a: Point2D; b: Point2D } | null>(null);
  const [hoverGrid, setHoverGrid] = useState<Point2D | null>(null);
  const hoverGridRef = useRef<Point2D | null>(null);
  const paintCanvasFrameRef = useRef<() => void>(() => {});
  const hasAnchoredDomOverlayRef = useRef(false);
  const [hoveredLightId, setHoveredLightId] = useState<string | null>(null);
  const [hoveredDmNote, setHoveredDmNote] = useState<{ layerId: string; id: string } | null>(null);
  const [hoveredWorldLabel, setHoveredWorldLabel] = useState<{ layerId: string; id: string } | null>(null);
  const [hoveredLabelHandle, setHoveredLabelHandle] = useState<null | "rotate" | "edit">(null);
  const hoveredWallRotateRef = useRef(false);
  const hoveredWorldOverlayRef = useRef<WorldOverlayKind | null>(null);
  const hoveredWorldOverlayScaleRef = useRef(false);
  const [worldLabelStampOnly, setWorldLabelStampOnly] = useState(false);
  const lastLockedLabelToastAtRef = useRef(0);
  const [hoveredLightHandle, setHoveredLightHandle] = useState<
    null | "aim" | "radius" | "cone_left" | "cone_right" | "cone_omni"
  >(null);
  const [hoveredEntranceHandle, setHoveredEntranceHandle] = useState<
    null | "slide" | "width_l" | "width_r" | "fade"
  >(null);
  const [spaceDown, setSpaceDown] = useState(false);
  const [altDown, setAltDown] = useState(false);
  const [shiftDown, setShiftDown] = useState(false);
  const [ctrlDown, setCtrlDown] = useState(false);
  const [hoverCursor, setHoverCursor] = useState<string | null>(null);
  const [mapDropActive, setMapDropActive] = useState(false);

  // Active-floor walls cache for crisp magnetic wall-corner & wall-edge snapping
  const activeFloorWalls = useMemo(
    () =>
      doc.layers
        .filter((l) => l.visible && l.levelId === doc.activeLevelId && (l.walls?.length ?? 0) > 0)
        .flatMap((l) => l.walls ?? []),
    [doc.layers, doc.activeLevelId],
  );

  const resolveWallPoint = useCallback(
    (
      rawGridPt: Point2D,
      bypassSnap: boolean,
      angleAnchor?: Point2D,
      lock45?: boolean,
    ) => {
      let pt = snapPoint(rawGridPt, bypassSnap ? "free" : snapMode);
      if (lock45 && angleAnchor) {
        pt = constrainAngle45Deg(angleAnchor, pt);
      }
      if (!bypassSnap && wallSnapToWalls && activeFloorWalls.length > 0) {
        const hit = findWallSnapTarget(pt, activeFloorWalls, 0.45);
        if (hit) {
          return { point: hit.point, snap: hit };
        }
      }
      return { point: pt, snap: null };
    },
    [snapMode, wallSnapToWalls, activeFloorWalls],
  );

  // Cached RGBA pixels of active Reference Overlay + live state for Magic Coastline & River Tracing
  const refPixelCacheRef = useRef<{
    refId: string;
    width: number;
    height: number;
    rgba: Uint8ClampedArray;
  } | null>(null);
  const magicCoastSegsRef = useRef<Point2D[][]>([]);
  const magicRiverSegsRef = useRef<
    Array<{ pts: Point2D[]; startW: number; endW: number; waterHex: string }>
  >([]);
  const magicHoverPreviewRef = useRef<{
    kind: "livewire" | "magic_river";
    pts: Point2D[];
    lastMs: number;
  } | null>(null);

  const getReferencePixelPlate = useCallback(() => {
    const curDoc = useDocumentStore.getState().getActiveDoc();
    const overlay = curDoc.referenceOverlay;
    if (!overlay) return null;
    const surf = ensureReferenceSurface(overlay.refId);
    if (!surf || surf.status !== "ready" || !surf.overviewCanvas) return null;
    const cv = surf.overviewCanvas;
    if (
      refPixelCacheRef.current &&
      refPixelCacheRef.current.refId === overlay.refId &&
      refPixelCacheRef.current.width === cv.width &&
      refPixelCacheRef.current.height === cv.height
    ) {
      return { ...refPixelCacheRef.current, overlay };
    }
    const octx = cv.getContext("2d");
    if (!octx) return null;
    try {
      const rgba = octx.getImageData(0, 0, cv.width, cv.height).data;
      refPixelCacheRef.current = { refId: overlay.refId, width: cv.width, height: cv.height, rgba };
      return { ...refPixelCacheRef.current, overlay };
    } catch {
      return null;
    }
  }, []);

  // Clear in-progress polyline vertices cleanly when switching tools, Wall Mode, or Terrain Mode
  useEffect(() => {
    setDraftPoints([]);
    setDraftSegmentCurves([]);
    setPendingFreeArcEnd(null);
    magicCoastSegsRef.current = [];
    magicRiverSegsRef.current = [];
    magicHoverPreviewRef.current = null;
  }, [activeTool, wallDrawMode, terrainMode, terrainEraseShape]);

  // If user switches next-section back to Straight mid-arc-bow, cancel pending bow step cleanly
  useEffect(() => {
    if (
      (activeTool === "wall" && !wallCurved) ||
      (activeTool === "path" && !pathCurved) ||
      (activeTool === "terrain" && !terrainPolygonCurved)
    ) {
      setPendingFreeArcEnd(null);
    }
  }, [activeTool, wallCurved, pathCurved, terrainPolygonCurved]);

  // Quantize Smart Fill / Room Erase hover key to barrier sub-cell so moving inside a room is cached
  const floodHoverCellX =
    needsFloodBarrier && hoverGrid && wallBarrier
      ? Math.floor(hoverGrid.x * wallBarrier.subDiv)
      : -1;
  const floodHoverCellY =
    needsFloodBarrier && hoverGrid && wallBarrier
      ? Math.floor(hoverGrid.y * wallBarrier.subDiv)
      : -1;
  const floodPreview = useMemo(() => {
    if (!wallBarrier || floodHoverCellX < 0 || floodHoverCellY < 0) return null;
    return computeSmartFloodFill(
      {
        x: (floodHoverCellX + 0.5) / wallBarrier.subDiv,
        y: (floodHoverCellY + 0.5) / wallBarrier.subDiv,
      },
      wallBarrier,
    );
  }, [wallBarrier, floodHoverCellX, floodHoverCellY]);

  // Live hover target & highlight geometry for Replace Terrain mode (quantized to 0.25 sq for 60 FPS)
  const replaceHoverX =
    activeTool === "terrain" && terrainMode === "replace" && hoverGrid
      ? Math.floor(hoverGrid.x * 4)
      : -1;
  const replaceHoverY =
    activeTool === "terrain" && terrainMode === "replace" && hoverGrid
      ? Math.floor(hoverGrid.y * 4)
      : -1;
  const replacePreview = useMemo(() => {
    if (replaceHoverX < 0 || replaceHoverY < 0) return null;
    const probe = { x: (replaceHoverX + 0.5) / 4, y: (replaceHoverY + 0.5) / 4 };
    const hit = hitTestTerrainAtPoint(probe, doc, doc.activeLevelId);
    if (!hit) return null;

    const matchedStrokes: TerrainStroke[] = [];
    let includesBase = false;
    if (hit.kind === "base") {
      includesBase = true;
      if (terrainReplaceScope === "floor" || terrainReplaceScope === "map") {
        for (const l of doc.layers) {
          if (l.kind !== "terrain" || l.locked || !l.visible) continue;
          if (terrainReplaceScope === "floor" && l.levelId !== doc.activeLevelId) continue;
          for (const s of l.terrainStrokes ?? []) {
            if (!s.erase && s.assetId === hit.assetId) matchedStrokes.push(s);
          }
        }
      }
    } else if (terrainReplaceScope === "patch") {
      matchedStrokes.push(hit.stroke);
    } else {
      for (const l of doc.layers) {
        if (l.kind !== "terrain" || l.locked || !l.visible) continue;
        if (terrainReplaceScope === "layer" && l.id !== hit.layerId) continue;
        if (terrainReplaceScope === "floor" && l.levelId !== doc.activeLevelId) continue;
        for (const s of l.terrainStrokes ?? []) {
          if (!s.erase && s.assetId === hit.assetId) matchedStrokes.push(s);
        }
      }
      const activeLv = doc.levels.find((lv) => lv.id === doc.activeLevelId);
      if (
        (terrainReplaceScope === "map" ||
          (terrainReplaceScope === "floor" && (!activeLv || activeLv.kind === "ground"))) &&
        !doc.canvas.baseTerrainTransparent &&
        doc.canvas.baseTerrainAssetId === hit.assetId
      ) {
        includesBase = true;
      }
    }
    return { hit, matchedStrokes, includesBase };
  }, [replaceHoverX, replaceHoverY, doc, terrainReplaceScope]);

  // 1-click Auto-Roof Room live hover preview (quantized at 0.25 sq so hover is butter-smooth)
  const autoRoofHoverX =
    activeTool === "roof" && roofDrawMode === "auto_room" && hoverGrid
      ? Math.floor(hoverGrid.x * 4)
      : -1;
  const autoRoofHoverY =
    activeTool === "roof" && roofDrawMode === "auto_room" && hoverGrid
      ? Math.floor(hoverGrid.y * 4)
      : -1;
  const autoRoomRoofPreview = useMemo(() => {
    if (autoRoofHoverX < 0 || autoRoofHoverY < 0) return null;
    return computeAutoRoomRoof(
      doc,
      { x: (autoRoofHoverX + 0.5) / 4, y: (autoRoofHoverY + 0.5) / 4 },
      roofOverhangCells,
    );
  }, [doc, autoRoofHoverX, autoRoofHoverY, roofOverhangCells]);

  const buildDraftRoof = useCallback(
    (points: Point2D[], widthCells: number, styleOverride?: RoofStyle): RoofStructure => {
      const st = useDocumentStore.getState();
      const resolvedStyle: RoofStyle =
        styleOverride ??
        (st.roofDrawMode === "cone"
          ? "cone"
          : st.roofStyle === "cone"
            ? "hip"
            : st.roofStyle);
      return {
        id: `roof-preview`,
        style: resolvedStyle,
        assetId: st.activeRoofAssetId || "modular-suite/terrain/roof_terracotta_barrel_tiles.png",
        points,
        widthCells,
        curved: st.roofCurved,
        flipSlope: st.roofFlipSlope,
        ridgeOffset: st.roofRidgeOffset,
        hipInsetRatio: st.roofHipInsetRatio,
        mansardCrownRatio: st.roofMansardCrownRatio,
        coneFacets: st.roofConeFacets,
        overhangCells: st.roofOverhangCells,
        sunAngleDeg: st.roofSunAngleDeg,
        slopeShade: st.roofSlopeShade,
        ridgeCapStyle: st.roofRidgeCapStyle,
        ridgeCapWidthCells: st.roofRidgeCapWidthCells,
        eaveTrim: st.roofEaveTrim,
        dropShadow: st.roofDropShadow,
        shadowDistanceCells: st.roofShadowDistanceCells,
        textureScale: st.roofTextureScale,
        weathering: st.roofWeathering,
        opacity: st.roofOpacity,
        recolor: st.toolRecolors.roof.enabled ? { ...st.toolRecolors.roof } : undefined,
      };
    },
    [],
  );

  const dragRef = useRef<{
    mode:
      | "none"
      | "pan"
      | "move"
      | "obj_rotate"
      | "obj_scale"
      | "obj_morph"
      | "vertex"
      | "wall_curve"
      | "wall_mid_pending"
      | "wall_rotate"
      | "poly_move"
      | "roof_width"
      | "roof_box"
      | "roof_cone"
      | "wall_box"
      | "wall_circle"
      | "terrain"
      | "terrain_rect"
      | "cave_brush"
      | "cave_rect"
      | "cave_erase_rect"
      | "water_brush"
      | "cave_entrance_move"
      | "cave_entrance_width"
      | "cave_entrance_fade"
      | "stamp_paint"
      | "measure"
      | "light_radius"
      | "light_aim"
      | "light_cone"
      | "world_land"
      | "world_biome"
      | "world_biome_erase"
      | "world_crop"
      | "world_label_rotate"
      | "world_overlay_move"
      | "world_overlay_scale"
      | "stamp_erase"
      | "marquee_select"
      | "multi_move"
      | "world_multi_move"
      | "multi_rotate"
      | "multi_scale"
      | "canvas_edge_resize"
      | "ref_curtain"
      | "ref_move"
      | "ref_scale"
      | "ref_rotate";
    startScreenX: number;
    startScreenY: number;
    camStartX: number;
    camStartY: number;
    objStartX: number;
    objStartY: number;
    origWidth?: number;
    origHeight?: number;
    origRotation?: number;
    origMorph?: ObjectMorph;
    morphFlipX?: boolean;
    morphFlipY?: boolean;
    isStretching?: boolean;
    startDistPx?: number;
    roofAnchor?: Point2D;
    roofNormal?: Point2D;
    roofSide?: "left" | "right";
    vertexIndex: number;
    origPoints: Point2D[];
    wallSegIndex?: number;
    wallEdgeA?: Point2D;
    wallEdgeB?: Point2D;
    wallLastSagitta?: number;
    wallRotatePivot?: Point2D;
    wallRotateStartAngle?: number;
    wallRotateDeltaRad?: number;
    wallRotateOrigBounds?: WallBoundsAndPivot;
    wallRotateFlipBottom?: boolean;
    hasMoved: boolean;
    terrainPoints: Point2D[];
    rectStart?: Point2D;
    rectEnd?: Point2D;
    terrainRectErase?: boolean;
    boxSquare?: boolean;
    boxFromCenter?: boolean;
    lastStampPt?: Point2D;
    lastVariantAssetId?: string;
    worldBiomeSampledHex?: string;
    worldBiomeSeed?: number;
    worldBiomeLastPreviewIdx?: number;
    lastBiomeEraseMs?: number;
    lastBiomeEraseIdx?: number;
    biomeErasePreDoc?: DcMapDocument;
    biomeEraseCheckpointed?: boolean;
    lastTerrainPreviewIdx?: number;
    autoWashStrokeId?: string;
    multiLastPt?: Point2D;
    marqueeAdditive?: boolean;
    marqueeBaseSelection?: Array<{ layerId: string; id: string }>;
    marqueeWorldBaseSelection?: MultiWorldEntityRef[];
    pendingFilterHint?: string;
    groupStartBounds?: GroupRect2D;
    groupScaleAnchor?: Point2D;
    groupScaleCorner?: "nw" | "ne" | "se" | "sw";
    groupStartAngleRad?: number;
    lightOrigin?: Point2D;
    caveEraseHold?: boolean;
    liveWaterSession?: LiveWaterSculptSession;
    liveWorldSculpt?: LiveWorldSculptSession;
    liveWorldSculptMode?: WorldLandBrushMode;
    liveWorldSculptNeedsSettle?: boolean;
    liveWorldSculptLockedViewport?: {
      rx0: number;
      ry0: number;
      rx1: number;
      ry1: number;
      bw: number;
      bh: number;
      bufScale: number;
    };
    lastWaterSentIdx?: number;
    lastWaterSculptMs?: number;
    canvasResizeEdge?: "top" | "right" | "bottom" | "left";
    canvasResizeDelta?: number;
    refHandle?: ReferenceHandleHit;
    refStartOverlay?: {
      centerXCells: number;
      centerYCells: number;
      widthCells: number;
      heightCells: number;
      rotationDeg: number;
    };
    refStartAngleRad?: number;
    worldOverlayKind?: WorldOverlayKind;
    worldOverlayPaired?: boolean;
    worldOverlayPairStartX?: number;
    worldOverlayPairStartY?: number;
    worldOverlayOrigScale?: number;
    worldOverlayAnchorX?: number;
    worldOverlayAnchorY?: number;
    /** Zero-lag transient drag transform composited at 60 FPS without mutating Zustand mid-drag */
    livePreview?:
      | {
          kind: "object";
          layerId: string;
          id: string;
          x: number;
          y: number;
          widthCells: number;
          heightCells: number;
          rotationRad: number;
          origX: number;
          origY: number;
          morph?: ObjectMorph;
          morphClamped?: boolean;
        }
      | {
          kind: "multi_objects";
          items: Array<{ layerId: string; id: string }>;
          dx: number;
          dy: number;
          pivotX: number;
          pivotY: number;
          deltaRad: number;
          scale: number;
          scaleProps: boolean;
          rotateMode: "group" | "in_place";
          origBounds?: GroupRect2D;
        }
      | {
          kind: "dm_note";
          layerId: string;
          id: string;
          x: number;
          y: number;
          origX: number;
          origY: number;
        }
      | {
          kind: "world_label";
          id: string;
          x: number;
          y: number;
          origX: number;
          origY: number;
          rotationDeg?: number;
          origRotationDeg?: number;
        }
      | {
          kind: "world_pin";
          id: string;
          x: number;
          y: number;
          origX: number;
          origY: number;
        }
      | {
          kind: "wall" | "path" | "roof";
          layerId: string;
          id: string;
          points: Point2D[];
          segmentCurves?: Array<number | null>;
          curved?: boolean;
          widthCells?: number;
          origPoints: Point2D[];
          dx?: number;
          dy?: number;
          activeVertexIndex?: number;
          activeSegIndex?: number;
          curveSagitta?: number | null;
          insertedVertex?: boolean;
        };
  }>({
    mode: "none",
    startScreenX: 0,
    startScreenY: 0,
    camStartX: 0,
    camStartY: 0,
    objStartX: 0,
    objStartY: 0,
    origWidth: 1,
    origHeight: 1,
    origRotation: 0,
    startDistPx: 1,
    vertexIndex: -1,
    origPoints: [],
    hasMoved: false,
    terrainPoints: [],
  });

  const rafRenderRef = useRef<number | null>(null);
  const lastPaintMsRef = useRef(0);
  const pendingHoverGridRef = useRef<Point2D | null | undefined>(undefined);
  const pendingStoreDragRef = useRef<(() => void) | null>(null);
  const rafStoreDragRef = useRef<number | null>(null);
  /** Persistent O(1) incremental offscreen buffers for 60 FPS clipped World Biome & Battlemap Terrain live previews */
  const liveBiomeBufRef = useRef<HTMLCanvasElement | null>(null);
  const liveBiomeClipRef = useRef<HTMLCanvasElement | null>(null);
  const lastEmptyBiomeEraseToastRef = useRef(0);
  const liveTerrainMaskRef = useRef<HTMLCanvasElement | null>(null);
  const liveTerrainFillRef = useRef<HTMLCanvasElement | null>(null);
  /** Short 140ms paint-burst settle window so rapid consecutive brush strokes reuse cached World foreground at 60 FPS! */
  const paintBurstRef = useRef(false);
  const paintBurstTimerRef = useRef<number | null>(null);
  const assetLookupRef = useRef(assetLookup);
  assetLookupRef.current = assetLookup;
  const liveSculptRollbackRevRef = useRef(0);
  const pendingWorldSculptSettleRef = useRef<{
    docId: string;
    unionDirty: WorldGridDirtyRect | null;
  } | null>(null);
  const lastWorldSculptLockedViewportRef = useRef<{
    docId: string;
    camX: number;
    camY: number;
    cellPx: number;
    dpr: number;
    rx0: number;
    ry0: number;
    rx1: number;
    ry1: number;
    bw: number;
    bh: number;
    bufScale: number;
  } | null>(null);
  const bumpRender = useCallback(() => {
    if (rafRenderRef.current !== null) return;
    const step = (now: number) => {
      // Strictly cap canvas repaints <= 60 FPS (saves GPU/CPU on 120Hz/144Hz/240Hz monitors!)
      if (now - lastPaintMsRef.current < 15.8) {
        rafRenderRef.current = window.requestAnimationFrame(step);
        return;
      }
      rafRenderRef.current = null;
      lastPaintMsRef.current = now;
      const pendingHover = pendingHoverGridRef.current;
      if (pendingHover !== undefined) {
        pendingHoverGridRef.current = undefined;
        hoverGridRef.current = pendingHover;
        // Only trigger React state update when a battlemap React useMemo actually consumes hoverGrid!
        const stH = useDocumentStore.getState();
        const activeDocH = stH.getActiveDoc();
        const needsReactHover =
          activeDocH.mode !== "world" &&
          ((stH.activeTool === "terrain" &&
            (stH.terrainMode === "flood" ||
              stH.terrainMode === "replace" ||
              (stH.terrainMode === "erase" && stH.terrainEraseShape === "room"))) ||
            (stH.activeTool === "scatter" && stH.scatterDrawMode === "room_fill") ||
            (stH.activeTool === "roof" && stH.roofDrawMode === "auto_room"));
        if (needsReactHover) {
          setHoverGrid(pendingHover);
        }
      }
      // Direct 0-React canvas paint! Only nudge React overlay positioning if a DOM popover tracks camRef!
      paintCanvasFrameRef.current();
      if (hasAnchoredDomOverlayRef.current) {
        setOverlayCamTick((t) => t + 1);
      }
    };
    rafRenderRef.current = window.requestAnimationFrame(step);
  }, []);
  const triggerPaintBurst = useCallback(() => {
    paintBurstRef.current = true;
    if (paintBurstTimerRef.current !== null) {
      window.clearTimeout(paintBurstTimerRef.current);
    }
    paintBurstTimerRef.current = window.setTimeout(() => {
      paintBurstTimerRef.current = null;
      paintBurstRef.current = false;
      lastWorldSculptLockedViewportRef.current = null;
      const pendingSettle = pendingWorldSculptSettleRef.current;
      if (pendingSettle) {
        pendingWorldSculptSettleRef.current = null;
        const stNow = useDocumentStore.getState();
        const curDoc = stNow.getActiveDoc();
        if (curDoc.id === pendingSettle.docId && curDoc.world && pendingSettle.unionDirty) {
          settleWorldSculptHighQuality(
            curDoc,
            assetLookupRef.current,
            pendingSettle.unionDirty,
            stNow.dmViewMode,
          );
        }
      }
      bumpRender();
    }, 145);
  }, [bumpRender]);
  const commitActiveLiveWorldSculpt = useCallback((): boolean => {
    const drag = dragRef.current;
    const sess = drag.liveWorldSculpt;
    if (!sess) return false;

    const stNow = useDocumentStore.getState();
    const prevDoc = stNow.getActiveDoc();
    const prevWorld = prevDoc.world;
    const effMode: WorldLandBrushMode =
      drag.liveWorldSculptMode ??
      (drag.caveEraseHold
        ? stNow.worldLandMode === "raise"
          ? "lower"
          : "raise"
        : stNow.worldLandMode);

    const fromIdx = drag.lastWaterSentIdx ?? 0;
    const remaining = drag.terrainPoints.slice(fromIdx);
    if (remaining.length > 0 && prevDoc.world && prevDoc.id === sess.docId) {
      drag.lastWaterSentIdx = drag.terrainPoints.length;
      const tailDirty = stepLiveWorldSculptSession(sess, remaining, {
        mode: effMode,
        radiusCells: stNow.worldLandRadiusCells,
        roughness: stNow.worldLandRoughness,
        strength: stNow.worldLandStrength,
      });
      if (tailDirty) {
        const locked = drag.liveWorldSculptLockedViewport;
        const cam = camRef.current;
        const wrap = wrapRef.current;
        const cw = wrap?.clientWidth ?? 1280;
        const ch = wrap?.clientHeight ?? 720;
        const minX = locked ? locked.rx0 / cam.cellPx : Math.max(0, -cam.x / cam.cellPx);
        const minY = locked ? locked.ry0 / cam.cellPx : Math.max(0, -cam.y / cam.cellPx);
        const maxX = locked
          ? Math.min(prevDoc.canvas.widthCells, locked.rx1 / cam.cellPx)
          : Math.min(prevDoc.canvas.widthCells, (cw - cam.x) / cam.cellPx);
        const maxY = locked
          ? Math.min(prevDoc.canvas.heightCells, locked.ry1 / cam.cellPx)
          : Math.min(prevDoc.canvas.heightCells, (ch - cam.y) / cam.cellPx);
        const patchRes = patchActiveWorldPlateForLiveSculpt(
          prevDoc,
          assetLookupRef.current,
          sess,
          tailDirty,
          {
            pixelsPerCell: cam.cellPx,
            dmView: stNow.dmViewMode,
            viewportCells: {
              minX,
              minY,
              maxX,
              maxY,
              dpr: locked ? locked.bufScale : Math.min(window.devicePixelRatio || 1, 2),
              allowDetailPlate: true,
            },
          },
        );
        if (patchRes.needsHighQualitySettle) {
          drag.liveWorldSculptNeedsSettle = true;
        }
      }
    }

    const needsSettle = Boolean(drag.liveWorldSculptNeedsSettle);
    drag.liveWorldSculpt = undefined;
    drag.liveWorldSculptMode = undefined;
    drag.liveWorldSculptNeedsSettle = false;
    drag.liveWorldSculptLockedViewport = undefined;

    if (sess.modified && prevWorld && prevDoc.id === sess.docId) {
      const finalized = finalizeLiveWorldSculptSession(sess);
      stNow.commitWorldSculptMasks(finalized.heightmapB64, finalized.freshwaterB64, true);
      const nextDoc = useDocumentStore.getState().getActiveDoc();
      if (nextDoc.world) {
        adoptCommittedWorldSculptOnPlate(
          nextDoc,
          prevWorld,
          nextDoc.world,
          finalized.unionDirty,
          assetLookupRef.current,
          stNow.dmViewMode,
        );
      }
      if (needsSettle && finalized.unionDirty) {
        const existing = pendingWorldSculptSettleRef.current;
        pendingWorldSculptSettleRef.current = {
          docId: nextDoc.id,
          unionDirty:
            existing && existing.docId === nextDoc.id
              ? unionWorldGridDirtyRects(existing.unionDirty, finalized.unionDirty)
              : finalized.unionDirty,
        };
      }
      triggerPaintBurst();
    } else if (prevDoc.world && prevDoc.id === sess.docId) {
      restorePlateAfterAbortedSculpt(
        prevDoc,
        assetLookupRef.current,
        sess.unionDirty,
        stNow.dmViewMode,
      );
    }
    return true;
  }, [triggerPaintBurst]);
  const scheduleDragStoreUpdate = useCallback((fn: () => void) => {
    pendingStoreDragRef.current = fn;
    if (rafStoreDragRef.current !== null) return;
    rafStoreDragRef.current = window.requestAnimationFrame(() => {
      rafStoreDragRef.current = null;
      const task = pendingStoreDragRef.current;
      pendingStoreDragRef.current = null;
      if (task) task();
    });
  }, []);
  const flushPendingStoreDrag = useCallback(() => {
    if (rafStoreDragRef.current !== null) {
      window.cancelAnimationFrame(rafStoreDragRef.current);
      rafStoreDragRef.current = null;
    }
    const task = pendingStoreDragRef.current;
    pendingStoreDragRef.current = null;
    if (task) task();
  }, []);
  const cancelPendingStoreDrag = useCallback(() => {
    if (rafStoreDragRef.current !== null) {
      window.cancelAnimationFrame(rafStoreDragRef.current);
      rafStoreDragRef.current = null;
    }
    pendingStoreDragRef.current = null;
  }, []);
  const resetTransientDrag = useCallback(() => {
    const drag = dragRef.current;
    const hadActiveDrag = drag.mode !== "none" || Boolean(drag.livePreview);
    if (!hadActiveDrag) return false;
    cancelPendingStoreDrag();
    const abortedSculpt = drag.liveWorldSculpt;
    drag.mode = "none";
    drag.hasMoved = false;
    drag.livePreview = undefined;
    drag.terrainPoints = [];
    drag.rectStart = undefined;
    drag.rectEnd = undefined;
    drag.terrainRectErase = undefined;
    drag.boxSquare = undefined;
    drag.boxFromCenter = undefined;
    drag.liveWaterSession = undefined;
    drag.liveWorldSculpt = undefined;
    drag.liveWorldSculptMode = undefined;
    drag.liveWorldSculptNeedsSettle = false;
    drag.liveWorldSculptLockedViewport = undefined;
    if (abortedSculpt) {
      const stAbort = useDocumentStore.getState();
      const docAbort = stAbort.getActiveDoc();
      if (docAbort.world && docAbort.id === abortedSculpt.docId) {
        restorePlateAfterAbortedSculpt(
          docAbort,
          assetLookupRef.current,
          abortedSculpt.unionDirty,
          stAbort.dmViewMode,
        );
      }
      liveSculptRollbackRevRef.current += 1;
    }
    drag.canvasResizeEdge = undefined;
    drag.canvasResizeDelta = undefined;
    drag.wallSegIndex = undefined;
    drag.wallEdgeA = undefined;
    drag.wallEdgeB = undefined;
    drag.wallLastSagitta = undefined;
    drag.lastStampPt = undefined;
    drag.roofAnchor = undefined;
    drag.roofNormal = undefined;
    drag.roofSide = undefined;
    drag.refHandle = undefined;
    drag.refStartOverlay = undefined;
    drag.refStartAngleRad = undefined;
    drag.worldBiomeSampledHex = undefined;
    drag.worldBiomeSeed = undefined;
    drag.worldBiomeLastPreviewIdx = 0;
    drag.lastBiomeEraseMs = undefined;
    drag.lastBiomeEraseIdx = 0;
    drag.biomeErasePreDoc = undefined;
    drag.biomeEraseCheckpointed = false;
    if (liveBiomeBufRef.current) {
      const bctx = liveBiomeBufRef.current.getContext("2d");
      bctx?.clearRect(0, 0, liveBiomeBufRef.current.width, liveBiomeBufRef.current.height);
    }
    if (liveBiomeClipRef.current) {
      const cctx = liveBiomeClipRef.current.getContext("2d");
      cctx?.clearRect(0, 0, liveBiomeClipRef.current.width, liveBiomeClipRef.current.height);
    }
    bumpRender();
    return true;
  }, [cancelPendingStoreDrag, bumpRender]);
  const scheduleHoverGrid = useCallback(
    (pt: Point2D | null) => {
      pendingHoverGridRef.current = pt;
      bumpRender();
    },
    [bumpRender],
  );
  useEffect(() => {
    return () => {
      if (rafRenderRef.current !== null) {
        window.cancelAnimationFrame(rafRenderRef.current);
        rafRenderRef.current = null;
      }
      if (rafStoreDragRef.current !== null) {
        window.cancelAnimationFrame(rafStoreDragRef.current);
        rafStoreDragRef.current = null;
      }
      if (paintBurstTimerRef.current !== null) {
        window.clearTimeout(paintBurstTimerRef.current);
        paintBurstTimerRef.current = null;
      }
      pendingStoreDragRef.current = null;
    };
  }, []);
  const bumpTexture = useCallback(() => setTextureVersion((v) => v + 1), []);

  // Subscribe once to async image completions from texturePool
  useEffect(() => texturePool.onLoad(bumpTexture), [bumpTexture]);

  // Preload missing textures ONLY — never bump textureVersion when all assets are already cached!
  useEffect(() => {
    let cancelled = false;
    void texturePool
      .ensureLoaded(collectAllDocAssetUrls(doc, assetLookup))
      .then((loadedAny) => {
        if (!cancelled && loadedAny) bumpTexture();
      });
    return () => {
      cancelled = true;
    };
  }, [doc.id, doc.layers, doc.canvas.baseTerrainAssetId, doc.world, assetLookup, bumpTexture]);

  // Re-render live canvas whenever async Reference Trace pyramid / HD detail tiles finish decoding
  useEffect(() => {
    return subscribeReferenceSurfaces(() => setRefSurfaceVersion((v) => v + 1));
  }, []);

  // Invalidate cached world viewport & repaint crisply whenever bundled or custom imported fonts finish loading
  useEffect(() => {
    return subscribeFontLibrary(() => {
      viewportCacheRef.current = null;
      setFontLibVersion(getFontLibraryVersion());
    });
  }, []);

  // Auto-focus & select text when opening double-click inline World Label editor
  useEffect(() => {
    if (!inlineLabelEdit) return;
    const id = window.setTimeout(() => {
      const el = inlineLabelInputRef.current;
      if (el) {
        el.focus();
        el.select();
      }
    }, 10);
    return () => window.clearTimeout(id);
  }, [inlineLabelEdit?.id]);

  // Close inline label editor if user switches tools or documents
  useEffect(() => {
    setInlineLabelEdit(null);
  }, [doc.id, activeTool]);

  // Eagerly preload active Roof texture so WYSIWYG previews render shingles immediately
  useEffect(() => {
    if (activeTool !== "roof" || !activeRoofAssetId) return;
    const url = resolveAssetUrl(activeRoofAssetId, assetLookup);
    if (!url) return;
    let cancelled = false;
    void texturePool.ensureLoaded([url]).then((loadedAny) => {
      if (!cancelled && loadedAny) bumpTexture();
    });
    return () => {
      cancelled = true;
    };
  }, [activeTool, activeRoofAssetId, assetLookup, bumpTexture]);

  // Eagerly preload all textures in the active Object Template so its multi-prop ghost preview is instant!
  useEffect(() => {
    if (activeTool !== "template" || !activeTemplateId) return;
    const tpl = objectTemplates.find((t) => t.id === activeTemplateId);
    if (!tpl) return;
    const urls = tpl.items
      .map((it) => resolveAssetUrl(it.assetId, assetLookup))
      .filter((u): u is string => Boolean(u));
    if (urls.length === 0) return;
    let cancelled = false;
    void texturePool.ensureLoaded(urls).then((loadedAny) => {
      if (!cancelled && loadedAny) bumpTexture();
    });
    return () => {
      cancelled = true;
    };
  }, [activeTool, activeTemplateId, objectTemplates, assetLookup, bumpTexture]);

  // Fit map cleanly into viewport on document switch or mount
  const fitToScreen = useCallback(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const pad = 44;
    const availW = Math.max(200, wrap.clientWidth - pad * 2);
    const availH = Math.max(200, wrap.clientHeight - pad * 2);
    const cellPx = Math.min(availW / doc.canvas.widthCells, availH / doc.canvas.heightCells);
    const mapW = doc.canvas.widthCells * cellPx;
    const mapH = doc.canvas.heightCells * cellPx;
    camRef.current = {
      x: (wrap.clientWidth - mapW) / 2,
      y: (wrap.clientHeight - mapH) / 2,
      cellPx,
    };
    useDocumentStore.getState().setZoomPercent(Math.round((cellPx / 32) * 100));
    bumpRender();
  }, [doc.canvas.widthCells, doc.canvas.heightCells, bumpRender]);

  const lastFittedDocIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (lastFittedDocIdRef.current !== doc.id) {
      lastFittedDocIdRef.current = doc.id;
      fitToScreen();
    }
  }, [doc.id, fitToScreen]);

  // Zero-jump camera compensation when resizing/expanding the active canvas on North or West edges
  useEffect(() => {
    const onCanvasResized = (ev: Event) => {
      const detail = (ev as CustomEvent<{ dx: number; dy: number; docId?: string }>).detail;
      if (!detail) return;
      if (detail.docId && detail.docId !== doc.id) return;
      camRef.current.x -= detail.dx * camRef.current.cellPx;
      camRef.current.y -= detail.dy * camRef.current.cellPx;
      battlemapOverviewRef.current = null;
      worldOverviewCompositeRef.current = null;
      viewportCacheRef.current = null;
      bumpRender();
    };
    window.addEventListener("dc-canvas-resized", onCanvasResized);
    return () => window.removeEventListener("dc-canvas-resized", onCanvasResized);
  }, [doc.id, bumpRender]);

  // ResizeObserver for crisp HiDPI canvas sizing
  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const ro = new ResizeObserver(() => bumpRender());
    ro.observe(wrap);
    return () => ro.disconnect();
  }, [bumpRender]);

  const draftPointsRef = useRef<Point2D[]>([]);
  draftPointsRef.current = draftPoints;
  const draftSegmentCurvesRef = useRef<Array<number | null>>([]);
  draftSegmentCurvesRef.current = draftSegmentCurves;
  const pendingFreeArcEndRef = useRef<Point2D | null>(null);
  pendingFreeArcEndRef.current = pendingFreeArcEnd;
  const commitDraftRef = useRef<(closedLoop: boolean) => void>(() => {});
  const lastCursorUpdateRef = useRef(0);

  // Listen for fit-screen custom event & spacebar pan modifier
  useEffect(() => {
    const onFit = () => fitToScreen();
    const onKeyDown = (e: KeyboardEvent) => {
      if (document.querySelector("dialog[open]")) return;
      if (e.code === "Space" && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) {
        setSpaceDown(true);
      }
      if (e.key === "Alt") {
        if (useDocumentStore.getState().activeTool === "cave") {
          e.preventDefault();
        }
        setAltDown(true);
      }
      if (e.key === "Shift") setShiftDown(true);
      if (e.key === "Control" || e.key === "Meta") setCtrlDown(true);
      if (e.key === "Escape") {
        // Cancel any active transient drag (livePreview, terrain_rect, cave_rect, wall_box, etc.) cleanly without committing!
        if (resetTransientDrag()) {
          return;
        }
        setDraftPoints([]);
        setDraftSegmentCurves([]);
        setPendingFreeArcEnd(null);
        magicCoastSegsRef.current = [];
        magicRiverSegsRef.current = [];
        magicHoverPreviewRef.current = null;
        setMeasurePts(null);
        const curEscSt = useDocumentStore.getState();
        if (curEscSt.eyedropperTarget) {
          curEscSt.setEyedropperTarget(null);
        }
        if (curEscSt.worldMeasureWaypoints.length > 0) {
          curEscSt.setBrushParams({ worldMeasureWaypoints: [] });
        }
        if (curEscSt.worldPinPlaceMode) {
          curEscSt.setBrushParams({ worldPinPlaceMode: false });
        }
        if (curEscSt.worldBiomeEyedropper) {
          curEscSt.setBrushParams({ worldBiomeEyedropper: false });
        }
        if (curEscSt.terrainEyedropper) {
          curEscSt.setBrushParams({ terrainEyedropper: false });
        }
        if (
          curEscSt.tacticalMeasureWaypoints.length > 0 ||
          curEscSt.tacticalAoEOrigin ||
          curEscSt.tacticalAoETarget
        ) {
          curEscSt.setBrushParams({
            tacticalMeasureWaypoints: [],
            tacticalAoEOrigin: null,
            tacticalAoETarget: null,
          });
        }
        const hadCancelableState =
          draftPointsRef.current.length > 0 ||
          Boolean(pendingFreeArcEndRef.current) ||
          Boolean(curEscSt.selection) ||
          curEscSt.multiSelectedObjects.length > 0 ||
          curEscSt.multiSelectedWorldEntities.length > 0 ||
          Boolean(curEscSt.eyedropperTarget) ||
          Boolean(curEscSt.referenceAlignState) ||
          curEscSt.canvasEdgeResizeMode ||
          curEscSt.worldMeasureWaypoints.length > 0 ||
          curEscSt.worldPinPlaceMode ||
          curEscSt.worldBiomeEyedropper ||
          curEscSt.terrainEyedropper ||
          curEscSt.tacticalMeasureWaypoints.length > 0 ||
          Boolean(curEscSt.tacticalAoEOrigin) ||
          Boolean(curEscSt.tacticalAoETarget);
        if (curEscSt.multiSelectedObjects.length > 0) {
          curEscSt.setMultiSelectedObjects([]);
        }
        if (curEscSt.multiSelectedWorldEntities.length > 0) {
          curEscSt.setMultiSelectedWorldEntities([]);
        }
        if (!hadCancelableState) {
          const curDocEsc = curEscSt.getActiveDoc();
          if (curDocEsc.mode !== "world" && curEscSt.battlemapSelectFilter !== "all") {
            curEscSt.setBrushParams({ battlemapSelectFilter: "all" });
            curEscSt.pushToast("Selection Filter reset to All", "info");
          } else if (curDocEsc.mode === "world" && curEscSt.worldSelectFilter !== "all") {
            curEscSt.setBrushParams({ worldSelectFilter: "all" });
            curEscSt.pushToast("Selection Filter reset to All", "info");
          }
        }
      }
      if (e.key === "Enter" && draftPointsRef.current.length >= 2) {
        const curSt = useDocumentStore.getState();
        const curTool = curSt.activeTool;
        commitDraftRef.current(
          curTool === "water" ||
            curTool === "scatter" ||
            curTool === "world_region" ||
            (curTool === "world_land" && curSt.worldLandTraceMode === "livewire") ||
            (curTool === "terrain" &&
              (curSt.terrainMode === "polygon" ||
                (curSt.terrainMode === "erase" && curSt.terrainEraseShape === "polygon"))) ||
            (curTool === "cave" && curSt.caveDrawMode === "polygon"),
        );
      } else if (
        (e.key === "Enter" || e.key === "F2") &&
        draftPointsRef.current.length === 0 &&
        !(
          document.activeElement instanceof HTMLInputElement ||
          document.activeElement instanceof HTMLTextAreaElement ||
          document.activeElement instanceof HTMLSelectElement ||
          (document.activeElement instanceof HTMLElement && document.activeElement.isContentEditable)
        )
      ) {
        const curSt = useDocumentStore.getState();
        const curDoc = curSt.getActiveDoc();
        if (
          curDoc.mode === "world" &&
          curDoc.world &&
          curSt.selection?.kind === "world_label"
        ) {
          const targetLbl = curDoc.world.labels.find((l) => l.id === curSt.selection?.id);
          if (targetLbl) {
            const ownerId = resolveWorldLabelLayerId(curDoc, targetLbl, curDoc.activeLevelId);
            const ownerLyr = ownerId ? curDoc.layers.find((l) => l.id === ownerId) : null;
            if (!ownerLyr || (ownerLyr.visible && !ownerLyr.locked)) {
              e.preventDefault();
              setInlineLabelEdit({ id: targetLbl.id, text: targetLbl.text });
            }
          }
        }
      }
      if (e.key === "Backspace" && (draftPointsRef.current.length > 0 || pendingFreeArcEndRef.current)) {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (pendingFreeArcEndRef.current) {
          setPendingFreeArcEnd(null);
        } else {
          setDraftPoints((prev) => prev.slice(0, -1));
          setDraftSegmentCurves((prev) => prev.slice(0, -1));
          if (magicCoastSegsRef.current.length > 0) {
            magicCoastSegsRef.current = magicCoastSegsRef.current.slice(0, -1);
          }
          if (magicRiverSegsRef.current.length > 0) {
            magicRiverSegsRef.current = magicRiverSegsRef.current.slice(0, -1);
          }
          magicHoverPreviewRef.current = null;
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Space") setSpaceDown(false);
      if (e.key === "Alt") setAltDown(false);
      if (e.key === "Shift") setShiftDown(false);
      if (e.key === "Control" || e.key === "Meta") setCtrlDown(false);
    };
    const onBlur = () => {
      setSpaceDown(false);
      setAltDown(false);
      setShiftDown(false);
      setCtrlDown(false);
      if (dragRef.current.mode === "world_land" && dragRef.current.liveWorldSculpt) {
        commitActiveLiveWorldSculpt();
      }
      resetTransientDrag();
      if (useDocumentStore.getState().uiScrubbing) {
        useDocumentStore.getState().setUiScrubbing(false);
      }
    };
    const onCancelTransientDrag = (ev?: Event) => {
      const prevMode = dragRef.current.mode;
      const cancelled = resetTransientDrag();
      if (
        cancelled &&
        (prevMode === "world_biome" ||
          prevMode === "world_land" ||
          prevMode === "terrain" ||
          prevMode === "water_brush" ||
          prevMode === "cave_brush")
      ) {
        const detail = (ev as CustomEvent<{ cancelledActiveStroke?: boolean }> | undefined)?.detail;
        if (detail) {
          detail.cancelledActiveStroke = true;
        }
      }
    };
    const onPanToCell = (ev: Event) => {
      const detail = (ev as CustomEvent<{ x: number; y: number; minZoomPct?: number }>).detail;
      const wrap = wrapRef.current;
      if (!detail || !wrap) return;
      const cw = wrap.clientWidth;
      const ch = wrap.clientHeight;
      if (cw <= 0 || ch <= 0) return;
      const cam = camRef.current;
      if (detail.minZoomPct && cam.cellPx < (detail.minZoomPct / 100) * 44) {
        cam.cellPx = Math.min(280, (detail.minZoomPct / 100) * 44);
      }
      cam.x = cw / 2 - detail.x * cam.cellPx;
      cam.y = ch / 2 - detail.y * cam.cellPx;
      useDocumentStore.getState().setZoomPercent(Math.round((cam.cellPx / 44) * 100));
      bumpRender();
    };
    window.addEventListener("dc-fit-screen", onFit);
    window.addEventListener("dc-pan-to-cell", onPanToCell);
    window.addEventListener("dc-cancel-transient-drag", onCancelTransientDrag);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("dc-fit-screen", onFit);
      window.removeEventListener("dc-pan-to-cell", onPanToCell);
      window.removeEventListener("dc-cancel-transient-drag", onCancelTransientDrag);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, [fitToScreen, bumpRender, resetTransientDrag, commitActiveLiveWorldSculpt]);

  // Track whether any React DOM overlay tracks camRef so direct rAF camera blits skip React completely when none are open!
  hasAnchoredDomOverlayRef.current = Boolean(
    inlineLabelEdit || dmNoteEditorTarget || pendingWorldCropRect || hoveredDmNote,
  );

  // Paint live viewport + interactive overlays (Unified Viewport-Native Hi-DPI Overscan Cache
  // for BOTH Battlemaps AND World Maps — locked <= 60 FPS direct rAF pan/zoom with 0 React re-renders!)
  paintCanvasFrameRef.current = () => {
    const hoverGrid = hoverGridRef.current;
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cw = wrap.clientWidth;
    const ch = wrap.clientHeight;
    if (cw <= 0 || ch <= 0) return;
    const targetPw = Math.round(cw * dpr);
    const targetPh = Math.round(ch * dpr);
    if (canvas.width !== targetPw || canvas.height !== targetPh) {
      canvas.width = targetPw;
      canvas.height = targetPh;
    }

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const cam = camRef.current;
    const wCells = doc.canvas.widthCells;
    const hCells = doc.canvas.heightCells;
    const mapW = wCells * cam.cellPx;
    const mapH = hCells * cam.cellPx;
    const isWheelZooming = wheelZoomingRef.current;
    const isPanning = dragRef.current.mode === "pan";
    const livePreview = dragRef.current.livePreview;
    const isTransientOverlayDrag = Boolean(livePreview);
    const isActivelyDraggingEdit =
      dragRef.current.mode !== "none" &&
      !isPanning &&
      !isTransientOverlayDrag &&
      dragRef.current.mode !== "marquee_select";
    const wantInteractive =
      isWheelZooming ||
      isPanning ||
      isActivelyDraggingEdit ||
      uiScrubbing ||
      paintBurstRef.current;

    let excludeObjectKeys: ReadonlySet<string> | null = null;
    let excludeWallKeys: ReadonlySet<string> | null = null;
    let excludePortalKeys: ReadonlySet<string> | null = null;
    let excludePathKeys: ReadonlySet<string> | null = null;
    let excludeRoofKeys: ReadonlySet<string> | null = null;
    let excludeWorldLabelId: string | null = null;
    let excludeWorldPinId: string | null = null;
    let excludeSig = "";
    let liveSyncedWallPortalCount = 0;
    if (livePreview?.kind === "object") {
      const k = `${livePreview.layerId}:${livePreview.id}`;
      excludeObjectKeys = new Set([k]);
      excludeSig = `xo:${k}`;
    } else if (livePreview?.kind === "multi_objects" && livePreview.items.length > 0) {
      const set = new Set<string>();
      for (const it of livePreview.items) {
        set.add(`${it.layerId}:${it.id}`);
      }
      excludeObjectKeys = set;
      excludeSig = `xm:${livePreview.items.length}:${livePreview.items[0].layerId}:${livePreview.items[0].id}:${livePreview.items[livePreview.items.length - 1].id}`;
    } else if (livePreview?.kind === "wall") {
      const k = `${livePreview.layerId}:${livePreview.id}`;
      excludeWallKeys = new Set([k]);
      const srcLyr = doc.layers.find((l) => l.id === livePreview.layerId);
      const srcW = srcLyr?.walls?.find((w) => w.id === livePreview.id);
      const pSet = new Set<string>();
      if (srcLyr && srcW) {
        const allFloorWalls = doc.layers.flatMap((l) =>
          l.kind === "walls" && l.levelId === srcLyr.levelId ? (l.walls ?? []) : [],
        );
        for (const lyr of doc.layers) {
          if (lyr.kind !== "walls" || lyr.locked || lyr.levelId !== srcLyr.levelId || !lyr.portals?.length) {
            continue;
          }
          const hosted = findAttachedWallPortals(srcW, lyr.portals, allFloorWalls);
          for (const hp of hosted) {
            pSet.add(`${lyr.id}:${hp.id}`);
          }
        }
      }
      if (pSet.size > 0) {
        excludePortalKeys = pSet;
        liveSyncedWallPortalCount = pSet.size;
      }
      excludeSig = `xw:${k}:p${pSet.size}`;
    } else if (livePreview?.kind === "path") {
      const k = `${livePreview.layerId}:${livePreview.id}`;
      excludePathKeys = new Set([k]);
      excludeSig = `xpa:${k}`;
    } else if (livePreview?.kind === "roof") {
      const k = `${livePreview.layerId}:${livePreview.id}`;
      excludeRoofKeys = new Set([k]);
      excludeSig = `xrf:${k}`;
    } else if (livePreview?.kind === "world_label") {
      excludeWorldLabelId = livePreview.id;
      excludeSig = `xl:${livePreview.id}`;
    } else if (livePreview?.kind === "world_pin") {
      excludeWorldPinId = livePreview.id;
      excludeSig = `xp:${livePreview.id}`;
    }
    if (inlineLabelEdit && !excludeWorldLabelId) {
      excludeWorldLabelId = inlineLabelEdit.id;
      excludeSig = `${excludeSig}|iel:${inlineLabelEdit.id}`;
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = isWheelZooming || isPanning ? "medium" : "high";
    ctx.clearRect(0, 0, cw, ch);

    // Subtle tabletop elevation shadow around map edge — ONLY when at least one map border is visible!
    // (Avoids rasterizing a massive 32,000px x 18,000px Gaussian drop shadow when zoomed into the map!)
    const mapEdgeVisible =
      cam.x > -48 || cam.y > -48 || cam.x + mapW < cw + 48 || cam.y + mapH < ch + 48;
    if (mapEdgeVisible) {
      const shX0 = Math.max(-80, cam.x);
      const shY0 = Math.max(-80, cam.y);
      const shX1 = Math.min(cw + 80, cam.x + mapW);
      const shY1 = Math.min(ch + 80, cam.y + mapH);
      if (shX1 > shX0 && shY1 > shY0) {
        ctx.save();
        ctx.shadowColor = "rgba(0, 0, 0, 0.72)";
        ctx.shadowBlur = 36;
        ctx.shadowOffsetY = 12;
        ctx.fillStyle = "#10131A";
        ctx.fillRect(shX0, shY0, shX1 - shX0, shY1 - shY0);
        ctx.restore();
      }
    } else {
      ctx.fillStyle = "#10131A";
      ctx.fillRect(0, 0, cw, ch);
    }

    const isWorld = doc.mode === "world" && Boolean(doc.world);
    const modeTag: "world" | "battlemap" = isWorld ? "world" : "battlemap";
    // Battlemap object/wall/path/roof/light/dm_note & World label/pin/dm_note selection gizmos are drawn in
    // crisp 0ms screen-space below, so clicking to select them NEVER invalidates the scene cache!
    const sceneSelectedId = isWorld
      ? selection?.kind === "dm_note" ||
        selection?.kind === "world_label" ||
        selection?.kind === "world_pin"
        ? ""
        : (selection?.id ?? "")
      : selection &&
          (selection.kind === "portal" ||
            selection.kind === "water" ||
            selection.kind === "scatter" ||
            selection.kind === "cave_entrance")
        ? selection.id
        : "";
    const ghostSig = showOnionSkin
      ? `${ghostOptions.targetLevelId ?? "auto"}:${ghostOptions.opacity.toFixed(2)}:${ghostOptions.tint}:${ghostOptions.showCoastlines ? 1 : 0}${ghostOptions.showLabels ? 1 : 0}${ghostOptions.showTrails ? 1 : 0}${ghostOptions.showRivers ? 1 : 0}${ghostOptions.showRegions ? 1 : 0}${ghostOptions.showBadge ? 1 : 0}:${ghostOptions.labelDensity}:${ghostOptions.showWalls ? 1 : 0}${ghostOptions.showPortals ? 1 : 0}${ghostOptions.showStairs ? 1 : 0}`
      : "0";
    // rAF-coalesced 60 FPS Live World Landmass Sculpt step (0 Base64, 0 Zustand churn during drag!)
    const activeLandSculpt =
      isWorld &&
      dragRef.current.mode === "world_land" &&
      dragRef.current.liveWorldSculpt &&
      dragRef.current.liveWorldSculpt.docId === doc.id
        ? dragRef.current.liveWorldSculpt
        : undefined;

    // Preserve exact viewport overscan bounds across drag frames + 145ms paint-burst settle so
    // `cachedWorldForeground` stays a 0.3ms cache HIT on pointer-down, drag, and Frame-0 pointer-up!
    const burstLockedVp =
      isWorld &&
      paintBurstRef.current &&
      lastWorldSculptLockedViewportRef.current &&
      lastWorldSculptLockedViewportRef.current.docId === doc.id &&
      Math.abs(lastWorldSculptLockedViewportRef.current.camX - cam.x) < 0.5 &&
      Math.abs(lastWorldSculptLockedViewportRef.current.camY - cam.y) < 0.5 &&
      Math.abs(lastWorldSculptLockedViewportRef.current.cellPx - cam.cellPx) < 0.005 &&
      Math.abs(lastWorldSculptLockedViewportRef.current.dpr - dpr) < 0.01
        ? lastWorldSculptLockedViewportRef.current
        : undefined;
    const lockedSculptVp = activeLandSculpt
      ? dragRef.current.liveWorldSculptLockedViewport
      : burstLockedVp;

    if (activeLandSculpt) {
      const fromIdx = dragRef.current.lastWaterSentIdx ?? 0;
      const queuedPts = dragRef.current.terrainPoints.slice(fromIdx);
      let stepDirty: WorldGridDirtyRect | null = null;
      if (queuedPts.length > 0) {
        dragRef.current.lastWaterSentIdx = dragRef.current.terrainPoints.length;
        const stLand = useDocumentStore.getState();
        const effMode: WorldLandBrushMode =
          dragRef.current.liveWorldSculptMode ??
          (dragRef.current.caveEraseHold
            ? stLand.worldLandMode === "raise"
              ? "lower"
              : "raise"
            : stLand.worldLandMode);
        stepDirty = stepLiveWorldSculptSession(activeLandSculpt, queuedPts, {
          mode: effMode,
          radiusCells: stLand.worldLandRadiusCells,
          roughness: stLand.worldLandRoughness,
          strength: stLand.worldLandStrength,
        });
      }
      const pRx0 = lockedSculptVp ? lockedSculptVp.rx0 : Math.max(0, Math.floor(-cam.x));
      const pRy0 = lockedSculptVp ? lockedSculptVp.ry0 : Math.max(0, Math.floor(-cam.y));
      const pRx1 = lockedSculptVp
        ? lockedSculptVp.rx1
        : Math.min(Math.ceil(mapW), Math.ceil(cw - cam.x));
      const pRy1 = lockedSculptVp
        ? lockedSculptVp.ry1
        : Math.min(Math.ceil(mapH), Math.ceil(ch - cam.y));
      const pRw = Math.max(1, pRx1 - pRx0);
      const pRh = Math.max(1, pRy1 - pRy0);
      const pBufScale = lockedSculptVp
        ? lockedSculptVp.bufScale
        : Math.min(dpr, 2048 / Math.max(pRw, pRh));
      const patchRes = patchActiveWorldPlateForLiveSculpt(
        doc,
        assetLookup,
        activeLandSculpt,
        stepDirty,
        {
          pixelsPerCell: cam.cellPx,
          dmView: dmViewMode,
          viewportCells: {
            minX: pRx0 / cam.cellPx,
            minY: pRy0 / cam.cellPx,
            maxX: Math.min(wCells, pRx1 / cam.cellPx),
            maxY: Math.min(hCells, pRy1 / cam.cellPx),
            dpr: pBufScale,
            allowDetailPlate: true,
          },
        },
      );
      if (patchRes.needsHighQualitySettle) {
        dragRef.current.liveWorldSculptNeedsSettle = true;
      }
    }

    const liveSculptSig = activeLandSculpt
      ? `ls:${activeLandSculpt.rev}`
      : `lsr:${liveSculptRollbackRevRef.current}`;
    const contentKey = [
      doc.id,
      wCells,
      hCells,
      modeTag,
      dmViewMode ? 1 : 0,
      showVttOverlay ? 1 : 0,
      showScatterOutlines ? 1 : 0,
      ghostSig,
      isolateActiveFloor ? 1 : 0,
      sceneSelectedId,
      excludeSig,
      textureVersion,
      liveSculptSig,
    ].join("|");

    const visMinX = Math.max(0, -cam.x / cam.cellPx);
    const visMinY = Math.max(0, -cam.y / cam.cellPx);
    const visMaxX = Math.min(wCells, (cw - cam.x) / cam.cellPx);
    const visMaxY = Math.min(hCells, (ch - cam.y) / cam.cellPx);

    let cache = viewportCacheRef.current;
    const sameSceneDoc =
      cache !== null &&
      cache.doc !== null &&
      (cache.doc === doc ||
        (cache.doc.id === doc.id &&
          cache.doc.mode === doc.mode &&
          cache.doc.canvas === doc.canvas &&
          cache.doc.levels === doc.levels &&
          cache.doc.activeLevelId === doc.activeLevelId &&
          cache.doc.layers === doc.layers &&
          cache.doc.lighting === doc.lighting &&
          cache.doc.world === doc.world));
    const sameContent =
      sameSceneDoc &&
      cache !== null &&
      cache.mode === modeTag &&
      cache.contentKey === contentKey;
    const coversVisible =
      sameContent &&
      cache !== null &&
      cache.cellX0 <= visMinX + 0.002 &&
      cache.cellY0 <= visMinY + 0.002 &&
      cache.cellX1 >= visMaxX - 0.002 &&
      cache.cellY1 >= visMaxY - 0.002;
    const sameZoom =
      sameContent &&
      cache !== null &&
      Math.abs(cache.cellPx - cam.cellPx) < 0.005 &&
      Math.abs(cache.dpr - dpr) < 0.01;

    // Case 1: 100% cache hit (hover, cursor, gizmos, OR panning inside overscan margin -> 0.2ms blit!)
    const canReuseExact =
      sameContent &&
      coversVisible &&
      sameZoom &&
      cache !== null &&
      (!cache.interactive || wantInteractive);

    // Case 2: Active scroll-wheel zoom inertia OR pan drag -> instant 0.3ms GPU transform blit of cached viewport + overview backdrop!
    const canFastCameraBlit = sameContent && (isWheelZooming || isPanning) && cache !== null;

    if (!canReuseExact && !canFastCameraBlit && visMaxX > visMinX && visMaxY > visMinY) {
      // Case 3: Render overscan-padded viewport buffer at native 1:1 Hi-DPI (capped <= 2048px, or 1280px during live interactive edits/slider scrubs!)
      const isFastInteractiveEdit = (isActivelyDraggingEdit || uiScrubbing) && !lockedSculptVp;
      const padX = isFastInteractiveEdit ? 0 : Math.round(cw * 0.22);
      const padY = isFastInteractiveEdit ? 0 : Math.round(ch * 0.22);
      const rx0 = lockedSculptVp ? lockedSculptVp.rx0 : Math.max(0, Math.floor(-cam.x - padX));
      const ry0 = lockedSculptVp ? lockedSculptVp.ry0 : Math.max(0, Math.floor(-cam.y - padY));
      const rx1 = lockedSculptVp
        ? lockedSculptVp.rx1
        : Math.min(Math.ceil(mapW), Math.ceil(cw - cam.x + padX));
      const ry1 = lockedSculptVp
        ? lockedSculptVp.ry1
        : Math.min(Math.ceil(mapH), Math.ceil(ch - cam.y + padY));
      const rw = Math.max(1, rx1 - rx0);
      const rh = Math.max(1, ry1 - ry0);
      const maxBufSide = wantInteractive && !lockedSculptVp ? 1280 : 2048;
      const bufScale = lockedSculptVp
        ? lockedSculptVp.bufScale
        : Math.min(dpr, maxBufSide / Math.max(rw, rh));
      const bw = lockedSculptVp ? lockedSculptVp.bw : Math.max(1, Math.round(rw * bufScale));
      const bh = lockedSculptVp ? lockedSculptVp.bh : Math.max(1, Math.round(rh * bufScale));

      if (!cache) {
        const buf = document.createElement("canvas");
        buf.width = bw;
        buf.height = bh;
        cache = {
          canvas: buf,
          doc: null,
          mode: modeTag,
          contentKey: "",
          cellX0: 0,
          cellY0: 0,
          cellX1: wCells,
          cellY1: hCells,
          cellPx: cam.cellPx,
          dpr,
          interactive: wantInteractive,
        };
        viewportCacheRef.current = cache;
      } else if (cache.canvas.width !== bw || cache.canvas.height !== bh) {
        cache.canvas.width = bw;
        cache.canvas.height = bh;
      }

      const cellX0 = rx0 / cam.cellPx;
      const cellY0 = ry0 / cam.cellPx;
      const cellX1 = Math.min(wCells, rx1 / cam.cellPx);
      const cellY1 = Math.min(hCells, ry1 / cam.cellPx);
      const vctx = cache.canvas.getContext("2d");
      if (vctx) {
        if (isWorld) {
          vctx.setTransform(bufScale, 0, 0, bufScale, 0, 0);
          vctx.clearRect(0, 0, rw, rh);
          vctx.save();
          vctx.translate(-rx0, -ry0);
          renderWorldMapScene(vctx, doc, assetLookup, {
            pixelsPerCell: cam.cellPx,
            dmView: dmViewMode,
            dmPinDisplayStyle,
            skipDmNotes: true,
            showVttOverlay,
            showScatterOutlines,
            showOnionSkin,
            ghostOptions,
            isolateActiveFloor,
            selectedId: sceneSelectedId || null,
            interactive: wantInteractive,
            liveWorldSculptActive: Boolean(activeLandSculpt),
            excludeObjectKeys,
            excludeWorldLabelId,
            excludeWorldPinId,
            viewportCells: {
              minX: cellX0,
              minY: cellY0,
              maxX: cellX1,
              maxY: cellY1,
              dpr: bufScale,
              allowDetailPlate: !wantInteractive || Boolean(activeLandSculpt) || Boolean(burstLockedVp),
            },
          });
          vctx.restore();

          // Snapshot lightweight full-scene World Atlas composite backdrop for free (0.3ms) whenever full map renders!
          if (
            !wantInteractive &&
            !activeLandSculpt &&
            cellX0 <= 0.01 &&
            cellY0 <= 0.01 &&
            cellX1 >= wCells - 0.01 &&
            cellY1 >= hCells - 0.01
          ) {
            const ovScale = Math.min(1, 1440 / Math.max(bw, bh));
            const ovW = Math.max(64, Math.round(bw * ovScale));
            const ovH = Math.max(64, Math.round(bh * ovScale));
            let ov = worldOverviewCompositeRef.current;
            if (!ov) {
              const oc = document.createElement("canvas");
              oc.width = ovW;
              oc.height = ovH;
              ov = { canvas: oc, doc, docId: doc.id, contentKey };
              worldOverviewCompositeRef.current = ov;
            } else if (ov.canvas.width !== ovW || ov.canvas.height !== ovH) {
              ov.canvas.width = ovW;
              ov.canvas.height = ovH;
            }
            const octx = ov.canvas.getContext("2d");
            if (octx) {
              octx.clearRect(0, 0, ovW, ovH);
              octx.drawImage(cache.canvas, 0, 0, bw, bh, 0, 0, ovW, ovH);
              ov.doc = doc;
              ov.docId = doc.id;
              ov.contentKey = contentKey;
            }
          }
        } else {
          const effPpc = cam.cellPx * bufScale;
          const cropX = rx0 * bufScale;
          const cropY = ry0 * bufScale;
          vctx.setTransform(1, 0, 0, 1, 0, 0);
          vctx.clearRect(0, 0, bw, bh);
          vctx.imageSmoothingEnabled = true;
          vctx.imageSmoothingQuality = wantInteractive ? "medium" : "high";
          renderMapScene(vctx, doc, assetLookup, {
            pixelsPerCell: effPpc,
            dmView: dmViewMode,
            dmPinDisplayStyle,
            skipDmNotes: true,
            showVttOverlay,
            showScatterOutlines,
            showOnionSkin,
            ghostOptions,
            isolateActiveFloor,
            selectedId: sceneSelectedId || null,
            interactive: wantInteractive,
            excludeObjectKeys,
            excludeWallKeys,
            excludePortalKeys,
            excludePathKeys,
            excludeRoofKeys,
            cropRectPx: { x: cropX, y: cropY, w: bw, h: bh },
            viewportCells: {
              minX: cellX0,
              minY: cellY0,
              maxX: cellX1,
              maxY: cellY1,
              dpr: 1,
              allowDetailPlate: !wantInteractive,
            },
          });

          // Snapshot lightweight overview backdrop for free (0.3ms) whenever full map is rendered!
          if (
            !wantInteractive &&
            cellX0 <= 0.01 &&
            cellY0 <= 0.01 &&
            cellX1 >= wCells - 0.01 &&
            cellY1 >= hCells - 0.01
          ) {
            const ovScale = Math.min(1, 1280 / Math.max(bw, bh));
            const ovW = Math.max(64, Math.round(bw * ovScale));
            const ovH = Math.max(64, Math.round(bh * ovScale));
            let ov = battlemapOverviewRef.current;
            if (!ov) {
              const oc = document.createElement("canvas");
              oc.width = ovW;
              oc.height = ovH;
              ov = { canvas: oc, doc, docId: doc.id, contentKey };
              battlemapOverviewRef.current = ov;
            } else if (ov.canvas.width !== ovW || ov.canvas.height !== ovH) {
              ov.canvas.width = ovW;
              ov.canvas.height = ovH;
            }
            const octx = ov.canvas.getContext("2d");
            if (octx) {
              octx.clearRect(0, 0, ovW, ovH);
              octx.drawImage(cache.canvas, 0, 0, bw, bh, 0, 0, ovW, ovH);
              ov.doc = doc;
              ov.docId = doc.id;
              ov.contentKey = contentKey;
            }
          }
        }

        cache.doc = doc;
        cache.mode = modeTag;
        cache.contentKey = contentKey;
        cache.cellX0 = cellX0;
        cache.cellY0 = cellY0;
        cache.cellX1 = cellX1;
        cache.cellY1 = cellY1;
        cache.cellPx = cam.cellPx;
        cache.dpr = dpr;
        cache.interactive = wantInteractive;
      }
    }

    // Optional Under-Map Reference Overlay Pass (zero scene-cache thrash!)
    const refSurface = activeReferenceOverlay
      ? ensureReferenceSurface(activeReferenceOverlay.refId)
      : null;
    const isRefInteracting =
      wantInteractive ||
      dragRef.current.mode === "pan" ||
      dragRef.current.mode === "ref_curtain" ||
      dragRef.current.mode === "ref_move" ||
      dragRef.current.mode === "ref_scale" ||
      dragRef.current.mode === "ref_rotate";
    const isAlignPickingRef =
      referenceAlignState?.step === "refA" || referenceAlignState?.step === "refB";
    const isAlignPickingMap =
      referenceAlignState?.step === "mapA" || referenceAlignState?.step === "mapB";
    const isRefUnderMap = Boolean(
      activeReferenceOverlay &&
        !referencePeekHeld &&
        !referenceAlignState &&
        activeReferenceOverlay.displayMode === "overlay" &&
        activeReferenceOverlay.placement === "below" &&
        refSurface?.status === "ready",
    );
    if (isRefUnderMap && activeReferenceOverlay) {
      drawReferenceOverlayCanvas(ctx, refSurface, activeReferenceOverlay, {
        cam,
        viewportPx: { w: cw, h: ch },
        dpr,
        interactive: isRefInteracting,
        peekHeld: false,
        pass: "under",
      });
    }

    // Blit cached viewport (and overview backdrop if wheel-zooming out beyond cached overscan!)
    if (cache && (cache.doc === doc || sameSceneDoc) && cache.mode === modeTag) {
      const dimMapForUnderlay =
        isRefUnderMap &&
        activeReferenceOverlay &&
        (isWorld || !doc.canvas.baseTerrainTransparent);
      if (dimMapForUnderlay) {
        ctx.save();
        ctx.globalAlpha = Math.max(0.18, 1 - activeReferenceOverlay.opacity * 0.78);
      }
      const needsOverviewBackdrop =
        cache.cellX0 > visMinX + 0.01 ||
        cache.cellY0 > visMinY + 0.01 ||
        cache.cellX1 < visMaxX - 0.01 ||
        cache.cellY1 < visMaxY - 0.01;
      if (needsOverviewBackdrop) {
        if (isWorld) {
          const wOv = worldOverviewCompositeRef.current;
          const sameWorldOverviewDoc =
            wOv !== null &&
            wOv.doc !== null &&
            (wOv.doc === doc ||
              (wOv.doc.id === doc.id &&
                wOv.doc.mode === doc.mode &&
                wOv.doc.canvas === doc.canvas &&
                wOv.doc.levels === doc.levels &&
                wOv.doc.activeLevelId === doc.activeLevelId &&
                wOv.doc.layers === doc.layers &&
                wOv.doc.lighting === doc.lighting &&
                wOv.doc.world === doc.world));
          if (wOv && sameWorldOverviewDoc && wOv.docId === doc.id && wOv.contentKey === contentKey) {
            drawCanvasCroppedToScreen(ctx, wOv.canvas, cam.x, cam.y, mapW, mapH, cw, ch);
          } else {
            const ovCanvas = getCachedWorldOverviewCanvas();
            if (ovCanvas) {
              drawCanvasCroppedToScreen(ctx, ovCanvas, cam.x, cam.y, mapW, mapH, cw, ch);
            }
          }
        } else {
          const ov = battlemapOverviewRef.current;
          const sameOverviewDoc =
            ov !== null &&
            ov.doc !== null &&
            (ov.doc === doc ||
              (ov.doc.id === doc.id &&
                ov.doc.mode === doc.mode &&
                ov.doc.canvas === doc.canvas &&
                ov.doc.levels === doc.levels &&
                ov.doc.activeLevelId === doc.activeLevelId &&
                ov.doc.layers === doc.layers &&
                ov.doc.lighting === doc.lighting &&
                ov.doc.world === doc.world));
          if (ov && sameOverviewDoc && ov.docId === doc.id && ov.contentKey === contentKey) {
            drawCanvasCroppedToScreen(ctx, ov.canvas, cam.x, cam.y, mapW, mapH, cw, ch);
          }
        }
      }
      const destX = cam.x + cache.cellX0 * cam.cellPx;
      const destY = cam.y + cache.cellY0 * cam.cellPx;
      const destW = (cache.cellX1 - cache.cellX0) * cam.cellPx;
      const destH = (cache.cellY1 - cache.cellY0) * cam.cellPx;
      drawCanvasCroppedToScreen(ctx, cache.canvas, destX, destY, destW, destH, cw, ch);
      if (dimMapForUnderlay) {
        ctx.restore();
      }
    }

    // Zero-Lag 60 FPS Transient Drag Composite (draws dragged prop(s), World Label, or World Pin directly over frozen backdrop!)
    if (livePreview) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(cam.x, cam.y, mapW, mapH);
      ctx.clip();
      ctx.translate(cam.x, cam.y);
      if (livePreview.kind === "object") {
        const srcLayer = doc.layers.find((l) => l.id === livePreview.layerId);
        const srcObj = srcLayer?.objects?.find((o) => o.id === livePreview.id);
        if (srcLayer && srcObj) {
          const previewObj = {
            ...srcObj,
            x: livePreview.x,
            y: livePreview.y,
            widthCells: livePreview.widthCells,
            heightCells: livePreview.heightCells,
            rotationRad: livePreview.rotationRad,
            ...("morph" in livePreview ? { morph: livePreview.morph } : {}),
          };
          if (isWorld) {
            drawWorldSymbol(
              ctx,
              previewObj,
              srcLayer.opacity,
              srcLayer.blendMode || "normal",
              cam.cellPx,
              assetLookup,
              false,
              true,
            );
          } else {
            drawObjectStamp(
              ctx,
              previewObj,
              cam.cellPx,
              srcLayer.opacity,
              assetLookup,
              true,
              false,
              true,
            );
          }
        }
      } else if (livePreview.kind === "multi_objects") {
        const byLayer = new Map<string, Set<string>>();
        for (const it of livePreview.items) {
          let set = byLayer.get(it.layerId);
          if (!set) {
            set = new Set();
            byLayer.set(it.layerId, set);
          }
          set.add(it.id);
        }
        for (const lyr of doc.layers) {
          const ids = byLayer.get(lyr.id);
          if (!ids || !lyr.visible || !lyr.objects?.length) continue;
          for (const o of lyr.objects) {
            if (!ids.has(o.id)) continue;
            const shifted = { ...o, ...applyGroupTransformToObject(o, livePreview) };
            if (isWorld) {
              drawWorldSymbol(
                ctx,
                shifted,
                lyr.opacity,
                lyr.blendMode || "normal",
                cam.cellPx,
                assetLookup,
                false,
                true,
              );
            } else {
              drawObjectStamp(
                ctx,
                shifted,
                cam.cellPx,
                lyr.opacity,
                assetLookup,
                true,
                false,
                true,
              );
            }
          }
        }
      } else if (livePreview.kind === "wall") {
        const srcLayer = doc.layers.find((l) => l.id === livePreview.layerId);
        const srcWall = srcLayer?.walls?.find((w) => w.id === livePreview.id);
        if (srcLayer && srcWall) {
          const previewWall = {
            ...srcWall,
            points: livePreview.points,
            ...(livePreview.segmentCurves !== undefined ? { segmentCurves: livePreview.segmentCurves } : {}),
            ...(livePreview.curved !== undefined ? { curved: livePreview.curved } : {}),
          };
          const liveClip = {
            x0: Math.max(0, -cam.x),
            y0: Math.max(0, -cam.y),
            x1: Math.min(mapW, cw - cam.x),
            y1: Math.min(mapH, ch - cam.y),
          };
          // If this wall owns a linked floor fill, draw a subtle gold footprint cue showing where the floor will auto-sync on drop
          const hasLinkedFloor = doc.layers.some(
            (l) =>
              l.kind === "terrain" &&
              l.levelId === srcLayer.levelId &&
              l.terrainStrokes?.some((s) => s.sourceWallId === srcWall.id && !s.erase),
          );
          if (hasLinkedFloor && previewWall.closed && previewWall.points.length >= 3) {
            const fPts = sampleWallPoints(previewWall, 10);
            if (fPts.length >= 3) {
              ctx.save();
              ctx.fillStyle = "rgba(229, 169, 60, 0.14)";
              ctx.beginPath();
              ctx.moveTo(fPts[0].x * cam.cellPx, fPts[0].y * cam.cellPx);
              for (let fi = 1; fi < fPts.length; fi++) {
                ctx.lineTo(fPts[fi].x * cam.cellPx, fPts[fi].y * cam.cellPx);
              }
              ctx.closePath();
              ctx.fill();
              ctx.restore();
            }
          }
          // Compute live synced portals riding along this moving/curving wall so BOTH the
          // masonry cutout AND the doors/windows glide together smoothly at 60 FPS!
          const allFloorWalls = doc.layers.flatMap((l) =>
            l.kind === "walls" && l.levelId === srcLayer.levelId ? (l.walls ?? []) : [],
          );
          const insertedIdx = livePreview.insertedVertex
            ? livePreview.activeVertexIndex
            : undefined;
          const liveWallPortalsForCutout: PortalNode[] = [];
          const liveMovingPortalsToDraw: Array<{ portal: PortalNode; opacity: number }> = [];
          for (const lyr of doc.layers) {
            if (lyr.kind !== "walls" || lyr.levelId !== srcLayer.levelId || !lyr.portals?.length) {
              continue;
            }
            if (lyr.locked) {
              if (lyr.id === srcLayer.id) liveWallPortalsForCutout.push(...lyr.portals);
              continue;
            }
            const hosted = findAttachedWallPortals(srcWall, lyr.portals, allFloorWalls);
            const hostedIdSet = new Set(hosted.map((hp) => hp.id));
            const synced =
              hosted.length > 0
                ? syncPortalsForWallEdit(srcWall, previewWall, lyr.portals, {
                    allWalls: allFloorWalls,
                    insertedVertexIndex: insertedIdx,
                  })
                : null;
            const effectiveList = synced ? synced.portals : lyr.portals;
            for (const ep of effectiveList) {
              if (hostedIdSet.has(ep.id)) {
                liveWallPortalsForCutout.push(ep);
                liveMovingPortalsToDraw.push({ portal: ep, opacity: lyr.opacity });
              } else if (lyr.id === srcLayer.id) {
                liveWallPortalsForCutout.push(ep);
              }
            }
          }
          drawSingleWall(
            ctx,
            previewWall,
            liveWallPortalsForCutout,
            cam.cellPx,
            srcLayer.opacity,
            assetLookup,
            liveClip,
          );
          for (const { portal, opacity } of liveMovingPortalsToDraw) {
            drawSinglePortal(ctx, portal, cam.cellPx, opacity, assetLookup, false);
          }
        }
      } else if (livePreview.kind === "path") {
        const srcLayer = doc.layers.find((l) => l.id === livePreview.layerId);
        const srcPath = srcLayer?.paths?.find((p) => p.id === livePreview.id);
        if (srcLayer && srcPath) {
          const previewPath = {
            ...srcPath,
            points: livePreview.points,
            ...(livePreview.segmentCurves !== undefined ? { segmentCurves: livePreview.segmentCurves } : {}),
            ...(livePreview.curved !== undefined ? { curved: livePreview.curved } : {}),
          };
          const liveClip = {
            x0: Math.max(0, -cam.x),
            y0: Math.max(0, -cam.y),
            x1: Math.min(mapW, cw - cam.x),
            y1: Math.min(mapH, ch - cam.y),
          };
          drawSinglePath(
            ctx,
            previewPath,
            cam.cellPx,
            srcLayer.opacity,
            assetLookup,
            liveClip,
            true,
          );
        }
      } else if (livePreview.kind === "roof") {
        const srcLayer = doc.layers.find((l) => l.id === livePreview.layerId);
        const srcRoof = srcLayer?.roofs?.find((r) => r.id === livePreview.id);
        if (srcLayer && srcRoof) {
          const previewRoof = {
            ...srcRoof,
            points: livePreview.points,
            ...(livePreview.segmentCurves !== undefined ? { segmentCurves: livePreview.segmentCurves } : {}),
            ...(livePreview.curved !== undefined ? { curved: livePreview.curved } : {}),
            ...(livePreview.widthCells !== undefined ? { widthCells: livePreview.widthCells } : {}),
          };
          drawRoofStructure(
            ctx,
            previewRoof,
            cam.cellPx,
            srcLayer.opacity,
            assetLookup,
            { minX: visMinX, minY: visMinY, maxX: visMaxX, maxY: visMaxY, dpr: 1 },
            true,
          );
        }
      } else if (livePreview.kind === "world_label" && doc.world) {
        const srcLbl = doc.world.labels.find((l) => l.id === livePreview.id);
        if (srcLbl) {
          const ownerId = resolveWorldLabelLayerId(doc, srcLbl, doc.activeLevelId);
          const ownerLayer = ownerId ? doc.layers.find((l) => l.id === ownerId) : null;
          drawWorldLabel(
            ctx,
            {
              ...srcLbl,
              x: livePreview.x,
              y: livePreview.y,
              rotationDeg: livePreview.rotationDeg ?? srcLbl.rotationDeg,
            },
            doc.world,
            cam.cellPx,
            false,
            false,
            ownerLayer?.opacity ?? 1,
            ownerLayer?.blendMode ?? "normal",
          );
        }
      } else if (livePreview.kind === "world_pin" && doc.world) {
        const srcPin = doc.world.subMapPins.find((p) => p.id === livePreview.id);
        if (srcPin) {
          drawSingleWorldSubMapPin(
            ctx,
            { ...srcPin, x: livePreview.x, y: livePreview.y },
            cam.cellPx,
            true,
          );
        }
      }
      ctx.restore();
    }

    // Above-Map Reference Overlay Pass (Overlay Above · Split-Curtain Wipe · Diff Glow · Hold Peek · Align Target Spotlight)
    if (activeReferenceOverlay && refSurface?.status === "ready") {
      drawReferenceOverlayCanvas(ctx, refSurface, activeReferenceOverlay, {
        cam,
        viewportPx: { w: cw, h: ch },
        dpr,
        interactive: isRefInteracting,
        peekHeld: referencePeekHeld,
        forceOverlayMode: Boolean(referenceAlignState),
        opacityOverride: isAlignPickingRef ? 0.78 : isAlignPickingMap ? 0.16 : undefined,
        pass: "over",
        curtainHovered: hoveredCurtain,
        curtainDragging: dragRef.current.mode === "ref_curtain",
      });
    }

    // Live 60 FPS O(1) incremental Battlemap terrain brush or crimson erase-brush preview!
    if (dragRef.current.mode === "terrain" && dragRef.current.terrainPoints.length > 0) {
      const st = useDocumentStore.getState();
      const pts = dragRef.current.terrainPoints;
      const rPx = Math.max(4, st.brushRadiusCells * cam.cellPx);
      const toTerrainScr = (pt: Point2D): Point2D => ({
        x: cam.x + pt.x * cam.cellPx,
        y: cam.y + pt.y * cam.cellPx,
      });
      const tip = toTerrainScr(pts[pts.length - 1]);

      if (st.terrainMode === "erase") {
        ctx.save();
        ctx.beginPath();
        ctx.rect(cam.x, cam.y, mapW, mapH);
        ctx.clip();
        ctx.strokeStyle = "rgba(248, 113, 113, 0.42)";
        ctx.lineWidth = rPx * 2;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.beginPath();
        pts.forEach((pt, idx) => {
          const sx = cam.x + pt.x * cam.cellPx;
          const sy = cam.y + pt.y * cam.cellPx;
          if (idx === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        });
        if (pts.length === 1) {
          const p0 = pts[0];
          ctx.lineTo(cam.x + p0.x * cam.cellPx + 0.5, cam.y + p0.y * cam.cellPx);
        }
        ctx.stroke();
        ctx.restore();
      } else {
        const terrainAsset = st.activeTerrainAssetId || "terrain/berlin_wet_cobble.png";
        const roundedCellPx = Math.round(cam.cellPx * 4) / 4;
        if (liveTileCacheRef.current.cellPx !== roundedCellPx) {
          liveTileCacheRef.current = { cellPx: roundedCellPx, cache: new Map() };
        }
        const bufW = Math.max(1, Math.round(cw));
        const bufH = Math.max(1, Math.round(ch));
        if (!liveTerrainMaskRef.current) liveTerrainMaskRef.current = document.createElement("canvas");
        if (!liveTerrainFillRef.current) liveTerrainFillRef.current = document.createElement("canvas");
        const maskCan = liveTerrainMaskRef.current;
        const fillCan = liveTerrainFillRef.current;
        let resized = false;
        if (maskCan.width !== bufW || maskCan.height !== bufH) {
          maskCan.width = bufW;
          maskCan.height = bufH;
          resized = true;
        }
        if (fillCan.width !== bufW || fillCan.height !== bufH) {
          fillCan.width = bufW;
          fillCan.height = bufH;
        }
        const mctx = maskCan.getContext("2d");
        const fctx = fillCan.getContext("2d");
        if (mctx && fctx) {
          let startIdx = dragRef.current.lastTerrainPreviewIdx ?? 0;
          if (resized || startIdx <= 0 || startIdx > pts.length) {
            mctx.setTransform(1, 0, 0, 1, 0, 0);
            mctx.clearRect(0, 0, bufW, bufH);
            startIdx = 0;
          }
          if (startIdx === 0) {
            stampTerrainLiveMaskSegment(mctx, pts[0], pts[0], toTerrainScr, rPx, st.brushSoftness);
            startIdx = 1;
          }
          for (let i = startIdx; i < pts.length; i++) {
            stampTerrainLiveMaskSegment(mctx, pts[i - 1], pts[i], toTerrainScr, rPx, st.brushSoftness);
          }
          dragRef.current.lastTerrainPreviewIdx = pts.length;

          const patRes = getTerrainPreviewPattern(
            fctx,
            terrainAsset,
            cam.cellPx,
            assetLookup,
            liveTileCacheRef.current.cache,
            {
              textureScale:
                Math.abs(st.terrainTextureScale - 1) > 0.01 ? st.terrainTextureScale : undefined,
              rotationDeg: st.terrainRotationDeg || undefined,
              recolor: st.toolRecolors.terrain.enabled
                ? { ...st.toolRecolors.terrain }
                : undefined,
            },
          );
          if (patRes) {
            fctx.setTransform(1, 0, 0, 1, 0, 0);
            fctx.globalCompositeOperation = "source-over";
            fctx.clearRect(0, 0, bufW, bufH);
            if (typeof DOMMatrix !== "undefined" && typeof patRes.pattern.setTransform === "function") {
              let m = new DOMMatrix().translate(cam.x, cam.y);
              if (st.terrainRotationDeg) m = m.rotate(st.terrainRotationDeg);
              if (Math.abs(patRes.patRatio - 1) > 0.004) m = m.scale(patRes.patRatio, patRes.patRatio);
              patRes.pattern.setTransform(m);
            }
            fctx.fillStyle = patRes.pattern;
            fctx.fillRect(0, 0, bufW, bufH);
            fctx.globalCompositeOperation = "destination-in";
            fctx.drawImage(maskCan, 0, 0);
            fctx.globalCompositeOperation = "source-over";

            ctx.save();
            ctx.beginPath();
            ctx.rect(cam.x, cam.y, mapW, mapH);
            ctx.clip();
            ctx.globalAlpha = Math.max(0.1, Math.min(0.96, st.brushOpacity * 0.92));
            ctx.drawImage(fillCan, 0, 0);
            ctx.restore();
          }
        }
      }

      // Compact floating live terrain paint telemetry pill
      const matName =
        st.terrainMode === "erase"
          ? "Erasing Terrain"
          : `Painting ${assetLookup.get(st.activeTerrainAssetId || "terrain/berlin_wet_cobble.png")?.displayName ?? "Terrain"} · ${Math.round(st.brushOpacity * 100)}%`;
      ctx.save();
      ctx.font = "600 10.5px JetBrains Mono, monospace";
      const tw = ctx.measureText(matName).width + 14;
      const bx = tip.x - tw / 2;
      const by = Math.max(12, tip.y - rPx - 26);
      ctx.fillStyle = "rgba(15, 18, 26, 0.88)";
      ctx.strokeStyle = st.terrainMode === "erase" ? "#FB7185" : "rgba(242, 197, 106, 0.85)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(bx, by, tw, 18, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = st.terrainMode === "erase" ? "#FFE4E6" : "#F8FAFC";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(matName, tip.x, by + 9);
      ctx.restore();
    }

    // Crisp outer studio border (skip when zoomed inside the map interior!)
    if (mapEdgeVisible) {
      ctx.strokeStyle = "rgba(229, 169, 60, 0.25)";
      ctx.lineWidth = 1;
      ctx.strokeRect(cam.x - 0.5, cam.y - 0.5, mapW + 1, mapH + 1);
    }

    const toScreen = (pt: Point2D) => ({
      x: cam.x + pt.x * cam.cellPx,
      y: cam.y + pt.y * cam.cellPx,
    });

    const drawDragHudPill = (tag: string, anchorX: number, anchorY: number) => {
      ctx.save();
      ctx.font = "600 11px JetBrains Mono, monospace";
      const tw = ctx.measureText(tag).width + 16;
      const clampedX = Math.max(8, Math.min(cw - tw - 8, anchorX - tw / 2));
      const clampedY = Math.max(8, Math.min(ch - 30, anchorY));
      ctx.fillStyle = "rgba(18, 20, 26, 0.94)";
      ctx.strokeStyle = "#E5A93C";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(clampedX, clampedY, tw, 22, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#FDE68A";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(tag, clampedX + tw / 2, clampedY + 11);
      ctx.restore();
    };

    const fmtSignedSq = (v: number) => `${v >= 0 ? "+" : ""}${v.toFixed(1)}`;

    // Draw crisp screen-space interactive Rotation & 4-Corner Scale Handles for selected Object!
    if (selection && selection.kind === "object") {
      const selLayer = doc.layers.find((l) => l.id === selection.layerId);
      const selObj = selLayer?.objects?.find((o) => o.id === selection.id);
      if (selObj) {
        const liveObj =
          livePreview?.kind === "object" &&
          livePreview.layerId === selection.layerId &&
          livePreview.id === selection.id
            ? livePreview
            : null;
        const effX = liveObj ? liveObj.x : selObj.x;
        const effY = liveObj ? liveObj.y : selObj.y;
        const effW = liveObj ? liveObj.widthCells : selObj.widthCells;
        const effH = liveObj ? liveObj.heightCells : selObj.heightCells;
        const effRot = liveObj ? liveObj.rotationRad : selObj.rotationRad;
        const effMorph = liveObj && "morph" in liveObj ? liveObj.morph : selObj.morph;
        const effMorphShape = { widthCells: effW, heightCells: effH, morph: effMorph };
        const showMorphHandle =
          !selObj.locked &&
          (hasActiveObjectMorph(effMorphShape) ||
            activeMorphObjectId === selObj.id ||
            dragRef.current.mode === "obj_morph");
        const center = toScreen({ x: effX, y: effY });
        const hw = (effW * cam.cellPx) / 2;
        const hh = (effH * cam.cellPx) / 2;
        const pad = 5;
        const stalkLen = 24;

        ctx.save();
        ctx.translate(center.x, center.y);
        ctx.rotate(effRot);

        // Crisp gold dashed selection frame
        ctx.strokeStyle = "#E5A93C";
        ctx.lineWidth = 1.8;
        ctx.setLineDash([6, 4]);
        ctx.strokeRect(-hw - pad, -hh - pad, (hw + pad) * 2, (hh + pad) * 2);
        ctx.setLineDash([]);

        // Top Rotation Stalk + Interactive Gold Knob
        ctx.strokeStyle = "#E5A93C";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, -hh - pad);
        ctx.lineTo(0, -hh - pad - stalkLen);
        ctx.stroke();

        const isRotDrag = dragRef.current.mode === "obj_rotate";
        ctx.fillStyle = isRotDrag ? "#FDE68A" : "#E5A93C";
        ctx.strokeStyle = "#12141A";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, -hh - pad - stalkLen, isRotDrag ? 8.5 : 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#12141A";
        ctx.beginPath();
        ctx.arc(0, -hh - pad - stalkLen, 2.3, 0, Math.PI * 2);
        ctx.fill();

        // 4 Draggable Corner Scale Handles
        const hs = 5;
        for (const [cx, cy] of [
          [-hw - pad, -hh - pad],
          [hw + pad, -hh - pad],
          [hw + pad, hh + pad],
          [-hw - pad, hh + pad],
        ]) {
          ctx.fillStyle = dragRef.current.mode === "obj_scale" ? "#E5A93C" : "#12141A";
          ctx.strokeStyle = "#E5A93C";
          ctx.lineWidth = 2;
          ctx.fillRect(cx - hs, cy - hs, hs * 2, hs * 2);
          ctx.strokeRect(cx - hs, cy - hs, hs * 2, hs * 2);
        }

        // Movable Purple Center Morph Point + Spine / Pull Vector Guide!
        if (showMorphHandle) {
          const sx = selObj.flipX ? -1 : 1;
          const sy = selObj.flipY ? -1 : 1;
          const guide = getObjectMorphGuideLocal(effMorphShape, 18);
          const hx = guide.handle.x * sx * cam.cellPx;
          const hy = guide.handle.y * sy * cam.cellPx;
          const isMorphDrag = dragRef.current.mode === "obj_morph";

          // Subtle curved spine (Bend) or displacement vector (Pull) guide
          if (guide.spine.length >= 2) {
            ctx.save();
            ctx.strokeStyle = isMorphDrag
              ? "rgba(216, 180, 254, 0.92)"
              : "rgba(192, 132, 252, 0.72)";
            ctx.lineWidth = isMorphDrag ? 2 : 1.5;
            ctx.setLineDash([4, 4]);
            ctx.beginPath();
            guide.spine.forEach((pt, idx) => {
              const px = pt.x * sx * cam.cellPx;
              const py = pt.y * sy * cam.cellPx;
              if (idx === 0) ctx.moveTo(px, py);
              else ctx.lineTo(px, py);
            });
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.restore();
          }

          // Anchor center reference dot when morphed away from origin
          if (Math.hypot(hx, hy) > 3) {
            ctx.fillStyle = "rgba(192, 132, 252, 0.42)";
            ctx.strokeStyle = "rgba(18, 20, 26, 0.75)";
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }

          // Glowing Purple Center Morph Handle (matches Wall/Path curve handle language!)
          const mr = isMorphDrag ? 8.5 : 7;
          ctx.fillStyle = isMorphDrag ? "#E9D5FF" : "#C084FC";
          ctx.strokeStyle = "#12141A";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(hx, hy, mr, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = "#FFFFFF";
          ctx.beginPath();
          ctx.arc(hx, hy, isMorphDrag ? 2.8 : 2.3, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();

        // Live Move / Angle / Dimension / Morph HUD pill while transforming!
        if (dragRef.current.mode === "move" && liveObj) {
          const ddx = liveObj.x - liveObj.origX;
          const ddy = liveObj.y - liveObj.origY;
          const tag = `X ${liveObj.x.toFixed(1)}, Y ${liveObj.y.toFixed(1)} · Δ ${fmtSignedSq(ddx)}, ${fmtSignedSq(ddy)} sq · Alt Free · Esc Cancel`;
          drawDragHudPill(tag, center.x, center.y - Math.max(hw, hh) - 44);
        } else if (dragRef.current.mode === "obj_morph" && liveObj) {
          const modeLabel =
            (effMorph?.mode ?? dragRef.current.origMorph?.mode ?? "bend") === "pull"
              ? "Elastic Pull"
              : `Bend Arch (${resolveObjectMorphAxis(effMorphShape).toUpperCase()})`;
          const pct = effMorph ? Math.round(Math.hypot(effMorph.dx, effMorph.dy) * 100) : 0;
          const extra = liveObj.morphClamped
            ? "Max clean morph"
            : (effMorph?.mode ?? "bend") === "bend"
              ? "Shift symmetric · Alt+Click reset"
              : "Alt+Click reset";
          const tag =
            pct === 0
              ? `${modeLabel} · Flat (0%) · Esc Cancel`
              : `${modeLabel} · ${pct}% · ${extra} · Esc Cancel`;
          drawDragHudPill(tag, center.x, center.y - Math.max(hw, hh) - 46);
        } else if (dragRef.current.mode === "obj_rotate" || dragRef.current.mode === "obj_scale") {
          const deg = Math.round((((effRot * 180) / Math.PI) % 360 + 360) % 360);
          const isStretching = Boolean(dragRef.current.isStretching);
          const tag =
            dragRef.current.mode === "obj_rotate"
              ? `${deg}° · Shift 15° Snap · Esc Cancel`
              : isStretching
                ? `${effW.toFixed(1)} × ${effH.toFixed(1)} sq · FREE STRETCH (Shift) · Esc Cancel`
                : `${effW.toFixed(1)} × ${effH.toFixed(1)} sq · Ratio Locked (Shift stretches) · Esc Cancel`;
          drawDragHudPill(tag, center.x, center.y - Math.max(hw, hh) - 46);
        }
      }
    }

    // Draw interactive vertex, midpoint, and eave-width handles for selected Placed Wall, Line/Path, Water Region, Roof, or World River/Trail/Region!
    if (
      selection &&
      (selection.kind === "wall" ||
        selection.kind === "path" ||
        selection.kind === "water" ||
        selection.kind === "roof" ||
        selection.kind === "world_river" ||
        selection.kind === "world_trail" ||
        selection.kind === "world_region")
    ) {
      const selLayer = doc.layers.find((l) => l.id === selection.layerId);
      const liveVec =
        livePreview &&
        (livePreview.kind === "wall" ||
          livePreview.kind === "path" ||
          livePreview.kind === "roof") &&
        livePreview.layerId === selection.layerId &&
        livePreview.id === selection.id
          ? livePreview
          : null;
      const baseSelRoof =
        selection.kind === "roof" ? selLayer?.roofs?.find((r) => r.id === selection.id) : null;
      const selRoof =
        baseSelRoof && liveVec && liveVec.kind === "roof"
          ? {
              ...baseSelRoof,
              points: liveVec.points,
              ...(liveVec.segmentCurves !== undefined
                ? { segmentCurves: liveVec.segmentCurves }
                : {}),
              ...(liveVec.curved !== undefined ? { curved: liveVec.curved } : {}),
              ...(liveVec.widthCells !== undefined ? { widthCells: liveVec.widthCells } : {}),
            }
          : baseSelRoof;
      const baseCurveEnt = resolveCurveEditableEntity(doc, selection);
      const curveEnt =
        baseCurveEnt && liveVec
          ? {
              ...baseCurveEnt,
              points: liveVec.points,
              ...(liveVec.segmentCurves !== undefined
                ? { segmentCurves: liveVec.segmentCurves }
                : {}),
              ...(liveVec.curved !== undefined ? { curved: liveVec.curved } : {}),
            }
          : baseCurveEnt;
      const pts = curveEnt ? curveEnt.points : selRoof ? selRoof.points : null;
      const closed = curveEnt ? curveEnt.closed : false;

      if (pts && pts.length >= 2) {
        const tracePts = curveEnt ? sampleWallPoints(curveEnt, 10) : pts;
        ctx.save();

        // For selected Roof: draw crisp orange outer eave footprint outline first
        if (selRoof) {
          const rGeom = computeRoofGeometry(selRoof);
          if (rGeom.footprint.length >= 3) {
            ctx.strokeStyle = "rgba(251, 146, 60, 0.88)";
            ctx.lineWidth = 1.8;
            ctx.setLineDash([6, 4]);
            ctx.beginPath();
            rGeom.footprint.forEach((fp, idx) => {
              const s = toScreen(fp);
              if (idx === 0) ctx.moveTo(s.x, s.y);
              else ctx.lineTo(s.x, s.y);
            });
            ctx.closePath();
            ctx.stroke();
            ctx.setLineDash([]);
          }
        }

        const isWorldTrailSel = selection.kind === "world_trail";
        const hideChromeForScrub =
          uiScrubbing &&
          (isWorldTrailSel ||
            selection.kind === "world_river" ||
            selection.kind === "world_region" ||
            selection.kind === "path");

        // Crisp gold selection outline along the wall, line, roof ridge, water, or world shape
        // Hidden while actively scrubbing style sliders so true trail width/dots/dashes remain 100% unobstructed!
        if (!hideChromeForScrub) {
          ctx.save();
          if (isWorldTrailSel) ctx.globalAlpha = 0.52;
          ctx.strokeStyle = "#E5A93C";
          ctx.lineWidth = isWorldTrailSel ? 1.5 : 2.6;
          ctx.setLineDash([7, 4]);
          ctx.beginPath();
          tracePts.forEach((p, idx) => {
            const s = toScreen(p);
            if (idx === 0) ctx.moveTo(s.x, s.y);
            else ctx.lineTo(s.x, s.y);
          });
          if (closed && tracePts.length > 2) ctx.closePath();
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
        }

        // Unified Per-Section Curve/Midpoint handles across Walls, Lines, Roofs (non-cone), Water & World shapes!
        if (curveEnt && !hideChromeForScrub) {
          const segCount = getWallSegmentCount(curveEnt.points, curveEnt.closed);
          const effectiveCurves = convertLegacyWallCurveToSegments(curveEnt);
          const activeFocusIdx =
            selectedWallSegmentIndex !== null &&
            selectedWallSegmentIndex >= 0 &&
            selectedWallSegmentIndex < segCount
              ? selectedWallSegmentIndex
              : null;

          if (activeFocusIdx !== null) {
            const fa = curveEnt.points[activeFocusIdx];
            const fb = curveEnt.points[(activeFocusIdx + 1) % curveEnt.points.length];
            const focusPts = sampleWallSegmentArc(fa, fb, effectiveCurves[activeFocusIdx], 12);
            ctx.save();
            ctx.strokeStyle = isWorldTrailSel ? "rgba(34, 211, 238, 0.24)" : "rgba(34, 211, 238, 0.36)";
            ctx.lineWidth = isWorldTrailSel ? 4.5 : 7.5;
            ctx.lineCap = "round";
            ctx.beginPath();
            focusPts.forEach((p, idx) => {
              const s = toScreen(p);
              if (idx === 0) ctx.moveTo(s.x, s.y);
              else ctx.lineTo(s.x, s.y);
            });
            ctx.stroke();
            ctx.strokeStyle = isWorldTrailSel ? "rgba(34, 211, 238, 0.65)" : "#22D3EE";
            ctx.lineWidth = isWorldTrailSel ? 1.5 : 2.6;
            ctx.stroke();
            ctx.restore();
          }

          for (let i = 0; i < segCount; i++) {
            const a = curveEnt.points[i];
            const b = curveEnt.points[(i + 1) % curveEnt.points.length];
            const info = getWallSegmentArcInfo(a, b, effectiveCurves[i]);
            const isFocused = i === activeFocusIdx;
            const handleScr = toScreen(info.apex);

            if (info.curved) {
              // Subtle dashed chord + bow stem guide so arch depth reads clearly
              const sa = toScreen(a);
              const sb = toScreen(b);
              const smid = toScreen(info.chordMid);
              ctx.save();
              ctx.strokeStyle = isFocused
                ? "rgba(34, 211, 238, 0.55)"
                : "rgba(192, 132, 252, 0.38)";
              ctx.lineWidth = 1.2;
              ctx.setLineDash([4, 4]);
              ctx.beginPath();
              ctx.moveTo(sa.x, sa.y);
              ctx.lineTo(sb.x, sb.y);
              ctx.moveTo(smid.x, smid.y);
              ctx.lineTo(handleScr.x, handleScr.y);
              ctx.stroke();
              ctx.setLineDash([]);
              ctx.restore();

              // Glowing Apex Curve Handle (plain drag to reshape bow, Shift = 90°/180°, Double-click to flatten!)
              const hr = isFocused ? 7.2 : 6.0;
              ctx.fillStyle = isFocused ? "rgba(15, 23, 42, 0.96)" : "rgba(18, 22, 32, 0.92)";
              ctx.strokeStyle = isFocused ? "#22D3EE" : "#C084FC";
              ctx.lineWidth = isFocused ? 2.2 : 1.8;
              ctx.beginPath();
              ctx.arc(handleScr.x, handleScr.y, hr, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();

              // Crisp arch glyph inside the apex knob
              ctx.strokeStyle = isFocused ? "#A5F3FC" : "#E9D5FF";
              ctx.lineWidth = 1.5;
              ctx.beginPath();
              ctx.arc(handleScr.x, handleScr.y + 1.4, 3.0, Math.PI, 0, false);
              ctx.stroke();
            } else {
              // Straight edge midpoint '+' handle (Click focuses, Drag inserts corner, Shift+Drag or Double-Click curves!)
              const hr = isFocused ? 6.4 : 5.2;
              ctx.fillStyle = isFocused ? "rgba(8, 47, 73, 0.95)" : "rgba(18, 22, 32, 0.9)";
              ctx.strokeStyle = isFocused ? "#67E8F9" : "#22D3EE";
              ctx.lineWidth = isFocused ? 2.1 : 1.6;
              ctx.beginPath();
              ctx.arc(handleScr.x, handleScr.y, hr, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();
              ctx.strokeStyle = isFocused ? "#ECFEFF" : "#22D3EE";
              ctx.lineWidth = 1.45;
              ctx.beginPath();
              ctx.moveTo(handleScr.x - 2.6, handleScr.y);
              ctx.lineTo(handleScr.x + 2.6, handleScr.y);
              ctx.moveTo(handleScr.x, handleScr.y - 2.6);
              ctx.lineTo(handleScr.x, handleScr.y + 2.6);
              ctx.stroke();
            }
          }

          // Live Arc HUD Pill while dragging a single section's curve handle!
          if (
            dragRef.current.mode === "wall_curve" &&
            dragRef.current.wallSegIndex !== undefined &&
            dragRef.current.wallSegIndex < segCount
          ) {
            const di = dragRef.current.wallSegIndex;
            const da = curveEnt.points[di];
            const db = curveEnt.points[(di + 1) % curveEnt.points.length];
            const dInfo = getWallSegmentArcInfo(da, db, effectiveCurves[di]);
            const dScr = toScreen(dInfo.apex);
            const syncTag =
              liveSyncedWallPortalCount > 0
                ? ` · ${liveSyncedWallPortalCount} door${liveSyncedWallPortalCount === 1 ? "" : "s"} synced`
                : "";
            const tag = dInfo.curved
              ? `${curveEnt.noun} ${di + 1} · ${dInfo.sweepDeg}° Arc · R ${dInfo.radius.toFixed(1)} sq${syncTag}${shiftDown ? " (Snap)" : " · Shift = 90°/180°"} · Esc Cancel`
              : `${curveEnt.noun} ${di + 1} · Straight (Flat)${syncTag} · Esc Cancel`;
            ctx.save();
            ctx.font = "600 11px JetBrains Mono, monospace";
            const tw = ctx.measureText(tag).width + 16;
            const py = Math.max(18, dScr.y - 26);
            ctx.fillStyle = "rgba(15, 18, 26, 0.94)";
            ctx.strokeStyle = dInfo.curved ? "#C084FC" : "#22D3EE";
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.roundRect(dScr.x - tw / 2, py - 10, tw, 20, 5);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = dInfo.curved ? "#F3E8FF" : "#A5F3FC";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(tag, dScr.x, py);
            ctx.restore();
          }
        }

        // Draggable gold vertex handles at every control point
        for (let vi = 0; vi < pts.length; vi++) {
          const p = pts[vi];
          const s = toScreen(p);
          const isActiveVtx =
            dragRef.current.mode === "vertex" &&
            liveVec?.activeVertexIndex === vi;
          ctx.fillStyle = isActiveVtx ? "#E5A93C" : "#12141A";
          ctx.strokeStyle = isActiveVtx ? "#FEF08A" : "#E5A93C";
          ctx.lineWidth = isActiveVtx ? 2.8 : 2.5;
          ctx.beginPath();
          ctx.arc(s.x, s.y, isActiveVtx ? 7.2 : 6.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = isActiveVtx ? "#12141A" : "#FDE68A";
          ctx.beginPath();
          ctx.arc(s.x, s.y, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }

        // Selected Wall Rotate Anchor (gold stalk + lollipop knob matching Object & Group Rotate)
        if (
          selection.kind === "wall" &&
          selLayer &&
          !selLayer.locked &&
          curveEnt &&
          !hideChromeForScrub &&
          dragRef.current.mode !== "vertex" &&
          dragRef.current.mode !== "wall_curve" &&
          dragRef.current.mode !== "poly_move"
        ) {
          const isWallRotDrag = dragRef.current.mode === "wall_rotate";
          const rotBounds =
            isWallRotDrag && dragRef.current.wallRotateOrigBounds
              ? dragRef.current.wallRotateOrigBounds
              : getWallBoundsAndPivot(curveEnt);
          if (rotBounds) {
            const deltaRad = isWallRotDrag ? (dragRef.current.wallRotateDeltaRad ?? 0) : 0;
            const gz = computeWallRotateGizmo(
              rotBounds,
              cam,
              deltaRad,
              isWallRotDrag ? dragRef.current.wallRotateFlipBottom : undefined,
            );
            const activeKnob = isWallRotDrag || hoveredWallRotateRef.current;

            ctx.save();
            // Subtle dashed radial guide + center pivot crosshair during active rotation
            if (isWallRotDrag) {
              ctx.strokeStyle = "rgba(229, 169, 60, 0.45)";
              ctx.lineWidth = 1.25;
              ctx.setLineDash([4, 4]);
              ctx.beginPath();
              ctx.moveTo(gz.pivotScr.x, gz.pivotScr.y);
              ctx.lineTo(gz.stalkStartScr.x, gz.stalkStartScr.y);
              ctx.stroke();
              ctx.setLineDash([]);

              ctx.strokeStyle = "rgba(229, 169, 60, 0.9)";
              ctx.lineWidth = 1.6;
              ctx.beginPath();
              ctx.moveTo(gz.pivotScr.x - 6, gz.pivotScr.y);
              ctx.lineTo(gz.pivotScr.x + 6, gz.pivotScr.y);
              ctx.moveTo(gz.pivotScr.x, gz.pivotScr.y - 6);
              ctx.lineTo(gz.pivotScr.x, gz.pivotScr.y + 6);
              ctx.stroke();
            }

            // Crisp gold anchor tick + stalk connecting wall bounds to the rotate lollipop
            ctx.strokeStyle = activeKnob ? "#FDE68A" : "#E5A93C";
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(gz.stalkStartScr.x, gz.stalkStartScr.y);
            ctx.lineTo(gz.knobScr.x, gz.knobScr.y);
            ctx.stroke();

            ctx.fillStyle = "#E5A93C";
            ctx.beginPath();
            ctx.arc(gz.stalkStartScr.x, gz.stalkStartScr.y, 2.4, 0, Math.PI * 2);
            ctx.fill();

            // Interactive Gold Rotate Lollipop Knob
            ctx.fillStyle = activeKnob ? "#FDE68A" : "#E5A93C";
            ctx.strokeStyle = "#12141A";
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(gz.knobScr.x, gz.knobScr.y, activeKnob ? 8.5 : 7, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = "#12141A";
            ctx.beginPath();
            ctx.arc(gz.knobScr.x, gz.knobScr.y, 2.3, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();

            if (isWallRotDrag) {
              const deg = Math.round((deltaRad * 180) / Math.PI);
              const sign = deg > 0 ? "+" : "";
              const syncTag =
                liveSyncedWallPortalCount > 0
                  ? ` · ${liveSyncedWallPortalCount} door${liveSyncedWallPortalCount === 1 ? "" : "s"} synced`
                  : "";
              const tag = `Rotate Wall · ${sign}${deg}°${syncTag}${shiftDown ? " (15° Snap)" : " · Shift 15° Snap"} · Esc Cancel`;
              const hudY = Math.max(
                22,
                Math.min(gz.knobScr.y, gz.pivotScr.y - rotBounds.height * cam.cellPx * 0.5) - 24,
              );
              drawDragHudPill(tag, gz.pivotScr.x, hudY);
            }
          }
        }

        // Live 60 FPS Coordinate / Delta HUD pill for Vertex & Whole-Wall / Path / Roof Moves!
        if (
          dragRef.current.mode === "vertex" &&
          liveVec &&
          liveVec.activeVertexIndex !== undefined &&
          liveVec.points[liveVec.activeVertexIndex]
        ) {
          const idx = liveVec.activeVertexIndex;
          const v = liveVec.points[idx];
          const orig = liveVec.origPoints[idx] ?? v;
          const vScr = toScreen(v);
          const ddx = v.x - orig.x;
          const ddy = v.y - orig.y;
          const syncTag =
            liveSyncedWallPortalCount > 0
              ? ` · ${liveSyncedWallPortalCount} door${liveSyncedWallPortalCount === 1 ? "" : "s"} synced`
              : "";
          const tag = liveVec.insertedVertex
            ? `New Corner #${idx + 1} · X ${v.x.toFixed(1)}, Y ${v.y.toFixed(1)}${syncTag} · Alt Free · Esc Cancel`
            : `Vertex #${idx + 1} · X ${v.x.toFixed(1)}, Y ${v.y.toFixed(1)} · Δ ${fmtSignedSq(ddx)}, ${fmtSignedSq(ddy)} sq${syncTag} · Alt Free · Esc Cancel`;
          drawDragHudPill(tag, vScr.x, vScr.y - 34);
        } else if (
          dragRef.current.mode === "poly_move" &&
          liveVec &&
          liveVec.points.length > 0
        ) {
          let minX = Infinity,
            maxX = -Infinity,
            minY = Infinity;
          for (const p of liveVec.points) {
            if (p.x < minX) minX = p.x;
            if (p.x > maxX) maxX = p.x;
            if (p.y < minY) minY = p.y;
          }
          const topScr = toScreen({ x: (minX + maxX) * 0.5, y: minY });
          const noun =
            liveVec.kind === "wall" ? "Wall" : liveVec.kind === "roof" ? "Roof" : "Path";
          const syncTag =
            liveSyncedWallPortalCount > 0
              ? ` · ${liveSyncedWallPortalCount} door${liveSyncedWallPortalCount === 1 ? "" : "s"} synced`
              : "";
          const tag = `Moving ${noun} · Δ ${fmtSignedSq(liveVec.dx ?? 0)}, ${fmtSignedSq(liveVec.dy ?? 0)} sq${syncTag} · Alt Free · Esc Cancel`;
          drawDragHudPill(tag, topScr.x, topScr.y - 34);
        }

        // Draggable Terracotta/Amber Eave-Span Width Handles for selected Roofs
        if (selRoof && selRoof.style !== "cone") {
          const wHandles = getRoofWidthHandles(selRoof);
          const isWidthDrag = dragRef.current.mode === "roof_width";
          for (const wh of wHandles) {
            const hs = toScreen(wh.pos);
            const anc = toScreen(wh.anchor);
            ctx.strokeStyle = "rgba(251, 146, 60, 0.72)";
            ctx.lineWidth = 1.5;
            ctx.setLineDash([4, 3]);
            ctx.beginPath();
            ctx.moveTo(anc.x, anc.y);
            ctx.lineTo(hs.x, hs.y);
            ctx.stroke();
            ctx.setLineDash([]);

            // Diamond / double-arrow pill aligned perpendicular to ridge
            const ang = Math.atan2(wh.normal.y, wh.normal.x);
            ctx.save();
            ctx.translate(hs.x, hs.y);
            ctx.rotate(ang);
            ctx.fillStyle = isWidthDrag ? "#FB923C" : "#12141A";
            ctx.strokeStyle = "#FB923C";
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect(-8.5, -6, 17, 12, 4);
            ctx.fill();
            ctx.stroke();
            // Outward & inward chevron arrows
            ctx.strokeStyle = isWidthDrag ? "#12141A" : "#FDBA74";
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(-4.5, 0);
            ctx.lineTo(4.5, 0);
            ctx.moveTo(2, -2.5);
            ctx.lineTo(4.8, 0);
            ctx.lineTo(2, 2.5);
            ctx.moveTo(-2, -2.5);
            ctx.lineTo(-4.8, 0);
            ctx.lineTo(-2, 2.5);
            ctx.stroke();
            ctx.restore();
          }

          if (isWidthDrag) {
            const anc = wHandles[0] ? toScreen(wHandles[0].anchor) : toScreen(pts[0]);
            const label = `Span: ${selRoof.widthCells.toFixed(1)} sq · ${(selRoof.widthCells * 5).toFixed(0)} ft`;
            ctx.font = "600 11px JetBrains Mono, monospace";
            const tw = ctx.measureText(label).width + 14;
            ctx.fillStyle = "rgba(18, 20, 26, 0.94)";
            ctx.strokeStyle = "#FB923C";
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.roundRect(anc.x - tw / 2, anc.y - 34, tw, 20, 5);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = "#FED7AA";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(label, anc.x, anc.y - 24);
          }
        }
        ctx.restore();
      }
    }

    // Crisp screen-space Light Node Badges & Direct-Manipulation Gizmos (Move / Resize Radius / Aim Beam)
    const activeLayerKindNow = doc.layers.find((l) => l.id === doc.activeLayerId)?.kind;
    const shouldShowLightNodes =
      activeTool === "light" || selection?.kind === "light" || activeLayerKindNow === "lights";
    if (shouldShowLightNodes) {
      const visibleLights: Array<{ layerId: string; light: LightNode }> = [];
      for (const lyr of doc.layers) {
        if (!lyr.visible || lyr.locked) continue;
        if (lyr.dmOnly && !dmViewMode) continue;
        if (lyr.lights?.length) {
          for (const lt of lyr.lights) {
            visibleLights.push({ layerId: lyr.id, light: lt });
          }
        }
      }

      // 1. Selected light radius ring, spotlight wedge & interactive Radius / Aim handles (drawn beneath badges)
      if (selection?.kind === "light") {
        const selEntry = visibleLights.find(
          (entry) => entry.layerId === selection.layerId && entry.light.id === selection.id,
        );
        if (selEntry) {
          const lt = selEntry.light;
          const c = toScreen({ x: lt.x, y: lt.y });
          const rPx = Math.max(24, lt.radiusCells * cam.cellPx);
          const isSpot = lt.coneAngleDeg < 360;
          const halfRad = (lt.coneAngleDeg * Math.PI) / 360;

          ctx.save();
          // Gold dashed outer radius circle
          ctx.strokeStyle = "rgba(229, 169, 60, 0.78)";
          ctx.lineWidth = 1.6;
          ctx.setLineDash([6, 4]);
          ctx.beginPath();
          ctx.arc(c.x, c.y, rPx, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);

          // Subtle tinted spotlight wedge + glowing cyan outer-ring arc track!
          if (isSpot) {
            ctx.fillStyle = `${lt.colorHex}20`;
            ctx.beginPath();
            ctx.moveTo(c.x, c.y);
            ctx.arc(c.x, c.y, rPx, lt.directionRad - halfRad, lt.directionRad + halfRad);
            ctx.closePath();
            ctx.fill();

            // Dashed cone boundary rays from bulb center to outer-ring sliders
            ctx.strokeStyle = "rgba(34, 211, 238, 0.58)";
            ctx.lineWidth = 1.4;
            ctx.setLineDash([4, 4]);
            ctx.beginPath();
            ctx.moveTo(c.x, c.y);
            ctx.lineTo(
              c.x + Math.cos(lt.directionRad - halfRad) * rPx,
              c.y + Math.sin(lt.directionRad - halfRad) * rPx,
            );
            ctx.moveTo(c.x, c.y);
            ctx.lineTo(
              c.x + Math.cos(lt.directionRad + halfRad) * rPx,
              c.y + Math.sin(lt.directionRad + halfRad) * rPx,
            );
            ctx.stroke();
            ctx.setLineDash([]);

            // Bright cyan arc slider track right along the outer radius ring!
            const isConeActive =
              dragRef.current.mode === "light_cone" ||
              hoveredLightHandle === "cone_left" ||
              hoveredLightHandle === "cone_right";
            ctx.strokeStyle = isConeActive ? "#67E8F9" : "#22D3EE";
            ctx.lineWidth = isConeActive ? 3.5 : 2.6;
            ctx.beginPath();
            ctx.arc(c.x, c.y, rPx, lt.directionRad - halfRad, lt.directionRad + halfRad);
            ctx.stroke();
          }

          // Interactive Outer-Ring Cone Angle Slider Handle(s)
          const drawConeSliderThumb = (
            angle: number,
            isActive: boolean,
            showReadout: boolean,
            tooltipText?: string,
          ) => {
            const tx = c.x + Math.cos(angle) * rPx;
            const ty = c.y + Math.sin(angle) * rPx;
            ctx.save();
            ctx.translate(tx, ty);
            ctx.rotate(angle);
            // Sleek curved-tangent pill/diamond slider thumb sitting right on the outer ring
            ctx.fillStyle = isActive ? "#A5F3FC" : "#22D3EE";
            ctx.strokeStyle = "#0F121A";
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect(-5, isActive ? -9.5 : -8, 10, isActive ? 19 : 16, 4);
            ctx.fill();
            ctx.stroke();
            // Tiny grip lines inside slider thumb
            ctx.strokeStyle = "#0F121A";
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.moveTo(-2, -3);
            ctx.lineTo(2, -3);
            ctx.moveTo(-2, 0);
            ctx.lineTo(2, 0);
            ctx.moveTo(-2, 3);
            ctx.lineTo(2, 3);
            ctx.stroke();
            ctx.restore();

            if (showReadout || tooltipText) {
              const label = showReadout
                ? lt.coneAngleDeg >= 360
                  ? "Cone: 360° (Omni)"
                  : `Cone: ${lt.coneAngleDeg}°`
                : tooltipText!;
              ctx.font = "600 11px JetBrains Mono, monospace";
              const tw = ctx.measureText(label).width + 14;
              ctx.fillStyle = "rgba(15, 18, 26, 0.94)";
              ctx.strokeStyle = "#22D3EE";
              ctx.lineWidth = 1.2;
              ctx.beginPath();
              ctx.roundRect(tx - tw / 2, ty - 28, tw, 20, 5);
              ctx.fill();
              ctx.stroke();
              ctx.fillStyle = "#A5F3FC";
              ctx.textAlign = "center";
              ctx.textBaseline = "middle";
              ctx.fillText(label, tx, ty - 18);
            }
          };

          const isConeDrag = dragRef.current.mode === "light_cone";
          if (isSpot) {
            drawConeSliderThumb(
              lt.directionRad - halfRad,
              isConeDrag || hoveredLightHandle === "cone_left",
              isConeDrag,
              hoveredLightHandle === "cone_left" ? `Cone: ${lt.coneAngleDeg}° · Drag along ring` : undefined,
            );
            drawConeSliderThumb(
              lt.directionRad + halfRad,
              isConeDrag || hoveredLightHandle === "cone_right",
              false,
              hoveredLightHandle === "cone_right" ? `Cone: ${lt.coneAngleDeg}° · Drag along ring` : undefined,
            );
          } else {
            // For 360° omni lights, place a cyan arc-slider thumb opposite the radius knob so users can narrow any light into a cone!
            drawConeSliderThumb(
              lt.directionRad + Math.PI,
              isConeDrag || hoveredLightHandle === "cone_omni",
              isConeDrag,
              hoveredLightHandle === "cone_omni" ? "Cone: 360° · Drag ring to narrow beam" : undefined,
            );
          }

          // Interactive Gold Radius Resize Handle on the outer ring along directionRad (symmetrically centered in beam!)
          const radAngle = lt.directionRad;
          const rx = c.x + Math.cos(radAngle) * rPx;
          const ry = c.y + Math.sin(radAngle) * rPx;
          const isRadDrag = dragRef.current.mode === "light_radius";
          const isRadActive = isRadDrag || hoveredLightHandle === "radius";
          ctx.fillStyle = isRadActive ? "#FDE68A" : "#E5A93C";
          ctx.strokeStyle = "#0F121A";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(rx, ry, isRadActive ? 8.5 : 7, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = "#0F121A";
          ctx.beginPath();
          ctx.arc(rx, ry, 2.3, 0, Math.PI * 2);
          ctx.fill();

          if (isRadActive) {
            const label = isRadDrag
              ? `Radius: ${lt.radiusCells.toFixed(1)} sq`
              : `Radius: ${lt.radiusCells.toFixed(1)} sq · Drag`;
            ctx.font = "600 11px JetBrains Mono, monospace";
            const tw = ctx.measureText(label).width + 14;
            ctx.fillStyle = "rgba(15, 18, 26, 0.94)";
            ctx.strokeStyle = "#E5A93C";
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.roundRect(rx - tw / 2, ry - 28, tw, 20, 5);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = "#FDE68A";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(label, rx, ry - 18);
          }

          // Interactive Grabbable Cyan Aim Arrow (when coneAngleDeg < 360) — grab shaft OR circular arrow grip to rotate!
          if (isSpot) {
            const aimLen = Math.min(Math.max(40, rPx * 0.54), Math.max(40, rPx - 24));
            const ax = c.x + Math.cos(lt.directionRad) * aimLen;
            const ay = c.y + Math.sin(lt.directionRad) * aimLen;
            const isAimDrag = dragRef.current.mode === "light_aim";
            const isAimActive = isAimDrag || hoveredLightHandle === "aim";

            // Bold cyan shaft with subtle dark outline for high contrast over any terrain
            ctx.strokeStyle = "rgba(15, 18, 26, 0.78)";
            ctx.lineWidth = isAimActive ? 5.5 : 4.2;
            ctx.beginPath();
            ctx.moveTo(c.x, c.y);
            ctx.lineTo(ax, ay);
            ctx.stroke();

            ctx.strokeStyle = isAimActive ? "#A5F3FC" : "#22D3EE";
            ctx.lineWidth = isAimActive ? 3.2 : 2.4;
            ctx.beginPath();
            ctx.moveTo(c.x, c.y);
            ctx.lineTo(ax, ay);
            ctx.stroke();

            // Circular interactive grab knob framing the cyan arrowhead so it clearly reads as draggable!
            ctx.fillStyle = isAimActive ? "rgba(34, 211, 238, 0.34)" : "rgba(15, 18, 26, 0.88)";
            ctx.strokeStyle = isAimActive ? "#A5F3FC" : "#22D3EE";
            ctx.lineWidth = isAimActive ? 2.2 : 1.8;
            ctx.beginPath();
            ctx.arc(ax, ay, isAimActive ? 12.5 : 10.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();

            ctx.save();
            ctx.translate(ax, ay);
            ctx.rotate(lt.directionRad);
            ctx.fillStyle = isAimActive ? "#ECFEFF" : "#22D3EE";
            ctx.beginPath();
            ctx.moveTo(6.5, 0);
            ctx.lineTo(-4.5, -5);
            ctx.lineTo(-2, 0);
            ctx.lineTo(-4.5, 5);
            ctx.closePath();
            ctx.fill();
            ctx.restore();

            if (isAimActive) {
              const deg = Math.round(((lt.directionRad * 180) / Math.PI + 360) % 360);
              const label = isAimDrag ? `Aim: ${deg}°` : `Aim: ${deg}° · Drag to rotate`;
              ctx.font = "600 11px JetBrains Mono, monospace";
              const tw = ctx.measureText(label).width + 14;
              ctx.fillStyle = "rgba(15, 18, 26, 0.94)";
              ctx.strokeStyle = "#22D3EE";
              ctx.lineWidth = 1.2;
              ctx.beginPath();
              ctx.roundRect(ax - tw / 2, ay - 30, tw, 20, 5);
              ctx.fill();
              ctx.stroke();
              ctx.fillStyle = "#A5F3FC";
              ctx.textAlign = "center";
              ctx.textBaseline = "middle";
              ctx.fillText(label, ax, ay - 20);
            }
          }
          ctx.restore();
        }
      }

      // 2. Crisp clickable bulb badges for EVERY visible light on the active floor
      for (const { layerId, light: lt } of visibleLights) {
        const c = toScreen({ x: lt.x, y: lt.y });
        const isSel = selection?.kind === "light" && selection.layerId === layerId && selection.id === lt.id;
        const isHov = hoveredLightId === lt.id;
        const badgeR = isSel ? 13 : isHov ? 12 : 10.5;

        ctx.save();
        // Hover faint radius ring preview for unselected lights
        if (isHov && !isSel) {
          ctx.strokeStyle = "rgba(229, 169, 60, 0.52)";
          ctx.lineWidth = 1.3;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.arc(c.x, c.y, Math.max(16, lt.radiusCells * cam.cellPx), 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        // Subtle spotlight direction wedge on unselected spotlights
        if (!isSel && lt.coneAngleDeg < 360) {
          const halfRad = (lt.coneAngleDeg * Math.PI) / 360;
          ctx.fillStyle = `${lt.colorHex}38`;
          ctx.beginPath();
          ctx.moveTo(c.x, c.y);
          ctx.arc(c.x, c.y, 28, lt.directionRad - halfRad, lt.directionRad + halfRad);
          ctx.closePath();
          ctx.fill();
        }

        // Outer high-contrast dark backing halo so the badge pops over both bright marble and dark stone
        ctx.fillStyle = "rgba(12, 15, 22, 0.9)";
        ctx.strokeStyle = isSel ? "#E5A93C" : isHov ? "#FDE68A" : "rgba(255, 255, 255, 0.78)";
        ctx.lineWidth = isSel ? 2.5 : isHov ? 2.2 : 1.5;
        ctx.beginPath();
        ctx.arc(c.x, c.y, badgeR, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // 8 crisp micro-sunburst rays around the glowing core
        ctx.strokeStyle = lt.colorHex;
        ctx.lineWidth = 1.3;
        for (let ray = 0; ray < 8; ray++) {
          const a = (ray * Math.PI) / 4;
          ctx.beginPath();
          ctx.moveTo(c.x + Math.cos(a) * (badgeR * 0.48), c.y + Math.sin(a) * (badgeR * 0.48));
          ctx.lineTo(c.x + Math.cos(a) * (badgeR * 0.8), c.y + Math.sin(a) * (badgeR * 0.8));
          ctx.stroke();
        }

        // Colored light core + bright white center glint
        ctx.fillStyle = lt.colorHex;
        ctx.beginPath();
        ctx.arc(c.x, c.y, badgeR * 0.46, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
        ctx.beginPath();
        ctx.arc(c.x - 1.2, c.y - 1.2, badgeR * 0.16, 0, Math.PI * 2);
        ctx.fill();

        // Floating tooltip pill on hover (or when selected in Light tool)
        if (isHov || (isSel && dragRef.current.mode === "none")) {
          const tip = `${lt.name || "Map Light"} · ${lt.radiusCells.toFixed(1)} sq`;
          ctx.font = "600 10.5px Inter, system-ui, sans-serif";
          const tw = ctx.measureText(tip).width + 14;
          const ty = c.y - badgeR - 14;
          ctx.fillStyle = "rgba(13, 16, 24, 0.92)";
          ctx.strokeStyle = isSel ? "rgba(229, 169, 60, 0.8)" : "rgba(148, 163, 184, 0.55)";
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.roundRect(c.x - tw / 2, ty - 9, tw, 18, 5);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = isSel ? "#FDE68A" : "#E2E8F0";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(tip, c.x, ty);
        }
        ctx.restore();
      }
    }

    // Crisp screen-space DM-Only Secret Note Pins (plus Revealed-to-Players campaign pins!)
    {
      const pinScaleMult = isWorld ? (doc.world?.dmPinScale ?? 1) : (doc.canvas.dmPinScale ?? 1);
      const dmPinScale = Math.max(24, Math.min(76, cam.cellPx * 0.92 * pinScaleMult));
      const numberMap = buildDmNoteNumberMap(doc);
      const visibleNotes: Array<{ layerId: string; note: DmNotePin; isSel: boolean; isHov: boolean }> = [];
      for (const lyr of doc.layers) {
        if (!lyr.visible || !lyr.dmNotes?.length) continue;
        if (!isWorld && isolateActiveFloor && lyr.levelId !== doc.activeLevelId) continue;
        for (const note of lyr.dmNotes) {
          if (!dmViewMode && !note.revealedToPlayers) continue;
          const isSel = selection?.kind === "dm_note" && selection.layerId === lyr.id && selection.id === note.id;
          const isHov = hoveredDmNote?.layerId === lyr.id && hoveredDmNote.id === note.id;
          visibleNotes.push({ layerId: lyr.id, note, isSel, isHov });
        }
      }
      visibleNotes.sort((a, b) => {
        const ra = a.isSel ? 2 : a.isHov ? 1 : 0;
        const rb = b.isSel ? 2 : b.isHov ? 1 : 0;
        return ra - rb;
      });
      for (const entry of visibleNotes) {
        const isDraggedNote =
          livePreview?.kind === "dm_note" &&
          livePreview.layerId === entry.layerId &&
          livePreview.id === entry.note.id;
        const sc = toScreen(
          isDraggedNote ? { x: livePreview.x, y: livePreview.y } : { x: entry.note.x, y: entry.note.y },
        );
        if (sc.x < -220 || sc.x > cw + 220 || sc.y < -120 || sc.y > ch + 120) continue;
        drawDmNotePinCanvas(ctx, entry.note, {
          x: sc.x,
          y: sc.y,
          scalePx: dmPinScale,
          style: dmPinDisplayStyle,
          pinNumber: numberMap.get(entry.note.id),
          selected: entry.isSel,
          hovered: entry.isHov,
        });
        if (isDraggedNote) {
          const tag = `X ${livePreview.x.toFixed(1)}, Y ${livePreview.y.toFixed(1)} · Δ ${fmtSignedSq(livePreview.x - livePreview.origX)}, ${fmtSignedSq(livePreview.y - livePreview.origY)} sq · Esc Cancel`;
          drawDragHudPill(tag, sc.x, sc.y - dmPinScale * 0.72 - 28);
        }
      }

      // Live ghost pin preview while aiming with the DM Note tool (N) over empty map space
      if (
        dmViewMode &&
        activeTool === "dm_note" &&
        hoverGrid &&
        !hoveredDmNote &&
        dragRef.current.mode === "none"
      ) {
        const snappedHover = snapPoint(hoverGrid, altDown ? "free" : snapMode);
        const sc = toScreen(snappedHover);
        const defMeta = getDmNoteBadgeMeta(dmNoteDefaultBadge);
        drawDmNotePinCanvas(
          ctx,
          {
            badge: dmNoteDefaultBadge,
            title: `New ${defMeta.label}`,
            body: "",
            colorHex: dmNoteDefaultColorHex || defMeta.defaultColorHex,
          },
          {
            x: sc.x,
            y: sc.y,
            scalePx: dmPinScale,
            style: dmPinDisplayStyle,
            pinNumber: numberMap.size + 1,
            isGhost: true,
          },
        );
      }
    }

    // Marquee Multi-Select highlights, Unified 60 FPS Group Gizmo & Live Marquee Preview
    if (multiSelectedObjects.length > 0) {
      const multiLp = livePreview?.kind === "multi_objects" ? livePreview : null;
      const resolvedGroup = resolveMultiSelectedObjects(doc, multiSelectedObjects);
      const transformedGroup = resolvedGroup.map(({ layerId, obj }) => {
        const t = multiLp ? { ...obj, ...applyGroupTransformToObject(obj, multiLp) } : obj;
        return { layerId, obj: t };
      });
      const isMultiGroup = transformedGroup.length >= 2;

      // 1. Subtle per-member outlines so every selected item in the group stays distinct
      ctx.save();
      ctx.strokeStyle = isMultiGroup ? "rgba(245, 158, 11, 0.58)" : "#F59E0B";
      ctx.fillStyle = isMultiGroup ? "rgba(245, 158, 11, 0.08)" : "rgba(245, 158, 11, 0.12)";
      ctx.lineWidth = isMultiGroup ? 1.3 : 1.6;
      ctx.setLineDash([5, 3]);
      for (const { obj: o } of transformedGroup) {
        const sc = toScreen({ x: o.x, y: o.y });
        const rw = Math.max(12, o.widthCells * cam.cellPx);
        const rh = Math.max(12, o.heightCells * cam.cellPx);
        ctx.save();
        ctx.translate(sc.x, sc.y);
        ctx.rotate(o.rotationRad);
        ctx.fillRect(-rw / 2, -rh / 2, rw, rh);
        ctx.strokeRect(-rw / 2, -rh / 2, rw, rh);
        ctx.restore();
      }
      ctx.restore();

      // 2. Unified Group Transform Gizmo (solid gold frame + top rotation stalk/knob + 4 corner scale handles)
      if (isMultiGroup && activeTool === "select") {
        const pad = 8;
        const stalkLen = 26;
        const hs = 5.5;
        const isRotDrag = dragRef.current.mode === "multi_rotate" && multiLp?.origBounds;
        const isScaleDrag = dragRef.current.mode === "multi_scale" && Boolean(multiLp);
        const isMoveDrag = dragRef.current.mode === "multi_move" && Boolean(multiLp);

        const drawFrameAndHandles = (
          hwPx: number,
          hhPx: number,
          centerScrX: number,
          centerScrY: number,
          frameRotRad: number,
        ) => {
          ctx.save();
          ctx.translate(centerScrX, centerScrY);
          if (frameRotRad !== 0) ctx.rotate(frameRotRad);

          // Crisp solid gold outer bounding frame
          ctx.strokeStyle = "#E5A93C";
          ctx.lineWidth = 1.85;
          ctx.setLineDash([]);
          ctx.strokeRect(-hwPx - pad, -hhPx - pad, (hwPx + pad) * 2, (hhPx + pad) * 2);

          // Subtle center pivot crosshair while rotating or scaling
          if (isRotDrag || isScaleDrag) {
            ctx.strokeStyle = "rgba(229, 169, 60, 0.85)";
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(-6, 0);
            ctx.lineTo(6, 0);
            ctx.moveTo(0, -6);
            ctx.lineTo(0, 6);
            ctx.stroke();
          }

          // Top Rotation Stalk + Interactive Gold Knob
          ctx.strokeStyle = "#E5A93C";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(0, -hhPx - pad);
          ctx.lineTo(0, -hhPx - pad - stalkLen);
          ctx.stroke();

          ctx.fillStyle = isRotDrag ? "#FDE68A" : "#E5A93C";
          ctx.strokeStyle = "#12141A";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, -hhPx - pad - stalkLen, isRotDrag ? 8.5 : 7, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = "#12141A";
          ctx.beginPath();
          ctx.arc(0, -hhPx - pad - stalkLen, 2.3, 0, Math.PI * 2);
          ctx.fill();

          // 4 Draggable Corner Scale Handles
          for (const [cx, cy] of [
            [-hwPx - pad, -hhPx - pad],
            [hwPx + pad, -hhPx - pad],
            [hwPx + pad, hhPx + pad],
            [-hwPx - pad, hhPx + pad],
          ]) {
            ctx.fillStyle = isScaleDrag ? "#E5A93C" : "#12141A";
            ctx.strokeStyle = "#E5A93C";
            ctx.lineWidth = 2;
            ctx.fillRect(cx - hs, cy - hs, hs * 2, hs * 2);
            ctx.strokeRect(cx - hs, cy - hs, hs * 2, hs * 2);
          }
          ctx.restore();
        };

        const activeBounds = isRotDrag
          ? multiLp!.origBounds!
          : getGroupBounds(transformedGroup.map((t) => t.obj));

        if (activeBounds) {
          const cScr = toScreen({ x: activeBounds.cx, y: activeBounds.cy });
          const hwPx = Math.max(14, (activeBounds.width * cam.cellPx) / 2);
          const hhPx = Math.max(14, (activeBounds.height * cam.cellPx) / 2);
          drawFrameAndHandles(hwPx, hhPx, cScr.x, cScr.y, isRotDrag ? multiLp!.deltaRad : 0);

          // Show scale anchor crosshair during corner scale (opposite corner vs Alt center)
          if (isScaleDrag && multiLp) {
            const pScr = toScreen({ x: multiLp.pivotX, y: multiLp.pivotY });
            ctx.save();
            ctx.strokeStyle = "#38BDF8";
            ctx.fillStyle = "#12141A";
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(pScr.x, pScr.y, 4.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.restore();
          }

          // Live 60 FPS Transform HUD Pill
          const noun = isWorld ? "symbol" : "prop";
          const count = transformedGroup.length;
          if (isMoveDrag && multiLp) {
            const tag = `Moving ${count} ${noun}s · Δ ${fmtSignedSq(multiLp.dx)}, ${fmtSignedSq(multiLp.dy)} sq · Alt Free · Esc Cancel`;
            drawDragHudPill(tag, cScr.x, cScr.y - hhPx - pad - stalkLen - 18);
          } else if (isRotDrag && multiLp) {
            const deg = Math.round((multiLp.deltaRad * 180) / Math.PI);
            const sign = deg > 0 ? "+" : "";
            const tag = `Rotate ${count} ${noun}s · ${sign}${deg}° · Shift 15° Snap · Esc Cancel`;
            drawDragHudPill(tag, cScr.x, cScr.y - Math.max(hwPx, hhPx) - pad - stalkLen - 18);
          } else if (isScaleDrag && multiLp) {
            const pct = Math.round(multiLp.scale * 100);
            const modeTag = multiLp.scaleProps
              ? `${activeBounds.width.toFixed(1)} × ${activeBounds.height.toFixed(1)} sq · Alt Center · Shift Spacing`
              : `Spacing Only (Sizes Locked) · Alt Center`;
            const tag = `Scale ${count} ${noun}s · ${pct}% · ${modeTag} · Esc Cancel`;
            drawDragHudPill(tag, cScr.x, cScr.y - hhPx - pad - stalkLen - 18);
          }
        }
      } else if (multiLp && transformedGroup.length > 0) {
        const o0 = transformedGroup[0].obj;
        const sc = toScreen({ x: o0.x, y: o0.y });
        const noun = isWorld ? "symbol" : "prop";
        const tag = `Moving 1 ${noun} · Δ ${fmtSignedSq(multiLp.dx)}, ${fmtSignedSq(multiLp.dy)} sq · Alt Free · Esc Cancel`;
        drawDragHudPill(tag, sc.x, sc.y - 36);
      }
    }
    // Committed Multi-Selected World Entities (Rivers, Labels, Trails, Regions, Pins) highlights & Group Frame
    if (isWorld && doc.world && multiSelectedWorldEntities.length > 0) {
      ctx.save();
      for (const ref of multiSelectedWorldEntities) {
        if (ref.kind === "world_river") {
          const r = doc.world.rivers.find((x) => x.id === ref.id);
          if (!r || r.points.length < 2) continue;
          const avgW = (r.startWidthCells + r.endWidthCells) * 0.5;
          ctx.beginPath();
          const p0 = toScreen(r.points[0]);
          ctx.moveTo(p0.x, p0.y);
          for (let i = 1; i < r.points.length; i++) {
            const p = toScreen(r.points[i]);
            ctx.lineTo(p.x, p.y);
          }
          ctx.lineCap = "round";
          ctx.lineJoin = "round";
          ctx.setLineDash([]);
          ctx.strokeStyle = "rgba(12, 16, 24, 0.72)";
          ctx.lineWidth = Math.max(7, avgW * cam.cellPx + 6);
          ctx.stroke();
          ctx.strokeStyle = "rgba(245, 158, 11, 0.92)";
          ctx.lineWidth = Math.max(3.6, avgW * cam.cellPx + 2.4);
          ctx.stroke();
          ctx.strokeStyle = "rgba(56, 189, 248, 0.95)";
          ctx.lineWidth = 1.6;
          ctx.stroke();
          const pEnd = toScreen(r.points[r.points.length - 1]);
          for (const ep of [p0, pEnd]) {
            ctx.fillStyle = "#FDE68A";
            ctx.strokeStyle = "#0F121A";
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(ep.x, ep.y, 4, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
        } else if (ref.kind === "world_trail") {
          const t = doc.world.trails.find((x) => x.id === ref.id);
          if (!t || t.points.length < 2) continue;
          ctx.beginPath();
          const p0 = toScreen(t.points[0]);
          ctx.moveTo(p0.x, p0.y);
          for (let i = 1; i < t.points.length; i++) {
            const p = toScreen(t.points[i]);
            ctx.lineTo(p.x, p.y);
          }
          ctx.lineCap = "round";
          ctx.lineJoin = "round";
          ctx.setLineDash([]);
          ctx.strokeStyle = "rgba(12, 16, 24, 0.72)";
          ctx.lineWidth = Math.max(6, t.widthCells * cam.cellPx + 5);
          ctx.stroke();
          ctx.strokeStyle = "#F59E0B";
          ctx.lineWidth = Math.max(2.6, t.widthCells * cam.cellPx + 1.8);
          ctx.setLineDash([7, 4]);
          ctx.stroke();
          ctx.setLineDash([]);
          const pEnd = toScreen(t.points[t.points.length - 1]);
          for (const ep of [p0, pEnd]) {
            ctx.fillStyle = "#FDE68A";
            ctx.strokeStyle = "#0F121A";
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.arc(ep.x, ep.y, 3.8, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
        } else if (ref.kind === "world_region") {
          const reg = doc.world.regions.find((x) => x.id === ref.id);
          if (!reg || reg.polygon.length < 3) continue;
          ctx.beginPath();
          const p0 = toScreen(reg.polygon[0]);
          ctx.moveTo(p0.x, p0.y);
          for (let i = 1; i < reg.polygon.length; i++) {
            const p = toScreen(reg.polygon[i]);
            ctx.lineTo(p.x, p.y);
          }
          ctx.closePath();
          ctx.fillStyle = "rgba(245, 158, 11, 0.14)";
          ctx.fill();
          ctx.strokeStyle = "rgba(12, 16, 24, 0.72)";
          ctx.lineWidth = 4;
          ctx.setLineDash([]);
          ctx.stroke();
          ctx.strokeStyle = "#F59E0B";
          ctx.lineWidth = 1.9;
          ctx.setLineDash([6, 4]);
          ctx.stroke();
          ctx.setLineDash([]);
        } else if (ref.kind === "world_label") {
          const lbl = doc.world.labels.find((x) => x.id === ref.id);
          if (!lbl) continue;
          const gz = getWorldLabelGizmoScreen(lbl, cam);
          ctx.save();
          ctx.translate(gz.cx, gz.cy);
          ctx.rotate(gz.rotRad);
          ctx.fillStyle = "rgba(245, 158, 11, 0.15)";
          ctx.fillRect(-gz.halfWPx, -gz.halfHPx, gz.halfWPx * 2, gz.halfHPx * 2);
          ctx.strokeStyle = "rgba(12, 16, 24, 0.78)";
          ctx.lineWidth = 3.2;
          ctx.setLineDash([]);
          ctx.strokeRect(-gz.halfWPx, -gz.halfHPx, gz.halfWPx * 2, gz.halfHPx * 2);
          ctx.strokeStyle = "#F59E0B";
          ctx.lineWidth = 1.6;
          ctx.setLineDash([5, 3]);
          ctx.strokeRect(-gz.halfWPx, -gz.halfHPx, gz.halfWPx * 2, gz.halfHPx * 2);
          ctx.setLineDash([]);
          ctx.restore();
        } else if (ref.kind === "world_pin") {
          const pin = doc.world.subMapPins.find((x) => x.id === ref.id);
          if (!pin) continue;
          const sp = toScreen({ x: pin.x, y: pin.y });
          ctx.strokeStyle = "rgba(12, 16, 24, 0.8)";
          ctx.lineWidth = 4.5;
          ctx.setLineDash([]);
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, 16, 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = "#F59E0B";
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, 16, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      if (multiSelectedWorldEntities.length >= 2) {
        const grpBounds = getWorldEntitiesBounds(doc, multiSelectedWorldEntities);
        if (grpBounds) {
          const tl = toScreen({ x: grpBounds.minX, y: grpBounds.minY });
          const br = toScreen({ x: grpBounds.maxX, y: grpBounds.maxY });
          const pad = 10;
          const bx = tl.x - pad;
          const by = tl.y - pad;
          const bw = Math.max(24, br.x - tl.x + pad * 2);
          const bh = Math.max(24, br.y - tl.y + pad * 2);
          ctx.fillStyle = "rgba(245, 158, 11, 0.04)";
          ctx.fillRect(bx, by, bw, bh);
          ctx.strokeStyle = "rgba(12, 16, 24, 0.72)";
          ctx.lineWidth = 3.2;
          ctx.setLineDash([]);
          ctx.strokeRect(bx, by, bw, bh);
          ctx.strokeStyle = "#F59E0B";
          ctx.lineWidth = 1.5;
          ctx.setLineDash([7, 4]);
          ctx.strokeRect(bx, by, bw, bh);
          ctx.setLineDash([]);
          // Corner accent dots
          ctx.fillStyle = "#FDE68A";
          ctx.strokeStyle = "#0F121A";
          ctx.lineWidth = 1.2;
          for (const [cx, cy] of [
            [bx, by],
            [bx + bw, by],
            [bx + bw, by + bh],
            [bx, by + bh],
          ]) {
            ctx.beginPath();
            ctx.arc(cx, cy, 3.6, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
          // Compact top badge
          const desc = describeMultiWorldEntities(multiSelectedWorldEntities);
          const pill = `${desc.label} · Drag to Move`;
          drawDragHudPill(pill, bx + bw / 2, Math.max(20, by - 14));
        }
      }
      ctx.restore();
    }
    // Crisp 0ms screen-space World Label Hover & Selection Gizmos (dashed frame + Rotate knob + Edit pill)
    if (isWorld && doc.world && doc.world.labelsVisible !== false) {
      const activeSelLblId = selection?.kind === "world_label" ? selection.id : null;
      // 1. Hover highlight when hovering an unselected unlocked label (in Select or Labels tool)
      if (
        (activeTool === "select" || activeTool === "world_label") &&
        hoveredWorldLabel &&
        hoveredWorldLabel.id !== activeSelLblId &&
        hoveredWorldLabel.id !== inlineLabelEdit?.id &&
        dragRef.current.mode === "none"
      ) {
        const hovLbl = doc.world.labels.find((l) => l.id === hoveredWorldLabel.id);
        if (hovLbl) {
          const gz = getWorldLabelGizmoScreen(hovLbl, cam);
          ctx.save();
          ctx.translate(gz.cx, gz.cy);
          ctx.rotate(gz.rotRad);
          ctx.fillStyle = "rgba(229, 169, 60, 0.09)";
          ctx.fillRect(-gz.halfWPx, -gz.halfHPx, gz.halfWPx * 2, gz.halfHPx * 2);
          ctx.strokeStyle = "rgba(15, 18, 26, 0.72)";
          ctx.lineWidth = 3.2;
          ctx.setLineDash([4, 3]);
          ctx.strokeRect(-gz.halfWPx, -gz.halfHPx, gz.halfWPx * 2, gz.halfHPx * 2);
          ctx.strokeStyle = "rgba(253, 224, 71, 0.88)";
          ctx.lineWidth = 1.4;
          ctx.strokeRect(-gz.halfWPx, -gz.halfHPx, gz.halfWPx * 2, gz.halfHPx * 2);
          ctx.setLineDash([]);
          ctx.restore();

          if (activeTool === "world_label" && !altDown && !worldLabelStampOnly) {
            const pillTxt = "Click/Drag · Dbl-click Edit · Right-click Menu";
            ctx.save();
            ctx.font = "600 10px JetBrains Mono, monospace";
            const tw = ctx.measureText(pillTxt).width + 12;
            const px = Math.max(tw / 2 + 8, Math.min(cw - tw / 2 - 8, gz.editPill.cx));
            const py = Math.min(ch - 14, gz.editPill.cy);
            ctx.fillStyle = "rgba(15, 18, 26, 0.90)";
            ctx.strokeStyle = "rgba(229, 169, 60, 0.65)";
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.roundRect(px - tw / 2, py - 9, tw, 18, 5);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = "#FDE68A";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(pillTxt, px, py);
            ctx.restore();
          }
        }
      }

      // 2. Selected Label Gizmo (tracks live drag & rotation at 60 FPS!)
      if (activeSelLblId && inlineLabelEdit?.id !== activeSelLblId) {
        const selLbl = doc.world.labels.find((l) => l.id === activeSelLblId);
        if (selLbl) {
          const ownerId = resolveWorldLabelLayerId(doc, selLbl, doc.activeLevelId);
          const ownerLyr = ownerId ? doc.layers.find((l) => l.id === ownerId) : null;
          if (!ownerLyr || ownerLyr.visible) {
            const liveLblOv =
              livePreview?.kind === "world_label" && livePreview.id === selLbl.id
                ? {
                    x: livePreview.x,
                    y: livePreview.y,
                    rotationDeg: livePreview.rotationDeg ?? selLbl.rotationDeg,
                  }
                : undefined;
            const gz = getWorldLabelGizmoScreen(selLbl, cam, liveLblOv);
            const isInteractingLbl =
              dragRef.current.mode === "move" || dragRef.current.mode === "world_label_rotate";
            const canEditHandles =
              (!ownerLyr || !ownerLyr.locked) &&
              (activeTool === "select" || activeTool === "world_label");

            ctx.save();
            ctx.translate(gz.cx, gz.cy);
            ctx.rotate(gz.rotRad);
            // High-contrast double-stroke gold dashed frame (crisp over dark sea & bright parchment)
            ctx.strokeStyle = "rgba(12, 15, 22, 0.80)";
            ctx.lineWidth = 3.6;
            ctx.setLineDash([5, 3]);
            ctx.strokeRect(-gz.halfWPx, -gz.halfHPx, gz.halfWPx * 2, gz.halfHPx * 2);
            ctx.strokeStyle = "#E5A93C";
            ctx.lineWidth = 1.8;
            ctx.strokeRect(-gz.halfWPx, -gz.halfHPx, gz.halfWPx * 2, gz.halfHPx * 2);
            ctx.setLineDash([]);

            // 4 subtle gold corner dots
            const corners: Array<[number, number]> = [
              [-gz.halfWPx, -gz.halfHPx],
              [gz.halfWPx, -gz.halfHPx],
              [gz.halfWPx, gz.halfHPx],
              [-gz.halfWPx, gz.halfHPx],
            ];
            for (const [kx, ky] of corners) {
              ctx.fillStyle = "#FDE68A";
              ctx.strokeStyle = "#111827";
              ctx.lineWidth = 1.2;
              ctx.fillRect(kx - 2.5, ky - 2.5, 5, 5);
              ctx.strokeRect(kx - 2.5, ky - 2.5, 5, 5);
            }
            ctx.restore();

            if (canEditHandles) {
              // Top Rotate Stalk & Knob
              const rotActive =
                hoveredLabelHandle === "rotate" || dragRef.current.mode === "world_label_rotate";
              ctx.save();
              ctx.strokeStyle = "rgba(12, 15, 22, 0.78)";
              ctx.lineWidth = 3;
              ctx.beginPath();
              ctx.moveTo(gz.topEdgeX, gz.topEdgeY);
              ctx.lineTo(gz.rotateX, gz.rotateY);
              ctx.stroke();
              ctx.strokeStyle = rotActive ? "#38BDF8" : "#E5A93C";
              ctx.lineWidth = 1.5;
              ctx.beginPath();
              ctx.moveTo(gz.topEdgeX, gz.topEdgeY);
              ctx.lineTo(gz.rotateX, gz.rotateY);
              ctx.stroke();

              ctx.beginPath();
              ctx.arc(gz.rotateX, gz.rotateY, rotActive ? 7.2 : 6, 0, Math.PI * 2);
              ctx.fillStyle = rotActive ? "#38BDF8" : "#181C26";
              ctx.fill();
              ctx.lineWidth = 2;
              ctx.strokeStyle = rotActive ? "#E0F2FE" : "#E5A93C";
              ctx.stroke();
              ctx.beginPath();
              ctx.arc(gz.rotateX, gz.rotateY, 2, 0, Math.PI * 2);
              ctx.fillStyle = rotActive ? "#0F172A" : "#FDE68A";
              ctx.fill();
              ctx.restore();

              // Compact clickable "✎ Edit" mini-pill (hidden mid-drag so canvas stays clean)
              if (!isInteractingLbl) {
                const ep = gz.editPill;
                const editHot = hoveredLabelHandle === "edit";
                const clampedX = Math.max(ep.w / 2 + 8, Math.min(cw - ep.w / 2 - 8, ep.cx));
                const clampedY = Math.max(ep.h / 2 + 8, Math.min(ch - ep.h / 2 - 8, ep.cy));
                ctx.save();
                ctx.fillStyle = editHot
                  ? "rgba(229, 169, 60, 0.94)"
                  : "rgba(15, 18, 26, 0.92)";
                ctx.strokeStyle = editHot ? "#FEF08A" : "rgba(229, 169, 60, 0.85)";
                ctx.lineWidth = 1.1;
                ctx.beginPath();
                ctx.roundRect(clampedX - ep.w / 2, clampedY - ep.h / 2, ep.w, ep.h, 6);
                ctx.fill();
                ctx.stroke();
                ctx.font = "700 10.5px Inter, system-ui, sans-serif";
                ctx.fillStyle = editHot ? "#111827" : "#FDE68A";
                ctx.textAlign = "center";
                ctx.textBaseline = "middle";
                ctx.fillText("✎ Edit", clampedX, clampedY + 0.5);
                ctx.restore();
              }
            }
          }
        }
      }

      // 2c. Direct-manipulation hover & selection chrome for World Cartographic Overlays (Scale Bar, Travel Legend, Compass Rose)
      if (doc.mode === "world" && doc.world) {
        const resolveOverlayRect = (kind: WorldOverlayKind): WorldOverlayRectCells | null => {
          if (!doc.world) return null;
          if (!isWorldOverlayEditable(kind)) return null;
          if (kind === "scaleBar") return getWorldScaleBarBoundsCells(doc.world);
          if (kind === "legend") return getWorldLegendBoundsCells(doc.world, ctx);
          return getWorldCompassBoundsCells(doc.world);
        };
        const ovTitle = (kind: WorldOverlayKind): string =>
          kind === "scaleBar" ? "Scale Bar" : kind === "legend" ? "Travel Legend" : "Compass Rose";

        const hovOv = hoveredWorldOverlayRef.current;
        const selOvKind: WorldOverlayKind | null =
          selection?.kind === "world_overlay" &&
          (selection.id === "scaleBar" || selection.id === "legend" || selection.id === "compass")
            ? selection.id
            : null;

        // Subtle dashed hover highlight + affordance pill when hovering an unselected overlay
        if (hovOv && hovOv !== selOvKind && dragRef.current.mode === "none") {
          const hb = resolveOverlayRect(hovOv);
          if (hb) {
            const hx0 = cam.x + hb.x0 * cam.cellPx - 4;
            const hy0 = cam.y + hb.y0 * cam.cellPx - 4;
            const hw = hb.w * cam.cellPx + 8;
            const hh = hb.h * cam.cellPx + 8;
            ctx.save();
            ctx.strokeStyle = "rgba(12, 15, 22, 0.72)";
            ctx.lineWidth = 3.2;
            ctx.setLineDash([5, 4]);
            ctx.strokeRect(hx0, hy0, hw, hh);
            ctx.strokeStyle = "rgba(229, 169, 60, 0.85)";
            ctx.lineWidth = 1.5;
            ctx.strokeRect(hx0, hy0, hw, hh);
            ctx.setLineDash([]);

            const pillText = `Click to edit ${ovTitle(hovOv)}`;
            ctx.font = "600 10.5px Inter, system-ui, sans-serif";
            const pw = Math.ceil(ctx.measureText(pillText).width) + 16;
            const ph = 20;
            const pcx = Math.max(pw / 2 + 8, Math.min(cw - pw / 2 - 8, hx0 + hw / 2));
            const pcy = hy0 >= 28 ? hy0 - 14 : hy0 + hh + 14;
            ctx.fillStyle = "rgba(15, 18, 26, 0.9)";
            ctx.strokeStyle = "rgba(229, 169, 60, 0.65)";
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.roundRect(pcx - pw / 2, pcy - ph / 2, pw, ph, 6);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = "#FDE68A";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(pillText, pcx, pcy + 0.5);
            ctx.restore();
          }
        }

        // Crisp double-stroke gold selection frame, paired link indicator, and bottom-right resize knob
        if (selOvKind) {
          const sb = resolveOverlayRect(selOvKind);
          if (sb) {
            const pad = 4;
            const x0 = cam.x + sb.x0 * cam.cellPx - pad;
            const y0 = cam.y + sb.y0 * cam.cellPx - pad;
            const w = sb.w * cam.cellPx + pad * 2;
            const h = sb.h * cam.cellPx + pad * 2;
            const x1 = x0 + w;
            const y1 = y0 + h;

            // Paired cyan indicator on partner overlay when Scale Bar & Travel Legend are linked
            const stOv = useDocumentStore.getState();
            const isLinkedPair =
              (selOvKind === "scaleBar" || selOvKind === "legend") &&
              stOv.worldOverlayLinkPair &&
              areScaleBarAndLegendPaired(doc.world);
            if (isLinkedPair) {
              const partnerKind: WorldOverlayKind =
                selOvKind === "scaleBar" ? "legend" : "scaleBar";
              const pb = resolveOverlayRect(partnerKind);
              if (pb) {
                const px0 = cam.x + pb.x0 * cam.cellPx - 3;
                const py0 = cam.y + pb.y0 * cam.cellPx - 3;
                const pw2 = pb.w * cam.cellPx + 6;
                const ph2 = pb.h * cam.cellPx + 6;
                const detachedNow =
                  dragRef.current.mode === "world_overlay_move" && altDown;
                ctx.save();
                ctx.strokeStyle = detachedNow
                  ? "rgba(148, 163, 184, 0.45)"
                  : "rgba(56, 189, 248, 0.78)";
                ctx.lineWidth = 1.4;
                ctx.setLineDash([4, 3]);
                ctx.strokeRect(px0, py0, pw2, ph2);
                // Subtle link bridge between primary and partner centers
                if (!detachedNow) {
                  const topBoxBottom = Math.min(y1, py0 + ph2);
                  const botBoxTop = Math.max(y0, py0);
                  if (botBoxTop > topBoxBottom) {
                    const linkX = (x0 + x1 + px0 + px0 + pw2) * 0.25;
                    ctx.beginPath();
                    ctx.moveTo(linkX, topBoxBottom);
                    ctx.lineTo(linkX, botBoxTop);
                    ctx.stroke();
                  }
                }
                ctx.setLineDash([]);
                ctx.restore();
              }
            }

            // Primary double-stroke gold dashed selection frame
            ctx.save();
            ctx.strokeStyle = "rgba(12, 15, 22, 0.84)";
            ctx.lineWidth = 3.6;
            ctx.setLineDash([6, 3]);
            ctx.strokeRect(x0, y0, w, h);
            ctx.strokeStyle = "#E5A93C";
            ctx.lineWidth = 1.8;
            ctx.strokeRect(x0, y0, w, h);
            ctx.setLineDash([]);

            // 3 subtle gold corner anchors (NW, NE, SW)
            const passiveCorners: Array<[number, number]> = [
              [x0, y0],
              [x1, y0],
              [x0, y1],
            ];
            for (const [kx, ky] of passiveCorners) {
              ctx.fillStyle = "#FDE68A";
              ctx.strokeStyle = "#111827";
              ctx.lineWidth = 1.2;
              ctx.fillRect(kx - 2.5, ky - 2.5, 5, 5);
              ctx.strokeRect(kx - 2.5, ky - 2.5, 5, 5);
            }

            // Interactive Bottom-Right Resize Handle Knob (SE corner)
            const scaleHot =
              hoveredWorldOverlayScaleRef.current ||
              dragRef.current.mode === "world_overlay_scale";
            ctx.beginPath();
            ctx.arc(x1, y1, scaleHot ? 7.5 : 6.2, 0, Math.PI * 2);
            ctx.fillStyle = scaleHot ? "#38BDF8" : "#181C26";
            ctx.fill();
            ctx.lineWidth = 2;
            ctx.strokeStyle = scaleHot ? "#E0F2FE" : "#E5A93C";
            ctx.stroke();
            ctx.fillStyle = scaleHot ? "#0F172A" : "#FDE68A";
            ctx.fillRect(x1 - 2.2, y1 - 2.2, 4.4, 4.4);

            // Live status pill while dragging or scaling
            let badgeText: string | null = null;
            if (dragRef.current.mode === "world_overlay_scale") {
              const curSc =
                selOvKind === "compass"
                  ? doc.world.overlays.compass.scale
                  : selOvKind === "scaleBar"
                    ? doc.world.overlays.scaleBar.scale ?? 1
                    : doc.world.overlays.legend?.scale ?? 1;
              badgeText = `${Math.round(curSc * 100)}%`;
            } else if (dragRef.current.mode === "world_overlay_move" && dragRef.current.worldOverlayPaired) {
              badgeText = altDown ? "Solo Move (Alt)" : "Linked Cartouche · Alt to detach";
            }
            if (badgeText) {
              ctx.font = "700 10.5px Inter, system-ui, sans-serif";
              const bw = Math.ceil(ctx.measureText(badgeText).width) + 14;
              const bh = 20;
              const bx = Math.max(bw / 2 + 8, Math.min(cw - bw / 2 - 8, x0 + w / 2));
              const by = y0 >= 28 ? y0 - 15 : y1 + 16;
              ctx.fillStyle = "rgba(15, 18, 26, 0.94)";
              ctx.strokeStyle =
                dragRef.current.mode === "world_overlay_scale"
                  ? "rgba(56, 189, 248, 0.85)"
                  : "rgba(229, 169, 60, 0.85)";
              ctx.lineWidth = 1.1;
              ctx.beginPath();
              ctx.roundRect(bx - bw / 2, by - bh / 2, bw, bh, 6);
              ctx.fill();
              ctx.stroke();
              ctx.fillStyle =
                dragRef.current.mode === "world_overlay_scale" ? "#E0F2FE" : "#FDE68A";
              ctx.textAlign = "center";
              ctx.textBaseline = "middle";
              ctx.fillText(badgeText, bx, by + 0.5);
            }
            ctx.restore();
          }
        }
      }

      // 3. Crisp screen-space selection ring for Sub-Map Pins (since world_pin is excluded from sceneSelectedId)
      if (selection?.kind === "world_pin" && dmViewMode) {
        const selPin = doc.world.subMapPins.find((p) => p.id === selection.id);
        if (selPin) {
          const px =
            livePreview?.kind === "world_pin" && livePreview.id === selPin.id
              ? livePreview.x
              : selPin.x;
          const py =
            livePreview?.kind === "world_pin" && livePreview.id === selPin.id
              ? livePreview.y
              : selPin.y;
          const sc = toScreen({ x: px, y: py });
          const rPx = Math.max(14, cam.cellPx * 0.58);
          ctx.save();
          ctx.strokeStyle = "rgba(12, 15, 22, 0.8)";
          ctx.lineWidth = 3.8;
          ctx.beginPath();
          ctx.arc(sc.x, sc.y, rPx, 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = "#E5A93C";
          ctx.lineWidth = 2;
          ctx.setLineDash([4, 3]);
          ctx.beginPath();
          ctx.arc(sc.x, sc.y, rPx, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
        }
      }
    }

    if (livePreview?.kind === "world_label" || livePreview?.kind === "world_pin") {
      const sc = toScreen({ x: livePreview.x, y: livePreview.y });
      const tag =
        livePreview.kind === "world_label" &&
        livePreview.rotationDeg !== undefined &&
        livePreview.rotationDeg !== livePreview.origRotationDeg
          ? `Rotate ${Math.round(livePreview.rotationDeg)}° · Shift 15° Snap · Esc Cancel`
          : `X ${livePreview.x.toFixed(1)}, Y ${livePreview.y.toFixed(1)} · Δ ${fmtSignedSq(livePreview.x - livePreview.origX)}, ${fmtSignedSq(livePreview.y - livePreview.origY)} sq · Esc Cancel`;
      drawDragHudPill(tag, sc.x, sc.y - 38);
    }
    if (dragRef.current.mode === "marquee_select" && dragRef.current.rectStart && dragRef.current.rectEnd) {
      const a = toScreen(dragRef.current.rectStart);
      const b = toScreen(dragRef.current.rectEnd);
      const rx = Math.min(a.x, b.x);
      const ry = Math.min(a.y, b.y);
      const rw = Math.abs(b.x - a.x);
      const rh = Math.abs(b.y - a.y);

      const stMarq = useDocumentStore.getState();
      const activeFlt = isWorld ? stMarq.worldSelectFilter : stMarq.battlemapSelectFilter;
      const isWorldEntityFilter = isWorld && isMultiWorldEntityKind(activeFlt);
      const allowsObjects = activeFlt === "all" || activeFlt === "object";
      const allowsMarquee = allowsObjects || isWorldEntityFilter;
      const hitMode: MarqueeHitMode = altDown ? "contain" : "touch";
      const restrictFloor = !isWorld && (isolateActiveFloor || lockLowerFloors);

      let liveHits: Array<{ layerId: string; id: string }> = [];
      let liveWorldHits: MultiWorldEntityRef[] = [];
      let blockedCount = 0;
      if (rw >= 4 || rh >= 4) {
        const rawRect = {
          x0: dragRef.current.rectStart.x,
          y0: dragRef.current.rectStart.y,
          x1: dragRef.current.rectEnd.x,
          y1: dragRef.current.rectEnd.y,
        };
        if (isWorldEntityFilter) {
          liveWorldHits = collectMarqueeWorldEntities(doc, rawRect, {
            filter: activeFlt,
            dmViewMode,
            mode: hitMode,
            baseSelection: dragRef.current.marqueeWorldBaseSelection,
            additive: dragRef.current.marqueeAdditive,
          });
        } else if (allowsObjects) {
          const additiveWorld =
            isWorld &&
            Boolean(dragRef.current.marqueeAdditive) &&
            (dragRef.current.marqueeWorldBaseSelection?.length ?? 0) > 0;
          if (additiveWorld) {
            liveWorldHits = collectMarqueeWorldEntities(doc, rawRect, {
              filter: "all",
              dmViewMode,
              mode: hitMode,
              baseSelection: dragRef.current.marqueeWorldBaseSelection,
              additive: true,
            });
          } else {
            liveHits = collectMarqueeObjects(doc, rawRect, {
              dmViewMode,
              restrictFloor,
              mode: hitMode,
              baseSelection: dragRef.current.marqueeBaseSelection,
              additive: dragRef.current.marqueeAdditive,
            });
            if (isWorld && activeFlt === "all" && liveHits.length === 0) {
              liveWorldHits = collectMarqueeWorldEntities(doc, rawRect, {
                filter: "all",
                dmViewMode,
                mode: hitMode,
                baseSelection: dragRef.current.marqueeWorldBaseSelection,
                additive: dragRef.current.marqueeAdditive,
              });
            }
          }
        } else {
          const matched = collectMarqueeObjects(doc, rawRect, {
            dmViewMode,
            restrictFloor,
            mode: hitMode,
            baseSelection: dragRef.current.marqueeBaseSelection,
            additive: dragRef.current.marqueeAdditive,
          });
          blockedCount = matched.length;
        }
      }

      // Live cyan highlight on every prop currently caught by the marquee BEFORE mouse-up!
      if (liveHits.length > 0) {
        const baseSet = new Set(
          (dragRef.current.marqueeAdditive ? dragRef.current.marqueeBaseSelection ?? [] : []).map(
            (m) => `${m.layerId}:${m.id}`,
          ),
        );
        const liveResolved = resolveMultiSelectedObjects(doc, liveHits);
        ctx.save();
        for (const { layerId, obj: o } of liveResolved) {
          const isExisting = baseSet.has(`${layerId}:${o.id}`);
          const sc = toScreen({ x: o.x, y: o.y });
          const ow = Math.max(12, o.widthCells * cam.cellPx);
          const oh = Math.max(12, o.heightCells * cam.cellPx);
          ctx.save();
          ctx.translate(sc.x, sc.y);
          ctx.rotate(o.rotationRad);
          ctx.fillStyle = isExisting ? "rgba(245, 158, 11, 0.16)" : "rgba(56, 189, 248, 0.22)";
          ctx.strokeStyle = isExisting ? "#F59E0B" : "#38BDF8";
          ctx.lineWidth = isExisting ? 1.6 : 2.1;
          ctx.setLineDash([]);
          ctx.fillRect(-ow / 2 - 2, -oh / 2 - 2, ow + 4, oh + 4);
          ctx.strokeRect(-ow / 2 - 2, -oh / 2 - 2, ow + 4, oh + 4);
          // Crisp corner accent dots so small items like goblets pop unmistakably
          const dotR = 2.6;
          ctx.fillStyle = isExisting ? "#FDE68A" : "#E0F2FE";
          for (const [cx, cy] of [
            [-ow / 2 - 2, -oh / 2 - 2],
            [ow / 2 + 2, -oh / 2 - 2],
            [ow / 2 + 2, oh / 2 + 2],
            [-ow / 2 - 2, oh / 2 + 2],
          ]) {
            ctx.beginPath();
            ctx.arc(cx, cy, dotR, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }
        ctx.restore();
      }

      // Live cyan highlight on every World Entity (River, Label, Trail, Region, Pin) caught BEFORE mouse-up!
      if (isWorld && doc.world && liveWorldHits.length > 0) {
        const baseWorldSet = new Set(
          (dragRef.current.marqueeAdditive
            ? dragRef.current.marqueeWorldBaseSelection ?? []
            : []
          ).map((m) => `${m.kind}:${m.id}`),
        );
        ctx.save();
        for (const ref of liveWorldHits) {
          const isExisting = baseWorldSet.has(`${ref.kind}:${ref.id}`);
          const strokeHex = isExisting ? "#F59E0B" : "#38BDF8";
          const fillRgba = isExisting ? "rgba(245, 158, 11, 0.16)" : "rgba(56, 189, 248, 0.22)";
          if (ref.kind === "world_river") {
            const r = doc.world.rivers.find((x) => x.id === ref.id);
            if (!r || r.points.length < 2) continue;
            const avgW = (r.startWidthCells + r.endWidthCells) * 0.5;
            ctx.beginPath();
            const p0 = toScreen(r.points[0]);
            ctx.moveTo(p0.x, p0.y);
            for (let i = 1; i < r.points.length; i++) {
              const p = toScreen(r.points[i]);
              ctx.lineTo(p.x, p.y);
            }
            ctx.lineCap = "round";
            ctx.lineJoin = "round";
            ctx.setLineDash([]);
            ctx.strokeStyle = "rgba(12, 16, 24, 0.65)";
            ctx.lineWidth = Math.max(7, avgW * cam.cellPx + 6);
            ctx.stroke();
            ctx.strokeStyle = strokeHex;
            ctx.lineWidth = Math.max(3.6, avgW * cam.cellPx + 2.4);
            ctx.stroke();
          } else if (ref.kind === "world_trail") {
            const t = doc.world.trails.find((x) => x.id === ref.id);
            if (!t || t.points.length < 2) continue;
            ctx.beginPath();
            const p0 = toScreen(t.points[0]);
            ctx.moveTo(p0.x, p0.y);
            for (let i = 1; i < t.points.length; i++) {
              const p = toScreen(t.points[i]);
              ctx.lineTo(p.x, p.y);
            }
            ctx.lineCap = "round";
            ctx.lineJoin = "round";
            ctx.setLineDash([]);
            ctx.strokeStyle = "rgba(12, 16, 24, 0.65)";
            ctx.lineWidth = Math.max(6, t.widthCells * cam.cellPx + 5);
            ctx.stroke();
            ctx.strokeStyle = strokeHex;
            ctx.lineWidth = Math.max(2.8, t.widthCells * cam.cellPx + 2);
            ctx.stroke();
          } else if (ref.kind === "world_region") {
            const reg = doc.world.regions.find((x) => x.id === ref.id);
            if (!reg || reg.polygon.length < 3) continue;
            ctx.beginPath();
            const p0 = toScreen(reg.polygon[0]);
            ctx.moveTo(p0.x, p0.y);
            for (let i = 1; i < reg.polygon.length; i++) {
              const p = toScreen(reg.polygon[i]);
              ctx.lineTo(p.x, p.y);
            }
            ctx.closePath();
            ctx.fillStyle = fillRgba;
            ctx.fill();
            ctx.strokeStyle = strokeHex;
            ctx.lineWidth = 2.1;
            ctx.setLineDash([]);
            ctx.stroke();
          } else if (ref.kind === "world_label") {
            const lbl = doc.world.labels.find((x) => x.id === ref.id);
            if (!lbl) continue;
            const gz = getWorldLabelGizmoScreen(lbl, cam);
            ctx.save();
            ctx.translate(gz.cx, gz.cy);
            ctx.rotate(gz.rotRad);
            ctx.fillStyle = fillRgba;
            ctx.strokeStyle = strokeHex;
            ctx.lineWidth = 2;
            ctx.setLineDash([]);
            ctx.fillRect(-gz.halfWPx - 2, -gz.halfHPx - 2, gz.halfWPx * 2 + 4, gz.halfHPx * 2 + 4);
            ctx.strokeRect(-gz.halfWPx - 2, -gz.halfHPx - 2, gz.halfWPx * 2 + 4, gz.halfHPx * 2 + 4);
            ctx.restore();
          } else if (ref.kind === "world_pin") {
            const pin = doc.world.subMapPins.find((x) => x.id === ref.id);
            if (!pin) continue;
            const sp = toScreen({ x: pin.x, y: pin.y });
            ctx.fillStyle = fillRgba;
            ctx.strokeStyle = strokeHex;
            ctx.lineWidth = 2.2;
            ctx.setLineDash([]);
            ctx.beginPath();
            ctx.arc(sp.x, sp.y, 16, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
        }
        ctx.restore();
      }

      // Draw marquee selection box (Gold Dashed = Touch · Cyan Solid = Alt Strict Inside · Red = Blocked by Filter)
      ctx.save();
      if (!allowsMarquee) {
        ctx.fillStyle = "rgba(248, 113, 113, 0.08)";
        ctx.strokeStyle = "#F87171";
        ctx.setLineDash([6, 4]);
      } else if (hitMode === "contain") {
        ctx.fillStyle = "rgba(56, 189, 248, 0.11)";
        ctx.strokeStyle = "#38BDF8";
        ctx.setLineDash([]);
      } else {
        ctx.fillStyle = "rgba(229, 169, 60, 0.12)";
        ctx.strokeStyle = "#E5A93C";
        ctx.setLineDash([6, 4]);
      }
      ctx.lineWidth = 1.7;
      ctx.fillRect(rx, ry, rw, rh);
      ctx.strokeRect(rx, ry, rw, rh);
      ctx.restore();

      // Live Marquee Count & Modifier Hint Pill near active drag corner
      if (rw >= 10 || rh >= 10) {
        const worldFilterNouns: Record<string, string> = {
          world_river: "river",
          world_label: "label",
          world_trail: "trail",
          world_region: "region",
          world_pin: "pin",
        };
        const usingWorldEntities = isWorldEntityFilter || liveWorldHits.length > 0;
        const noun = usingWorldEntities
          ? isWorldEntityFilter
            ? worldFilterNouns[activeFlt] ?? "item"
            : describeMultiWorldEntities(liveWorldHits).noun.toLowerCase()
          : isWorld
            ? "symbol"
            : "prop";
        const count = usingWorldEntities ? liveWorldHits.length : liveHits.length;
        const countStr =
          usingWorldEntities && !isWorldEntityFilter && liveWorldHits.length > 0
            ? describeMultiWorldEntities(liveWorldHits).label.toLowerCase()
            : `${count} ${noun}${count === 1 ? "" : "s"}`;
        const pillText = !allowsMarquee
          ? blockedCount > 0
            ? `Filter active (${blockedCount} ${noun}${blockedCount === 1 ? "" : "s"} excluded) · Click Filter × to reset`
            : `Selection Filter active · Click Filter × to reset`
          : dragRef.current.marqueeAdditive
            ? `${countStr} (Shift Add) · ${hitMode === "contain" ? "STRICT INSIDE (Alt)" : "Alt Strict Inside"}`
            : `${countStr} · ${hitMode === "contain" ? "STRICT INSIDE (Alt)" : "Alt Strict Inside · Shift Add"}`;
        drawDragHudPill(pillText, b.x, Math.min(ch - 26, ry + rh + 18));
      }
    }

    if (dmViewMode) {

      // Unlocked Reference Overlay Transform Handles (Drag / Scale / Rotate on canvas)
      if (activeReferenceOverlay && !activeReferenceOverlay.locked && !referenceAlignState) {
        drawReferenceTransformHandles(ctx, activeReferenceOverlay, cam, hoveredRefHandle);
      } else if (activeReferenceOverlay && activeReferenceOverlay.locked && !referenceAlignState) {
        // Subtle dashed amber-cyan overhang outline whenever aligned reference extends past the live canvas!
        const expCheck = computeCanvasExpansionForOverlay(activeReferenceOverlay, wCells, hCells);
        if (expCheck.needsExpand) {
          const g = getOverlayScreenGeometry(activeReferenceOverlay, cam);
          ctx.save();
          ctx.strokeStyle = "rgba(229, 169, 60, 0.55)";
          ctx.lineWidth = 1.25;
          ctx.setLineDash([8, 6]);
          ctx.beginPath();
          ctx.moveTo(g.nw.x, g.nw.y);
          ctx.lineTo(g.ne.x, g.ne.y);
          ctx.lineTo(g.se.x, g.se.y);
          ctx.lineTo(g.sw.x, g.sw.y);
          ctx.closePath();
          ctx.stroke();
          ctx.restore();
        }
      }

      // Guided 2-Point Landmark Auto-Align target crosshairs, vectors & live cursor target badge
      if (referenceAlignState) {
        const drawAlignMarker = (pt: Point2D, label: string, color: string) => {
          const s = toScreen(pt);
          ctx.save();
          ctx.strokeStyle = color;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(s.x, s.y, 10, 0, Math.PI * 2);
          ctx.moveTo(s.x - 16, s.y);
          ctx.lineTo(s.x + 16, s.y);
          ctx.moveTo(s.x, s.y - 16);
          ctx.lineTo(s.x, s.y + 16);
          ctx.stroke();

          ctx.font = "700 10.5px Inter, system-ui, sans-serif";
          const tw = ctx.measureText(label).width + 12;
          ctx.fillStyle = "rgba(11, 14, 20, 0.92)";
          ctx.strokeStyle = color;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.roundRect(s.x + 12, s.y - 11, tw, 20, 5);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = color;
          ctx.textAlign = "left";
          ctx.textBaseline = "middle";
          ctx.fillText(label, s.x + 18, s.y - 1);
          ctx.restore();
        };

        if (referenceAlignState.refA && referenceAlignState.mapA) {
          const sa = toScreen(referenceAlignState.refA);
          const sb = toScreen(referenceAlignState.mapA);
          ctx.save();
          ctx.strokeStyle = "rgba(52, 211, 153, 0.85)";
          ctx.lineWidth = 1.6;
          ctx.setLineDash([5, 4]);
          ctx.beginPath();
          ctx.moveTo(sa.x, sa.y);
          ctx.lineTo(sb.x, sb.y);
          ctx.stroke();
          ctx.restore();
        }
        if (referenceAlignState.refA) drawAlignMarker(referenceAlignState.refA, "A · Ref", "#38BDF8");
        if (referenceAlignState.mapA) drawAlignMarker(referenceAlignState.mapA, "A · Map", "#E5A93C");
        if (referenceAlignState.refB) drawAlignMarker(referenceAlignState.refB, "B · Ref", "#38BDF8");

        // Live cursor pill showing unmistakably whether you're picking REFERENCE (cyan) or LIVE MAP (gold)!
        if (hoverGrid && dragRef.current.mode === "none") {
          const curSc = toScreen(hoverGrid);
          const isRefStep =
            referenceAlignState.step === "refA" || referenceAlignState.step === "refB";
          const pillColor = isRefStep ? "#38BDF8" : "#FBBF24";
          const pillText =
            referenceAlignState.step === "refA"
              ? "CLICK REF · A"
              : referenceAlignState.step === "mapA"
                ? "CLICK LIVE MAP · A"
                : referenceAlignState.step === "refB"
                  ? "CLICK REF · B"
                  : "CLICK LIVE MAP · B";
          ctx.save();
          ctx.font = "700 10.5px Inter, system-ui, sans-serif";
          const tw = ctx.measureText(pillText).width + 14;
          ctx.fillStyle = "rgba(11, 14, 22, 0.94)";
          ctx.strokeStyle = pillColor;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.roundRect(curSc.x + 14, curSc.y - 26, tw, 20, 5);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = pillColor;
          ctx.textAlign = "left";
          ctx.textBaseline = "middle";
          ctx.fillText(pillText, curSc.x + 21, curSc.y - 16);
          ctx.restore();
        }
      }
    }

    // Draw in-progress Wall / Path / Roof / Water / Scatter / Terrain Polygon draft (live smooth curve when Curved mode is ON!)
    if (draftPoints.length > 0) {
      ctx.save();
      const isTerrainPolyErase =
        activeTool === "terrain" && terrainMode === "erase" && terrainEraseShape === "polygon";
      const isTerrainPoly =
        (activeTool === "terrain" && terrainMode === "polygon") || isTerrainPolyErase;
      const isCavePoly = activeTool === "cave" && caveDrawMode === "polygon";
      const isRoofDraft = activeTool === "roof" && roofDrawMode === "ridge_path";
      const strokeCol = isTerrainPolyErase
        ? "#F87171"
        : activeTool === "scatter"
          ? "#8B5CF6"
          : activeTool === "water"
            ? "#38BDF8"
            : isRoofDraft
              ? "#FB923C"
              : isTerrainPoly || isCavePoly
                ? "#34D399"
                : "#E5A93C";
      const isWallArcDraft = activeTool === "wall" && wallDrawMode === "arc";
      const isWallCorridorDraft = activeTool === "wall" && wallDrawMode === "corridor";
      const isWallFreeDraft = activeTool === "wall" && wallDrawMode === "free";
      const isPathFreeDraft = activeTool === "path";
      const isTerrainPolyCurvable = activeTool === "terrain" && terrainMode === "polygon";
      const isMixedCurveDraft = isWallFreeDraft || isPathFreeDraft || isTerrainPolyCurvable;
      const nextSegCurved = isWallFreeDraft
        ? wallCurved
        : isPathFreeDraft
          ? pathCurved
          : isTerrainPolyCurvable
            ? terrainPolygonCurved
            : false;
      const hoverDraftPt = hoverGrid
        ? activeTool === "wall"
          ? (isWallArcDraft && draftPoints.length === 2) || (isWallFreeDraft && Boolean(pendingFreeArcEnd))
            ? snapPoint(hoverGrid, altDown ? "free" : snapMode)
            : resolveWallPoint(
                hoverGrid,
                altDown,
                draftPoints[draftPoints.length - 1],
                shiftDown && (isWallFreeDraft || isWallCorridorDraft),
              ).point
          : (isPathFreeDraft || isTerrainPoly) && !pendingFreeArcEnd && shiftDown && draftPoints.length >= 1
            ? constrainAngle45Deg(
                draftPoints[draftPoints.length - 1],
                snapPoint(hoverGrid, altDown ? "free" : snapMode),
              )
            : snapPoint(hoverGrid, altDown ? "free" : snapMode)
        : null;
      const allDraft = hoverDraftPt && !pendingFreeArcEnd ? [...draftPoints, hoverDraftPt] : draftPoints;
      const isWaterRiver = activeTool === "water" && waterDrawMode === "river_path";
      const isWaterPoly = activeTool === "water" && waterDrawMode === "polygon";
      const isWorldRiver = activeTool === "world_river";
      const isWorldTrail = activeTool === "world_trail";
      const isWorldRegion = activeTool === "world_region";
      const draftIsCurved =
        (isRoofDraft && roofCurved) ||
        ((isWaterRiver || isWaterPoly) && waterCurved) ||
        (isWorldRiver && worldRiverCurved) ||
        (isWorldTrail && worldTrailCurved) ||
        isWorldRegion;
      const previewPts = isMixedCurveDraft
        ? sampleWallPoints(
            {
              points: allDraft,
              closed: false,
              curved: false,
              segmentCurves: draftSegmentCurves,
            },
            10,
          )
        : draftIsCurved && allDraft.length >= 3
          ? sampleCatmullRom(allDraft, 10, false)
          : allDraft;

      // Live WYSIWYG World Coastline Livewire & Magic Trace River / Trail / Political Region preview!
      const stLiveNow = useDocumentStore.getState();
      if (
        activeTool === "world_land" &&
        stLiveNow.worldLandTraceMode === "livewire" &&
        doc.world &&
        draftPoints.length >= 1
      ) {
        const stitched: Point2D[] = [];
        for (const seg of magicCoastSegsRef.current) {
          if (stitched.length === 0) stitched.push(...seg);
          else stitched.push(...seg.slice(1));
        }
        if (stitched.length === 0) stitched.push(draftPoints[0]);
        const hoverSeg =
          magicHoverPreviewRef.current?.kind === "livewire"
            ? magicHoverPreviewRef.current.pts
            : hoverDraftPt
              ? [draftPoints[draftPoints.length - 1], hoverDraftPt]
              : [];
        const fullChain = hoverSeg.length > 1 ? [...stitched, ...hoverSeg.slice(1)] : stitched;
        if (fullChain.length >= 2) {
          ctx.save();
          ctx.beginPath();
          fullChain.forEach((p, idx) => {
            const s = toScreen(p);
            if (idx === 0) ctx.moveTo(s.x, s.y);
            else ctx.lineTo(s.x, s.y);
          });
          if (draftPoints.length >= 3) {
            ctx.closePath();
            ctx.fillStyle =
              stLiveNow.worldLandMagicAction === "carve_ocean"
                ? "rgba(56, 189, 248, 0.22)"
                : stLiveNow.worldLandMagicAction === "stamp_lake"
                  ? "rgba(34, 211, 238, 0.28)"
                  : "rgba(251, 191, 36, 0.22)";
            ctx.fill();
          }
          ctx.strokeStyle = "#FBBF24";
          ctx.lineWidth = 2.4;
          ctx.shadowColor = "rgba(251, 191, 36, 0.65)";
          ctx.shadowBlur = 6;
          ctx.stroke();
          ctx.restore();
        }
        // Highlight anchor nodes & closing ring on first anchor
        draftPoints.forEach((p, idx) => {
          const s = toScreen(p);
          ctx.save();
          ctx.beginPath();
          ctx.arc(s.x, s.y, idx === 0 ? 5.5 : 3.8, 0, Math.PI * 2);
          ctx.fillStyle = idx === 0 ? "#22D3EE" : "#FBBF24";
          ctx.fill();
          ctx.lineWidth = 1.6;
          ctx.strokeStyle = "#0F172A";
          ctx.stroke();
          ctx.restore();
        });
      } else if (isWorldRiver && doc.world && allDraft.length >= 2) {
        const stNow = stLiveNow;
        let riverPreviewPts = allDraft;
        let previewRoughness = stNow.worldRiverMeander;
        if (stNow.worldRiverTraceMode === "magic_2click") {
          const stitched: Point2D[] = [];
          for (const seg of magicRiverSegsRef.current) {
            if (stitched.length === 0) stitched.push(...seg.pts);
            else stitched.push(...seg.pts.slice(1));
          }
          const hoverSeg =
            magicHoverPreviewRef.current?.kind === "magic_river"
              ? magicHoverPreviewRef.current.pts
              : [];
          if (stitched.length > 0 && hoverSeg.length > 1) {
            riverPreviewPts = [...stitched, ...hoverSeg.slice(1)];
          } else if (hoverSeg.length >= 2) {
            riverPreviewPts = hoverSeg;
          } else if (stitched.length >= 2) {
            riverPreviewPts = stitched;
          }
          previewRoughness = 0;
        }
        const { polygon } = buildMeanderingRiverGeometry({
          id: "__preview__",
          points: riverPreviewPts,
          startWidthCells: stNow.worldRiverStartWidth,
          endWidthCells: stNow.worldRiverEndWidth,
          meanderRoughness: previewRoughness,
          meanderScale: stNow.worldRiverMeanderScale,
          curved: stNow.worldRiverCurved,
          seed: 777,
        });
        if (polygon.length >= 4) {
          ctx.beginPath();
          polygon.forEach((p, idx) => {
            const s = toScreen(p);
            if (idx === 0) ctx.moveTo(s.x, s.y);
            else ctx.lineTo(s.x, s.y);
          });
          ctx.closePath();
          ctx.fillStyle = `${doc.world.theme.freshwaterColorHex}BB`;
          ctx.fill();
        }
        if (stNow.worldRiverTraceMode === "magic_2click" && riverPreviewPts.length >= 2) {
          ctx.save();
          ctx.beginPath();
          riverPreviewPts.forEach((p, idx) => {
            const s = toScreen(p);
            if (idx === 0) ctx.moveTo(s.x, s.y);
            else ctx.lineTo(s.x, s.y);
          });
          ctx.strokeStyle = "#22D3EE";
          ctx.lineWidth = 2;
          ctx.setLineDash([5, 3]);
          ctx.stroke();
          ctx.restore();
        }
      } else if (isWorldTrail && allDraft.length >= 2) {
        const stNow = useDocumentStore.getState();
        const draftTrail: WorldTrail = {
          id: "__preview__",
          points: allDraft,
          style: stNow.worldTrailStyle,
          widthCells: stNow.worldTrailWidth,
          colorHex: stNow.worldTrailColorHex,
          outlineColorHex:
            stNow.worldTrailStyle === "double_road"
              ? stNow.worldTrailOutlineColorHex || "#F1E4C8"
              : undefined,
          dashScale: stNow.worldTrailDashScale,
          curved: stNow.worldTrailCurved,
          opacity: 0.85,
          corridorHighlight: stNow.worldTrailCorridorHighlight,
          corridorHighlightColorHex: stNow.worldTrailCorridorHighlightColorHex,
          corridorHighlightOpacity: stNow.worldTrailCorridorHighlightOpacity,
          corridorHighlightWidth: stNow.worldTrailCorridorHighlightWidth,
          corridorHighlightSoftness: stNow.worldTrailCorridorHighlightSoftness,
          corridorHighlightClipToLand:
            stNow.worldTrailStyle === "sea_lane" ? false : stNow.worldTrailCorridorHighlightClipToLand,
        };
        const clipDraftGlow =
          Boolean(draftTrail.corridorHighlight) && draftTrail.corridorHighlightClipToLand !== false;
        const activeMask = clipDraftGlow ? getActiveWorldLandMask(doc.id) : null;
        if (clipDraftGlow && activeMask && typeof document !== "undefined") {
          const vw = ctx.canvas.width;
          const vh = ctx.canvas.height;
          if (!liveBiomeBufRef.current) {
            liveBiomeBufRef.current = document.createElement("canvas");
          }
          const buf = liveBiomeBufRef.current;
          if (buf.width !== vw || buf.height !== vh) {
            buf.width = vw;
            buf.height = vh;
          }
          const bctx = buf.getContext("2d");
          if (bctx) {
            bctx.save();
            bctx.setTransform(1, 0, 0, 1, 0, 0);
            bctx.clearRect(0, 0, vw, vh);
            bctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            bctx.translate(cam.x, cam.y);
            drawWorldTrail(bctx, draftTrail, cam.cellPx, undefined, "corridor");
            bctx.globalCompositeOperation = "destination-in";
            bctx.drawImage(
              activeMask.landMaskCanvas,
              activeMask.x0 * cam.cellPx,
              activeMask.y0 * cam.cellPx,
              (activeMask.x1 - activeMask.x0) * cam.cellPx,
              (activeMask.y1 - activeMask.y0) * cam.cellPx,
            );
            bctx.restore();
            ctx.save();
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            ctx.drawImage(buf, 0, 0);
            ctx.restore();
          }
          ctx.save();
          ctx.translate(cam.x, cam.y);
          drawWorldTrail(ctx, draftTrail, cam.cellPx, undefined, "ink");
          ctx.restore();
        } else {
          ctx.save();
          ctx.translate(cam.x, cam.y);
          drawWorldTrail(ctx, draftTrail, cam.cellPx);
          ctx.restore();
        }
      } else if (isWorldRegion && allDraft.length >= 3) {
        const stNow = useDocumentStore.getState();
        const rPts = sampleCatmullRom(allDraft, 8, true);
        ctx.beginPath();
        rPts.forEach((p, idx) => {
          const s = toScreen(p);
          if (idx === 0) ctx.moveTo(s.x, s.y);
          else ctx.lineTo(s.x, s.y);
        });
        ctx.closePath();
        ctx.fillStyle = `${stNow.worldRegionFillHex}38`;
        ctx.fill();
      }

      // Full WYSIWYG 2.5D roof preview while drawing a Ridge Path roof!
      if (isRoofDraft && allDraft.length >= 2) {
        const previewRoof = buildDraftRoof(allDraft, roofWidthCells);
        ctx.save();
        ctx.translate(cam.x, cam.y);
        drawRoofStructure(ctx, previewRoof, cam.cellPx, 0.84, assetLookup);
        ctx.restore();

        // Live dimension HUD pill near the last point
        let ridgeLen = 0;
        for (let i = 0; i < allDraft.length - 1; i++) {
          ridgeLen += Math.hypot(allDraft[i + 1].x - allDraft[i].x, allDraft[i + 1].y - allDraft[i].y);
        }
        const endScr = toScreen(allDraft[allDraft.length - 1]);
        const styleName =
          previewRoof.style.charAt(0).toUpperCase() + previewRoof.style.slice(1);
        const pill = `${styleName} Roof · ${ridgeLen.toFixed(1)} × ${roofWidthCells.toFixed(1)} sq`;
        ctx.font = "600 11px JetBrains Mono, monospace";
        const tw = ctx.measureText(pill).width + 14;
        const py = Math.max(18, endScr.y - 26);
        ctx.fillStyle = "rgba(18, 20, 26, 0.94)";
        ctx.strokeStyle = "rgba(251, 146, 60, 0.85)";
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.roundRect(endScr.x - tw / 2, py - 10, tw, 20, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#FED7AA";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(pill, endScr.x, py);
      }

      // Live soft river-bank preview ribbon when tracing a River Path!
      if (isWaterRiver && allDraft.length >= 2) {
        const riverPoly = buildRiverPolygon(allDraft, waterRiverWidthCells, waterCurved);
        if (riverPoly.length >= 3) {
          ctx.beginPath();
          riverPoly.forEach((p, idx) => {
            const s = toScreen(p);
            if (idx === 0) ctx.moveTo(s.x, s.y);
            else ctx.lineTo(s.x, s.y);
          });
          ctx.closePath();
          ctx.fillStyle = "rgba(56, 189, 248, 0.24)";
          ctx.fill();
          ctx.strokeStyle = "rgba(186, 230, 253, 0.75)";
          ctx.lineWidth = 1.6;
          ctx.stroke();
        }
      }

      // Live WYSIWYG 3-Point Arc Wall, Corridor Wall, and Free Wall length/angle previews!
      const drawWallHudPill = (text: string, sx: number, sy: number, borderHex = "rgba(245, 158, 11, 0.85)", fgHex = "#FDE68A") => {
        ctx.save();
        ctx.font = "600 11px JetBrains Mono, monospace";
        const tw = ctx.measureText(text).width + 14;
        const py = Math.max(18, sy - 24);
        ctx.fillStyle = "rgba(18, 20, 26, 0.94)";
        ctx.strokeStyle = borderHex;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.roundRect(sx - tw / 2, py - 10, tw, 20, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = fgHex;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(text, sx, py);
        ctx.restore();
      };

      if (isWallArcDraft && draftPoints.length === 2 && hoverDraftPt) {
        const arcRes = buildThreePointArcWallPoints(draftPoints[0], draftPoints[1], hoverDraftPt, {
          snapArcPreset: shiftDown,
        });
        const s0 = toScreen(draftPoints[0]);
        const s1 = toScreen(draftPoints[1]);
        const midS = { x: (s0.x + s1.x) * 0.5, y: (s0.y + s1.y) * 0.5 };
        const hScr = toScreen(hoverDraftPt);
        // Subtle dashed chord & sagitta guide
        ctx.save();
        ctx.strokeStyle = "rgba(148, 163, 184, 0.5)";
        ctx.lineWidth = 1.3;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(s0.x, s0.y);
        ctx.lineTo(s1.x, s1.y);
        ctx.moveTo(midS.x, midS.y);
        ctx.lineTo(hScr.x, hScr.y);
        ctx.stroke();
        ctx.setLineDash([]);
        if (arcRes) {
          const sampledArc =
            arcRes.curved && arcRes.points.length >= 3
              ? sampleCatmullRom(arcRes.points, 8, false)
              : arcRes.points;
          ctx.strokeStyle = "rgba(245, 158, 11, 0.45)";
          ctx.lineWidth = Math.max(4, wallThicknessCells * cam.cellPx * 2.0);
          ctx.lineCap = "round";
          ctx.lineJoin = "round";
          ctx.beginPath();
          sampledArc.forEach((p, idx) => {
            const s = toScreen(p);
            if (idx === 0) ctx.moveTo(s.x, s.y);
            else ctx.lineTo(s.x, s.y);
          });
          ctx.stroke();
          ctx.strokeStyle = "#F59E0B";
          ctx.lineWidth = 2.4;
          ctx.stroke();
          const pillTxt = Number.isFinite(arcRes.radius)
            ? `Arc · R ${arcRes.radius.toFixed(1)} sq · ${arcRes.sweepDeg}°${shiftDown ? " (Snap)" : ""}`
            : "Arc · Straight Chord";
          drawWallHudPill(pillTxt, hScr.x, hScr.y);
        }
        ctx.restore();
        draftPoints.forEach((p) => {
          const s = toScreen(p);
          ctx.fillStyle = "#12141A";
          ctx.strokeStyle = "#F59E0B";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(s.x, s.y, 5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        });
        ctx.restore();
      } else {
        if (isWallCorridorDraft && allDraft.length >= 2) {
          const corr = buildCorridorWalls(allDraft, wallCorridorWidthCells, {
            curved: wallCurved,
            capEnds: wallCorridorCapEnds,
          });
          if (corr) {
            ctx.save();
            if (corr.floorPolygon.length >= 3) {
              ctx.beginPath();
              corr.floorPolygon.forEach((p, idx) => {
                const s = toScreen(p);
                if (idx === 0) ctx.moveTo(s.x, s.y);
                else ctx.lineTo(s.x, s.y);
              });
              ctx.closePath();
              ctx.fillStyle = wallAutoFillClosed
                ? "rgba(229, 169, 60, 0.2)"
                : "rgba(34, 211, 238, 0.12)";
              ctx.fill();
            }
            ctx.strokeStyle = "rgba(245, 158, 11, 0.45)";
            ctx.lineWidth = Math.max(3, wallThicknessCells * cam.cellPx * 2.0);
            ctx.lineCap = "butt";
            ctx.lineJoin = "miter";
            for (const w of corr.walls) {
              ctx.beginPath();
              w.points.forEach((p, idx) => {
                const s = toScreen(p);
                if (idx === 0) ctx.moveTo(s.x, s.y);
                else ctx.lineTo(s.x, s.y);
              });
              if (w.closed) ctx.closePath();
              ctx.stroke();
            }
            ctx.strokeStyle = "#F59E0B";
            ctx.lineWidth = 2;
            for (const w of corr.walls) {
              ctx.beginPath();
              w.points.forEach((p, idx) => {
                const s = toScreen(p);
                if (idx === 0) ctx.moveTo(s.x, s.y);
                else ctx.lineTo(s.x, s.y);
              });
              if (w.closed) ctx.closePath();
              ctx.stroke();
            }
            const tipScr = toScreen(allDraft[allDraft.length - 1]);
            drawWallHudPill(
              `Corridor · W ${wallCorridorWidthCells.toFixed(1)} sq (${(wallCorridorWidthCells * 5).toFixed(0)} ft)${wallCorridorCapEnds ? " · Sealed" : ""}`,
              tipScr.x,
              tipScr.y,
            );
            ctx.restore();
          }
        } else if (isMixedCurveDraft && pendingFreeArcEnd && draftPoints.length >= 1 && hoverDraftPt) {
          // Live per-segment circular arc bow preview inside Free Wall (1) and Line / Path (P) when Next Section is Curved!
          const a = draftPoints[draftPoints.length - 1];
          const b = pendingFreeArcEnd;
          const chord = Math.hypot(b.x - a.x, b.y - a.y);
          const nx = chord > 1e-4 ? -(b.y - a.y) / chord : 0;
          const ny = chord > 1e-4 ? (b.x - a.x) / chord : -1;
          const midX = (a.x + b.x) * 0.5;
          const midY = (a.y + b.y) * 0.5;
          const rawSag = (hoverDraftPt.x - midX) * nx + (hoverDraftPt.y - midY) * ny;
          const snappedSag = snapWallSegmentSagitta(chord, rawSag, shiftDown);
          const arcInfo = getWallSegmentArcInfo(a, b, snappedSag);
          const arcPts = sampleWallSegmentArc(a, b, snappedSag, 12);
          const sA = toScreen(a);
          const sB = toScreen(b);
          const sMid = toScreen(arcInfo.chordMid);
          const sApex = toScreen(arcInfo.apex);
          const ribbonW = isPathFreeDraft
            ? Math.max(4, useDocumentStore.getState().pathWidthCells * cam.cellPx)
            : Math.max(4, wallThicknessCells * cam.cellPx * 2.0);
          ctx.save();
          ctx.strokeStyle = "rgba(192, 132, 252, 0.5)";
          ctx.lineWidth = 1.25;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.moveTo(sA.x, sA.y);
          ctx.lineTo(sB.x, sB.y);
          ctx.moveTo(sMid.x, sMid.y);
          ctx.lineTo(sApex.x, sApex.y);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.strokeStyle = "rgba(192, 132, 252, 0.42)";
          ctx.lineWidth = ribbonW;
          ctx.lineCap = "round";
          ctx.lineJoin = "round";
          ctx.beginPath();
          arcPts.forEach((p, idx) => {
            const s = toScreen(p);
            if (idx === 0) ctx.moveTo(s.x, s.y);
            else ctx.lineTo(s.x, s.y);
          });
          ctx.stroke();
          ctx.strokeStyle = "#C084FC";
          ctx.lineWidth = 2.4;
          ctx.stroke();
          // Pending end anchor dot
          ctx.fillStyle = "#12141A";
          ctx.strokeStyle = "#C084FC";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(sB.x, sB.y, 5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          const pillTxt = arcInfo.curved
            ? `Section Arc · ${arcInfo.sweepDeg}° · R ${arcInfo.radius.toFixed(1)} sq · Click to lock${shiftDown ? " (Snap)" : ""}`
            : "Section · Straight · Click to lock";
          drawWallHudPill(pillTxt, sApex.x, sApex.y, "rgba(192, 132, 252, 0.9)", "#F3E8FF");
          ctx.restore();
        } else if ((isMixedCurveDraft || isWallArcDraft) && allDraft.length >= 2) {
          const prevPt = allDraft[allDraft.length - 2];
          const tipPt = allDraft[allDraft.length - 1];
          const segLen = Math.hypot(tipPt.x - prevPt.x, tipPt.y - prevPt.y);
          const angDeg = Math.round(((Math.atan2(tipPt.y - prevPt.y, tipPt.x - prevPt.x) * 180) / Math.PI + 360) % 360);
          const tipScr = toScreen(tipPt);
          const prefix = isWallArcDraft
            ? "Chord · "
            : isMixedCurveDraft && nextSegCurved
              ? "Curved Next (C) · "
              : shiftDown
                ? "45° Lock · "
                : "";
          drawWallHudPill(
            `${prefix}${segLen.toFixed(1)} sq · ${(segLen * 5).toFixed(0)} ft · ${angDeg}°`,
            tipScr.x,
            tipScr.y,
            isMixedCurveDraft && nextSegCurved
              ? "rgba(192, 132, 252, 0.88)"
              : shiftDown
                ? "rgba(34, 211, 238, 0.85)"
                : "rgba(245, 158, 11, 0.85)",
            isMixedCurveDraft && nextSegCurved ? "#F3E8FF" : shiftDown ? "#A5F3FC" : "#FDE68A",
          );
        }

        ctx.strokeStyle = isWallCorridorDraft ? "rgba(34, 211, 238, 0.72)" : strokeCol;
        ctx.lineWidth = isWallCorridorDraft ? 1.5 : 2.4;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        previewPts.forEach((p, idx) => {
          const s = toScreen(p);
          if (idx === 0) ctx.moveTo(s.x, s.y);
          else ctx.lineTo(s.x, s.y);
        });
        if (
          (isTerrainPoly || isCavePoly || isWaterPoly || activeTool === "scatter") &&
          previewPts.length >= 3
        ) {
          ctx.closePath();
          ctx.fillStyle = isTerrainPolyErase
            ? "rgba(248, 113, 113, 0.24)"
            : isTerrainPoly || isCavePoly
              ? "rgba(52, 211, 153, 0.22)"
              : isWaterPoly
                ? "rgba(56, 189, 248, 0.22)"
                : "rgba(139, 92, 246, 0.18)";
          ctx.fill();
        }
        ctx.stroke();
        ctx.setLineDash([]);
        draftPoints.forEach((p, idx) => {
          const s = toScreen(p);
          ctx.fillStyle = idx === 0 && draftPoints.length >= 3 && !isWallCorridorDraft ? strokeCol : "#12141A";
          ctx.strokeStyle = strokeCol;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(s.x, s.y, idx === 0 && draftPoints.length >= 3 && !isWallCorridorDraft ? 6 : 4.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        });
        ctx.restore();
      }
    }

    // Live Rectangle Terrain Fill, Dungeon Room, or Shift+Drag Rectangular Erase preview while dragging
    if (
      (dragRef.current.mode === "terrain_rect" ||
        dragRef.current.mode === "cave_rect" ||
        dragRef.current.mode === "cave_erase_rect") &&
      dragRef.current.rectStart &&
      dragRef.current.rectEnd
    ) {
      const isCaveRect = dragRef.current.mode === "cave_rect";
      const isTerrainEraseRect =
        dragRef.current.mode === "terrain_rect" &&
        (dragRef.current.terrainRectErase ?? terrainMode === "erase");
      const isCaveEraseRect = dragRef.current.mode === "cave_erase_rect" || isTerrainEraseRect;
      const a = dragRef.current.rectStart;
      const b = dragRef.current.rectEnd;
      const s0 = toScreen({ x: Math.min(a.x, b.x), y: Math.min(a.y, b.y) });
      const s1 = toScreen({ x: Math.max(a.x, b.x), y: Math.max(a.y, b.y) });
      const rw = Math.abs(b.x - a.x);
      const rh = Math.abs(b.y - a.y);
      ctx.save();
      ctx.fillStyle = isCaveEraseRect
        ? "rgba(248, 113, 113, 0.24)"
        : isCaveRect
          ? "rgba(52, 211, 153, 0.22)"
          : "rgba(229, 169, 60, 0.24)";
      ctx.strokeStyle = isCaveEraseRect ? "#F87171" : isCaveRect ? "#34D399" : "#E5A93C";
      ctx.lineWidth = 2.2;
      ctx.setLineDash([6, 4]);
      ctx.fillRect(s0.x, s0.y, s1.x - s0.x, s1.y - s0.y);
      ctx.strokeRect(s0.x, s0.y, s1.x - s0.x, s1.y - s0.y);
      ctx.setLineDash([]);
      const prefix = isCaveEraseRect ? "Erase · " : isCaveRect ? "Room · " : "";
      const label = `${prefix}${rw.toFixed(1)} × ${rh.toFixed(1)} sq · ${(rw * 5).toFixed(0)} × ${(rh * 5).toFixed(0)} ft`;
      ctx.font = "600 11px JetBrains Mono, monospace";
      const tw = ctx.measureText(label).width + 14;
      const midX = (s0.x + s1.x) / 2;
      const topY = Math.max(16, s0.y - 22);
      ctx.fillStyle = "rgba(18, 20, 26, 0.94)";
      ctx.strokeStyle = isCaveEraseRect
        ? "rgba(248, 113, 113, 0.8)"
        : isCaveRect
          ? "rgba(52, 211, 153, 0.8)"
          : "rgba(229, 169, 60, 0.75)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(midX - tw / 2, topY - 10, tw, 20, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = isCaveEraseRect ? "#FCA5A5" : isCaveRect ? "#A7F3D0" : "#FDE68A";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, midX, topY);
      ctx.restore();
    }

    // Live Architectural Box Room & Circle/Polygon Tower Wall Drag Previews!
    if (
      (dragRef.current.mode === "wall_box" || dragRef.current.mode === "wall_circle") &&
      dragRef.current.rectStart &&
      dragRef.current.rectEnd
    ) {
      const a = dragRef.current.rectStart;
      const b = dragRef.current.rectEnd;
      const wallPx = Math.max(4, wallThicknessCells * cam.cellPx * 2.0);
      ctx.save();
      if (dragRef.current.mode === "wall_box") {
        const box = buildBoxWallPoints(a, b, {
          square: dragRef.current.boxSquare ?? shiftDown,
          fromCenter: dragRef.current.boxFromCenter ?? ctrlDown,
          rotationDeg: wallBoxRotationDeg,
        });
        if (box) {
          ctx.beginPath();
          box.points.forEach((p, idx) => {
            const s = toScreen(p);
            if (idx === 0) ctx.moveTo(s.x, s.y);
            else ctx.lineTo(s.x, s.y);
          });
          ctx.closePath();
          ctx.fillStyle = wallAutoFillClosed
            ? "rgba(229, 169, 60, 0.2)"
            : "rgba(245, 158, 11, 0.08)";
          ctx.fill();
          ctx.strokeStyle = "rgba(245, 158, 11, 0.45)";
          ctx.lineWidth = wallPx;
          ctx.lineJoin = "miter";
          ctx.stroke();
          ctx.strokeStyle = "#F59E0B";
          ctx.lineWidth = 2.2;
          ctx.setLineDash([6, 4]);
          ctx.stroke();
          ctx.setLineDash([]);

          const cScr = toScreen(box.center);
          const minYScr = Math.min(...box.points.map((p) => toScreen(p).y));
          const rotSuffix = box.rotationDeg !== 0 ? ` · ${box.rotationDeg}°` : "";
          const label = `Box Room · ${box.width.toFixed(1)} × ${box.height.toFixed(1)} sq · ${(box.width * 5).toFixed(0)} × ${(box.height * 5).toFixed(0)} ft${rotSuffix}`;
          ctx.font = "600 11px JetBrains Mono, monospace";
          const tw = ctx.measureText(label).width + 14;
          const topY = Math.max(18, minYScr - 22);
          ctx.fillStyle = "rgba(18, 20, 26, 0.94)";
          ctx.strokeStyle = "rgba(245, 158, 11, 0.85)";
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.roundRect(cScr.x - tw / 2, topY - 10, tw, 20, 5);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = "#FDE68A";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(label, cScr.x, topY);
        }
      } else {
        const snapStep = shiftDown ? (snapMode === "grid" ? 1 : 0.5) : 0;
        const circ = buildCircleOrPolygonWallPoints(a, b, wallPolygonShape, {
          rotationDeg: wallBoxRotationDeg,
          snapRadiusStep: snapStep,
        });
        const ca = toScreen(a);
        const cb = toScreen(b);
        if (circ) {
          const drawPts = circ.curved ? sampleCatmullRom(circ.points, 8, true) : circ.points;
          ctx.beginPath();
          drawPts.forEach((p, idx) => {
            const s = toScreen(p);
            if (idx === 0) ctx.moveTo(s.x, s.y);
            else ctx.lineTo(s.x, s.y);
          });
          ctx.closePath();
          ctx.fillStyle = wallAutoFillClosed
            ? "rgba(229, 169, 60, 0.2)"
            : "rgba(245, 158, 11, 0.08)";
          ctx.fill();
          ctx.strokeStyle = "rgba(245, 158, 11, 0.45)";
          ctx.lineWidth = wallPx;
          ctx.lineJoin = "miter";
          ctx.stroke();
          ctx.strokeStyle = "#F59E0B";
          ctx.lineWidth = 2.2;
          ctx.setLineDash([6, 4]);
          ctx.stroke();
          ctx.setLineDash([]);

          // Dashed radius indicator from center
          ctx.strokeStyle = "rgba(148, 163, 184, 0.65)";
          ctx.lineWidth = 1.3;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.moveTo(ca.x, ca.y);
          ctx.lineTo(cb.x, cb.y);
          ctx.stroke();
          ctx.setLineDash([]);

          const shapeName =
            wallPolygonShape === "round"
              ? "Round Tower"
              : wallPolygonShape === "oval"
                ? "Oval Room"
                : wallPolygonShape === "hex"
                  ? "Hex Tower (6)"
                  : wallPolygonShape === "octagon"
                    ? "Octagon Tower (8)"
                    : "12-gon Tower";
          const label =
            wallPolygonShape === "oval"
              ? `${shapeName} · ${(circ.radiusX * 2).toFixed(1)} × ${(circ.radiusY * 2).toFixed(1)} sq`
              : `${shapeName} · R ${circ.radiusX.toFixed(1)} sq (Ø ${(circ.radiusX * 10).toFixed(0)} ft)`;
          const minYScr = Math.min(...drawPts.map((p) => toScreen(p).y));
          ctx.font = "600 11px JetBrains Mono, monospace";
          const tw = ctx.measureText(label).width + 14;
          const topY = Math.max(18, minYScr - 22);
          ctx.fillStyle = "rgba(18, 20, 26, 0.94)";
          ctx.strokeStyle = "rgba(245, 158, 11, 0.85)";
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.roundRect(ca.x - tw / 2, topY - 10, tw, 20, 5);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = "#FDE68A";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(label, ca.x, topY);
        }
      }
      ctx.restore();
    }

    // Live WYSIWYG Box Roof & Turret Cone drag preview!
    if (
      (dragRef.current.mode === "roof_box" || dragRef.current.mode === "roof_cone") &&
      dragRef.current.rectStart &&
      dragRef.current.rectEnd
    ) {
      const a = dragRef.current.rectStart;
      const b = dragRef.current.rectEnd;
      if (dragRef.current.mode === "roof_box") {
        const boxParams = buildBoxRoofParams(a, b, roofOverhangCells, roofRotateBoxRidge);
        const s0 = toScreen({ x: Math.min(a.x, b.x), y: Math.min(a.y, b.y) });
        const s1 = toScreen({ x: Math.max(a.x, b.x), y: Math.max(a.y, b.y) });
        ctx.save();
        if (boxParams) {
          const previewRoof = buildDraftRoof(boxParams.points, boxParams.widthCells);
          ctx.save();
          ctx.translate(cam.x, cam.y);
          drawRoofStructure(ctx, previewRoof, cam.cellPx, 0.86, assetLookup);
          ctx.restore();
        }
        // Subtle dashed wall-footprint reference inside the roof overhang
        ctx.strokeStyle = "rgba(251, 146, 60, 0.85)";
        ctx.lineWidth = 1.6;
        ctx.setLineDash([5, 4]);
        ctx.strokeRect(s0.x, s0.y, s1.x - s0.x, s1.y - s0.y);
        ctx.setLineDash([]);
        const rw = Math.abs(b.x - a.x);
        const rh = Math.abs(b.y - a.y);
        const stLabel = roofStyle === "cone" ? "Hip" : roofStyle.charAt(0).toUpperCase() + roofStyle.slice(1);
        const label = `${stLabel} Box · ${rw.toFixed(1)} × ${rh.toFixed(1)} sq (+${roofOverhangCells.toFixed(1)} eave) · Q/E flips ridge`;
        ctx.font = "600 11px JetBrains Mono, monospace";
        const tw = ctx.measureText(label).width + 14;
        const midX = (s0.x + s1.x) / 2;
        const topY = Math.max(18, s0.y - 24);
        ctx.fillStyle = "rgba(18, 20, 26, 0.94)";
        ctx.strokeStyle = "rgba(251, 146, 60, 0.85)";
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.roundRect(midX - tw / 2, topY - 10, tw, 20, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#FED7AA";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(label, midX, topY);
        ctx.restore();
      } else {
        const radius = Math.hypot(b.x - a.x, b.y - a.y);
        ctx.save();
        if (radius >= 0.45) {
          const previewRoof = buildDraftRoof([a, b], Math.max(1.2, radius * 2), "cone");
          ctx.save();
          ctx.translate(cam.x, cam.y);
          drawRoofStructure(ctx, previewRoof, cam.cellPx, 0.86, assetLookup);
          ctx.restore();
        }
        const ca = toScreen(a);
        const cb = toScreen(b);
        ctx.strokeStyle = "rgba(251, 146, 60, 0.85)";
        ctx.lineWidth = 1.6;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(ca.x, ca.y);
        ctx.lineTo(cb.x, cb.y);
        ctx.stroke();
        ctx.setLineDash([]);
        const label = `Turret / Dome · R ${radius.toFixed(1)} sq (${(radius * 10).toFixed(0)} ft dia)`;
        ctx.font = "600 11px JetBrains Mono, monospace";
        const tw = ctx.measureText(label).width + 14;
        const topY = Math.max(18, ca.y - radius * cam.cellPx - 18);
        ctx.fillStyle = "rgba(18, 20, 26, 0.94)";
        ctx.strokeStyle = "rgba(251, 146, 60, 0.85)";
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.roundRect(ca.x - tw / 2, topY - 10, tw, 20, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#FED7AA";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(label, ca.x, topY);
        ctx.restore();
      }
    }

    // Direct On-Canvas Gizmos for Selected Cave / Dungeon Entrance (Slide · Opening Width · Fade Length!)
    if (selection?.kind === "cave_entrance") {
      const selLayer = doc.layers.find((l) => l.id === selection.layerId);
      const ent = selLayer?.caveSystem?.entrances?.find((x) => x.id === selection.id);
      if (ent) {
        const apron = buildEntranceFadeApron(ent);
        const center = toScreen({ x: ent.x, y: ent.y });
        const nx = Math.cos(ent.normalRad);
        const ny = Math.sin(ent.normalRad);
        const tx = -ny;
        const ty = nx;
        const hwPx = (ent.widthCells * cam.cellPx) * 0.5;
        const fadePx = Math.max(24, ent.fadeLengthCells * cam.cellPx);

        const wl = { x: center.x - tx * hwPx, y: center.y - ty * hwPx };
        const wr = { x: center.x + tx * hwPx, y: center.y + ty * hwPx };
        const fadeTip = { x: center.x + nx * fadePx, y: center.y + ny * fadePx };

        ctx.save();
        // Translucent dashed fade apron frame
        ctx.beginPath();
        apron.polygon.forEach((pt, idx) => {
          const s = toScreen(pt);
          if (idx === 0) ctx.moveTo(s.x, s.y);
          else ctx.lineTo(s.x, s.y);
        });
        ctx.closePath();
        ctx.strokeStyle = "rgba(34, 211, 238, 0.65)";
        ctx.lineWidth = 1.4;
        ctx.setLineDash([5, 4]);
        ctx.stroke();
        ctx.setLineDash([]);

        // Opening width bar connecting Left & Right gold handles
        ctx.strokeStyle = "#E5A93C";
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(wl.x, wl.y);
        ctx.lineTo(wr.x, wr.y);
        ctx.stroke();

        // Outward Fade-Length shaft + draggable Cyan Arrow Knob
        const isFadeActive =
          dragRef.current.mode === "cave_entrance_fade" || hoveredEntranceHandle === "fade";
        ctx.strokeStyle = isFadeActive ? "#A5F3FC" : "#22D3EE";
        ctx.lineWidth = isFadeActive ? 3 : 2.2;
        ctx.beginPath();
        ctx.moveTo(center.x, center.y);
        ctx.lineTo(fadeTip.x, fadeTip.y);
        ctx.stroke();

        ctx.fillStyle = isFadeActive ? "rgba(34, 211, 238, 0.35)" : "rgba(15, 18, 26, 0.9)";
        ctx.strokeStyle = isFadeActive ? "#A5F3FC" : "#22D3EE";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(fadeTip.x, fadeTip.y, isFadeActive ? 11 : 9.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.save();
        ctx.translate(fadeTip.x, fadeTip.y);
        ctx.rotate(ent.normalRad);
        ctx.fillStyle = isFadeActive ? "#ECFEFF" : "#22D3EE";
        ctx.beginPath();
        ctx.moveTo(5.5, 0);
        ctx.lineTo(-4, -4.5);
        ctx.lineTo(-1.5, 0);
        ctx.lineTo(-4, 4.5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        // Left & Right Gold Opening-Width Knobs
        const isWidthDrag = dragRef.current.mode === "cave_entrance_width";
        for (const [pt, hid] of [
          [wl, "width_l"],
          [wr, "width_r"],
        ] as const) {
          const isAct = isWidthDrag || hoveredEntranceHandle === hid;
          ctx.fillStyle = isAct ? "#FDE68A" : "#E5A93C";
          ctx.strokeStyle = "#0F121A";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, isAct ? 8 : 6.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }

        // Center Slide Handle
        const isSlideAct =
          dragRef.current.mode === "cave_entrance_move" || hoveredEntranceHandle === "slide";
        ctx.fillStyle = isSlideAct ? "#FDE68A" : "rgba(15, 18, 26, 0.92)";
        ctx.strokeStyle = isSlideAct ? "#0F121A" : "#E5A93C";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(center.x, center.y, isSlideAct ? 8.5 : 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Live readout pill while dragging Width or Fade
        if (isFadeActive || isWidthDrag || hoveredEntranceHandle === "width_l" || hoveredEntranceHandle === "width_r") {
          const isF = isFadeActive && !isWidthDrag;
          const anchor = isF ? fadeTip : wr;
          const label = isF
            ? `Fade: ${ent.fadeLengthCells.toFixed(1)} sq`
            : `Width: ${ent.widthCells.toFixed(1)} sq`;
          ctx.font = "600 11px JetBrains Mono, monospace";
          const tw = ctx.measureText(label).width + 14;
          ctx.fillStyle = "rgba(15, 18, 26, 0.94)";
          ctx.strokeStyle = isF ? "#22D3EE" : "#E5A93C";
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.roundRect(anchor.x - tw / 2, anchor.y - 28, tw, 20, 5);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = isF ? "#A5F3FC" : "#FDE68A";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(label, anchor.x, anchor.y - 18);
        }
        ctx.restore();
      }
    }

    // Live Cave Brush / Carve-Back Eraser stroke preview while dragging
    if (dragRef.current.mode === "cave_brush" && dragRef.current.terrainPoints.length > 0) {
      const st = useDocumentStore.getState();
      const isErase = st.caveDrawMode === "erase" || Boolean(dragRef.current.caveEraseHold);
      ctx.save();
      ctx.strokeStyle = isErase ? "rgba(248, 113, 113, 0.45)" : "rgba(52, 211, 153, 0.36)";
      ctx.lineWidth = st.caveBrushRadiusCells * cam.cellPx * 2;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      dragRef.current.terrainPoints.forEach((pt, idx) => {
        const s = toScreen(pt);
        if (idx === 0) ctx.moveTo(s.x, s.y);
        else ctx.lineTo(s.x, s.y);
      });
      if (dragRef.current.terrainPoints.length === 1) {
        const s = toScreen(dragRef.current.terrainPoints[0]);
        ctx.lineTo(s.x + 0.1, s.y + 0.1);
      }
      ctx.stroke();
      ctx.restore();
    }

    // Live Water Brush / Island-Carver sculpts the actual water surface live beneath the hover ring (no opaque blob needed)

    // Live Tool Ghost Cursors
    if (hoverGrid) {
      const snapped = snapPoint(hoverGrid, snapMode);
      const hs = toScreen(snapped);
      const st = useDocumentStore.getState();

      if (activeTool === "stamp" && st.stampEraseMode) {
        const rPx = Math.max(8, st.stampEraseRadiusCells * cam.cellPx);
        ctx.save();
        ctx.strokeStyle = "#F43F5E";
        ctx.fillStyle = "rgba(244, 63, 94, 0.16)";
        ctx.lineWidth = 1.9;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.arc(hs.x, hs.y, rPx, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);
        const tag = `Sweep-Erase · ${st.stampEraseFilter.replace("_", " ")}`;
        ctx.font = "600 10.5px JetBrains Mono, monospace";
        const tw = ctx.measureText(tag).width + 12;
        ctx.fillStyle = "rgba(18, 20, 26, 0.92)";
        ctx.strokeStyle = "#F43F5E";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(hs.x - tw / 2, hs.y - rPx - 24, tw, 18, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#FDA4AF";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(tag, hs.x, hs.y - rPx - 15);
        ctx.restore();
      } else if (activeTool === "stamp" && resolvedStampAssetId) {
        const asset = assetLookup.get(resolvedStampAssetId);
        const url = resolveAssetUrl(resolvedStampAssetId, assetLookup);
        const rawImg = texturePool.get(url);
        const img = rawImg ? getProcessedTexture(rawImg, url, st.activeRecolor, asset) : null;
        if (asset && img) {
          const wCells = (asset.widthPx / asset.defaultPpi) * st.stampScale;
          const hCells = (asset.heightPx / asset.defaultPpi) * st.stampScale;
          ctx.save();
          ctx.translate(hs.x, hs.y);
          ctx.rotate(st.stampRotationRad);
          ctx.scale(st.stampFlipX ? -1 : 1, st.stampFlipY ? -1 : 1);
          ctx.globalAlpha = Math.max(0.2, st.stampOpacity * 0.8);
          if (st.stampBlendMode === "multiply") ctx.globalCompositeOperation = "multiply";
          else if (st.stampBlendMode === "overlay") ctx.globalCompositeOperation = "overlay";
          ctx.drawImage(
            img,
            (-wCells * cam.cellPx) / 2,
            (-hCells * cam.cellPx) / 2,
            wCells * cam.cellPx,
            hCells * cam.cellPx,
          );
          ctx.globalCompositeOperation = "source-over";
          ctx.strokeStyle = "#E5A93C";
          ctx.lineWidth = 1.5;
          ctx.strokeRect(
            (-wCells * cam.cellPx) / 2,
            (-hCells * cam.cellPx) / 2,
            wCells * cam.cellPx,
            hCells * cam.cellPx,
          );
          ctx.restore();
          // Crisp live scale & angle pill right above stamp preview
          const deg = Math.round((((st.stampRotationRad * 180) / Math.PI) % 360 + 360) % 360);
          const tag = `${st.stampScale.toFixed(2)}× · ${deg}°`;
          ctx.save();
          ctx.font = "600 10px JetBrains Mono, monospace";
          const tw = ctx.measureText(tag).width + 12;
          const bx = hs.x - tw / 2;
          const by = hs.y - (hCells * cam.cellPx) / 2 - 24;
          ctx.fillStyle = "rgba(18, 20, 26, 0.9)";
          ctx.strokeStyle = "rgba(229, 169, 60, 0.65)";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(bx, by, tw, 18, 4);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = "#E5A93C";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(tag, hs.x, by + 9);
          ctx.restore();
        }
      } else if (activeTool === "template" && activeTemplateId) {
        const tpl = objectTemplates.find((t) => t.id === activeTemplateId);
        if (tpl && tpl.items.length > 0) {
          const previewItems = expandTemplateAtPoint(
            tpl,
            snapped.x,
            snapped.y,
            templateRotationRad,
            templateScale,
            "preview",
            templateFlipX,
            templateFlipY,
          ).sort((a, b) => (a.zOrder ?? 0) - (b.zOrder ?? 0));
          let minSx = Infinity;
          let maxSx = -Infinity;
          let minSy = Infinity;
          let maxSy = -Infinity;
          for (const item of previewItems) {
            const sp = toScreen({ x: item.x, y: item.y });
            const wPx = item.widthCells * cam.cellPx;
            const hPx = item.heightCells * cam.cellPx;
            const halfDiag = Math.hypot(wPx, hPx) * 0.5;
            minSx = Math.min(minSx, sp.x - halfDiag);
            maxSx = Math.max(maxSx, sp.x + halfDiag);
            minSy = Math.min(minSy, sp.y - halfDiag);
            maxSy = Math.max(maxSy, sp.y + halfDiag);
            const asset = assetLookup.get(item.assetId);
            const url = resolveAssetUrl(item.assetId, assetLookup);
            const rawImg = texturePool.get(url);
            if (!rawImg && url) {
              void texturePool.ensureLoaded([url]);
            }
            const img = rawImg ? getProcessedTexture(rawImg, url, item.recolor, asset) : null;
            ctx.save();
            ctx.translate(sp.x, sp.y);
            ctx.rotate(item.rotationRad);
            ctx.scale(item.flipX ? -1 : 1, item.flipY ? -1 : 1);
            ctx.globalAlpha = 0.82 * (item.opacity ?? 1);
            if (img) {
              ctx.drawImage(img, -wPx / 2, -hPx / 2, wPx, hPx);
            } else {
              ctx.fillStyle = "rgba(229, 169, 60, 0.25)";
              ctx.fillRect(-wPx / 2, -hPx / 2, wPx, hPx);
            }
            ctx.strokeStyle = "rgba(229, 169, 60, 0.32)";
            ctx.lineWidth = 1;
            ctx.strokeRect(-wPx / 2, -hPx / 2, wPx, hPx);
            ctx.restore();
          }
          if (Number.isFinite(minSx)) {
            ctx.save();
            ctx.strokeStyle = "rgba(229, 169, 60, 0.88)";
            ctx.lineWidth = 1.5;
            ctx.setLineDash([6, 4]);
            ctx.strokeRect(minSx - 4, minSy - 4, maxSx - minSx + 8, maxSy - minSy + 8);
            ctx.setLineDash([]);
            // Center anchor crosshair so placement center is crystal clear
            ctx.strokeStyle = "rgba(229, 169, 60, 0.95)";
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(hs.x - 6, hs.y);
            ctx.lineTo(hs.x + 6, hs.y);
            ctx.moveTo(hs.x, hs.y - 6);
            ctx.lineTo(hs.x, hs.y + 6);
            ctx.stroke();

            const deg = Math.round((((templateRotationRad * 180) / Math.PI) % 360 + 360) % 360);
            const tag = `${tpl.name} · ${tpl.items.length}× · ${Math.round(templateScale * 100)}% · ${deg}°`;
            ctx.font = "600 10px JetBrains Mono, monospace";
            const tw = ctx.measureText(tag).width + 12;
            const bx = (minSx + maxSx) / 2 - tw / 2;
            const by = minSy - 26;
            ctx.fillStyle = "rgba(18, 20, 26, 0.92)";
            ctx.strokeStyle = "rgba(229, 169, 60, 0.72)";
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.roundRect(bx, by, tw, 18, 4);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = "#FDE68A";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(tag, (minSx + maxSx) / 2, by + 9);
            ctx.restore();
          }
        }
      } else if (activeTool === "terrain") {
        const isEraseTool = terrainMode === "erase";
        if (terrainMode === "brush" || (isEraseTool && terrainEraseShape === "brush")) {
          ctx.save();
          ctx.strokeStyle = isEraseTool ? "rgba(248, 113, 113, 0.92)" : "rgba(229, 169, 60, 0.85)";
          ctx.fillStyle = isEraseTool ? "rgba(248, 113, 113, 0.14)" : "transparent";
          ctx.lineWidth = 1.6;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.arc(hs.x, hs.y, st.brushRadiusCells * cam.cellPx, 0, Math.PI * 2);
          if (isEraseTool) ctx.fill();
          ctx.stroke();
          ctx.restore();
        } else if ((terrainMode === "flood" || (isEraseTool && terrainEraseShape === "room")) && floodPreview) {
          ctx.save();
          ctx.beginPath();
          floodPreview.outer.forEach((p, i) => {
            const sp = toScreen(p);
            if (i === 0) ctx.moveTo(sp.x, sp.y);
            else ctx.lineTo(sp.x, sp.y);
          });
          ctx.closePath();
          for (const hole of floodPreview.holes) {
            hole.forEach((p, i) => {
              const sp = toScreen(p);
              if (i === 0) ctx.moveTo(sp.x, sp.y);
              else ctx.lineTo(sp.x, sp.y);
            });
            ctx.closePath();
          }
          ctx.fillStyle = isEraseTool
            ? "rgba(248, 113, 113, 0.24)"
            : floodPreview.boundedByWalls
              ? "rgba(34, 211, 238, 0.24)"
              : "rgba(229, 169, 60, 0.16)";
          ctx.fill("evenodd");
          ctx.strokeStyle = isEraseTool
            ? "#F87171"
            : floodPreview.boundedByWalls
              ? "#22D3EE"
              : "#E5A93C";
          ctx.lineWidth = 2;
          ctx.setLineDash([6, 4]);
          ctx.stroke();
          ctx.setLineDash([]);

          const badge = isEraseTool
            ? floodPreview.boundedByWalls
              ? `Click to Erase Room · ${floodPreview.areaSq.toFixed(1)} sq`
              : `Click to Erase Open Area · ${Math.round(floodPreview.areaSq)} sq`
            : floodPreview.boundedByWalls
              ? `Click to Fill Room · ${floodPreview.areaSq.toFixed(1)} sq`
              : floodPreview.holes.length > 0
                ? `Fill Open Area (around ${floodPreview.holes.length} room${floodPreview.holes.length > 1 ? "s" : ""}) · ${Math.round(floodPreview.areaSq)} sq`
                : `Click to Fill Open Area · ${Math.round(floodPreview.areaSq)} sq`;
          const curPx = toScreen(hoverGrid);
          ctx.font = "600 10px JetBrains Mono, monospace";
          const tw = ctx.measureText(badge).width + 14;
          ctx.fillStyle = "rgba(15, 18, 26, 0.94)";
          ctx.strokeStyle = isEraseTool
            ? "rgba(248, 113, 113, 0.78)"
            : floodPreview.boundedByWalls
              ? "rgba(34, 211, 238, 0.7)"
              : "rgba(229, 169, 60, 0.7)";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(curPx.x - tw / 2, curPx.y - 28, tw, 19, 5);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = isEraseTool
            ? "#FCA5A5"
            : floodPreview.boundedByWalls
              ? "#67E8F9"
              : "#FDE68A";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(badge, curPx.x, curPx.y - 18.5);
          ctx.restore();
        } else if (terrainMode === "replace") {
          ctx.save();
          if (replacePreview) {
            if (replacePreview.includesBase) {
              ctx.strokeStyle = "rgba(52, 211, 153, 0.85)";
              ctx.fillStyle = "rgba(52, 211, 153, 0.08)";
              ctx.lineWidth = 2.2;
              ctx.setLineDash([8, 5]);
              ctx.fillRect(cam.x, cam.y, mapW, mapH);
              ctx.strokeRect(cam.x + 1, cam.y + 1, mapW - 2, mapH - 2);
              ctx.setLineDash([]);
            }
            for (const ms of replacePreview.matchedStrokes) {
              if (ms.shape === "polygon" && ms.points.length >= 3) {
                const poly = sampleTerrainStrokePolygon(ms);
                ctx.beginPath();
                poly.forEach((p, idx) => {
                  const sp = toScreen(p);
                  if (idx === 0) ctx.moveTo(sp.x, sp.y);
                  else ctx.lineTo(sp.x, sp.y);
                });
                ctx.closePath();
                for (const h of ms.holes ?? []) {
                  if (h.length < 3) continue;
                  h.forEach((p, idx) => {
                    const sp = toScreen(p);
                    if (idx === 0) ctx.moveTo(sp.x, sp.y);
                    else ctx.lineTo(sp.x, sp.y);
                  });
                  ctx.closePath();
                }
                ctx.fillStyle = "rgba(52, 211, 153, 0.24)";
                ctx.fill("evenodd");
                ctx.strokeStyle = "#34D399";
                ctx.lineWidth = 2;
                ctx.setLineDash([6, 4]);
                ctx.stroke();
                ctx.setLineDash([]);
              } else if (ms.points.length > 0) {
                ctx.strokeStyle = "rgba(52, 211, 153, 0.45)";
                ctx.lineWidth = Math.max(4, ms.radiusCells * cam.cellPx * 2);
                ctx.lineCap = "round";
                ctx.lineJoin = "round";
                ctx.beginPath();
                ms.points.forEach((p, idx) => {
                  const sp = toScreen(p);
                  if (idx === 0) ctx.moveTo(sp.x, sp.y);
                  else ctx.lineTo(sp.x, sp.y);
                });
                if (ms.points.length === 1) {
                  const sp0 = toScreen(ms.points[0]);
                  ctx.lineTo(sp0.x + 0.5, sp0.y);
                }
                ctx.stroke();
              }
            }

            const srcName =
              assetLookup.get(replacePreview.hit.assetId)?.displayName ??
              replacePreview.hit.assetId.split("/").pop()?.replace(/\.[^.]+$/, "").replace(/_/g, " ") ??
              "Terrain";
            const dstId = st.activeTerrainAssetId || "terrain/berlin_wet_cobble.png";
            const dstName =
              assetLookup.get(dstId)?.displayName ??
              dstId.split("/").pop()?.replace(/\.[^.]+$/, "").replace(/_/g, " ") ??
              "Terrain";
            const totalHits =
              replacePreview.matchedStrokes.length + (replacePreview.includesBase ? 1 : 0);
            const scopeTag =
              replacePreview.hit.kind === "base" &&
              (terrainReplaceScope === "patch" || terrainReplaceScope === "layer")
                ? "1F Base"
                : terrainReplaceScope === "patch"
                  ? "Patch"
                  : terrainReplaceScope === "layer"
                    ? `${totalHits} on Layer`
                    : terrainReplaceScope === "floor"
                      ? `${totalHits} on Floor`
                      : `${totalHits} Map-Wide`;
            const badge = `Replace ${scopeTag} · ${srcName} → ${dstName}`;
            const curPx = toScreen(hoverGrid);
            ctx.font = "600 10px JetBrains Mono, monospace";
            const tw = ctx.measureText(badge).width + 14;
            ctx.fillStyle = "rgba(15, 18, 26, 0.94)";
            ctx.strokeStyle = "rgba(52, 211, 153, 0.8)";
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.roundRect(curPx.x - tw / 2, curPx.y - 28, tw, 19, 5);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = "#6EE7B7";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(badge, curPx.x, curPx.y - 18.5);
          } else {
            const curPx = toScreen(hoverGrid);
            const badge = "No painted terrain here · Click floor patch to replace";
            ctx.font = "600 10px JetBrains Mono, monospace";
            const tw = ctx.measureText(badge).width + 14;
            ctx.fillStyle = "rgba(15, 18, 26, 0.92)";
            ctx.strokeStyle = "rgba(148, 163, 184, 0.5)";
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.roundRect(curPx.x - tw / 2, curPx.y - 28, tw, 19, 5);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = "#CBD5E1";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(badge, curPx.x, curPx.y - 18.5);
          }
          ctx.restore();
        } else if (
          terrainMode === "rect" ||
          terrainMode === "polygon" ||
          (isEraseTool && (terrainEraseShape === "rect" || terrainEraseShape === "polygon"))
        ) {
          ctx.save();
          ctx.strokeStyle = isEraseTool
            ? "#F87171"
            : terrainMode === "rect"
              ? "#E5A93C"
              : "#34D399";
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(hs.x - 7, hs.y);
          ctx.lineTo(hs.x + 7, hs.y);
          ctx.moveTo(hs.x, hs.y - 7);
          ctx.lineTo(hs.x, hs.y + 7);
          ctx.stroke();
          ctx.restore();
        }
      } else if (activeTool === "water") {
        if (waterDrawMode === "lake_brush" || waterDrawMode === "erase") {
          const isSculpting = dragRef.current.mode === "water_brush";
          const isErase = isSculpting
            ? waterDrawMode === "erase" || Boolean(dragRef.current.caveEraseHold)
            : waterDrawMode === "erase" || (waterDrawMode === "lake_brush" && altDown);
          const ringR = waterBrushRadiusCells * cam.cellPx;
          ctx.save();
          ctx.strokeStyle = isErase ? "#FBBF24" : "#38BDF8";
          ctx.fillStyle = isErase
            ? isSculpting ? "rgba(251, 191, 36, 0.06)" : "rgba(251, 191, 36, 0.14)"
            : isSculpting ? "rgba(56, 189, 248, 0.06)" : "rgba(56, 189, 248, 0.14)";
          ctx.lineWidth = isSculpting ? 2.0 : 1.8;
          ctx.setLineDash([5, 4]);
          ctx.beginPath();
          ctx.arc(hs.x, hs.y, ringR, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          if (isErase) {
            ctx.setLineDash([]);
            ctx.font = "700 10px JetBrains Mono, monospace";
            const badge = waterDrawMode === "lake_brush" ? "ISLAND / ERASE (ALT)" : "ISLAND / ERASE";
            const bw = ctx.measureText(badge).width + 10;
            const by = hs.y + ringR + 12;
            ctx.fillStyle = "rgba(18, 16, 12, 0.92)";
            ctx.strokeStyle = "rgba(251, 191, 36, 0.85)";
            ctx.lineWidth = 1.1;
            ctx.beginPath();
            ctx.roundRect(hs.x - bw / 2, by - 8, bw, 16, 4);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = "#FDE68A";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(badge, hs.x, by);
          }
          ctx.restore();
        } else {
          const riverR = waterDrawMode === "river_path" ? waterRiverWidthCells * 0.5 * cam.cellPx : 0;
          ctx.save();
          ctx.strokeStyle = "#38BDF8";
          ctx.lineWidth = 1.6;
          if (riverR > 4) {
            ctx.fillStyle = "rgba(56, 189, 248, 0.14)";
            ctx.setLineDash([4, 3]);
            ctx.beginPath();
            ctx.arc(hs.x, hs.y, riverR, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.setLineDash([]);
          }
          ctx.beginPath();
          ctx.moveTo(hs.x - 7, hs.y);
          ctx.lineTo(hs.x + 7, hs.y);
          ctx.moveTo(hs.x, hs.y - 7);
          ctx.lineTo(hs.x, hs.y + 7);
          ctx.stroke();
          ctx.restore();
        }
      } else if (activeTool === "cave") {
        if (caveDrawMode === "cave_brush" || caveDrawMode === "erase") {
          const isErase = caveDrawMode === "erase" || (caveDrawMode === "cave_brush" && altDown);
          const ringR = caveBrushRadiusCells * cam.cellPx;
          ctx.save();
          ctx.strokeStyle = isErase ? "#F87171" : "#34D399";
          ctx.fillStyle = isErase ? "rgba(248, 113, 113, 0.16)" : "rgba(52, 211, 153, 0.14)";
          ctx.lineWidth = 1.8;
          ctx.setLineDash([5, 4]);
          ctx.beginPath();
          ctx.arc(hs.x, hs.y, ringR, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          if (isErase) {
            ctx.setLineDash([]);
            ctx.font = "700 10px JetBrains Mono, monospace";
            const badge = caveDrawMode === "cave_brush" ? "ERASE (ALT)" : "ERASE";
            const bw = ctx.measureText(badge).width + 10;
            const by = hs.y + ringR + 12;
            ctx.fillStyle = "rgba(18, 12, 16, 0.9)";
            ctx.strokeStyle = "rgba(248, 113, 113, 0.85)";
            ctx.lineWidth = 1.1;
            ctx.beginPath();
            ctx.roundRect(hs.x - bw / 2, by - 8, bw, 16, 4);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = "#FCA5A5";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(badge, hs.x, by);
          }
          ctx.restore();
        } else if (caveDrawMode === "dungeon_rect" || caveDrawMode === "polygon") {
          ctx.save();
          ctx.strokeStyle = "#34D399";
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(hs.x - 7, hs.y);
          ctx.lineTo(hs.x + 7, hs.y);
          ctx.moveTo(hs.x, hs.y - 7);
          ctx.lineTo(hs.x, hs.y + 7);
          ctx.stroke();
          ctx.restore();
        } else if (caveDrawMode === "entrance" && !hoveredEntranceHandle && dragRef.current.mode === "none") {
          const caveLyr = doc.layers.find(
            (l) =>
              l.kind === "caves" &&
              l.visible &&
              l.levelId === doc.activeLevelId &&
              l.caveSystem &&
              l.caveSystem.operations.length > 0,
          );
          if (caveLyr?.caveSystem) {
            const geom = computeCaveGeometry(
              caveLyr.caveSystem,
              doc.canvas.widthCells,
              doc.canvas.heightCells,
              caveLyr.id,
            );
            const snap = snapEntranceToCavePerimeter(hoverGrid, geom, 3.0);
            if (snap) {
              const previewEnt = {
                id: "preview",
                x: snap.x,
                y: snap.y,
                normalRad: snap.normalRad,
                widthCells: caveEntranceWidthCells,
                fadeLengthCells: caveEntranceFadeCells,
                thresholdStyle: st.caveEntranceThreshold,
                markerLabel: st.caveEntranceMarkerLabel,
                showMarker: st.caveEntranceShowMarker,
                markerDmOnly: st.caveEntranceDmOnly,
              };
              const apron = buildEntranceFadeApron(previewEnt);
              ctx.save();
              ctx.beginPath();
              apron.polygon.forEach((pt, idx) => {
                const s = toScreen(pt);
                if (idx === 0) ctx.moveTo(s.x, s.y);
                else ctx.lineTo(s.x, s.y);
              });
              ctx.closePath();
              ctx.fillStyle = "rgba(34, 211, 238, 0.22)";
              ctx.strokeStyle = "#22D3EE";
              ctx.lineWidth = 1.8;
              ctx.setLineDash([5, 4]);
              ctx.fill();
              ctx.stroke();
              ctx.setLineDash([]);

              // Highlight opening cut bar + outward arrow
              const sp = toScreen({ x: snap.x, y: snap.y });
              ctx.translate(sp.x, sp.y);
              ctx.rotate(snap.normalRad);
              const hw = (caveEntranceWidthCells * cam.cellPx) * 0.5;
              ctx.strokeStyle = "#FDE68A";
              ctx.lineWidth = 3.2;
              ctx.beginPath();
              ctx.moveTo(0, -hw);
              ctx.lineTo(0, hw);
              ctx.stroke();
              const arrowL = Math.max(24, caveEntranceFadeCells * cam.cellPx * 0.65);
              ctx.strokeStyle = "#22D3EE";
              ctx.lineWidth = 2.2;
              ctx.beginPath();
              ctx.moveTo(0, 0);
              ctx.lineTo(arrowL, 0);
              ctx.moveTo(arrowL - 8, -6);
              ctx.lineTo(arrowL, 0);
              ctx.lineTo(arrowL - 8, 6);
              ctx.stroke();
              ctx.restore();
            }
          }
        }
      } else if (activeTool === "wall" && dragRef.current.mode === "none") {
        if (wallDrawMode === "split") {
          const hit = findWallCutHit(hoverGrid, doc.layers, doc.activeLevelId, 0.75);
          if (hit) {
            const sp = toScreen(hit.point);
            ctx.save();
            ctx.translate(sp.x, sp.y);
            ctx.rotate(hit.tangentRad);
            if (wallSplitSubMode === "breach") {
              const bwPx = Math.max(10, wallBreachWidthCells * cam.cellPx);
              const bhPx = Math.max(12, hit.wall.thicknessCells * cam.cellPx * 2.4);
              ctx.fillStyle = "rgba(248, 113, 113, 0.28)";
              ctx.strokeStyle = "#F87171";
              ctx.lineWidth = 2;
              ctx.setLineDash([4, 3]);
              ctx.fillRect(-bwPx / 2, -bhPx / 2, bwPx, bhPx);
              ctx.strokeRect(-bwPx / 2, -bhPx / 2, bwPx, bhPx);
              ctx.setLineDash([]);
              // Crisp jamb cut lines on both ends of the breach
              ctx.strokeStyle = "#FDE68A";
              ctx.lineWidth = 2.6;
              ctx.beginPath();
              ctx.moveTo(-bwPx / 2, -bhPx * 0.68);
              ctx.lineTo(-bwPx / 2, bhPx * 0.68);
              ctx.moveTo(bwPx / 2, -bhPx * 0.68);
              ctx.lineTo(bwPx / 2, bhPx * 0.68);
              ctx.stroke();
            } else {
              const hPx = Math.max(14, hit.wall.thicknessCells * cam.cellPx * 2.6);
              ctx.strokeStyle = "#22D3EE";
              ctx.lineWidth = 2.6;
              ctx.beginPath();
              ctx.moveTo(0, -hPx * 0.65);
              ctx.lineTo(0, hPx * 0.65);
              ctx.stroke();
              ctx.fillStyle = "#12141A";
              ctx.beginPath();
              ctx.arc(0, 0, 5, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();
            }
            ctx.restore();

            const tip =
              wallSplitSubMode === "breach"
                ? `Click to Carve ${wallBreachWidthCells.toFixed(1)} sq Breach`
                : hit.wall.closed
                  ? "Click to Open Closed Room Seam"
                  : "Click to Split Wall Here";
            ctx.save();
            ctx.font = "600 10.5px JetBrains Mono, monospace";
            const tw = ctx.measureText(tip).width + 14;
            const py = Math.max(18, sp.y - 24);
            ctx.fillStyle = "rgba(18, 20, 26, 0.94)";
            ctx.strokeStyle = wallSplitSubMode === "breach" ? "#F87171" : "#22D3EE";
            ctx.lineWidth = 1.1;
            ctx.beginPath();
            ctx.roundRect(sp.x - tw / 2, py - 10, tw, 20, 5);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = wallSplitSubMode === "breach" ? "#FCA5A5" : "#A5F3FC";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(tip, sp.x, py);
            ctx.restore();
          }
        } else {
          const snappedBase = snapPoint(hoverGrid, altDown ? "free" : snapMode);
          const snapHit =
            !altDown && wallSnapToWalls && activeFloorWalls.length > 0
              ? findWallSnapTarget(snappedBase, activeFloorWalls, 0.45)
              : null;
          if (snapHit) {
            const sp = toScreen(snapHit.point);
            ctx.save();
            ctx.strokeStyle = "#22D3EE";
            ctx.fillStyle = "rgba(34, 211, 238, 0.24)";
            ctx.lineWidth = 2;
            if (snapHit.kind === "vertex") {
              ctx.beginPath();
              ctx.moveTo(sp.x, sp.y - 8);
              ctx.lineTo(sp.x + 8, sp.y);
              ctx.lineTo(sp.x, sp.y + 8);
              ctx.lineTo(sp.x - 8, sp.y);
              ctx.closePath();
              ctx.fill();
              ctx.stroke();
            } else {
              ctx.beginPath();
              ctx.arc(sp.x, sp.y, 6.5, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();
            }
            ctx.restore();
          } else if (draftPoints.length === 0) {
            const sp = toScreen(snappedBase);
            ctx.save();
            ctx.strokeStyle = "#F59E0B";
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(sp.x - 7, sp.y);
            ctx.lineTo(sp.x + 7, sp.y);
            ctx.moveTo(sp.x, sp.y - 7);
            ctx.lineTo(sp.x, sp.y + 7);
            ctx.stroke();
            ctx.restore();
          }
        }
      } else if (activeTool === "portal") {
        const allWalls = doc.layers.flatMap((l) => {
          if (!l.visible) return [];
          const out = [...(l.walls ?? [])];
          if (l.kind === "caves" && l.caveSystem && l.caveSystem.operations.length > 0) {
            out.push(
              ...computeCaveGeometry(l.caveSystem, doc.canvas.widthCells, doc.canvas.heightCells, l.id)
                .wallSegments,
            );
          }
          return out;
        });
        const snap = findNearestWallSnap(hoverGrid, allWalls, 1.4);
        if (snap) {
          const ps = toScreen({ x: snap.x, y: snap.y });
          const pAsset = st.activePortalAssetId || "";
          const isSwingingDoor = !pAsset.includes("window") && !pAsset.includes("gate");
          ctx.save();
          ctx.translate(ps.x, ps.y);
          ctx.rotate(snap.rotationRad);
          ctx.fillStyle = "rgba(229, 169, 60, 0.25)";
          ctx.strokeStyle = "#E5A93C";
          ctx.lineWidth = 2;
          const pw = st.activePortalWidthCells * cam.cellPx;
          const ph = 0.55 * cam.cellPx;
          ctx.fillRect(-pw / 2, -ph / 2, pw, ph);
          ctx.strokeRect(-pw / 2, -ph / 2, pw, ph);

          // Live architectural door-swing direction & hinge side preview!
          if (isSwingingDoor) {
            const sx = st.activePortalHingeFlip ? -1 : 1;
            const sy = st.activePortalSwingInvert ? -1 : 1;
            const jambOff = Math.max(3, cam.cellPx * 0.13) * 0.4;
            const swingR = Math.max(8, pw - jambOff * 2);
            ctx.save();
            ctx.scale(sx, sy);
            ctx.strokeStyle = st.activePortalClosed
              ? "rgba(229, 169, 60, 0.55)"
              : "rgba(229, 169, 60, 0.9)";
            ctx.lineWidth = 1.6;
            ctx.setLineDash([4, 3]);
            ctx.beginPath();
            ctx.arc(-pw / 2 + jambOff, 0, swingR, 0, Math.PI * 0.44);
            ctx.stroke();
            ctx.setLineDash([]);
            // Swung-open leaf direction line + hinge pivot dot
            ctx.translate(-pw / 2 + jambOff, 0);
            ctx.fillStyle = "#FDE68A";
            ctx.beginPath();
            ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.rotate(Math.PI * 0.42);
            ctx.fillStyle = st.activePortalClosed
              ? "rgba(229, 169, 60, 0.25)"
              : "rgba(229, 169, 60, 0.55)";
            ctx.fillRect(0, -ph * 0.22, swingR, ph * 0.44);
            ctx.strokeRect(0, -ph * 0.22, swingR, ph * 0.44);
            ctx.restore();
          }
          ctx.restore();
        }
      } else if (activeTool === "roof" && dragRef.current.mode === "none") {
        if (roofDrawMode === "auto_room") {
          if (autoRoomRoofPreview) {
            const previewRoof = buildDraftRoof(
              autoRoomRoofPreview.points,
              autoRoomRoofPreview.widthCells,
            );
            ctx.save();
            ctx.translate(cam.x, cam.y);
            drawRoofStructure(ctx, previewRoof, cam.cellPx, 0.82, assetLookup);
            ctx.restore();

            const midPt = toScreen({
              x: (autoRoomRoofPreview.points[0].x + autoRoomRoofPreview.points[1].x) * 0.5,
              y: (autoRoomRoofPreview.points[0].y + autoRoomRoofPreview.points[1].y) * 0.5,
            });
            const tip = `Click to Auto-Roof Room (${autoRoomRoofPreview.areaSq.toFixed(0)} sq)`;
            ctx.save();
            ctx.font = "600 11px JetBrains Mono, monospace";
            const tw = ctx.measureText(tip).width + 16;
            ctx.fillStyle = "rgba(18, 20, 26, 0.94)";
            ctx.strokeStyle = "#FB923C";
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.roundRect(midPt.x - tw / 2, midPt.y - 11, tw, 22, 6);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = "#FED7AA";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(tip, midPt.x, midPt.y);
            ctx.restore();
          } else {
            ctx.save();
            ctx.strokeStyle = "#FB923C";
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.arc(hs.x, hs.y, 9, 0, Math.PI * 2);
            ctx.moveTo(hs.x - 13, hs.y);
            ctx.lineTo(hs.x + 13, hs.y);
            ctx.moveTo(hs.x, hs.y - 13);
            ctx.lineTo(hs.x, hs.y + 13);
            ctx.stroke();
            ctx.restore();
          }
        } else if (draftPoints.length === 0) {
          ctx.save();
          ctx.strokeStyle = "#FB923C";
          ctx.lineWidth = 1.6;
          if (roofDrawMode === "ridge_path") {
            const halfSpanPx = Math.max(8, roofWidthCells * 0.5 * cam.cellPx);
            ctx.fillStyle = "rgba(251, 146, 60, 0.12)";
            ctx.setLineDash([4, 3]);
            ctx.beginPath();
            ctx.arc(hs.x, hs.y, halfSpanPx, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.setLineDash([]);
          }
          ctx.beginPath();
          ctx.moveTo(hs.x - 7, hs.y);
          ctx.lineTo(hs.x + 7, hs.y);
          ctx.moveTo(hs.x, hs.y - 7);
          ctx.lineTo(hs.x, hs.y + 7);
          ctx.stroke();
          ctx.restore();
        }
      } else if (
        activeTool === "scatter" &&
        scatterDrawMode === "room_fill" &&
        floodPreview &&
        dragRef.current.mode === "none"
      ) {
        ctx.save();
        ctx.beginPath();
        floodPreview.outer.forEach((p, i) => {
          const sp = toScreen(p);
          if (i === 0) ctx.moveTo(sp.x, sp.y);
          else ctx.lineTo(sp.x, sp.y);
        });
        ctx.closePath();
        ctx.fillStyle = floodPreview.boundedByWalls
          ? "rgba(139, 92, 246, 0.22)"
          : "rgba(245, 158, 11, 0.14)";
        ctx.fill();
        ctx.strokeStyle = floodPreview.boundedByWalls ? "#A78BFA" : "#F59E0B";
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 4]);
        ctx.stroke();
        ctx.setLineDash([]);

        const badge = floodPreview.boundedByWalls
          ? `Click to Furnish Room (${scatterPresetName || "Smart Room"}) · ${floodPreview.areaSq.toFixed(0)} sq`
          : "Move inside a closed walled room (or switch to Draw Polygon)";
        const curPx = toScreen(hoverGrid);
        ctx.font = "600 10px JetBrains Mono, monospace";
        const tw = ctx.measureText(badge).width + 16;
        ctx.fillStyle = "rgba(15, 18, 26, 0.94)";
        ctx.strokeStyle = floodPreview.boundedByWalls
          ? "rgba(167, 139, 250, 0.85)"
          : "rgba(245, 158, 11, 0.75)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(curPx.x - tw / 2, curPx.y - 28, tw, 19, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = floodPreview.boundedByWalls ? "#DDD6FE" : "#FDE68A";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(badge, curPx.x, curPx.y - 18.5);
        ctx.restore();
      } else if (
        activeTool === "light" &&
        !hoveredLightId &&
        !hoveredLightHandle &&
        dragRef.current.mode === "none"
      ) {
        ctx.save();
        ctx.strokeStyle = st.activeLightColorHex;
        ctx.lineWidth = 1.4;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(hs.x, hs.y, st.activeLightRadiusCells * cam.cellPx, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = "rgba(12, 15, 22, 0.72)";
        ctx.beginPath();
        ctx.arc(hs.x, hs.y, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = st.activeLightColorHex;
        ctx.beginPath();
        ctx.arc(hs.x, hs.y, 3.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (activeTool === "world_land") {
        const stLandCur = useDocumentStore.getState();
        if (stLandCur.worldLandTraceMode !== "brush") {
          const isLivewire = stLandCur.worldLandTraceMode === "livewire";
          const col = isLivewire ? "#22D3EE" : "#F59E0B";
          ctx.save();
          ctx.strokeStyle = col;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(hs.x, hs.y, 7, 0, Math.PI * 2);
          ctx.moveTo(hs.x - 12, hs.y);
          ctx.lineTo(hs.x + 12, hs.y);
          ctx.moveTo(hs.x, hs.y - 12);
          ctx.lineTo(hs.x, hs.y + 12);
          ctx.stroke();
          const actTxt =
            stLandCur.worldLandMagicAction === "carve_ocean"
              ? "Carve Ocean"
              : stLandCur.worldLandMagicAction === "stamp_lake"
                ? "Stamp Lake"
                : stLandCur.worldLandMagicAction === "erase_lake"
                  ? "Erase Lake"
                  : "Raise Land";
          const tag = isLivewire
            ? `✂ Livewire Coast · ${actTxt}`
            : `✨ 1-Click Fill · ${actTxt}`;
          ctx.font = "600 10.5px JetBrains Mono, monospace";
          const tw = ctx.measureText(tag).width + 12;
          ctx.fillStyle = "rgba(15, 18, 26, 0.92)";
          ctx.fillRect(hs.x + 12, hs.y - 11, tw, 20);
          ctx.strokeStyle = col;
          ctx.lineWidth = 1;
          ctx.strokeRect(hs.x + 12, hs.y - 11, tw, 20);
          ctx.fillStyle = "#F8FAFC";
          ctx.textBaseline = "middle";
          ctx.fillText(tag, hs.x + 18, hs.y - 1);
          ctx.restore();
        } else {
        const effectiveMode =
          altDown && worldLandMode === "raise"
            ? "lower"
            : altDown && worldLandMode === "lower"
              ? "raise"
              : worldLandMode;
        const rPx = Math.max(8, worldLandRadiusCells * cam.cellPx);
        const col =
          effectiveMode === "raise" || effectiveMode === "lake_erase"
            ? "#F59E0B"
            : effectiveMode === "smooth"
              ? "#34D399"
              : "#38BDF8";
        const isDraggingLand = dragRef.current.mode === "world_land";
        ctx.save();
        // Outer fractal-feather boundary ring
        ctx.strokeStyle = col;
        ctx.fillStyle = isDraggingLand ? `${col}2B` : `${col}1F`;
        ctx.lineWidth = isDraggingLand ? 2.2 : 1.8;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.arc(hs.x, hs.y, rPx, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);
        // Inner active core ring (shows immediate threshold-crossing sculpting core!)
        const coreRatio = Math.max(0.28, Math.min(0.82, 0.36 + useDocumentStore.getState().worldLandStrength * 0.44));
        const coreR = rPx * coreRatio;
        if (coreR >= 5) {
          ctx.strokeStyle = `${col}AA`;
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.arc(hs.x, hs.y, coreR, 0, Math.PI * 2);
          ctx.stroke();
        }
        const tag =
          effectiveMode === "raise"
            ? "+ Raise Land"
            : effectiveMode === "lower"
              ? "− Lower Ocean"
              : effectiveMode === "smooth"
                ? "≈ Smooth Coast"
                : effectiveMode === "lake_carve"
                  ? "💧 Carve Lake"
                  : "✕ Fill Lake";
        ctx.font = "600 10.5px JetBrains Mono, monospace";
        const tw = ctx.measureText(tag).width + 12;
        ctx.fillStyle = "rgba(15, 18, 26, 0.92)";
        ctx.strokeStyle = col;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(hs.x - tw / 2, hs.y - rPx - 24, tw, 18, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#F8FAFC";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(tag, hs.x, hs.y - rPx - 15);
        ctx.restore();
        }
      } else if (activeTool === "world_biome") {
        const stNow = useDocumentStore.getState();
        const isAltSample = altDown && !stNow.worldBiomeEraseMode;
        if (stNow.worldBiomeEyedropper || isAltSample) {
          ctx.save();
          ctx.strokeStyle = "#38BDF8";
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(hs.x, hs.y, 10, 0, Math.PI * 2);
          ctx.moveTo(hs.x - 15, hs.y);
          ctx.lineTo(hs.x + 15, hs.y);
          ctx.moveTo(hs.x, hs.y - 15);
          ctx.lineTo(hs.x, hs.y + 15);
          ctx.stroke();
          const tag = isAltSample ? "Alt+Click: Sample Biome Color" : "Click to Sample Biome Color";
          ctx.font = "600 10.5px JetBrains Mono, monospace";
          const tw = ctx.measureText(tag).width + 12;
          ctx.fillStyle = "rgba(15, 18, 26, 0.92)";
          ctx.strokeStyle = "#38BDF8";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(hs.x - tw / 2, hs.y - 34, tw, 18, 5);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = "#BAE6FD";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(tag, hs.x, hs.y - 25);
          ctx.restore();
        } else {
          const rPx = Math.max(8, worldBiomeRadiusCells * cam.cellPx);
          const isErase = stNow.worldBiomeEraseMode;
          const isBlend = !isErase && stNow.worldBiomeBlendSmudge;
          const isDraggingBiome =
            dragRef.current.mode === "world_biome" ||
            dragRef.current.mode === "world_biome_erase";
          const innerR = Math.max(
            3,
            rPx * (1 - (isBlend ? 0.96 : stNow.worldBiomeSoftness) * 0.72),
          );
          ctx.save();
          // Outer feather ring (skip solid circle fill while actively dragging so land-clipped strokes never tint ocean!)
          ctx.strokeStyle = isErase
            ? "#F43F5E"
            : isBlend
              ? "#34D399"
              : worldBiomeColorHex;
          ctx.fillStyle = isErase
            ? "rgba(244, 63, 94, 0.14)"
            : isBlend
              ? "rgba(52, 211, 153, 0.14)"
              : `${worldBiomeColorHex}24`;
          ctx.lineWidth = 1.7;
          ctx.setLineDash([5, 4]);
          ctx.beginPath();
          ctx.arc(hs.x, hs.y, rPx, 0, Math.PI * 2);
          if (!isDraggingBiome) {
            ctx.fill();
          }
          ctx.stroke();
          // Inner pigment core ring reflecting softness
          if (!isErase && innerR < rPx - 3) {
            ctx.setLineDash([2, 3]);
            ctx.globalAlpha = 0.85;
            ctx.lineWidth = 1.1;
            ctx.beginPath();
            ctx.arc(hs.x, hs.y, innerR, 0, Math.PI * 2);
            ctx.stroke();
            ctx.globalAlpha = 1;
          }
          ctx.setLineDash([]);

          if (!isDraggingBiome) {
            const tgtLbl =
              stNow.worldBiomeTarget === "ocean"
                ? "Ocean"
                : stNow.worldBiomeTarget === "atmosphere"
                  ? "Fog / Mist"
                  : stNow.worldBiomeTarget === "both"
                    ? "Both"
                    : "Land";
            const patLbl =
              stNow.worldBiomePattern === "vellum_mottle"
                ? "Vellum Mottle"
                : stNow.worldBiomePattern === "watercolor_cloud"
                  ? "Cloud Wash"
                  : stNow.worldBiomePattern === "dry_brush"
                    ? "Dry Brush"
                    : stNow.worldBiomePattern === "stipple"
                      ? "Stipple"
                      : stNow.worldBiomePattern === "cracked_earth"
                        ? "Cracked"
                        : "Watercolor";
            const blendLbl =
              stNow.worldBiomeBlendMode === "multiply"
                ? "Multiply"
                : stNow.worldBiomeBlendMode === "soft_light"
                  ? "Glaze"
                  : stNow.worldBiomeBlendMode === "opaque"
                    ? "Opaque"
                    : stNow.worldBiomeBlendMode === "color_tint"
                      ? "Color Tint"
                      : stNow.worldBiomeBlendMode === "darken"
                        ? "Darken"
                        : stNow.worldBiomeBlendMode === "lighten"
                          ? "Lighten"
                          : "Pigment";
            const tag = isErase
              ? `Erase ${tgtLbl} paint`
              : isBlend
                ? `Blend ${tgtLbl} seams`
                : `${tgtLbl} · ${patLbl} · ${blendLbl}`;
            ctx.font = "600 10.5px JetBrains Mono, monospace";
            const tw = ctx.measureText(tag).width + 12;
            ctx.fillStyle = "rgba(15, 18, 26, 0.90)";
            ctx.strokeStyle = isErase
              ? "#F43F5E"
              : isBlend
                ? "#34D399"
                : "rgba(229, 169, 60, 0.65)";
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.roundRect(hs.x - tw / 2, hs.y - rPx - 24, tw, 18, 5);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = isErase ? "#FDA4AF" : isBlend ? "#A7F3D0" : "#F8FAFC";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(tag, hs.x, hs.y - rPx - 15);
          }
          ctx.restore();
        }
      } else if (
        activeTool === "world_label" &&
        doc.world &&
        (!hoveredWorldLabel || altDown || worldLabelStampOnly) &&
        !hoveredLabelHandle
      ) {
        const stNow = useDocumentStore.getState();
        ctx.save();
        ctx.translate(cam.x, cam.y);
        ctx.globalAlpha = 0.72;
        drawWorldLabel(
          ctx,
          {
            id: "__ghost__",
            text: stNow.worldLabelText || "New Place",
            x: hoverGrid.x,
            y: hoverGrid.y,
            category: stNow.worldLabelCategory,
            fontFamily:
              stNow.worldLabelFontFamily ||
              (stNow.worldLabelCategory === "continent" || stNow.worldLabelCategory === "banner"
                ? doc.world.theme.fontFamilyDisplay
                : doc.world.theme.fontFamilyBody),
            fontSizePx: stNow.worldLabelFontSize,
            colorHex:
              stNow.worldLabelColorHex ||
              (stNow.worldLabelCategory === "ocean"
                ? doc.world.theme.coastalEffectColorHex
                : doc.world.theme.labelColorHex),
            outlineColorHex: stNow.worldLabelOutlineColorHex || doc.world.theme.labelOutlineHex,
            outlineWidth: stNow.worldLabelBoxStyle === "none" ? stNow.worldLabelOutlineWidth : 0,
            letterSpacing: stNow.worldLabelLetterSpacing,
            lineHeight: stNow.worldLabelLineHeight,
            italic: stNow.worldLabelItalic,
            bold: stNow.worldLabelBold,
            uppercase: stNow.worldLabelUppercase,
            rotationDeg: stNow.worldLabelRotationDeg,
            curveBend: stNow.worldLabelCurveBend,
            boxStyle: stNow.worldLabelBoxStyle,
            opacity: Math.max(0.25, stNow.worldLabelOpacity * 0.85),
            shadowColorHex: stNow.worldLabelShadowEnabled ? stNow.worldLabelShadowColorHex : undefined,
          },
          doc.world,
          cam.cellPx,
          false,
        );
        ctx.restore();
      } else if (activeTool === "world_crop" && doc.world && useDocumentStore.getState().worldPinPlaceMode) {
        ctx.save();
        ctx.strokeStyle = "#E5A93C";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(hs.x, hs.y, 9, 0, Math.PI * 2);
        ctx.moveTo(hs.x - 14, hs.y);
        ctx.lineTo(hs.x + 14, hs.y);
        ctx.moveTo(hs.x, hs.y - 14);
        ctx.lineTo(hs.x, hs.y + 14);
        ctx.stroke();
        const tag = "Click to Drop Linked Battlemap Pin";
        ctx.font = "600 10.5px JetBrains Mono, monospace";
        const tw = ctx.measureText(tag).width + 12;
        ctx.fillStyle = "rgba(15, 18, 26, 0.92)";
        ctx.strokeStyle = "#E5A93C";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(hs.x - tw / 2, hs.y - 34, tw, 18, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#FDE68A";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(tag, hs.x, hs.y - 25);
        ctx.restore();
      }
    }

    // Live 60 FPS World Landmass Sculpt Reticle (crisp ring + subtle centerline trail so emerging coastlines shine unobstructed!)
    if (dragRef.current.mode === "world_land" && dragRef.current.terrainPoints.length > 0) {
      const rPx = Math.max(8, worldLandRadiusCells * cam.cellPx);
      const pts = dragRef.current.terrainPoints;
      const effMode: WorldLandBrushMode =
        dragRef.current.liveWorldSculptMode ??
        (dragRef.current.caveEraseHold
          ? worldLandMode === "raise"
            ? "lower"
            : "raise"
          : worldLandMode);
      const modeStyleMap: Record<
        WorldLandBrushMode,
        { fill: string; stroke: string; label: string }
      > = {
        raise: { fill: "rgba(232, 184, 92, 0.14)", stroke: "#F2C56A", label: "Raising Land" },
        lower: { fill: "rgba(56, 189, 248, 0.14)", stroke: "#38BDF8", label: "Carving Ocean" },
        smooth: { fill: "rgba(52, 211, 153, 0.13)", stroke: "#34D399", label: "Smoothing Coast" },
        lake_carve: { fill: "rgba(34, 211, 238, 0.15)", stroke: "#22D3EE", label: "Carving Lake" },
        lake_erase: { fill: "rgba(251, 191, 36, 0.15)", stroke: "#FBBF24", label: "Filling Lake" },
      };
      const ms = modeStyleMap[effMode] ?? modeStyleMap.raise;
      const coreRatio = 0.26 + Math.max(0.1, Math.min(1, worldLandStrength)) * 0.44;
      const tip = toScreen(pts[pts.length - 1]);
      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      // Subtle dashed centerline trail showing brush path without obscuring freshly sculpted shoreline!
      if (pts.length >= 2) {
        ctx.beginPath();
        const p0 = toScreen(pts[0]);
        ctx.moveTo(p0.x, p0.y);
        for (let i = 1; i < pts.length; i++) {
          const sp = toScreen(pts[i]);
          ctx.lineTo(sp.x, sp.y);
        }
        ctx.strokeStyle = "rgba(15, 18, 26, 0.45)";
        ctx.lineWidth = 2.6;
        ctx.setLineDash([5, 5]);
        ctx.stroke();
        ctx.strokeStyle = ms.stroke;
        ctx.globalAlpha = 0.62;
        ctx.lineWidth = 1.35;
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;
      }

      // Precision circular brush reticle at live cursor tip (faint tint fill only at gentle < 32% nudge strengths)
      if (worldLandStrength < 0.32) {
        ctx.fillStyle = ms.fill;
        ctx.beginPath();
        ctx.arc(tip.x, tip.y, rPx, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = "rgba(12, 15, 22, 0.72)";
      ctx.lineWidth = 3.0;
      ctx.beginPath();
      ctx.arc(tip.x, tip.y, rPx, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = ms.stroke;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(tip.x, tip.y, rPx, 0, Math.PI * 2);
      ctx.stroke();

      // Inner strength core indicator ring
      ctx.strokeStyle = ms.stroke;
      ctx.globalAlpha = 0.65;
      ctx.lineWidth = 1.1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(tip.x, tip.y, Math.max(3, rPx * coreRatio), 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;

      // Floating live sculpt indicator above current tip
      const badge = `${ms.label}${dragRef.current.caveEraseHold ? " (Alt)" : ""} · ${Math.round(worldLandStrength * 100)}%`;
      ctx.font = "600 10.5px JetBrains Mono, monospace";
      const tw = ctx.measureText(badge).width + 14;
      const bx = tip.x - tw / 2;
      const by = Math.max(12, tip.y - rPx - 26);
      ctx.fillStyle = "rgba(15, 18, 26, 0.90)";
      ctx.strokeStyle = ms.stroke;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(bx, by, tw, 18, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#F8FAFC";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(badge, tip.x, by + 9);
      ctx.restore();
    }

    // Live 60 FPS Land/Ocean-Clipped, Pattern- & Blend-Accurate World Biome Stroke preview!
    if (dragRef.current.mode === "world_biome" && dragRef.current.terrainPoints.length > 0) {
      const stNow = useDocumentStore.getState();
      const pts = dragRef.current.terrainPoints;
      const isBlend = Boolean(stNow.worldBiomeBlendSmudge && dragRef.current.worldBiomeSampledHex);
      const strokeHex = isBlend ? dragRef.current.worldBiomeSampledHex! : worldBiomeColorHex;
      const effOpacity = isBlend ? Math.min(0.28, stNow.worldBiomeOpacity * 0.45) : stNow.worldBiomeOpacity;
      const effSoftness = isBlend ? 0.96 : stNow.worldBiomeSoftness;
      const effRoughness = isBlend ? 0.45 : stNow.worldBiomeRoughness;
      const effPattern = isBlend ? "watercolor_cloud" : stNow.worldBiomePattern;
      const effBlend = isBlend ? "watercolor" : stNow.worldBiomeBlendMode;
      const effEdgeNoise = isBlend ? 0.82 : stNow.worldBiomeEdgeNoise;
      const effSeed = dragRef.current.worldBiomeSeed ?? 42;
      const rPx = Math.max(6, worldBiomeRadiusCells * cam.cellPx);

      const bufW = Math.max(1, Math.round(cw));
      const bufH = Math.max(1, Math.round(ch));
      if (!liveBiomeBufRef.current) liveBiomeBufRef.current = document.createElement("canvas");
      if (!liveBiomeClipRef.current) liveBiomeClipRef.current = document.createElement("canvas");
      const rawBuf = liveBiomeBufRef.current;
      const clipBuf = liveBiomeClipRef.current;
      let resized = false;
      if (rawBuf.width !== bufW || rawBuf.height !== bufH) {
        rawBuf.width = bufW;
        rawBuf.height = bufH;
        resized = true;
      }
      if (clipBuf.width !== bufW || clipBuf.height !== bufH) {
        clipBuf.width = bufW;
        clipBuf.height = bufH;
      }

      const bctx = rawBuf.getContext("2d");
      const cctx = clipBuf.getContext("2d");
      if (bctx && cctx) {
        let startIdx = dragRef.current.worldBiomeLastPreviewIdx ?? 0;
        if (resized || startIdx <= 0 || startIdx > pts.length) {
          bctx.setTransform(1, 0, 0, 1, 0, 0);
          bctx.clearRect(0, 0, bufW, bufH);
          startIdx = 0;
        }
        const stampParams = {
          colorHex: strokeHex,
          radiusCells: worldBiomeRadiusCells,
          opacity: effOpacity,
          softness: effSoftness,
          roughness: effRoughness,
          pattern: effPattern,
          patternScale: stNow.worldBiomePatternScale,
          edgeNoise: effEdgeNoise,
          seed: effSeed,
        };
        if (startIdx === 0) {
          stampWorldBiomeLiveSegment(bctx, pts[0], pts[0], toScreen, cam.cellPx, stampParams, 0);
          startIdx = 1;
        }
        for (let i = startIdx; i < pts.length; i++) {
          stampWorldBiomeLiveSegment(bctx, pts[i - 1], pts[i], toScreen, cam.cellPx, stampParams, i);
        }
        dragRef.current.worldBiomeLastPreviewIdx = pts.length;

        // Clip live stroke strictly to cached landmass alpha mask so land brushes NEVER spill into sea!
        cctx.setTransform(1, 0, 0, 1, 0, 0);
        cctx.globalCompositeOperation = "source-over";
        cctx.clearRect(0, 0, bufW, bufH);
        cctx.drawImage(rawBuf, 0, 0);

        const activeMask = getActiveWorldLandMask(doc.id);
        if (activeMask && stNow.worldBiomeTarget !== "both" && stNow.worldBiomeTarget !== "atmosphere") {
          const m0 = toScreen({ x: activeMask.x0, y: activeMask.y0 });
          const m1 = toScreen({ x: activeMask.x1, y: activeMask.y1 });
          const mw = m1.x - m0.x;
          const mh = m1.y - m0.y;
          if (mw > 1 && mh > 1) {
            cctx.globalCompositeOperation =
              stNow.worldBiomeTarget === "ocean" ? "destination-out" : "destination-in";
            cctx.drawImage(activeMask.landMaskCanvas, m0.x, m0.y, mw, mh);
            cctx.globalCompositeOperation = "source-over";
          }
        }

        // Composite clipped live paint buffer onto viewport using the real Blend Mode!
        ctx.save();
        ctx.beginPath();
        ctx.rect(cam.x, cam.y, mapW, mapH);
        ctx.clip();
        if (effBlend === "multiply") {
          ctx.globalAlpha = 0.94;
          ctx.globalCompositeOperation = "multiply";
          ctx.drawImage(clipBuf, 0, 0);
        } else if (effBlend === "soft_light") {
          ctx.globalAlpha = 0.88;
          ctx.globalCompositeOperation = "soft-light";
          ctx.drawImage(clipBuf, 0, 0);
          ctx.globalAlpha = 0.16;
          ctx.globalCompositeOperation = "source-over";
          ctx.drawImage(clipBuf, 0, 0);
        } else if (effBlend === "opaque") {
          ctx.globalAlpha = 0.98;
          ctx.globalCompositeOperation = "source-over";
          ctx.drawImage(clipBuf, 0, 0);
        } else if (effBlend === "color_tint") {
          ctx.globalAlpha = 0.82;
          ctx.globalCompositeOperation = "color";
          ctx.drawImage(clipBuf, 0, 0);
          ctx.globalAlpha = 0.24;
          ctx.globalCompositeOperation = "soft-light";
          ctx.drawImage(clipBuf, 0, 0);
        } else if (effBlend === "darken") {
          ctx.globalAlpha = 0.74;
          ctx.globalCompositeOperation = "darken";
          ctx.drawImage(clipBuf, 0, 0);
          ctx.globalAlpha = 0.34;
          ctx.globalCompositeOperation = "multiply";
          ctx.drawImage(clipBuf, 0, 0);
        } else if (effBlend === "lighten") {
          ctx.globalAlpha = 0.62;
          ctx.globalCompositeOperation = "screen";
          ctx.drawImage(clipBuf, 0, 0);
          ctx.globalAlpha = 0.36;
          ctx.globalCompositeOperation = "soft-light";
          ctx.drawImage(clipBuf, 0, 0);
        } else {
          ctx.globalAlpha = 0.78;
          ctx.globalCompositeOperation = "source-over";
          ctx.drawImage(clipBuf, 0, 0);
          ctx.globalAlpha = 0.22;
          ctx.globalCompositeOperation = "multiply";
          ctx.drawImage(clipBuf, 0, 0);
        }
        ctx.restore();
      }

      // Live floating brush telemetry pill above active stroke tip
      const tip = toScreen(pts[pts.length - 1]);
      const targetTag =
        stNow.worldBiomeTarget === "ocean"
          ? "Ocean"
          : stNow.worldBiomeTarget === "atmosphere"
            ? "Fog / Mist"
            : stNow.worldBiomeTarget === "both"
              ? "All"
              : "Land";
      const patLabel =
        effPattern === "vellum_mottle"
          ? "Vellum Mottle"
          : effPattern === "watercolor_cloud"
            ? "Watercolor Cloud"
            : effPattern === "dry_brush"
              ? "Dry Brush"
              : effPattern === "stipple"
                ? "Stipple"
                : effPattern === "cracked_earth"
                  ? "Cracked Earth"
                  : "Wash";
      const badge = isBlend
        ? `Blending ${strokeHex} · ${Math.round(effOpacity * 100)}%`
        : `${targetTag} · ${patLabel} · ${Math.round(effOpacity * 100)}%`;
      ctx.save();
      ctx.font = "600 10.5px JetBrains Mono, monospace";
      const tw = ctx.measureText(badge).width + 24;
      const bx = tip.x - tw / 2;
      const by = Math.max(12, tip.y - rPx - 26);
      ctx.fillStyle = "rgba(15, 18, 26, 0.90)";
      ctx.strokeStyle = isBlend ? "#34D399" : "rgba(242, 197, 106, 0.85)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(bx, by, tw, 18, 5);
      ctx.fill();
      ctx.stroke();
      // Color swatch dot inside pill
      ctx.fillStyle = strokeHex;
      ctx.beginPath();
      ctx.arc(bx + 9, by + 9, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#F8FAFC";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(badge, bx + 17, by + 9);
      ctx.restore();
    }

    // Live 60 FPS Clipped Crimson Biome Eraser Ribbon preview + telemetry pill!
    if (dragRef.current.mode === "world_biome_erase" && dragRef.current.terrainPoints.length > 0) {
      const stNow = useDocumentStore.getState();
      const pts = dragRef.current.terrainPoints;
      const rPx = Math.max(6, worldBiomeRadiusCells * cam.cellPx);
      const bufW = Math.max(1, Math.round(cw));
      const bufH = Math.max(1, Math.round(ch));
      if (!liveBiomeClipRef.current) liveBiomeClipRef.current = document.createElement("canvas");
      const clipBuf = liveBiomeClipRef.current;
      if (clipBuf.width !== bufW || clipBuf.height !== bufH) {
        clipBuf.width = bufW;
        clipBuf.height = bufH;
      }
      const cctx = clipBuf.getContext("2d");
      if (cctx) {
        cctx.setTransform(1, 0, 0, 1, 0, 0);
        cctx.globalCompositeOperation = "source-over";
        cctx.clearRect(0, 0, bufW, bufH);
        cctx.lineCap = "round";
        cctx.lineJoin = "round";
        cctx.strokeStyle = "rgba(244, 63, 94, 0.28)";
        cctx.fillStyle = "rgba(244, 63, 94, 0.28)";
        if (pts.length === 1) {
          const sp = toScreen(pts[0]);
          cctx.beginPath();
          cctx.arc(sp.x, sp.y, rPx, 0, Math.PI * 2);
          cctx.fill();
        } else {
          cctx.lineWidth = rPx * 2;
          cctx.beginPath();
          const p0 = toScreen(pts[0]);
          cctx.moveTo(p0.x, p0.y);
          for (let i = 1; i < pts.length; i++) {
            const sp = toScreen(pts[i]);
            cctx.lineTo(sp.x, sp.y);
          }
          cctx.stroke();
        }
        const activeMask = getActiveWorldLandMask(doc.id);
        if (activeMask && stNow.worldBiomeTarget !== "both" && stNow.worldBiomeTarget !== "atmosphere") {
          const m0 = toScreen({ x: activeMask.x0, y: activeMask.y0 });
          const m1 = toScreen({ x: activeMask.x1, y: activeMask.y1 });
          const mw = m1.x - m0.x;
          const mh = m1.y - m0.y;
          if (mw > 1 && mh > 1) {
            cctx.globalCompositeOperation =
              stNow.worldBiomeTarget === "ocean" ? "destination-out" : "destination-in";
            cctx.drawImage(activeMask.landMaskCanvas, m0.x, m0.y, mw, mh);
            cctx.globalCompositeOperation = "source-over";
          }
        }
        ctx.save();
        ctx.beginPath();
        ctx.rect(cam.x, cam.y, mapW, mapH);
        ctx.clip();
        ctx.drawImage(clipBuf, 0, 0);
        ctx.restore();
      }
      const tip = toScreen(pts[pts.length - 1]);
      const targetTag =
        stNow.worldBiomeTarget === "ocean"
          ? "Ocean"
          : stNow.worldBiomeTarget === "atmosphere"
            ? "Fog / Mist"
            : stNow.worldBiomeTarget === "both"
              ? "All"
              : "Land";
      const badge = `Erasing ${targetTag} Paint`;
      ctx.save();
      ctx.strokeStyle = "#FB7185";
      ctx.lineWidth = 1.6;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(tip.x, tip.y, rPx, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = "600 10.5px JetBrains Mono, monospace";
      const tw = ctx.measureText(badge).width + 14;
      const bx = tip.x - tw / 2;
      const by = Math.max(12, tip.y - rPx - 26);
      ctx.fillStyle = "rgba(15, 18, 26, 0.90)";
      ctx.strokeStyle = "#FB7185";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(bx, by, tw, 18, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#FFE4E6";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(badge, tip.x, by + 9);
      ctx.restore();
    }

    // Live World Detail / Sub-Region Crop Marquee Box (while dragging OR awaiting Popover confirmation)
    const activeCropBounds =
      dragRef.current.mode === "world_crop" && dragRef.current.rectStart && dragRef.current.rectEnd
        ? {
            x0: dragRef.current.rectStart.x,
            y0: dragRef.current.rectStart.y,
            x1: dragRef.current.rectEnd.x,
            y1: dragRef.current.rectEnd.y,
            liveDragging: true,
          }
        : pendingWorldCropRectRef.current
          ? { ...pendingWorldCropRectRef.current, liveDragging: false }
          : null;
    if (activeCropBounds) {
      const a = toScreen({ x: activeCropBounds.x0, y: activeCropBounds.y0 });
      const b = toScreen({ x: activeCropBounds.x1, y: activeCropBounds.y1 });
      const rx = Math.min(a.x, b.x);
      const ry = Math.min(a.y, b.y);
      const rw = Math.abs(b.x - a.x);
      const rh = Math.abs(b.y - a.y);
      ctx.save();
      ctx.fillStyle = "rgba(56, 189, 248, 0.14)";
      ctx.strokeStyle = "#38BDF8";
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 4]);
      ctx.fillRect(rx, ry, rw, rh);
      ctx.strokeRect(rx, ry, rw, rh);
      ctx.setLineDash([]);
      if (activeCropBounds.liveDragging) {
        const tip = "Release to Choose: Region · City · Battlemap · Link · Crop";
        ctx.font = "600 11px JetBrains Mono, monospace";
        const tw = ctx.measureText(tip).width + 16;
        ctx.fillStyle = "rgba(15, 18, 26, 0.94)";
        ctx.strokeStyle = "#38BDF8";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(rx + rw / 2 - tw / 2, Math.max(12, ry - 26), tw, 20, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#BAE6FD";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(tip, rx + rw / 2, Math.max(22, ry - 16));
      }
      ctx.restore();
    }

    // Multi-Waypoint World Overland Travel Route Ruler (Wave 3)
    if (doc.mode === "world" && doc.world && worldMeasureWaypoints.length >= 1) {
      const pts =
        activeTool === "measure" && hoverGrid && dragRef.current.mode !== "measure"
          ? [...worldMeasureWaypoints, hoverGrid]
          : worldMeasureWaypoints;
      if (pts.length >= 2) {
        let totalCells = 0;
        ctx.save();
        ctx.strokeStyle = "#38BDF8";
        ctx.lineWidth = 2.6;
        ctx.setLineDash([8, 5]);
        ctx.beginPath();
        pts.forEach((p, idx) => {
          const sp = toScreen(p);
          if (idx === 0) ctx.moveTo(sp.x, sp.y);
          else {
            ctx.lineTo(sp.x, sp.y);
            totalCells += Math.hypot(p.x - pts[idx - 1].x, p.y - pts[idx - 1].y);
          }
        });
        ctx.stroke();
        ctx.setLineDash([]);
        for (let i = 0; i < worldMeasureWaypoints.length; i++) {
          const sp = toScreen(worldMeasureWaypoints[i]);
          ctx.fillStyle = "#0F172A";
          ctx.strokeStyle = "#38BDF8";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, 5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        const tipPt = toScreen(pts[pts.length - 1]);
        const label = formatOverlandTravelMeasure(totalCells, doc.world.overlays);
        ctx.font = "600 12px JetBrains Mono, monospace";
        const tw = ctx.measureText(label).width + 18;
        ctx.fillStyle = "rgba(15, 18, 26, 0.94)";
        ctx.strokeStyle = "#38BDF8";
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.roundRect(tipPt.x - tw / 2, Math.max(12, tipPt.y - 34), tw, 24, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#BAE6FD";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(label, tipPt.x, Math.max(24, tipPt.y - 22));
        ctx.restore();
      }
    }

    // Tactical Multi-Waypoint Path & Spell AoE Templates (Battlemap Measure Studio)
    if (doc.mode !== "world") {
      const scaleUnits =
        doc.canvas.targetProfile?.cellScaleValue ??
        preferences.defaultCellScaleValue ??
        5;
      const scaleLabel =
        doc.canvas.targetProfile?.cellScaleUnit ??
        preferences.defaultCellScaleUnit ??
        "ft";

      if (tacticalMeasureShape === "line" && tacticalMeasureWaypoints.length >= 1) {
        const snappedHover = hoverGrid ? snapPoint(hoverGrid, snapMode) : null;
        const pts =
          activeTool === "measure" && snappedHover && dragRef.current.mode !== "measure"
            ? [...tacticalMeasureWaypoints, snappedHover]
            : tacticalMeasureWaypoints;
        if (pts.length >= 2) {
          const metrics = computeTacticalPathMetrics(
            pts,
            tacticalDiagonalRule,
            scaleUnits,
            scaleLabel,
            tacticalMoveSpeedUnits,
          );
          ctx.save();
          ctx.strokeStyle = "#E5A93C";
          ctx.lineWidth = 2.6;
          ctx.setLineDash([8, 5]);
          ctx.beginPath();
          pts.forEach((p, idx) => {
            const sp = toScreen(p);
            if (idx === 0) ctx.moveTo(sp.x, sp.y);
            else ctx.lineTo(sp.x, sp.y);
          });
          ctx.stroke();
          ctx.setLineDash([]);
          for (let i = 0; i < tacticalMeasureWaypoints.length; i++) {
            const sp = toScreen(tacticalMeasureWaypoints[i]);
            ctx.fillStyle = "#0F172A";
            ctx.strokeStyle = "#E5A93C";
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(sp.x, sp.y, 4.8, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
          const tipPt = toScreen(pts[pts.length - 1]);
          const uText = metrics.totalUnits.toFixed(metrics.totalUnits % 1 === 0 ? 0 : 1);
          const label = `${metrics.totalCells.toFixed(1)} sq · ${uText} ${scaleLabel} · ${metrics.moveBudgetLabel} · ${metrics.physicalInches.toFixed(2)}" TV`;
          ctx.font = "600 11.5px JetBrains Mono, monospace";
          const tw = ctx.measureText(label).width + 18;
          ctx.fillStyle = "rgba(15, 18, 26, 0.94)";
          ctx.strokeStyle = "#E5A93C";
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          ctx.roundRect(tipPt.x - tw / 2, Math.max(12, tipPt.y - 34), tw, 24, 6);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = "#FDE68A";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(label, tipPt.x, Math.max(24, tipPt.y - 22));
          ctx.restore();
        }
      } else if (tacticalMeasureShape !== "line" && tacticalAoEOrigin && tacticalAoETarget) {
        const aoe = computeTacticalAoEMetrics(
          tacticalAoEOrigin,
          tacticalAoETarget,
          tacticalMeasureShape,
          scaleUnits,
          doc.canvas.widthCells,
          doc.canvas.heightCells,
        );
        ctx.save();
        // Highlight every affected grid square!
        ctx.fillStyle = "rgba(249, 115, 22, 0.24)";
        ctx.strokeStyle = "rgba(251, 191, 36, 0.55)";
        ctx.lineWidth = 1;
        for (const sq of aoe.affectedCenters) {
          const tl = toScreen({ x: sq.x - 0.5, y: sq.y - 0.5 });
          ctx.fillRect(tl.x, tl.y, cam.cellPx, cam.cellPx);
          ctx.strokeRect(tl.x, tl.y, cam.cellPx, cam.cellPx);
        }

        const so = toScreen(tacticalAoEOrigin);
        const stPt = toScreen(tacticalAoETarget);
        const rPx = Math.hypot(stPt.x - so.x, stPt.y - so.y);
        ctx.fillStyle = "rgba(239, 68, 68, 0.12)";
        ctx.strokeStyle = "#F97316";
        ctx.lineWidth = 2.4;
        ctx.setLineDash([7, 4]);
        ctx.beginPath();
        if (tacticalMeasureShape === "sphere") {
          ctx.arc(so.x, so.y, Math.max(4, rPx), 0, Math.PI * 2);
        } else if (tacticalMeasureShape === "cone") {
          const ang = Math.atan2(stPt.y - so.y, stPt.x - so.x);
          const half = Math.atan(0.5);
          ctx.moveTo(so.x, so.y);
          ctx.arc(so.x, so.y, Math.max(4, rPx), ang - half, ang + half);
          ctx.closePath();
        } else {
          const sidePx = Math.max(4, rPx);
          const ang = Math.atan2(stPt.y - so.y, stPt.x - so.x);
          const ux = Math.cos(ang);
          const uy = Math.sin(ang);
          const px = -uy;
          const py = ux;
          const p0 = { x: so.x - px * sidePx * 0.5, y: so.y - py * sidePx * 0.5 };
          const p1 = { x: so.x + px * sidePx * 0.5, y: so.y + py * sidePx * 0.5 };
          const p2 = { x: p1.x + ux * sidePx, y: p1.y + uy * sidePx };
          const p3 = { x: p0.x + ux * sidePx, y: p0.y + uy * sidePx };
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.lineTo(p3.x, p3.y);
          ctx.closePath();
        }
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);

        // Origin & drag endpoint pins
        ctx.fillStyle = "#FDE68A";
        ctx.beginPath();
        ctx.arc(so.x, so.y, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#F97316";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(so.x, so.y);
        ctx.lineTo(stPt.x, stPt.y);
        ctx.stroke();

        // Live AoE Readout Pill
        const uText = aoe.radiusOrSizeUnits.toFixed(aoe.radiusOrSizeUnits % 1 === 0 ? 0 : 1);
        const shapeLabel =
          tacticalMeasureShape === "sphere"
            ? "Sphere"
            : tacticalMeasureShape === "cone"
              ? "Cone"
              : "Cube";
        const label = `${uText} ${scaleLabel} ${shapeLabel} · ${aoe.affectedSquares} sq affected`;
        ctx.font = "600 11.5px JetBrains Mono, monospace";
        const tw = ctx.measureText(label).width + 18;
        ctx.fillStyle = "rgba(15, 18, 26, 0.94)";
        ctx.strokeStyle = "#F97316";
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.roundRect(stPt.x - tw / 2, Math.max(12, stPt.y - 34), tw, 24, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#FED7AA";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(label, stPt.x, Math.max(24, stPt.y - 22));
        ctx.restore();
      }
    }

    // Live Tactical Measurement Ruler (Squares, Imperial/Metric Scale, & TV/Print Physical Inches)
    if (
      measurePts &&
      !(doc.mode === "world" && worldMeasureWaypoints.length >= 2) &&
      !(doc.mode !== "world" && (tacticalMeasureShape !== "line" || tacticalMeasureWaypoints.length >= 2))
    ) {
      const sa = toScreen(measurePts.a);
      const sb = toScreen(measurePts.b);
      const distCells = Math.hypot(
        measurePts.b.x - measurePts.a.x,
        measurePts.b.y - measurePts.a.y,
      );
      ctx.save();
      ctx.strokeStyle = "#E5A93C";
      ctx.lineWidth = 2.5;
      ctx.setLineDash([7, 4]);
      ctx.beginPath();
      ctx.moveTo(sa.x, sa.y);
      ctx.lineTo(sb.x, sb.y);
      ctx.stroke();
      ctx.setLineDash([]);
      for (const pt of [sa, sb]) {
        ctx.fillStyle = "#E5A93C";
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
      const midX = (sa.x + sb.x) / 2;
      const midY = (sa.y + sb.y) / 2 - 16;
      const label =
        doc.mode === "world" && doc.world
          ? formatOverlandTravelMeasure(distCells, doc.world.overlays)
          : formatBattlemapRulerLabel(distCells, doc, preferences);
      ctx.font = "600 12px JetBrains Mono, monospace";
      const tw = ctx.measureText(label).width + 16;
      ctx.fillStyle = "rgba(18, 20, 26, 0.94)";
      ctx.strokeStyle = "#E5A93C";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(midX - tw / 2, midY - 12, tw, 24, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#EDF1F8";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, midX, midY);
      ctx.restore();
    }

    // Direct On-Canvas Perimeter Edge Resize Handles (when Canvas Edge Resize Mode is active!)
    if (canvasEdgeResizeMode) {
      const pTL = toScreen({ x: 0, y: 0 });
      const pBR = toScreen({ x: doc.canvas.widthCells, y: doc.canvas.heightCells });
      const bw = pBR.x - pTL.x;
      const bh = pBR.y - pTL.y;

      ctx.save();
      // Active gold border frame around current map bounds
      ctx.strokeStyle = "rgba(229, 169, 60, 0.9)";
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 5]);
      ctx.strokeRect(pTL.x, pTL.y, bw, bh);
      ctx.setLineDash([]);

      // Live expansion / crop preview rectangle while dragging an edge handle
      const dragNow = dragRef.current;
      if (
        dragNow.mode === "canvas_edge_resize" &&
        dragNow.canvasResizeEdge &&
        dragNow.canvasResizeDelta !== undefined
      ) {
        const rawDelta = dragNow.canvasResizeDelta;
        const rawDeltas = {
          top: dragNow.canvasResizeEdge === "top" ? rawDelta : 0,
          right: dragNow.canvasResizeEdge === "right" ? rawDelta : 0,
          bottom: dragNow.canvasResizeEdge === "bottom" ? rawDelta : 0,
          left: dragNow.canvasResizeEdge === "left" ? rawDelta : 0,
        };
        const clamped = clampResizeDeltas(
          doc.canvas.widthCells,
          doc.canvas.heightCells,
          rawDeltas,
          doc.mode,
        );
        const effDelta = clamped[dragNow.canvasResizeEdge];
        const nx0 = toScreen({ x: -clamped.left, y: -clamped.top });
        const nx1 = toScreen({
          x: doc.canvas.widthCells + clamped.right,
          y: doc.canvas.heightCells + clamped.bottom,
        });
        const isExpanding = effDelta > 0;
        const accent = isExpanding ? "#34D399" : effDelta < 0 ? "#F87171" : "#E5A93C";

        // Highlight strictly the added or cropped strip
        ctx.fillStyle = isExpanding
          ? "rgba(16, 185, 129, 0.18)"
          : effDelta < 0
            ? "rgba(239, 68, 68, 0.24)"
            : "rgba(229, 169, 60, 0.08)";
        if (dragNow.canvasResizeEdge === "top") {
          const yA = Math.min(pTL.y, nx0.y);
          const yB = Math.max(pTL.y, nx0.y);
          ctx.fillRect(pTL.x, yA, bw, yB - yA);
        } else if (dragNow.canvasResizeEdge === "bottom") {
          const yA = Math.min(pBR.y, nx1.y);
          const yB = Math.max(pBR.y, nx1.y);
          ctx.fillRect(pTL.x, yA, bw, yB - yA);
        } else if (dragNow.canvasResizeEdge === "left") {
          const xA = Math.min(pTL.x, nx0.x);
          const xB = Math.max(pTL.x, nx0.x);
          ctx.fillRect(xA, pTL.y, xB - xA, bh);
        } else if (dragNow.canvasResizeEdge === "right") {
          const xA = Math.min(pBR.x, nx1.x);
          const xB = Math.max(pBR.x, nx1.x);
          ctx.fillRect(xA, pTL.y, xB - xA, bh);
        }

        ctx.strokeStyle = accent;
        ctx.lineWidth = 2.4;
        ctx.strokeRect(nx0.x, nx0.y, nx1.x - nx0.x, nx1.y - nx0.y);

        // Live floating dimension badge near the dragged edge
        const edgeName =
          dragNow.canvasResizeEdge === "top"
            ? "North"
            : dragNow.canvasResizeEdge === "bottom"
              ? "South"
              : dragNow.canvasResizeEdge === "left"
                ? "West"
                : "East";
        const signStr = effDelta > 0 ? `+${effDelta}` : `${effDelta}`;
        const pillText = `${signStr} sq ${edgeName} → ${clamped.newWidth} × ${clamped.newHeight}`;
        const bx =
          dragNow.canvasResizeEdge === "left"
            ? nx0.x
            : dragNow.canvasResizeEdge === "right"
              ? nx1.x
              : (pTL.x + pBR.x) * 0.5;
        const by =
          dragNow.canvasResizeEdge === "top"
            ? nx0.y - 24
            : dragNow.canvasResizeEdge === "bottom"
              ? nx1.y + 24
              : (pTL.y + pBR.y) * 0.5;
        ctx.font = "700 12px JetBrains Mono, monospace";
        const ptw = ctx.measureText(pillText).width + 18;
        ctx.fillStyle = "rgba(15, 18, 26, 0.96)";
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(bx - ptw / 2, by - 13, ptw, 26, 7);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#F8FAFC";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(pillText, bx, by);
      }

      // Draw 4 draggable perimeter pill handles (North, South, West, East)
      const handles: Array<{
        edge: "top" | "bottom" | "left" | "right";
        cx: number;
        cy: number;
        w: number;
        h: number;
        glyph: string;
      }> = [
        { edge: "top", cx: (pTL.x + pBR.x) * 0.5, cy: pTL.y, w: 54, h: 18, glyph: "↕ N" },
        { edge: "bottom", cx: (pTL.x + pBR.x) * 0.5, cy: pBR.y, w: 54, h: 18, glyph: "↕ S" },
        { edge: "left", cx: pTL.x, cy: (pTL.y + pBR.y) * 0.5, w: 22, h: 48, glyph: "↔" },
        { edge: "right", cx: pBR.x, cy: (pTL.y + pBR.y) * 0.5, w: 22, h: 48, glyph: "↔" },
      ];
      ctx.font = "700 10.5px JetBrains Mono, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (const h of handles) {
        const isActiveEdge =
          dragNow.mode === "canvas_edge_resize" && dragNow.canvasResizeEdge === h.edge;
        ctx.fillStyle = isActiveEdge ? "#E5A93C" : "rgba(18, 22, 34, 0.96)";
        ctx.strokeStyle = "#F5C451";
        ctx.lineWidth = isActiveEdge ? 2.2 : 1.6;
        ctx.beginPath();
        ctx.roundRect(h.cx - h.w / 2, h.cy - h.h / 2, h.w, h.h, 9);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = isActiveEdge ? "#0E1118" : "#FDE68A";
        ctx.fillText(h.glyph, h.cx, h.cy + 0.5);
      }
      ctx.restore();
    }
  };

  useEffect(() => {
    paintCanvasFrameRef.current();
  }, [
    textureVersion,
    doc,
    preferences,
    canvasEdgeResizeMode,
    dmViewMode,
    showVttOverlay,
    showScatterOutlines,
    showOnionSkin,
    ghostOptions,
    isolateActiveFloor,
    selection,
    selectedWallSegmentIndex,
    activeMorphObjectId,
    draftPoints,
    draftSegmentCurves,
    pendingFreeArcEnd,
    hoverGrid,
    activeTool,
    terrainMode,
    terrainTextureScale,
    terrainPolygonCurved,
    terrainReplaceScope,
    terrainEraseShape,
    replacePreview,
    caveDrawMode,
    caveBrushRadiusCells,
    waterDrawMode,
    waterBrushRadiusCells,
    waterRiverWidthCells,
    waterCurved,
    caveEntranceWidthCells,
    caveEntranceFadeCells,
    altDown,
    shiftDown,
    ctrlDown,
    floodPreview,
    scatterDrawMode,
    scatterPresetName,
    snapMode,
    resolvedStampAssetId,
    assetLookup,
    measurePts,
    worldMeasureWaypoints,
    tacticalMeasureShape,
    tacticalDiagonalRule,
    tacticalMoveSpeedUnits,
    tacticalMeasureWaypoints,
    tacticalAoEOrigin,
    tacticalAoETarget,
    multiSelectedObjects,
    multiSelectedWorldEntities,
    stampEraseMode,
    stampBlendMode,
    stampFlipX,
    stampFlipY,
    terrainEyedropper,
    templateFlipX,
    templateFlipY,
    worldBiomePattern,
    worldBiomeBlendMode,
    worldBiomeEraseMode,
    worldBiomeEyedropper,
    worldBiomeBlendSmudge,
    wallDrawMode,
    wallPolygonShape,
    wallBoxRotationDeg,
    wallSnapToWalls,
    wallSplitSubMode,
    wallBreachWidthCells,
    wallCorridorWidthCells,
    wallCorridorCapEnds,
    wallThicknessCells,
    wallAutoFillClosed,
    wallCurved,
    activeFloorWalls,
    resolveWallPoint,
    pathCurved,
    roofDrawMode,
    roofStyle,
    activeRoofAssetId,
    roofWidthCells,
    roofCurved,
    roofFlipSlope,
    roofOverhangCells,
    roofRotateBoxRidge,
    roofSunAngleDeg,
    roofSlopeShade,
    roofRidgeCapStyle,
    roofRidgeCapWidthCells,
    roofEaveTrim,
    roofDropShadow,
    roofShadowDistanceCells,
    roofTextureScale,
    roofWeathering,
    roofOpacity,
    roofConeFacets,
    roofRidgeOffset,
    roofHipInsetRatio,
    roofMansardCrownRatio,
    autoRoomRoofPreview,
    buildDraftRoof,
    stampScale,
    stampRotationRad,
    objectTemplates,
    activeTemplateId,
    templateRotationRad,
    templateScale,
    brushRadiusCells,
    activePortalWidthCells,
    activePortalClosed,
    activePortalSwingInvert,
    activePortalHingeFlip,
    activeLightRadiusCells,
    hoveredLightId,
    hoveredDmNote,
    hoveredWorldLabel,
    hoveredLabelHandle,
    worldLabelStampOnly,
    dmPinDisplayStyle,
    dmNoteDefaultBadge,
    dmNoteDefaultColorHex,
    hoveredLightHandle,
    hoveredEntranceHandle,
    activeRecolor,
    toolRecolors,
    eyedropperTarget,
    worldLandMode,
    worldLandRadiusCells,
    worldLandStrength,
    uiScrubbing,
    worldBiomeColorHex,
    worldBiomeRadiusCells,
    worldRiverCurved,
    worldTrailCurved,
    worldLabelText,
    worldLabelFontSize,
    worldLabelCurveBend,
    worldLabelBoxStyle,
    activeReferenceOverlay,
    refSurfaceVersion,
    fontLibVersion,
    inlineLabelEdit,
    referencePeekHeld,
    referenceAlignState,
    hoveredRefHandle,
    hoveredCurtain,
  ]);

  const screenToGrid = (clientX: number, clientY: number): Point2D => {
    const rect = canvasRef.current!.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    return {
      x: (sx - camRef.current.x) / camRef.current.cellPx,
      y: (sy - camRef.current.y) / camRef.current.cellPx,
    };
  };

  /**
   * Hit-tests World Labels in the active Realm top-to-bottom ignoring `worldSelectFilter`.
   * Reports whether the click hit a visible unlocked label OR was blocked by a locked Map Labels layer.
   */
  const hitTestWorldLabelForTool = (
    pt: Point2D,
  ):
    | { status: "hit"; layerId: string; id: string; item: WorldLabel }
    | { status: "locked"; layerId: string; layerName: string }
    | null => {
    if (doc.mode !== "world" || !doc.world || doc.world.labelsVisible === false) return null;
    const realmLabelLayers = doc.layers.filter(
      (l) => l.levelId === doc.activeLevelId && l.kind === "world_labels",
    );
    if (realmLabelLayers.length > 0) {
      let lockedHit: { status: "locked"; layerId: string; layerName: string } | null = null;
      for (let li = realmLabelLayers.length - 1; li >= 0; li--) {
        const lblLayer = realmLabelLayers[li];
        if (!lblLayer.visible) continue;
        if (lblLayer.dmOnly && !dmViewMode) continue;
        const layerLabels = doc.world.labels.filter((l) => {
          if (l.dmOnly && !dmViewMode) return false;
          return resolveWorldLabelLayerId(doc, l, doc.activeLevelId) === lblLayer.id;
        });
        const hitLbl = hitTestWorldLabel(pt, layerLabels, camRef.current.cellPx);
        if (hitLbl) {
          if (lblLayer.locked) {
            if (!lockedHit) {
              lockedHit = { status: "locked", layerId: lblLayer.id, layerName: lblLayer.name };
            }
            continue;
          }
          return { status: "hit", layerId: lblLayer.id, id: hitLbl.id, item: hitLbl };
        }
      }
      return lockedHit;
    }
    const visibleLabels = dmViewMode
      ? doc.world.labels
      : doc.world.labels.filter((l) => !l.dmOnly);
    const hitLbl = hitTestWorldLabel(pt, visibleLabels, camRef.current.cellPx);
    if (hitLbl) {
      return { status: "hit", layerId: "__world__", id: hitLbl.id, item: hitLbl };
    }
    return null;
  };

  const hasWritableWorldCartographyLayer = (kind: WorldCartographyLayerKind): boolean => {
    if (doc.mode !== "world" || !doc.world) return false;
    if (kind === "world_labels" && doc.world.labelsVisible === false) return false;
    if (kind === "world_fog" && doc.world.atmosphereVisible === false) return false;
    if (kind === "world_trails" && doc.world.trailsVisible === false) return false;
    if (kind === "world_rivers" && doc.world.riversVisible === false) return false;
    if (kind === "world_regions" && doc.world.politicalOverlayVisible === false) return false;
    if (kind === "world_biomes" && doc.world.groundBiomesVisible === false) return false;
    const realmLayers = doc.layers.filter(
      (l) => l.levelId === doc.activeLevelId && l.kind === kind,
    );
    if (realmLayers.length === 0) return true;
    return realmLayers.some(
      (l) => l.visible && !l.locked && (!l.dmOnly || dmViewMode),
    );
  };

  const hasWritableWorldLabelsLayer = (): boolean =>
    hasWritableWorldCartographyLayer("world_labels");

  const notifyLockedWorldLabelsLayer = (layerName: string) => {
    const now = Date.now();
    if (now - lastLockedLabelToastAtRef.current < 1600) return;
    lastLockedLabelToastAtRef.current = now;
    useDocumentStore
      .getState()
      .pushToast(
        `"${layerName}" layer is locked — unlock it in Layers to select or edit labels`,
        "info",
      );
  };

  const hitSelectedWorldLabelHandle = (
    clientX: number,
    clientY: number,
  ):
    | { kind: "rotate"; label: WorldLabel; anchorX: number; anchorY: number }
    | { kind: "edit"; label: WorldLabel }
    | null => {
    if (
      doc.mode !== "world" ||
      !doc.world ||
      doc.world.labelsVisible === false ||
      selection?.kind !== "world_label" ||
      inlineLabelEdit ||
      (activeTool !== "select" && activeTool !== "world_label")
    ) {
      return null;
    }
    const selLbl = doc.world.labels.find((l) => l.id === selection.id);
    if (!selLbl) return null;
    const ownerId = resolveWorldLabelLayerId(doc, selLbl, doc.activeLevelId);
    const ownerLyr = ownerId ? doc.layers.find((l) => l.id === ownerId) : null;
    if (ownerLyr && (!ownerLyr.visible || ownerLyr.locked)) return null;
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const gz = getWorldLabelGizmoScreen(selLbl, camRef.current);
    if (Math.hypot(sx - gz.rotateX, sy - gz.rotateY) <= 13) {
      return { kind: "rotate", label: selLbl, anchorX: gz.anchorX, anchorY: gz.anchorY };
    }
    const ep = gz.editPill;
    const clampedX = Math.max(ep.w / 2 + 8, Math.min(rect.width - ep.w / 2 - 8, ep.cx));
    const clampedY = Math.max(ep.h / 2 + 8, Math.min(rect.height - ep.h / 2 - 8, ep.cy));
    if (
      Math.abs(sx - clampedX) <= ep.w * 0.5 + 4 &&
      Math.abs(sy - clampedY) <= ep.h * 0.5 + 4
    ) {
      return { kind: "edit", label: selLbl };
    }
    return null;
  };

  const sampleWorldLabelStyleToTool = (lbl: WorldLabel) => {
    const stNow = useDocumentStore.getState();
    stNow.setBrushParams({
      worldLabelCategory: lbl.category,
      worldLabelFontFamily: lbl.fontFamily ?? "",
      worldLabelFontSize: lbl.fontSizePx,
      worldLabelColorHex: lbl.colorHex,
      worldLabelOutlineColorHex: lbl.outlineColorHex,
      worldLabelOutlineWidth: lbl.outlineWidth,
      worldLabelHaloBlur: lbl.haloBlur ?? 0,
      worldLabelLetterSpacing: lbl.letterSpacing,
      worldLabelLineHeight: lbl.lineHeight ?? 1.15,
      worldLabelBold: lbl.bold,
      worldLabelItalic: lbl.italic,
      worldLabelUppercase: lbl.uppercase,
      worldLabelRotationDeg: lbl.rotationDeg,
      worldLabelCurveBend: lbl.curveBend,
      worldLabelBoxStyle: lbl.boxStyle,
      worldLabelOpacity: lbl.opacity ?? 1,
      worldLabelShadowEnabled: Boolean(lbl.shadowColorHex),
      worldLabelShadowColorHex: lbl.shadowColorHex ?? "rgba(0,0,0,0.45)",
      worldLabelDmOnly: Boolean(lbl.dmOnly),
    });
    stNow.pushToast(`Sampled "${lbl.text}" style into Labels tool`, "success");
  };

  const hitTestGrid = (
    pt: Point2D,
    prioritizeObjects = false,
    ignoreSelectFilter = false,
  ) => {
    const curFilterState = useDocumentStore.getState();
    const worldFilter =
      !ignoreSelectFilter && doc.mode === "world" ? curFilterState.worldSelectFilter : "all";
    const bmFilter =
      !ignoreSelectFilter && doc.mode !== "world" ? curFilterState.battlemapSelectFilter : "all";
    // World Atlas entities (pins & labels sit above symbols, rivers/trails/regions sit below symbols)
    if (doc.mode === "world" && doc.world) {
      if (dmViewMode && (worldFilter === "all" || worldFilter === "world_pin")) {
        for (let pi = doc.world.subMapPins.length - 1; pi >= 0; pi--) {
          const pin = doc.world.subMapPins[pi];
          if (Math.hypot(pt.x - pin.x, pt.y - pin.y) <= 1.05) {
            return { kind: "world_pin" as const, layerId: "__world__", id: pin.id, item: pin };
          }
        }
      }
      if (
        (worldFilter === "all" || worldFilter === "world_label") &&
        doc.world.labelsVisible !== false
      ) {
        const realmLabelLayers = doc.layers.filter(
          (l) => l.levelId === doc.activeLevelId && l.kind === "world_labels",
        );
        if (realmLabelLayers.length > 0) {
          // Walk top-to-bottom so topmost visible unlocked Labels layer wins hit-testing (locked layers pass straight through!)
          for (let li = realmLabelLayers.length - 1; li >= 0; li--) {
            const lblLayer = realmLabelLayers[li];
            if (!lblLayer.visible || lblLayer.locked) continue;
            if (lblLayer.dmOnly && !dmViewMode) continue;
            const layerLabels = doc.world.labels.filter((l) => {
              if (l.dmOnly && !dmViewMode) return false;
              return resolveWorldLabelLayerId(doc, l, doc.activeLevelId) === lblLayer.id;
            });
            const hitLbl = hitTestWorldLabel(pt, layerLabels, camRef.current.cellPx);
            if (hitLbl) {
              return { kind: "world_label" as const, layerId: lblLayer.id, id: hitLbl.id, item: hitLbl };
            }
          }
        } else {
          const visibleLabels = dmViewMode
            ? doc.world.labels
            : doc.world.labels.filter((l) => !l.dmOnly);
          const hitLbl = hitTestWorldLabel(pt, visibleLabels, camRef.current.cellPx);
          if (hitLbl) {
            return { kind: "world_label" as const, layerId: "__world__", id: hitLbl.id, item: hitLbl };
          }
        }
      }
      if (worldFilter === "all" || worldFilter === "world_label") {
        const ovRes = hitTestWorldOverlayForCanvas(pt);
        if (ovRes?.status === "hit") {
          return {
            kind: "world_overlay" as const,
            layerId: ovRes.layerId,
            id: ovRes.id,
            item: ovRes.item,
          };
        }
      }
    }

    // Check top-to-bottom across visible unlocked layers.
    // Protect lower-elevation floors from accidental clicks when editing upper floors / roofs,
    // and strictly isolate World Atlas hit-testing to the active Realm.
    const restrictToActiveFloor = doc.mode === "world" || isolateActiveFloor || lockLowerFloors;
    const levelElevRank = new Map<string, number>();
    for (const lv of doc.levels) {
      const k =
        lv.kind === "sky" ? 4000 : lv.kind === "roof" ? 3000 : lv.kind === "upper" ? 2000 : lv.kind === "ground" ? 1000 : 0;
      levelElevRank.set(lv.id, k + lv.elevationFt);
    }
    const candidateLayers = doc.layers
      .map((layer, origIdx) => ({ layer, origIdx }))
      .filter(({ layer }) => {
        if (!layer.visible || layer.locked) return false;
        if (layer.dmOnly && !dmViewMode) return false;
        if (restrictToActiveFloor && layer.levelId !== doc.activeLevelId) return false;
        return true;
      })
      .sort((a, b) => {
        const aActive = a.layer.levelId === doc.activeLevelId ? 1 : 0;
        const bActive = b.layer.levelId === doc.activeLevelId ? 1 : 0;
        if (aActive !== bActive) return bActive - aActive;
        const aElev = levelElevRank.get(a.layer.levelId) ?? 0;
        const bElev = levelElevRank.get(b.layer.levelId) ?? 0;
        if (aElev !== bElev) return bElev - aElev;
        return b.origIdx - a.origIdx;
      });

    const lightBadgesVisible = areLightBadgesVisible();
    // When prioritizeObjects is true (right-click or Select outside Light tool):
    //   1. "objects": explicit props win first over everything underneath
    //   2. "entities": interactive point/line/architectural items (DM notes, cave entrances, visible/filtered lights, portals, roofs, walls, paths)
    //   3. "hidden_lights": invisible light cores (badges hidden & Filter="all") so clicking a path/wall/door isn't hijacked by an unseen light
    //   4. "regions": giant container polygons (scatterZones & waterRegions) checked LAST so paths, walls, doors & props inside a Scatter Zone stay directly clickable!
    const passes = prioritizeObjects
      ? (["objects", "entities", "hidden_lights", "regions"] as const)
      : (["entities", "regions"] as const);
    const lightPass =
      !prioritizeObjects || lightBadgesVisible || bmFilter === "light"
        ? "entities"
        : "hidden_lights";
    for (const pass of passes) {
      for (const { layer } of candidateLayers) {

        if (
          pass === "entities" &&
          layer.dmNotes &&
          (bmFilter === "all" || bmFilter === "dm_note")
        ) {
          for (const n of layer.dmNotes) {
            if (Math.hypot(pt.x - n.x, pt.y - n.y) < 1.1) {
              return { kind: "dm_note" as const, layerId: layer.id, id: n.id, item: n };
            }
          }
        }
        if (
          pass === "entities" &&
          layer.kind === "caves" &&
          layer.caveSystem?.entrances?.length &&
          (bmFilter === "all" || bmFilter === "wall")
        ) {
          for (const ent of layer.caveSystem.entrances) {
            if (Math.hypot(pt.x - ent.x, pt.y - ent.y) < Math.max(1.0, ent.widthCells * 0.55)) {
              return { kind: "cave_entrance" as const, layerId: layer.id, id: ent.id, item: ent };
            }
          }
        }
        if (
          (prioritizeObjects ? pass === "objects" : pass === "entities") &&
          layer.objects &&
          (worldFilter === "all" || worldFilter === "object") &&
          (bmFilter === "all" || bmFilter === "object")
        ) {
          const sorted = [...layer.objects].sort((a, b) => (b.zOrder ?? 0) - (a.zOrder ?? 0));
          const minObjHit = Math.max(0.1, 8 / Math.max(12, camRef.current.cellPx));
          for (const o of sorted) {
            if (hitTestMorphedObjectPoint(o, pt, minObjHit)) {
              return { kind: "object" as const, layerId: layer.id, id: o.id, item: o };
            }
          }
        }
        if (
          pass === lightPass &&
          layer.lights &&
          (bmFilter === "all" || bmFilter === "light")
        ) {
          for (const l of layer.lights) {
            if (Math.hypot(pt.x - l.x, pt.y - l.y) < 0.75) {
              return { kind: "light" as const, layerId: layer.id, id: l.id, item: l };
            }
          }
        }
        if (
          pass === "entities" &&
          layer.portals &&
          (bmFilter === "all" || bmFilter === "portal")
        ) {
          for (const p of layer.portals) {
            if (Math.hypot(pt.x - p.x, pt.y - p.y) < Math.max(0.7, p.widthCells * 0.55)) {
              return { kind: "portal" as const, layerId: layer.id, id: p.id, item: p };
            }
          }
        }
        if (
          pass === "entities" &&
          layer.roofs &&
          (bmFilter === "all" || bmFilter === "roof")
        ) {
          for (let ri = layer.roofs.length - 1; ri >= 0; ri--) {
            const rf = layer.roofs[ri];
            if (pointInRoof(pt, rf)) {
              return { kind: "roof" as const, layerId: layer.id, id: rf.id, item: rf };
            }
          }
        }
        if (
          pass === "entities" &&
          layer.walls &&
          (bmFilter === "all" || bmFilter === "wall")
        ) {
          for (const w of layer.walls) {
            const hit = distanceToWall(pt, w);
            if (hit.dist <= Math.max(0.42, w.thicknessCells * 1.15)) {
              return { kind: "wall" as const, layerId: layer.id, id: w.id, item: w };
            }
          }
        }
        if (
          pass === "entities" &&
          layer.paths &&
          (bmFilter === "all" || bmFilter === "path")
        ) {
          for (const p of layer.paths) {
            const hit = distanceToWall(pt, {
              points: p.points,
              closed: false,
              curved: p.curved !== false,
              segmentCurves: p.segmentCurves,
            });
            if (hit.dist <= Math.max(0.45, p.widthCells * 0.58)) {
              return { kind: "path" as const, layerId: layer.id, id: p.id, item: p };
            }
          }
        }
        if (
          pass === "regions" &&
          layer.scatterZones &&
          (bmFilter === "all" || bmFilter === "scatter")
        ) {
          for (const z of layer.scatterZones) {
            if (pointInPolygon(pt, z.polygon)) {
              return { kind: "scatter" as const, layerId: layer.id, id: z.id, item: z };
            }
          }
        }
        if (
          pass === "entities" &&
          doc.mode === "world" &&
          doc.world &&
          layer.kind === "world_trails" &&
          (worldFilter === "all" || worldFilter === "world_trail") &&
          doc.world.trailsVisible !== false
        ) {
          const layerTrails = doc.world.trails.filter(
            (t) => resolveWorldEntityLayerId(doc, "world_trails", t, doc.activeLevelId) === layer.id,
          );
          const hitTrl = hitTestWorldTrail(pt, layerTrails);
          if (hitTrl) {
            return { kind: "world_trail" as const, layerId: layer.id, id: hitTrl.id, item: hitTrl };
          }
        }
        if (
          pass === "entities" &&
          doc.mode === "world" &&
          doc.world &&
          layer.kind === "world_rivers" &&
          (worldFilter === "all" || worldFilter === "world_river") &&
          doc.world.riversVisible !== false
        ) {
          const layerRivers = doc.world.rivers.filter(
            (r) => resolveWorldEntityLayerId(doc, "world_rivers", r, doc.activeLevelId) === layer.id,
          );
          const hitRiv = hitTestWorldRiver(pt, layerRivers);
          if (hitRiv) {
            return { kind: "world_river" as const, layerId: layer.id, id: hitRiv.id, item: hitRiv };
          }
        }
        if (
          pass === "regions" &&
          doc.mode === "world" &&
          doc.world &&
          layer.kind === "world_regions" &&
          (worldFilter === "all" || worldFilter === "world_region") &&
          doc.world.politicalOverlayVisible !== false
        ) {
          const layerRegs = doc.world.regions.filter(
            (rg) => resolveWorldEntityLayerId(doc, "world_regions", rg, doc.activeLevelId) === layer.id,
          );
          const hitReg = hitTestWorldRegion(pt, layerRegs);
          if (hitReg) {
            return { kind: "world_region" as const, layerId: layer.id, id: hitReg.id, item: hitReg };
          }
        }
        if (
          pass === "regions" &&
          layer.waterRegions &&
          (bmFilter === "all" || bmFilter === "water")
        ) {
          for (let wi = layer.waterRegions.length - 1; wi >= 0; wi--) {
            const wr = layer.waterRegions[wi];
            if (pointInWaterRegion(pt, wr)) {
              return { kind: "water" as const, layerId: layer.id, id: wr.id, item: wr };
            }
          }
        }
      }
    }
    if (doc.mode === "world" && doc.world) {
      // Legacy fallback only for unmigrated/synthetic World documents that have no layer rows of a given kind
      const hasRiverLayers = doc.layers.some(
        (l) => l.levelId === doc.activeLevelId && l.kind === "world_rivers",
      );
      if (
        !hasRiverLayers &&
        (worldFilter === "all" || worldFilter === "world_river") &&
        doc.world.riversVisible !== false
      ) {
        const hitRiv = hitTestWorldRiver(pt, doc.world.rivers);
        if (hitRiv) {
          return { kind: "world_river" as const, layerId: "__world__", id: hitRiv.id, item: hitRiv };
        }
      }
      const hasTrailLayers = doc.layers.some(
        (l) => l.levelId === doc.activeLevelId && l.kind === "world_trails",
      );
      if (
        !hasTrailLayers &&
        (worldFilter === "all" || worldFilter === "world_trail") &&
        doc.world.trailsVisible !== false
      ) {
        const hitTrl = hitTestWorldTrail(pt, doc.world.trails);
        if (hitTrl) {
          return { kind: "world_trail" as const, layerId: "__world__", id: hitTrl.id, item: hitTrl };
        }
      }
      const hasRegionLayers = doc.layers.some(
        (l) => l.levelId === doc.activeLevelId && l.kind === "world_regions",
      );
      if (
        !hasRegionLayers &&
        (worldFilter === "all" || worldFilter === "world_region") &&
        doc.world.politicalOverlayVisible !== false
      ) {
        const hitReg = hitTestWorldRegion(pt, doc.world.regions);
        if (hitReg) {
          return { kind: "world_region" as const, layerId: "__world__", id: hitReg.id, item: hitReg };
        }
      }
    }
    return null;
  };

  const commitDraft = (closedLoop: boolean, extraCurves?: Array<number | null>) => {
    const st = useDocumentStore.getState();
    const pts = [...draftPoints];
    const segCurves = extraCurves ? [...extraCurves] : [...draftSegmentCurvesRef.current];
    setDraftPoints([]);
    setDraftSegmentCurves([]);
    setPendingFreeArcEnd(null);
    if (pts.length < 2) return;

    if (activeTool === "world_land" && st.worldLandTraceMode === "livewire" && pts.length >= 3) {
      const segs = [...magicCoastSegsRef.current];
      magicCoastSegsRef.current = [];
      magicHoverPreviewRef.current = null;
      const plate = getReferencePixelPlate();
      const polyCells: Point2D[] = [];
      for (const seg of segs) {
        if (polyCells.length === 0) polyCells.push(...seg);
        else polyCells.push(...seg.slice(1));
      }
      if (polyCells.length < 3) polyCells.push(...pts);
      // Close smoothly back to starting anchor using livewire edge snap!
      if (plate) {
        const lastPx = worldCellToReferencePixel(
          pts[pts.length - 1],
          plate.overlay,
          plate.width,
          plate.height,
        );
        const firstPx = worldCellToReferencePixel(pts[0], plate.overlay, plate.width, plate.height);
        const closePx = traceCoastlineLivewire(
          plate.rgba,
          plate.width,
          plate.height,
          lastPx,
          firstPx,
          { maxRoiSide: 420 },
        );
        const closeCells = closePx.map((p) =>
          referencePixelToWorldCell(p, plate.overlay, plate.width, plate.height),
        );
        if (closeCells.length > 2) {
          polyCells.push(...closeCells.slice(1, -1));
        }
      }
      const actionLabels: Record<WorldMaskPatchAction, string> = {
        raise_land: "Raised livewire coastline landmass",
        carve_ocean: "Carved livewire ocean coastline",
        stamp_lake: "Stamped livewire lake basin",
        erase_lake: "Erased livewire lake region",
      };
      st.applyWorldMaskRegionPatch(
        polyCells,
        st.worldLandMagicAction,
        st.worldLandMagicFeather,
        actionLabels[st.worldLandMagicAction],
      );
      return;
    }

    if (activeTool === "world_river" && pts.length >= 2) {
      if (st.worldRiverTraceMode === "magic_2click" && magicRiverSegsRef.current.length > 0) {
        const segs = [...magicRiverSegsRef.current];
        magicRiverSegsRef.current = [];
        magicHoverPreviewRef.current = null;
        const stitched: Point2D[] = [];
        for (const seg of segs) {
          if (stitched.length === 0) stitched.push(...seg.pts);
          else stitched.push(...seg.pts.slice(1));
        }
        const smoothed = smoothPolyline3Pt(stitched, 1, false);
        let finalPts = simplifyPolylineRdp(smoothed, 0.045);
        if (finalPts.length === 2) {
          finalPts = [
            finalPts[0],
            { x: (finalPts[0].x + finalPts[1].x) * 0.5, y: (finalPts[0].y + finalPts[1].y) * 0.5 },
            finalPts[1],
          ];
        }
        const firstSeg = segs[0];
        const lastSeg = segs[segs.length - 1];
        st.addWorldRiver({
          id: `wriv-magic-${Date.now()}`,
          name: "Magic-Traced River",
          points: finalPts,
          startWidthCells: firstSeg.startW,
          endWidthCells: Math.max(firstSeg.startW * 1.5, lastSeg.endW),
          meanderRoughness: 0,
          meanderScale: 0.5,
          curved: true,
          fadeMouth: st.worldRiverFadeMouth,
          fadeSource: st.worldRiverFadeSource,
          mouthFadeRatio: 0.08,
          colorHex: st.worldRiverColorHex || firstSeg.waterHex || undefined,
          bankColorHex: st.worldRiverBankColorHex || "#2B2014",
          clipToLand: st.worldRiverClipToLand,
          seed: Math.floor(Math.random() * 99999),
        });
        st.pushToast("Magic-traced tapered river from reference overlay", "success");
        return;
      }
      magicRiverSegsRef.current = [];
      magicHoverPreviewRef.current = null;
      st.addWorldRiver({
        id: `wriv-${Date.now()}`,
        name: "Winding River",
        points: pts,
        startWidthCells: st.worldRiverStartWidth,
        endWidthCells: st.worldRiverEndWidth,
        meanderRoughness: st.worldRiverMeander,
        meanderScale: st.worldRiverMeanderScale,
        curved: st.worldRiverCurved,
        fadeMouth: st.worldRiverFadeMouth,
        fadeSource: st.worldRiverFadeSource,
        mouthFadeRatio: st.worldRiverMouthFadeRatio,
        colorHex: st.worldRiverColorHex || undefined,
        bankColorHex: st.worldRiverBankColorHex || undefined,
        clipToLand: st.worldRiverClipToLand,
        seed: Math.floor(Math.random() * 99999),
      });
      st.pushToast("Carved meandering tapered river", "success");
      return;
    }
    if (activeTool === "world_trail" && pts.length >= 2) {
      st.addWorldTrail({
        id: `wtrl-${Date.now()}`,
        name: st.worldTrailStyle === "sea_lane" ? "Trade Sea Lane" : "Overland Route",
        points: pts,
        style: st.worldTrailStyle,
        widthCells: st.worldTrailWidth,
        colorHex: st.worldTrailColorHex,
        outlineColorHex:
          st.worldTrailStyle === "double_road"
            ? st.worldTrailOutlineColorHex || "#F1E4C8"
            : undefined,
        dashScale: st.worldTrailDashScale,
        curved: st.worldTrailCurved,
        opacity: st.worldTrailOpacity,
        corridorHighlight: st.worldTrailCorridorHighlight || undefined,
        corridorHighlightColorHex: st.worldTrailCorridorHighlight
          ? st.worldTrailCorridorHighlightColorHex
          : undefined,
        corridorHighlightOpacity: st.worldTrailCorridorHighlight
          ? st.worldTrailCorridorHighlightOpacity
          : undefined,
        corridorHighlightWidth: st.worldTrailCorridorHighlight
          ? st.worldTrailCorridorHighlightWidth
          : undefined,
        corridorHighlightSoftness: st.worldTrailCorridorHighlight
          ? st.worldTrailCorridorHighlightSoftness
          : undefined,
        corridorHighlightClipToLand: st.worldTrailCorridorHighlight
          ? st.worldTrailStyle === "sea_lane"
            ? false
            : st.worldTrailCorridorHighlightClipToLand
          : undefined,
      });
      st.pushToast(`Added ${st.worldTrailStyle.replace("_", " ")} route`, "success");
      return;
    }
    if (activeTool === "world_region" && pts.length >= 3) {
      st.addWorldRegion({
        id: `wreg-${Date.now()}`,
        name: st.worldRegionName || "New Realm",
        polygon: pts,
        curved: st.worldRegionCurved,
        fillColorHex: st.worldRegionFillHex,
        fillOpacity: st.worldRegionFillOpacity,
        fillPattern: st.worldRegionFillPattern,
        borderColorHex: st.worldRegionBorderHex,
        borderWidth: st.worldRegionBorderWidth,
        borderStyle: st.worldRegionBorderStyle,
        clipToLand: st.worldRegionClipToLand,
      });
      st.pushToast(`Claimed Political Region "${st.worldRegionName || "New Realm"}"`, "success");
      return;
    }

    if (activeTool === "wall") {
      const wallAsset = st.activeWallAssetId || "walls/grunderzeit_brick_wall.png";
      const label = assetLookup.get(wallAsset)?.displayName ?? "Smart Wall";
      if (st.wallDrawMode === "corridor") {
        const corr = buildCorridorWalls(pts, st.wallCorridorWidthCells, {
          curved: st.wallCurved,
          capEnds: st.wallCorridorCapEnds,
        });
        if (corr) {
          const stamp = Date.now();
          const wallBatch = corr.walls.map((w, idx) => ({
            id: `wcorr-${stamp}-${idx}`,
            assetId: wallAsset,
            points: w.points,
            closed: w.closed,
            curved: w.curved,
            thicknessCells: st.wallThicknessCells,
            blocksLight: st.wallBlocksLight,
            recolor: st.toolRecolors.wall.enabled ? { ...st.toolRecolors.wall } : undefined,
          }));
          st.addWallsBatch(wallBatch, corr.floorPolygon);
          st.pushToast(
            `Built ${st.wallCorridorWidthCells.toFixed(1)} sq Corridor (${label})`,
            "success",
          );
        }
        return;
      }
      const normalizedCurves = normalizeWallSegmentCurves(pts.length, closedLoop, segCurves);
      st.addWall({
        id: `w-${Date.now()}`,
        assetId: wallAsset,
        points: pts,
        closed: closedLoop,
        curved: false,
        segmentCurves: normalizedCurves,
        thicknessCells: st.wallThicknessCells,
        blocksLight: st.wallBlocksLight,
        recolor: st.toolRecolors.wall.enabled ? { ...st.toolRecolors.wall } : undefined,
      });
      st.pushToast(
        normalizedCurves ? `Drew mixed Straight + Curved ${label}` : `Drew ${label}`,
        "success",
      );
    } else if (activeTool === "path") {
      const pathAsset = st.activePathAssetId || "paths/magirail_funicular_track.png";
      const normalizedCurves = normalizeWallSegmentCurves(pts.length, false, segCurves);
      st.addPath({
        id: `path-${Date.now()}`,
        assetId: pathAsset,
        points: pts,
        widthCells: st.pathWidthCells,
        curved: false,
        segmentCurves: normalizedCurves,
        flipSide: st.pathFlipSide,
        taperEnds: st.pathTaperEnds,
        fadeEnds: st.pathFadeEnds,
        opacity: st.pathOpacity,
        blocksScatter: st.pathBlocksScatter,
        recolor: st.toolRecolors.path.enabled ? { ...st.toolRecolors.path } : undefined,
      });
      const label = assetLookup.get(pathAsset)?.displayName ?? "Line / Path";
      st.pushToast(
        normalizedCurves ? `Drew mixed Straight + Curved ${label}` : `Drew ${label}`,
        "success",
      );
    } else if (activeTool === "roof" && st.roofDrawMode === "ridge_path" && pts.length >= 2) {
      const draftRoof = buildDraftRoof(pts, st.roofWidthCells);
      st.addRoof({
        ...draftRoof,
        id: `roof-${Date.now()}`,
      });
      const label = assetLookup.get(draftRoof.assetId)?.displayName ?? "Roof";
      const styleLabel = draftRoof.style.charAt(0).toUpperCase() + draftRoof.style.slice(1);
      st.pushToast(`Built ${styleLabel} Roof (${label})`, "success");
    } else if (activeTool === "water" && st.waterDrawMode === "river_path" && pts.length >= 2) {
      st.addWaterRegion({
        id: `water-river-${Date.now()}`,
        kind: st.waterKind,
        presetId: st.waterPresetId,
        shape: "river",
        widthCells: st.waterRiverWidthCells,
        curved: st.waterCurved,
        textureAssetId: st.waterTextureAssetId,
        points: pts,
        deepColorHex: st.waterDeepColorHex,
        shallowColorHex: st.waterShallowColorHex,
        rimColorHex: st.waterRimColorHex,
        opacity: st.waterOpacity,
        rippleIntensity: st.waterRippleIntensity,
        causticsIntensity: st.waterCausticsIntensity,
        depthFeather: st.waterDepthFeather,
        shoreBankIntensity: st.waterShoreBankIntensity,
        organicRoughness: st.waterOrganicRoughness,
        seed: Math.floor(Math.random() * 99999),
      });
      st.pushToast(`Added flowing ${st.waterKind === "lava" ? "Magma" : "River"} stream (${st.waterRiverWidthCells.toFixed(1)} sq wide)`, "success");
    } else if (activeTool === "water" && pts.length >= 3) {
      st.addWaterRegion({
        id: `water-${Date.now()}`,
        kind: st.waterKind,
        presetId: st.waterPresetId,
        shape: "polygon",
        curved: st.waterCurved,
        textureAssetId: st.waterTextureAssetId,
        points: pts,
        deepColorHex: st.waterDeepColorHex,
        shallowColorHex: st.waterShallowColorHex,
        rimColorHex: st.waterRimColorHex,
        opacity: st.waterOpacity,
        rippleIntensity: st.waterRippleIntensity,
        causticsIntensity: st.waterCausticsIntensity,
        depthFeather: st.waterDepthFeather,
        shoreBankIntensity: st.waterShoreBankIntensity,
        organicRoughness: st.waterOrganicRoughness,
        seed: Math.floor(Math.random() * 99999),
      });
      st.pushToast(`Added ${st.waterKind === "chasm" ? "Abyss / Chasm" : "Water"} basin`, "success");
    } else if (
      activeTool === "terrain" &&
      (st.terrainMode === "polygon" ||
        (st.terrainMode === "erase" && st.terrainEraseShape === "polygon")) &&
      pts.length >= 3
    ) {
      const isErasePoly = st.terrainMode === "erase";
      const terrainAsset = st.activeTerrainAssetId || "terrain/berlin_wet_cobble.png";
      const normalizedCurves = isErasePoly
        ? undefined
        : normalizeWallSegmentCurves(pts.length, true, segCurves);
      st.addTerrainStroke({
        id: `${isErasePoly ? "terase-poly" : "tpoly"}-${Date.now()}`,
        assetId: terrainAsset,
        points: pts,
        radiusCells: 0,
        opacity: st.brushOpacity,
        softness: st.terrainFillSoftness,
        shape: "polygon",
        erase: isErasePoly || undefined,
        segmentCurves: normalizedCurves,
        rotationDeg: isErasePoly ? undefined : st.terrainRotationDeg || undefined,
        slopeShade: isErasePoly
          ? undefined
          : st.terrainSlopeShade > 0.02
            ? st.terrainSlopeShade
            : undefined,
        textureScale: isErasePoly
          ? undefined
          : Math.abs(st.terrainTextureScale - 1) > 0.01
            ? st.terrainTextureScale
            : undefined,
        recolor:
          !isErasePoly && st.toolRecolors.terrain.enabled
            ? { ...st.toolRecolors.terrain }
            : undefined,
      });
      if (isErasePoly) {
        st.pushToast("Erased polygon cutout on active terrain layer", "success");
      } else {
        const label = assetLookup.get(terrainAsset)?.displayName ?? "Terrain";
        st.pushToast(`Filled polygon area with ${label}`, "success");
      }
    } else if (activeTool === "cave" && st.caveDrawMode === "polygon" && pts.length >= 3) {
      st.addCaveOperation({
        id: `cave-poly-${Date.now()}`,
        kind: "polygon",
        points: pts,
        organicRoughness: 0,
        seed: Math.floor(Math.random() * 99999),
      });
      st.pushToast("Carved custom polygon chamber (auto-walled)", "success");
    } else if (activeTool === "scatter" && pts.length >= 3) {
      const chosenIds =
        st.scatterAssetIds.length > 0
          ? [...st.scatterAssetIds]
          : [
              "modular-suite/props/trees_deciduous/tree_oak_broad.png",
              "modular-suite/props/flora/bush_round_green.png",
            ];
      st.addScatterZone({
        id: `scatter-${Date.now()}`,
        name: st.scatterPresetName || "Custom Scatter Zone",
        polygon: pts,
        assetIds: chosenIds,
        seed: Math.floor(Math.random() * 999999),
        minSpacingCells: st.scatterMinSpacing,
        minScale: st.scatterMinScale,
        maxScale: st.scatterMaxScale,
        avoidWalls: st.scatterAvoidWalls,
        avoidPaths: st.scatterAvoidPaths,
        avoidWater: st.scatterAvoidWater,
        avoidObjects: st.scatterAvoidObjects,
        layoutMode: st.scatterLayoutMode,
        roomArchetypeId: st.scatterArchetypeId ?? undefined,
        roomPersonality: st.scatterRoomPersonality || "auto",
        colorPaletteId: st.scatterColorPaletteId || "auto",
        orderliness: st.scatterOrderliness,
        clutterDensity: st.scatterClutterDensity,
        respectDoorsAndWindows: st.scatterRespectDoorsAndWindows,
        pairSeating: st.scatterPairSeating,
        dressSurfaces: st.scatterDressSurfaces,
        placements: [],
      });
      st.pushToast(`Populated ${st.scatterPresetName || "Scatter Zone"} (${chosenIds.length} prop types)`, "success");
    }
  };
  commitDraftRef.current = commitDraft;

  // Layer-aware ownership, visibility & lock resolution for World Cartographic Overlays (Scale Bar, Travel Legend, Compass Rose)
  const getWorldOverlayOwnerLayer = (kind: WorldOverlayKind) => {
    if (doc.mode !== "world" || !doc.world) return null;
    const ovObj =
      kind === "scaleBar"
        ? doc.world.overlays.scaleBar
        : kind === "legend"
          ? doc.world.overlays.legend
          : doc.world.overlays.compass;
    const ownerId = resolveWorldOverlayLayerId(doc, ovObj, doc.activeLevelId);
    return ownerId ? doc.layers.find((l) => l.id === ownerId) ?? null : null;
  };

  const isWorldOverlayEditable = (kind: WorldOverlayKind): boolean => {
    if (doc.mode !== "world" || !doc.world) return false;
    const owner = getWorldOverlayOwnerLayer(kind);
    if (!owner) return true; // Legacy synthetic fallback without `world_labels` layers
    if (!owner.visible || owner.locked) return false;
    if (owner.dmOnly && !dmViewMode) return false;
    return true;
  };

  const hitTestWorldOverlayForCanvas = (
    pt: Point2D,
  ):
    | null
    | { status: "hit"; layerId: string; id: WorldOverlayKind; item: WorldOverlayKind }
    | { status: "locked"; layerName: string; kind: WorldOverlayKind } => {
    if (doc.mode !== "world" || !doc.world) return null;
    const cctx = canvasRef.current?.getContext("2d") ?? null;
    const realmLabelLayers = doc.layers.filter(
      (l) => l.levelId === doc.activeLevelId && l.kind === "world_labels",
    );
    if (realmLabelLayers.length === 0) {
      const hitOv = hitTestWorldOverlay(pt, doc.world, cctx);
      return hitOv ? { status: "hit", layerId: "__world__", id: hitOv, item: hitOv } : null;
    }
    const compassOwner = resolveWorldOverlayLayerId(doc, doc.world.overlays.compass, doc.activeLevelId);
    const scaleBarOwner = resolveWorldOverlayLayerId(doc, doc.world.overlays.scaleBar, doc.activeLevelId);
    const legendOwner = resolveWorldOverlayLayerId(doc, doc.world.overlays.legend, doc.activeLevelId);
    let lockedFallback: { status: "locked"; layerName: string; kind: WorldOverlayKind } | null = null;
    for (let li = realmLabelLayers.length - 1; li >= 0; li--) {
      const lblLayer = realmLabelLayers[li];
      if (!lblLayer.visible) continue;
      if (lblLayer.dmOnly && !dmViewMode) continue;
      const owned = new Set<WorldOverlayKind>();
      if (legendOwner === lblLayer.id) owned.add("legend");
      if (scaleBarOwner === lblLayer.id) owned.add("scaleBar");
      if (compassOwner === lblLayer.id) owned.add("compass");
      if (owned.size === 0) continue;
      const hitOv = hitTestWorldOverlay(pt, doc.world, cctx, owned);
      if (!hitOv) continue;
      if (lblLayer.locked) {
        if (!lockedFallback) {
          lockedFallback = { status: "locked", layerName: lblLayer.name, kind: hitOv };
        }
        continue;
      }
      return { status: "hit", layerId: lblLayer.id, id: hitOv, item: hitOv };
    }
    return lockedFallback;
  };

  // Direct-manipulation bounds, scale handle, and paired move helpers for World Cartographic Overlays
  const getWorldOverlayBounds = (kind: WorldOverlayKind): WorldOverlayRectCells | null => {
    if (doc.mode !== "world" || !doc.world) return null;
    if (!isWorldOverlayEditable(kind)) return null;
    const cctx = canvasRef.current?.getContext("2d") ?? null;
    if (kind === "scaleBar") return getWorldScaleBarBoundsCells(doc.world);
    if (kind === "legend") return getWorldLegendBoundsCells(doc.world, cctx);
    return getWorldCompassBoundsCells(doc.world);
  };

  const hitSelectedWorldOverlayScaleHandle = (clientX: number, clientY: number) => {
    if (
      doc.mode !== "world" ||
      !doc.world ||
      selection?.kind !== "world_overlay" ||
      (activeTool !== "select" && activeTool !== "world_theme") ||
      !canvasRef.current
    ) {
      return null;
    }
    const kind = selection.id as WorldOverlayKind;
    if (kind !== "scaleBar" && kind !== "legend" && kind !== "compass") return null;
    const bounds = getWorldOverlayBounds(kind);
    if (!bounds) return null;
    const rect = canvasRef.current.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const cam = camRef.current;
    const hx = cam.x + (bounds.x0 + bounds.w) * cam.cellPx + 4;
    const hy = cam.y + (bounds.y0 + bounds.h) * cam.cellPx + 4;
    if (Math.hypot(sx - hx, sy - hy) <= 16) {
      const origScale =
        kind === "compass"
          ? doc.world.overlays.compass.scale
          : kind === "scaleBar"
            ? doc.world.overlays.scaleBar.scale ?? 1
            : doc.world.overlays.legend?.scale ?? 1;
      return {
        kind,
        bounds,
        hx,
        hy,
        anchorX: bounds.cx,
        anchorY: bounds.cy,
        origScale,
      };
    }
    return null;
  };

  const startWorldOverlayMoveDrag = (
    ovKind: WorldOverlayKind,
    e: React.PointerEvent<HTMLCanvasElement>,
  ) => {
    if (!doc.world) return;
    const st = useDocumentStore.getState();
    const ov = doc.world.overlays;
    const startX =
      ovKind === "compass"
        ? ov.compass.x
        : ovKind === "scaleBar"
          ? ov.scaleBar.x
          : ov.legend?.x ?? 7.8;
    const startY =
      ovKind === "compass"
        ? ov.compass.y
        : ovKind === "scaleBar"
          ? ov.scaleBar.y
          : ov.legend?.y ?? 27.6;
    const partnerKind: WorldOverlayKind | null =
      ovKind === "scaleBar" ? "legend" : ovKind === "legend" ? "scaleBar" : null;
    const canPair =
      partnerKind !== null &&
      isWorldOverlayEditable(partnerKind) &&
      st.worldOverlayLinkPair &&
      areScaleBarAndLegendPaired(doc.world);
    const pairStartX = canPair
      ? ovKind === "scaleBar"
        ? ov.legend?.x
        : ov.scaleBar.x
      : undefined;
    const pairStartY = canPair
      ? ovKind === "scaleBar"
        ? ov.legend?.y
        : ov.scaleBar.y
      : undefined;
    dragRef.current = {
      mode: "world_overlay_move",
      startScreenX: e.clientX,
      startScreenY: e.clientY,
      camStartX: 0,
      camStartY: 0,
      objStartX: startX,
      objStartY: startY,
      vertexIndex: -1,
      origPoints: [],
      hasMoved: false,
      terrainPoints: [],
      worldOverlayKind: ovKind,
      worldOverlayPaired: canPair,
      worldOverlayPairStartX: pairStartX,
      worldOverlayPairStartY: pairStartY,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
    bumpRender();
  };

  // Helper to check if a screen click landed on the Rotation Knob or 4 Corner Scale Handles of the selected Object
  const hitSelectedObjectHandle = (clientX: number, clientY: number) => {
    if (!selection || selection.kind !== "object") return null;
    const selLayer = doc.layers.find((l) => l.id === selection.layerId);
    if (!selLayer || selLayer.locked) return null;
    const obj = selLayer.objects?.find((o) => o.id === selection.id);
    if (!obj || obj.locked) return null;

    const rect = canvasRef.current!.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const cam = camRef.current;
    const cx = cam.x + obj.x * cam.cellPx;
    const cy = cam.y + obj.y * cam.cellPx;

    // Transform pointer into rotated local pixel coordinates around object center
    const dx = sx - cx;
    const dy = sy - cy;
    const cos = Math.cos(-obj.rotationRad);
    const sin = Math.sin(-obj.rotationRad);
    const lx = dx * cos - dy * sin;
    const ly = dx * sin + dy * cos;

    const hw = (obj.widthCells * cam.cellPx) / 2;
    const hh = (obj.heightCells * cam.cellPx) / 2;
    const pad = 5;
    const rotY = -hh - pad - 24;

    if (Math.hypot(lx, ly - rotY) <= 16) {
      return { kind: "rotate" as const, obj, cx, cy };
    }

    if (
      hasActiveObjectMorph(obj) ||
      useDocumentStore.getState().activeMorphObjectId === obj.id
    ) {
      const mLocal = getObjectMorphHandleLocal(obj);
      const hx = mLocal.x * (obj.flipX ? -1 : 1) * cam.cellPx;
      const hy = mLocal.y * (obj.flipY ? -1 : 1) * cam.cellPx;
      if (Math.hypot(lx - hx, ly - hy) <= 14) {
        return { kind: "morph" as const, obj, cx, cy };
      }
    }

    const corners: Array<[number, number, string]> = [
      [-hw - pad, -hh - pad, "nwse-resize"],
      [hw + pad, -hh - pad, "nesw-resize"],
      [hw + pad, hh + pad, "nwse-resize"],
      [-hw - pad, hh + pad, "nesw-resize"],
    ];
    for (const [hx, hy, cursor] of corners) {
      if (Math.hypot(lx - hx, ly - hy) <= 13) {
        return { kind: "scale" as const, obj, cx, cy, cursor };
      }
    }
    return null;
  };

  // Helper to check if a screen click/hover landed on the Group Rotation Knob, 4 Corner Scale Handles, or interior of the unified Group Frame
  const hitMultiSelectedGroupHandle = (clientX: number, clientY: number) => {
    if (activeTool !== "select" || multiSelectedObjects.length < 2) return null;
    const resolved = resolveMultiSelectedObjects(doc, multiSelectedObjects);
    if (resolved.length < 2) return null;
    const bounds = getGroupBounds(resolved.map((r) => r.obj));
    if (!bounds) return null;

    const rect = canvasRef.current!.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const cam = camRef.current;
    const cxScr = cam.x + bounds.cx * cam.cellPx;
    const cyScr = cam.y + bounds.cy * cam.cellPx;
    const hwPx = Math.max(14, (bounds.width * cam.cellPx) / 2);
    const hhPx = Math.max(14, (bounds.height * cam.cellPx) / 2);
    const pad = 8;
    const stalkLen = 26;

    const rotX = cxScr;
    const rotY = cyScr - hhPx - pad - stalkLen;
    if (Math.hypot(sx - rotX, sy - rotY) <= 16) {
      return { kind: "rotate" as const, bounds, cxScr, cyScr };
    }

    const corners: Array<{
      id: "nw" | "ne" | "se" | "sw";
      x: number;
      y: number;
      anchor: Point2D;
      cursor: string;
    }> = [
      {
        id: "nw",
        x: cxScr - hwPx - pad,
        y: cyScr - hhPx - pad,
        anchor: { x: bounds.maxX, y: bounds.maxY },
        cursor: "nwse-resize",
      },
      {
        id: "ne",
        x: cxScr + hwPx + pad,
        y: cyScr - hhPx - pad,
        anchor: { x: bounds.minX, y: bounds.maxY },
        cursor: "nesw-resize",
      },
      {
        id: "se",
        x: cxScr + hwPx + pad,
        y: cyScr + hhPx + pad,
        anchor: { x: bounds.minX, y: bounds.minY },
        cursor: "nwse-resize",
      },
      {
        id: "sw",
        x: cxScr - hwPx - pad,
        y: cyScr + hhPx + pad,
        anchor: { x: bounds.maxX, y: bounds.minY },
        cursor: "nesw-resize",
      },
    ];
    for (const c of corners) {
      if (Math.hypot(sx - c.x, sy - c.y) <= 14) {
        return {
          kind: "scale" as const,
          corner: c.id,
          anchor: c.anchor,
          bounds,
          cxScr,
          cyScr,
          cursor: c.cursor,
        };
      }
    }

    if (
      sx >= cxScr - hwPx - pad &&
      sx <= cxScr + hwPx + pad &&
      sy >= cyScr - hhPx - pad &&
      sy <= cyScr + hhPx + pad
    ) {
      return { kind: "interior" as const, bounds, cxScr, cyScr };
    }
    return null;
  };

  // Helper to check if a screen click landed on an eave-span width handle of the currently selected Roof
  const hitSelectedRoofWidthHandle = (clientX: number, clientY: number) => {
    if (!selection || selection.kind !== "roof") return null;
    const selLayer = doc.layers.find((l) => l.id === selection.layerId);
    if (!selLayer || selLayer.locked) return null;
    const selRoof = selLayer.roofs?.find((r) => r.id === selection.id);
    if (!selRoof || selRoof.style === "cone") return null;
    const handles = getRoofWidthHandles(selRoof);
    if (handles.length === 0) return null;

    const rect = canvasRef.current!.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const cam = camRef.current;

    for (const h of handles) {
      const hx = cam.x + h.pos.x * cam.cellPx;
      const hy = cam.y + h.pos.y * cam.cellPx;
      if (Math.hypot(sx - hx, sy - hy) <= 14) {
        return { ...h, roof: selRoof };
      }
    }
    return null;
  };

  // Screen-space hit-test for the Selected Wall's Gold Rotate Anchor Lollipop
  const hitSelectedWallRotateHandle = (clientX: number, clientY: number) => {
    if (!selection || selection.kind !== "wall") return null;
    const selLayer = doc.layers.find((l) => l.id === selection.layerId);
    if (!selLayer || !selLayer.visible || selLayer.locked) return null;
    const selWall = selLayer.walls?.find((w) => w.id === selection.id);
    if (!selWall || selWall.points.length < 2) return null;
    const bounds = getWallBoundsAndPivot(selWall);
    if (!bounds) return null;

    const rect = canvasRef.current!.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const gz = computeWallRotateGizmo(bounds, camRef.current, 0);
    if (Math.hypot(sx - gz.knobScr.x, sy - gz.knobScr.y) <= 13) {
      return {
        wall: selWall,
        layerId: selLayer.id,
        bounds,
        gz,
      };
    }
    return null;
  };

  // Helper to check if a screen click landed on a vertex or per-section curve/midpoint handle of ANY selected polyline/spline shape
  const hitSelectedPolyHandle = (clientX: number, clientY: number) => {
    if (!selection) return null;
    const curveEnt = resolveCurveEditableEntity(doc, selection);
    let pts: Point2D[] | null = null;
    if (curveEnt) {
      if (curveEnt.locked) return null;
      pts = curveEnt.points;
    } else if (selection.kind === "roof") {
      const selLayer = doc.layers.find((l) => l.id === selection.layerId);
      if (!selLayer || selLayer.locked) return null;
      const selRoof = selLayer.roofs?.find((r) => r.id === selection.id);
      pts = selRoof?.points ?? null;
    }
    if (!pts || pts.length < 2) return null;

    const rect = canvasRef.current!.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const cam = camRef.current;

    for (let i = 0; i < pts.length; i++) {
      const vx = cam.x + pts[i].x * cam.cellPx;
      const vy = cam.y + pts[i].y * cam.cellPx;
      if (Math.hypot(sx - vx, sy - vy) <= 12) {
        return { kind: "vertex" as const, index: i, points: pts, curveEnt };
      }
    }
    if (curveEnt) {
      const segCount = getWallSegmentCount(curveEnt.points, curveEnt.closed);
      const effectiveCurves = convertLegacyWallCurveToSegments(curveEnt);
      for (let i = 0; i < segCount; i++) {
        const a = curveEnt.points[i];
        const b = curveEnt.points[(i + 1) % curveEnt.points.length];
        const info = getWallSegmentArcInfo(a, b, effectiveCurves[i]);
        const hx = cam.x + info.apex.x * cam.cellPx;
        const hy = cam.y + info.apex.y * cam.cellPx;
        if (Math.hypot(sx - hx, sy - hy) <= 12) {
          return {
            kind: "wall_edge" as const,
            segIndex: i,
            isCurved: info.curved,
            a,
            b,
            apex: info.apex,
            points: curveEnt.points,
            curveEnt,
          };
        }
      }
    }
    return null;
  };

  // Helper to check whether Light Node Badges are currently shown on canvas
  const areLightBadgesVisible = () => {
    const activeLayerKind = doc.layers.find((l) => l.id === doc.activeLayerId)?.kind;
    return activeTool === "light" || selection?.kind === "light" || activeLayerKind === "lights";
  };

  // Screen-space hit-test for the selected Light's Aim Arrow (shaft + head), Outer-Ring Cone Sliders, or Radius Knob
  const hitSelectedLightHandle = (clientX: number, clientY: number) => {
    if (!selection || selection.kind !== "light") return null;
    const selLayer = doc.layers.find((l) => l.id === selection.layerId);
    if (!selLayer || !selLayer.visible || selLayer.locked) return null;
    const lt = selLayer.lights?.find((x) => x.id === selection.id);
    if (!lt) return null;

    const rect = canvasRef.current!.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const cam = camRef.current;
    const cx = cam.x + lt.x * cam.cellPx;
    const cy = cam.y + lt.y * cam.cellPx;
    const rPx = Math.max(24, lt.radiusCells * cam.cellPx);
    const isSpot = lt.coneAngleDeg < 360;
    const halfRad = (lt.coneAngleDeg * Math.PI) / 360;

    // 1. Grabbable Cyan Aim Arrow (generous 22px arrowhead grip + 13px perpendicular tube along the entire shaft!)
    if (isSpot) {
      const aimLen = Math.min(Math.max(40, rPx * 0.54), Math.max(40, rPx - 24));
      const ux = Math.cos(lt.directionRad);
      const uy = Math.sin(lt.directionRad);
      const ax = cx + ux * aimLen;
      const ay = cy + uy * aimLen;
      if (Math.hypot(sx - ax, sy - ay) <= 22) {
        return { kind: "aim" as const, handleId: "aim" as const, light: lt, layerId: selLayer.id };
      }
      // Project pointer onto arrow shaft (outside center bulb 18px .. aimLen + 10px)
      const dx = sx - cx;
      const dy = sy - cy;
      const along = dx * ux + dy * uy;
      const perp = Math.abs(dx * -uy + dy * ux);
      if (along >= 18 && along <= aimLen + 12 && perp <= 13) {
        return { kind: "aim" as const, handleId: "aim" as const, light: lt, layerId: selLayer.id };
      }
    }

    // 2. Outer-Ring Cone Angle Slider Handles (left & right cone edges, or opposite ring thumb on 360° lights)
    if (isSpot) {
      const leftAngle = lt.directionRad - halfRad;
      const lx = cx + Math.cos(leftAngle) * rPx;
      const ly = cy + Math.sin(leftAngle) * rPx;
      if (Math.hypot(sx - lx, sy - ly) <= 19) {
        return {
          kind: "cone" as const,
          handleId: "cone_left" as const,
          light: lt,
          layerId: selLayer.id,
        };
      }
      const rightAngle = lt.directionRad + halfRad;
      const rx2 = cx + Math.cos(rightAngle) * rPx;
      const ry2 = cy + Math.sin(rightAngle) * rPx;
      if (Math.hypot(sx - rx2, sy - ry2) <= 19) {
        return {
          kind: "cone" as const,
          handleId: "cone_right" as const,
          light: lt,
          layerId: selLayer.id,
        };
      }
    } else {
      const omniAngle = lt.directionRad + Math.PI;
      const ox = cx + Math.cos(omniAngle) * rPx;
      const oy = cy + Math.sin(omniAngle) * rPx;
      if (Math.hypot(sx - ox, sy - oy) <= 19) {
        return {
          kind: "cone" as const,
          handleId: "cone_omni" as const,
          light: lt,
          layerId: selLayer.id,
        };
      }
    }

    // 3. Gold Radius Resize Handle on the outer ring along directionRad
    const radAngle = lt.directionRad;
    const rx = cx + Math.cos(radAngle) * rPx;
    const ry = cy + Math.sin(radAngle) * rPx;
    if (Math.hypot(sx - rx, sy - ry) <= 18) {
      return { kind: "radius" as const, handleId: "radius" as const, light: lt, layerId: selLayer.id };
    }
    return null;
  };

  // Screen-space hit-test for the Selected Cave / Dungeon Entrance's Fade Arrow, Width Knobs, or Center Slide Knob
  const hitSelectedEntranceHandle = (clientX: number, clientY: number) => {
    if (!selection || selection.kind !== "cave_entrance") return null;
    const selLayer = doc.layers.find((l) => l.id === selection.layerId);
    if (!selLayer || !selLayer.visible || selLayer.locked) return null;
    const ent = selLayer.caveSystem?.entrances?.find((x) => x.id === selection.id);
    if (!ent) return null;

    const rect = canvasRef.current!.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const cam = camRef.current;
    const cx = cam.x + ent.x * cam.cellPx;
    const cy = cam.y + ent.y * cam.cellPx;
    const nx = Math.cos(ent.normalRad);
    const ny = Math.sin(ent.normalRad);
    const tx = -ny;
    const ty = nx;
    const hwPx = (ent.widthCells * cam.cellPx) * 0.5;
    const fadePx = Math.max(24, ent.fadeLengthCells * cam.cellPx);

    const fx = cx + nx * fadePx;
    const fy = cy + ny * fadePx;
    if (Math.hypot(sx - fx, sy - fy) <= 19) {
      return { kind: "fade" as const, handleId: "fade" as const, ent, layerId: selLayer.id };
    }
    const wlx = cx - tx * hwPx;
    const wly = cy - ty * hwPx;
    if (Math.hypot(sx - wlx, sy - wly) <= 17) {
      return { kind: "width" as const, handleId: "width_l" as const, ent, layerId: selLayer.id };
    }
    const wrx = cx + tx * hwPx;
    const wry = cy + ty * hwPx;
    if (Math.hypot(sx - wrx, sy - wry) <= 17) {
      return { kind: "width" as const, handleId: "width_r" as const, ent, layerId: selLayer.id };
    }
    if (Math.hypot(sx - cx, sy - cy) <= 17) {
      return { kind: "slide" as const, handleId: "slide" as const, ent, layerId: selLayer.id };
    }
    return null;
  };

  // Generous screen-space hit-test for any visible Light Node Badge (zoom-independent, never blocked by props!)
  const hitLightNodeScreen = (clientX: number, clientY: number) => {
    const rect = canvasRef.current!.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const cam = camRef.current;
    const hitR = Math.max(18, cam.cellPx * 0.52);

    const restrictToActiveFloor = doc.mode !== "world" && (isolateActiveFloor || lockLowerFloors);
    let best: { kind: "light"; layerId: string; id: string; item: LightNode; dist: number; onActive: boolean } | null =
      null;
    for (let i = doc.layers.length - 1; i >= 0; i--) {
      const layer = doc.layers[i];
      if (!layer.visible || layer.locked || !layer.lights?.length) continue;
      if (layer.dmOnly && !dmViewMode) continue;
      if (restrictToActiveFloor && layer.levelId !== doc.activeLevelId) continue;
      const onActive = layer.levelId === doc.activeLevelId;
      for (const lt of layer.lights) {
        const lx = cam.x + lt.x * cam.cellPx;
        const ly = cam.y + lt.y * cam.cellPx;
        const dist = Math.hypot(sx - lx, sy - ly);
        const beatsBest =
          !best ||
          (onActive && !best.onActive) ||
          (onActive === best.onActive && dist < best.dist);
        if (dist <= hitR && beatsBest) {
          best = { kind: "light", layerId: layer.id, id: lt.id, item: lt, dist, onActive };
        }
      }
    }
    return best;
  };

  // Exact screen-space hit-test for visible DM-Only Secret Note pins (matches rendered pill/medallion 1:1 & always takes priority over props underneath!)
  const hitDmNoteScreen = (clientX: number, clientY: number) => {
    if (!dmViewMode || !canvasRef.current) return null;
    const rect = canvasRef.current.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const cam = camRef.current;
    const pinScaleMult = doc.mode === "world" ? (doc.world?.dmPinScale ?? 1) : (doc.canvas.dmPinScale ?? 1);
    const dmPinScale = Math.max(24, Math.min(76, cam.cellPx * 0.92 * pinScaleMult));
    const measureCtx = canvasRef.current.getContext("2d");
    const numberMap = buildDmNoteNumberMap(doc);
    const restrictToActiveFloor = doc.mode !== "world" && (isolateActiveFloor || lockLowerFloors);

    let best: {
      kind: "dm_note";
      layerId: string;
      id: string;
      item: DmNotePin;
      onActive: boolean;
      isSel: boolean;
      dist: number;
    } | null = null;

    for (let i = doc.layers.length - 1; i >= 0; i--) {
      const layer = doc.layers[i];
      if (!layer.visible || layer.locked || !layer.dmOnly || !layer.dmNotes?.length) continue;
      if (restrictToActiveFloor && layer.levelId !== doc.activeLevelId) continue;
      const onActive = doc.mode === "world" || layer.levelId === doc.activeLevelId;
      for (let ni = layer.dmNotes.length - 1; ni >= 0; ni--) {
        const note = layer.dmNotes[ni];
        const nx = cam.x + note.x * cam.cellPx;
        const ny = cam.y + note.y * cam.cellPx;
        const bounds = computeDmNotePinBounds(
          note,
          {
            x: nx,
            y: ny,
            scalePx: dmPinScale,
            style: dmPinDisplayStyle,
            pinNumber: numberMap.get(note.id),
          },
          measureCtx,
        );
        if (sx >= bounds.x0 && sx <= bounds.x1 && sy >= bounds.y0 && sy <= bounds.y1) {
          const isSel =
            selection?.kind === "dm_note" &&
            selection.layerId === layer.id &&
            selection.id === note.id;
          const dist = Math.hypot(sx - nx, sy - ny);
          const beatsBest =
            !best ||
            (isSel && !best.isSel) ||
            (isSel === best.isSel && onActive && !best.onActive) ||
            (isSel === best.isSel && onActive === best.onActive && dist < best.dist);
          if (beatsBest) {
            best = { kind: "dm_note", layerId: layer.id, id: note.id, item: note, onActive, isSel, dist };
          }
        }
      }
    }
    return best;
  };

  // Screen-space hit-test for the 4 direct on-canvas perimeter edge resize handles (North, South, West, East)
  const hitCanvasResizeEdgeHandle = (
    clientX: number,
    clientY: number,
  ): null | { edge: "top" | "bottom" | "left" | "right"; cursor: "ns-resize" | "ew-resize" } => {
    if (!canvasEdgeResizeMode || !canvasRef.current) return null;
    const rect = canvasRef.current.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const cam = camRef.current;
    const x0 = cam.x;
    const y0 = cam.y;
    const x1 = cam.x + doc.canvas.widthCells * cam.cellPx;
    const y1 = cam.y + doc.canvas.heightCells * cam.cellPx;
    const midX = (x0 + x1) * 0.5;
    const midY = (y0 + y1) * 0.5;

    // Generous hitboxes around each pill handle OR anywhere along the highlighted perimeter line
    if (Math.abs(sx - midX) <= 36 && Math.abs(sy - y0) <= 16) return { edge: "top", cursor: "ns-resize" };
    if (Math.abs(sx - midX) <= 36 && Math.abs(sy - y1) <= 16) return { edge: "bottom", cursor: "ns-resize" };
    if (Math.abs(sx - x0) <= 18 && Math.abs(sy - midY) <= 34) return { edge: "left", cursor: "ew-resize" };
    if (Math.abs(sx - x1) <= 18 && Math.abs(sy - midY) <= 34) return { edge: "right", cursor: "ew-resize" };
    if (sx >= x0 - 8 && sx <= x1 + 8 && Math.abs(sy - y0) <= 8) return { edge: "top", cursor: "ns-resize" };
    if (sx >= x0 - 8 && sx <= x1 + 8 && Math.abs(sy - y1) <= 8) return { edge: "bottom", cursor: "ns-resize" };
    if (sy >= y0 - 8 && sy <= y1 + 8 && Math.abs(sx - x0) <= 8) return { edge: "left", cursor: "ew-resize" };
    if (sy >= y0 - 8 && sy <= y1 + 8 && Math.abs(sx - x1) <= 8) return { edge: "right", cursor: "ew-resize" };
    return null;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button === 2) return; // Handled by onContextMenu
    // Release focus from sidebar sliders/buttons so Delete, Backspace, Ctrl+Z & hotkeys work immediately!
    if (document.activeElement instanceof HTMLElement && document.activeElement !== canvasRef.current) {
      document.activeElement.blur();
    }
    const gridPt = screenToGrid(e.clientX, e.clientY);
    const effectiveSnap = e.altKey ? "free" : snapMode;
    const snapped = snapPoint(gridPt, effectiveSnap);
    const st = useDocumentStore.getState();

    // Direct On-Canvas Perimeter Edge Resize drag!
    if (st.canvasEdgeResizeMode && e.button === 0 && !spaceDown) {
      const edgeHit = hitCanvasResizeEdgeHandle(e.clientX, e.clientY);
      if (edgeHit) {
        dragRef.current = {
          mode: "canvas_edge_resize",
          startScreenX: e.clientX,
          startScreenY: e.clientY,
          camStartX: camRef.current.x,
          camStartY: camRef.current.y,
          objStartX: 0,
          objStartY: 0,
          vertexIndex: -1,
          origPoints: [],
          hasMoved: false,
          terrainPoints: [],
          canvasResizeEdge: edgeHit.edge,
          canvasResizeDelta: 0,
        };
        e.currentTarget.setPointerCapture(e.pointerId);
        bumpRender();
        return;
      }
      return;
    }

    // Eyedropper mode: sample exact pixel color directly off the live map canvas!
    if (st.eyedropperTarget && e.button === 0 && !spaceDown) {
      const canvas = canvasRef.current;
      if (canvas) {
        const rect = canvas.getBoundingClientRect();
        const dpr = canvas.width / Math.max(1, rect.width);
        const px = Math.max(0, Math.min(canvas.width - 1, Math.round((e.clientX - rect.left) * dpr)));
        const py = Math.max(0, Math.min(canvas.height - 1, Math.round((e.clientY - rect.top) * dpr)));
        const cctx = canvas.getContext("2d");
        if (cctx) {
          try {
            const [r, g, b] = cctx.getImageData(px, py, 1, 1).data;
            const hex =
              "#" +
              [r, g, b]
                .map((v) => v.toString(16).padStart(2, "0"))
                .join("")
                .toUpperCase();
            st.applyEyedropperColor(hex);
            return;
          } catch {
            st.setEyedropperTarget(null);
          }
        }
      }
      st.setEyedropperTarget(null);
      return;
    }

    // Middle-mouse or Space+Click pans canvas
    if (e.button === 1 || spaceDown) {
      dragRef.current = {
        mode: "pan",
        startScreenX: e.clientX,
        startScreenY: e.clientY,
        camStartX: camRef.current.x,
        camStartY: camRef.current.y,
        objStartX: 0,
        objStartY: 0,
        vertexIndex: -1,
        origPoints: [],
        hasMoved: false,
        terrainPoints: [],
      };
      e.currentTarget.setPointerCapture(e.pointerId);
      return;
    }

    // Guided 2-Point Landmark Auto-Align clicks (Space+Pan & Wheel-Zoom remain usable!)
    if (dmViewMode && st.referenceAlignState && e.button === 0) {
      st.recordReferenceAlignClick(gridPt);
      bumpRender();
      return;
    }

    // Split-Curtain Wipe draggable divider handle (everything else passes straight through to map tools!)
    if (
      activeReferenceOverlay &&
      activeReferenceOverlay.displayMode === "curtain" &&
      e.button === 0
    ) {
      const rect = e.currentTarget.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      if (
        hitTestCurtainDivider({ x: sx, y: sy }, activeReferenceOverlay, {
          w: rect.width,
          h: rect.height,
        })
      ) {
        dragRef.current = {
          mode: "ref_curtain",
          startScreenX: e.clientX,
          startScreenY: e.clientY,
          camStartX: camRef.current.x,
          camStartY: camRef.current.y,
          objStartX: 0,
          objStartY: 0,
          vertexIndex: -1,
          origPoints: [],
          hasMoved: false,
          terrainPoints: [],
        };
        e.currentTarget.setPointerCapture(e.pointerId);
        bumpRender();
        return;
      }
    }

    // Unlocked Reference Overlay direct on-canvas Drag / Corner Scale / Rotate handles
    if (activeReferenceOverlay && !activeReferenceOverlay.locked && e.button === 0) {
      const rect = e.currentTarget.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const hit = hitTestReferenceOverlayHandles(
        { x: sx, y: sy },
        activeReferenceOverlay,
        camRef.current,
      );
      if (hit) {
        st.checkpointHistory();
        const cx = camRef.current.x + activeReferenceOverlay.centerXCells * camRef.current.cellPx;
        const cy = camRef.current.y + activeReferenceOverlay.centerYCells * camRef.current.cellPx;
        dragRef.current = {
          mode: hit === "body" ? "ref_move" : hit === "rotate" ? "ref_rotate" : "ref_scale",
          startScreenX: e.clientX,
          startScreenY: e.clientY,
          camStartX: camRef.current.x,
          camStartY: camRef.current.y,
          objStartX: activeReferenceOverlay.centerXCells,
          objStartY: activeReferenceOverlay.centerYCells,
          startDistPx: Math.max(8, Math.hypot(sx - cx, sy - cy)),
          vertexIndex: -1,
          origPoints: [],
          hasMoved: false,
          terrainPoints: [],
          refHandle: hit,
          refStartOverlay: {
            centerXCells: activeReferenceOverlay.centerXCells,
            centerYCells: activeReferenceOverlay.centerYCells,
            widthCells: activeReferenceOverlay.widthCells,
            heightCells: activeReferenceOverlay.heightCells,
            rotationDeg: activeReferenceOverlay.rotationDeg,
          },
          refStartAngleRad: Math.atan2(sy - cy, sx - cx),
        };
        e.currentTarget.setPointerCapture(e.pointerId);
        bumpRender();
        return;
      }
    }

    if (activeTool === "select") {
      // 0a0. Check interactive Width / Fade / Slide handles on currently selected Cave Entrance FIRST!
      const entHandle = hitSelectedEntranceHandle(e.clientX, e.clientY);
      if (entHandle) {
        dragRef.current = {
          mode:
            entHandle.kind === "fade"
              ? "cave_entrance_fade"
              : entHandle.kind === "width"
                ? "cave_entrance_width"
                : "cave_entrance_move",
          startScreenX: e.clientX,
          startScreenY: e.clientY,
          camStartX: 0,
          camStartY: 0,
          objStartX: entHandle.ent.x,
          objStartY: entHandle.ent.y,
          vertexIndex: -1,
          origPoints: [],
          hasMoved: false,
          terrainPoints: [],
        };
        e.currentTarget.setPointerCapture(e.pointerId);
        bumpRender();
        return;
      }

      // 0a. Check interactive Radius / Aim handles on currently selected Light FIRST!
      const ltHandle = hitSelectedLightHandle(e.clientX, e.clientY);
      if (ltHandle) {
        dragRef.current = {
          mode:
            ltHandle.kind === "aim"
              ? "light_aim"
              : ltHandle.kind === "cone"
                ? "light_cone"
                : "light_radius",
          startScreenX: e.clientX,
          startScreenY: e.clientY,
          camStartX: 0,
          camStartY: 0,
          objStartX: ltHandle.light.x,
          objStartY: ltHandle.light.y,
          vertexIndex: -1,
          origPoints: [],
          hasMoved: false,
          terrainPoints: [],
        };
        e.currentTarget.setPointerCapture(e.pointerId);
        bumpRender();
        return;
      }

      // 0b. Check interactive Rotation Knob, Purple Center Morph Point & 4 Corner Scale Handles on currently selected Object FIRST!
      const objHandle = hitSelectedObjectHandle(e.clientX, e.clientY);
      if (objHandle && selection) {
        if (objHandle.kind === "morph" && e.altKey) {
          const stNow = useDocumentStore.getState();
          if (hasActiveObjectMorph(objHandle.obj)) {
            stNow.updateObjectStamp(selection.layerId, selection.id, { morph: undefined }, true);
            stNow.pushToast("Reset asset morph to flat");
          }
          stNow.setActiveMorphObjectId(null);
          bumpRender();
          return;
        }
        const rect = canvasRef.current!.getBoundingClientRect();
        const startDistPx = Math.max(
          8,
          Math.hypot(e.clientX - rect.left - objHandle.cx, e.clientY - rect.top - objHandle.cy),
        );
        dragRef.current = {
          mode:
            objHandle.kind === "rotate"
              ? "obj_rotate"
              : objHandle.kind === "morph"
                ? "obj_morph"
                : "obj_scale",
          startScreenX: e.clientX,
          startScreenY: e.clientY,
          camStartX: 0,
          camStartY: 0,
          objStartX: objHandle.obj.x,
          objStartY: objHandle.obj.y,
          origWidth: objHandle.obj.widthCells,
          origHeight: objHandle.obj.heightCells,
          origRotation: objHandle.obj.rotationRad,
          origMorph: objHandle.obj.morph ? { ...objHandle.obj.morph } : undefined,
          morphFlipX: objHandle.obj.flipX,
          morphFlipY: objHandle.obj.flipY,
          startDistPx,
          vertexIndex: -1,
          origPoints: [],
          hasMoved: false,
          terrainPoints: [],
        };
        e.currentTarget.setPointerCapture(e.pointerId);
        bumpRender();
        return;
      }

      // 0b-lbl. Check interactive Rotate Knob & Edit Pill on currently selected World Label!
      const lblHandle = hitSelectedWorldLabelHandle(e.clientX, e.clientY);
      if (lblHandle) {
        if (lblHandle.kind === "edit") {
          setInlineLabelEdit({ id: lblHandle.label.id, text: lblHandle.label.text });
          return;
        }
        const rect = canvasRef.current!.getBoundingClientRect();
        const sx = e.clientX - rect.left;
        const sy = e.clientY - rect.top;
        dragRef.current = {
          mode: "world_label_rotate",
          startScreenX: e.clientX,
          startScreenY: e.clientY,
          camStartX: 0,
          camStartY: 0,
          objStartX: lblHandle.label.x,
          objStartY: lblHandle.label.y,
          origRotation: lblHandle.label.rotationDeg,
          groupStartAngleRad: Math.atan2(sy - lblHandle.anchorY, sx - lblHandle.anchorX),
          vertexIndex: -1,
          origPoints: [],
          hasMoved: false,
          terrainPoints: [],
        };
        e.currentTarget.setPointerCapture(e.pointerId);
        bumpRender();
        return;
      }

      // 0b-ov. Check interactive Bottom-Right Resize Handle on currently selected World Overlay (Scale Bar / Travel Legend / Compass Rose)
      const ovScaleHandle = hitSelectedWorldOverlayScaleHandle(e.clientX, e.clientY);
      if (ovScaleHandle) {
        const rect = canvasRef.current!.getBoundingClientRect();
        const sx = e.clientX - rect.left;
        const sy = e.clientY - rect.top;
        const cam = camRef.current;
        const anchorScrX = cam.x + ovScaleHandle.anchorX * cam.cellPx;
        const anchorScrY = cam.y + ovScaleHandle.anchorY * cam.cellPx;
        const startDistPx = Math.max(12, Math.hypot(sx - anchorScrX, sy - anchorScrY));
        dragRef.current = {
          mode: "world_overlay_scale",
          startScreenX: e.clientX,
          startScreenY: e.clientY,
          camStartX: 0,
          camStartY: 0,
          objStartX: ovScaleHandle.anchorX,
          objStartY: ovScaleHandle.anchorY,
          startDistPx,
          vertexIndex: -1,
          origPoints: [],
          hasMoved: false,
          terrainPoints: [],
          worldOverlayKind: ovScaleHandle.kind,
          worldOverlayOrigScale: ovScaleHandle.origScale,
          worldOverlayAnchorX: ovScaleHandle.anchorX,
          worldOverlayAnchorY: ovScaleHandle.anchorY,
        };
        e.currentTarget.setPointerCapture(e.pointerId);
        bumpRender();
        return;
      }

      // 0b-group. Check interactive Rotation Knob & 4 Corner Scale Handles on Unified Group Selection Frame!
      const groupHandle = hitMultiSelectedGroupHandle(e.clientX, e.clientY);
      if (groupHandle && (groupHandle.kind === "rotate" || groupHandle.kind === "scale")) {
        const rect = canvasRef.current!.getBoundingClientRect();
        const sx = e.clientX - rect.left;
        const sy = e.clientY - rect.top;
        dragRef.current = {
          mode: groupHandle.kind === "rotate" ? "multi_rotate" : "multi_scale",
          startScreenX: e.clientX,
          startScreenY: e.clientY,
          camStartX: 0,
          camStartY: 0,
          objStartX: groupHandle.bounds.cx,
          objStartY: groupHandle.bounds.cy,
          groupStartBounds: groupHandle.bounds,
          groupStartAngleRad: Math.atan2(sy - groupHandle.cyScr, sx - groupHandle.cxScr),
          groupScaleAnchor: groupHandle.kind === "scale" ? groupHandle.anchor : undefined,
          groupScaleCorner: groupHandle.kind === "scale" ? groupHandle.corner : undefined,
          vertexIndex: -1,
          origPoints: [],
          hasMoved: false,
          terrainPoints: [],
        };
        e.currentTarget.setPointerCapture(e.pointerId);
        bumpRender();
        return;
      }

      // 0c. Check interactive Eave-Span Width Handles on currently selected Roof!
      const roofWidthHit = hitSelectedRoofWidthHandle(e.clientX, e.clientY);
      if (roofWidthHit && selection?.kind === "roof") {
        dragRef.current = {
          mode: "roof_width",
          startScreenX: e.clientX,
          startScreenY: e.clientY,
          camStartX: 0,
          camStartY: 0,
          objStartX: 0,
          objStartY: 0,
          origWidth: roofWidthHit.roof.widthCells,
          roofAnchor: roofWidthHit.anchor,
          roofNormal: roofWidthHit.normal,
          roofSide: roofWidthHit.side,
          vertexIndex: -1,
          origPoints: [],
          hasMoved: false,
          terrainPoints: [],
        };
        e.currentTarget.setPointerCapture(e.pointerId);
        bumpRender();
        return;
      }

      // 0d. Check interactive Gold Rotate Anchor on currently selected Wall!
      const wallRotateHit = hitSelectedWallRotateHandle(e.clientX, e.clientY);
      if (wallRotateHit && selection?.kind === "wall") {
        const rect = canvasRef.current!.getBoundingClientRect();
        const sx = e.clientX - rect.left;
        const sy = e.clientY - rect.top;
        const startAngle = Math.atan2(
          sy - wallRotateHit.gz.pivotScr.y,
          sx - wallRotateHit.gz.pivotScr.x,
        );
        dragRef.current = {
          mode: "wall_rotate",
          startScreenX: e.clientX,
          startScreenY: e.clientY,
          camStartX: 0,
          camStartY: 0,
          objStartX: 0,
          objStartY: 0,
          vertexIndex: -1,
          origPoints: wallRotateHit.wall.points.map((pt) => ({ ...pt })),
          wallRotatePivot: { x: wallRotateHit.bounds.cx, y: wallRotateHit.bounds.cy },
          wallRotateStartAngle: startAngle,
          wallRotateDeltaRad: 0,
          wallRotateOrigBounds: wallRotateHit.bounds,
          wallRotateFlipBottom: wallRotateHit.gz.flipBottom,
          hasMoved: false,
          terrainPoints: [],
        };
        e.currentTarget.setPointerCapture(e.pointerId);
        bumpRender();
        return;
      }

      // 1. Check draggable vertex & per-section curve/midpoint handles on ANY selected Wall, Line, Water, Roof, or World shape!
      const handleHit = hitSelectedPolyHandle(e.clientX, e.clientY);
      if (handleHit && selection) {
        if (handleHit.kind === "vertex") {
          const minPts = handleHit.curveEnt ? handleHit.curveEnt.minPoints : 2;
          // Alt+Click removes a vertex cleanly while preserving curves on remaining sections!
          if (e.altKey && handleHit.points.length > minPts) {
            if (handleHit.curveEnt) {
              const removed = removeWallVertexWithCurves(handleHit.curveEnt, handleHit.index);
              patchCurveEditablePoints(st, selection, removed.points, removed.segmentCurves, true);
              st.setSelectedWallSegmentIndex(null);
            } else {
              const nextPts = handleHit.points.filter((_, idx) => idx !== handleHit.index);
              if (selection.kind === "roof") {
                st.updateRoof(selection.layerId, selection.id, { points: nextPts }, true);
              }
            }
            st.pushToast("Removed vertex point");
            return;
          }
          // Snapshot starting vertices cleanly without mutating Zustand on pointerdown (0 phantom Undo entries & 0 click stutter!)
          const clonedPts = handleHit.points.map((pt) => ({ ...pt }));
          dragRef.current = {
            mode: "vertex",
            startScreenX: e.clientX,
            startScreenY: e.clientY,
            camStartX: 0,
            camStartY: 0,
            objStartX: 0,
            objStartY: 0,
            vertexIndex: handleHit.index,
            origPoints: clonedPts,
            hasMoved: false,
            terrainPoints: [],
          };
          e.currentTarget.setPointerCapture(e.pointerId);
          return;
        }
        if (handleHit.kind === "wall_edge") {
          st.setSelectedWallSegmentIndex(handleHit.segIndex);
          const startAsCurve = handleHit.isCurved || e.shiftKey;
          dragRef.current = {
            mode: startAsCurve ? "wall_curve" : "wall_mid_pending",
            startScreenX: e.clientX,
            startScreenY: e.clientY,
            camStartX: 0,
            camStartY: 0,
            objStartX: 0,
            objStartY: 0,
            vertexIndex: -1,
            origPoints: handleHit.points.map((pt) => ({ ...pt })),
            wallSegIndex: handleHit.segIndex,
            wallEdgeA: { ...handleHit.a },
            wallEdgeB: { ...handleHit.b },
            hasMoved: false,
            terrainPoints: [],
          };
          e.currentTarget.setPointerCapture(e.pointerId);
          bumpRender();
          return;
        }
      }

      // 2. Hit-test map entities (respecting Battlemap Selection Filter when active!)
      const bmSelectFilter = doc.mode !== "world" ? st.battlemapSelectFilter : "all";
      const visibleDmNoteHit =
        bmSelectFilter === "all" || bmSelectFilter === "dm_note"
          ? hitDmNoteScreen(e.clientX, e.clientY)
          : null;
      const visibleLightHit =
        !visibleDmNoteHit &&
        areLightBadgesVisible() &&
        (bmSelectFilter === "all" || bmSelectFilter === "light")
          ? hitLightNodeScreen(e.clientX, e.clientY)
          : null;
      const hit = visibleDmNoteHit ?? visibleLightHit ?? hitTestGrid(gridPt, true);
      if (hit) {
        if (hit.kind === "object" && e.shiftKey) {
          const seed =
            st.multiSelectedObjects.length === 0 && st.selection?.kind === "object"
              ? [{ layerId: st.selection.layerId, id: st.selection.id }]
              : st.multiSelectedObjects;
          const exists = seed.some((m) => m.layerId === hit.layerId && m.id === hit.id);
          const next = exists
            ? seed.filter((m) => !(m.layerId === hit.layerId && m.id === hit.id))
            : [...seed, { layerId: hit.layerId, id: hit.id }];
          if (next.length === 1) {
            st.setMultiSelectedObjects([]);
            st.setSelection({ kind: "object", layerId: next[0].layerId, id: next[0].id });
          } else {
            st.setSelection(null);
            st.setMultiSelectedObjects(next);
          }
          return;
        }
        if (isMultiWorldEntityKind(hit.kind) && e.shiftKey) {
          const seed: MultiWorldEntityRef[] =
            st.multiSelectedWorldEntities.length === 0 &&
            st.selection &&
            isMultiWorldEntityKind(st.selection.kind)
              ? [{ kind: st.selection.kind, layerId: st.selection.layerId, id: st.selection.id }]
              : st.multiSelectedWorldEntities;
          const exists = seed.some(
            (m) => m.kind === hit.kind && m.layerId === hit.layerId && m.id === hit.id,
          );
          const next = exists
            ? seed.filter(
                (m) => !(m.kind === hit.kind && m.layerId === hit.layerId && m.id === hit.id),
              )
            : [...seed, { kind: hit.kind, layerId: hit.layerId, id: hit.id }];
          if (st.multiSelectedObjects.length > 0) st.setMultiSelectedObjects([]);
          if (next.length === 1) {
            st.setMultiSelectedWorldEntities([]);
            st.setSelection({
              kind: next[0].kind,
              layerId: next[0].layerId,
              id: next[0].id,
            });
          } else {
            st.setSelection(null);
            st.setMultiSelectedWorldEntities(next);
          }
          return;
        }
        if (
          isMultiWorldEntityKind(hit.kind) &&
          st.multiSelectedWorldEntities.length >= 2 &&
          st.multiSelectedWorldEntities.some(
            (m) => m.kind === hit.kind && m.layerId === hit.layerId && m.id === hit.id,
          )
        ) {
          dragRef.current = {
            mode: "world_multi_move",
            startScreenX: e.clientX,
            startScreenY: e.clientY,
            camStartX: 0,
            camStartY: 0,
            objStartX: gridPt.x,
            objStartY: gridPt.y,
            vertexIndex: -1,
            origPoints: [],
            hasMoved: false,
            terrainPoints: [],
            multiLastPt: gridPt,
          };
          e.currentTarget.setPointerCapture(e.pointerId);
          return;
        }
        if (
          hit.kind === "object" &&
          st.multiSelectedObjects.length >= 1 &&
          st.multiSelectedObjects.some((m) => m.layerId === hit.layerId && m.id === hit.id)
        ) {
          dragRef.current = {
            mode: "multi_move",
            startScreenX: e.clientX,
            startScreenY: e.clientY,
            camStartX: 0,
            camStartY: 0,
            objStartX: hit.item.x,
            objStartY: hit.item.y,
            vertexIndex: -1,
            origPoints: [],
            hasMoved: false,
            terrainPoints: [],
            multiLastPt: gridPt,
          };
          e.currentTarget.setPointerCapture(e.pointerId);
          return;
        }
        if (st.multiSelectedObjects.length > 0) {
          st.setMultiSelectedObjects([]);
        }
        if (st.multiSelectedWorldEntities.length > 0) {
          st.setMultiSelectedWorldEntities([]);
        }
        const nextSel: SelectionRef = { kind: hit.kind, layerId: hit.layerId, id: hit.id };
        st.setSelection(nextSel);
        if (hit.kind !== "dm_note" && st.dmNoteEditorTarget) {
          st.openDmNoteEditor(null);
        }
        const clickedCurveEnt = resolveCurveEditableEntity(doc, nextSel);
        if (clickedCurveEnt) {
          const edgeHit = distanceToWall(gridPt, clickedCurveEnt);
          if (edgeHit.segmentIndex >= 0) {
            st.setSelectedWallSegmentIndex(edgeHit.segmentIndex);
          }
        }
        if (
          hit.kind === "object" ||
          hit.kind === "light" ||
          hit.kind === "portal" ||
          hit.kind === "dm_note" ||
          hit.kind === "world_label" ||
          hit.kind === "world_pin"
        ) {
          if (hit.kind === "object" && hit.item.locked) return;
          if (hit.kind === "portal" && hit.item.locked) return;
          dragRef.current = {
            mode: "move",
            startScreenX: e.clientX,
            startScreenY: e.clientY,
            camStartX: 0,
            camStartY: 0,
            objStartX: hit.item.x,
            objStartY: hit.item.y,
            origWidth: 1,
            origHeight: 1,
            origRotation: 0,
            startDistPx: 1,
            vertexIndex: -1,
            origPoints: [],
            hasMoved: false,
            terrainPoints: [],
          };
          e.currentTarget.setPointerCapture(e.pointerId);
        } else if (hit.kind === "world_overlay") {
          startWorldOverlayMoveDrag(hit.item, e);
        } else if (hit.kind === "cave_entrance") {
          dragRef.current = {
            mode: "cave_entrance_move",
            startScreenX: e.clientX,
            startScreenY: e.clientY,
            camStartX: 0,
            camStartY: 0,
            objStartX: hit.item.x,
            objStartY: hit.item.y,
            vertexIndex: -1,
            origPoints: [],
            hasMoved: false,
            terrainPoints: [],
          };
          e.currentTarget.setPointerCapture(e.pointerId);
        } else if (
          hit.kind === "wall" ||
          hit.kind === "path" ||
          hit.kind === "water" ||
          hit.kind === "roof" ||
          hit.kind === "world_river" ||
          hit.kind === "world_trail" ||
          hit.kind === "world_region"
        ) {
          const origPts =
            hit.kind === "world_region"
              ? hit.item.polygon.map((pt) => ({ ...pt }))
              : hit.item.points.map((pt) => ({ ...pt }));
          dragRef.current = {
            mode: "poly_move",
            startScreenX: e.clientX,
            startScreenY: e.clientY,
            camStartX: 0,
            camStartY: 0,
            objStartX: 0,
            objStartY: 0,
            origWidth: 1,
            origHeight: 1,
            origRotation: 0,
            startDistPx: 1,
            vertexIndex: -1,
            origPoints: origPts,
            hasMoved: false,
            terrainPoints: [],
          };
          e.currentTarget.setPointerCapture(e.pointerId);
        }
      } else {
        if (doc.mode === "world" && (st.worldSelectFilter === "all" || st.worldSelectFilter === "world_label")) {
          const lockedCheck = hitTestWorldLabelForTool(gridPt);
          if (lockedCheck?.status === "locked") {
            notifyLockedWorldLabelsLayer(lockedCheck.layerName);
          } else {
            const lockedOv = hitTestWorldOverlayForCanvas(gridPt);
            if (lockedOv?.status === "locked") {
              notifyLockedWorldLabelsLayer(lockedOv.layerName);
            }
          }
        }
        const activeFilterNow = doc.mode === "world" ? st.worldSelectFilter : st.battlemapSelectFilter;
        let pendingFilterHint: string | undefined;
        if (activeFilterNow !== "all") {
          const blockedHit = hitTestGrid(gridPt, true, true);
          if (blockedHit) {
            const filterNames: Record<string, string> = {
              object: doc.mode === "world" ? "Symbols" : "Props",
              wall: "Walls",
              portal: "Doors",
              path: "Paths",
              water: "Water",
              roof: "Roofs",
              light: "Lights",
              dm_note: "Notes",
              scatter: "Scatter",
              world_label: "Labels",
              world_pin: "Pins",
              world_river: "Rivers",
              world_trail: "Trails",
              world_region: "Regions",
              world_overlay: "Ornaments",
            };
            const hitNames: Record<string, string> = {
              object: doc.mode === "world" ? "Symbols" : "Props",
              wall: "Walls",
              portal: "Doors",
              path: "Paths",
              water: "Water",
              roof: "Roofs",
              light: "Lights",
              dm_note: "Notes",
              scatter: "Scatter",
              cave_entrance: "Cave Entrances",
              world_label: "Labels",
              world_pin: "Pins",
              world_river: "Rivers",
              world_trail: "Trails",
              world_region: "Regions",
              world_overlay: "Ornaments",
            };
            const fLabel = filterNames[activeFilterNow] ?? activeFilterNow;
            const hLabel = hitNames[blockedHit.kind] ?? "items";
            pendingFilterHint = `Selection Filter is set to "${fLabel}" — click "Filter: ${fLabel} ×" at the top (or press Esc) to select ${hLabel}`;
          }
        }
        // Dragging empty interior of an active unified Group Frame moves the whole group smoothly!
        if (!e.shiftKey && groupHandle?.kind === "interior" && st.multiSelectedObjects.length >= 2) {
          dragRef.current = {
            mode: "multi_move",
            startScreenX: e.clientX,
            startScreenY: e.clientY,
            camStartX: 0,
            camStartY: 0,
            objStartX: groupHandle.bounds.cx,
            objStartY: groupHandle.bounds.cy,
            vertexIndex: -1,
            origPoints: [],
            hasMoved: false,
            terrainPoints: [],
            multiLastPt: gridPt,
          };
          e.currentTarget.setPointerCapture(e.pointerId);
          return;
        }
        // Dragging empty interior of an active World Entity Group Frame moves the whole group smoothly!
        if (!e.shiftKey && doc.mode === "world" && st.multiSelectedWorldEntities.length >= 2) {
          const wBounds = getWorldEntitiesBounds(doc, st.multiSelectedWorldEntities);
          if (
            wBounds &&
            gridPt.x >= wBounds.minX &&
            gridPt.x <= wBounds.maxX &&
            gridPt.y >= wBounds.minY &&
            gridPt.y <= wBounds.maxY
          ) {
            dragRef.current = {
              mode: "world_multi_move",
              startScreenX: e.clientX,
              startScreenY: e.clientY,
              camStartX: 0,
              camStartY: 0,
              objStartX: gridPt.x,
              objStartY: gridPt.y,
              vertexIndex: -1,
              origPoints: [],
              hasMoved: false,
              terrainPoints: [],
              multiLastPt: gridPt,
            };
            e.currentTarget.setPointerCapture(e.pointerId);
            return;
          }
        }
        const marqueeBase = e.shiftKey
          ? st.multiSelectedObjects.length > 0
            ? [...st.multiSelectedObjects]
            : st.selection?.kind === "object"
              ? [{ layerId: st.selection.layerId, id: st.selection.id }]
              : []
          : [];
        const marqueeWorldBase: MultiWorldEntityRef[] = e.shiftKey
          ? st.multiSelectedWorldEntities.length > 0
            ? [...st.multiSelectedWorldEntities]
            : st.selection && isMultiWorldEntityKind(st.selection.kind)
              ? [{ kind: st.selection.kind, layerId: st.selection.layerId, id: st.selection.id }]
              : []
          : [];
        if (!e.shiftKey) {
          st.setSelection(null);
          if (st.multiSelectedObjects.length > 0) {
            st.setMultiSelectedObjects([]);
          }
          if (st.multiSelectedWorldEntities.length > 0) {
            st.setMultiSelectedWorldEntities([]);
          }
        }
        if (st.dmNoteEditorTarget) st.openDmNoteEditor(null);
        dragRef.current = {
          mode: "marquee_select",
          startScreenX: e.clientX,
          startScreenY: e.clientY,
          camStartX: 0,
          camStartY: 0,
          objStartX: 0,
          objStartY: 0,
          vertexIndex: -1,
          origPoints: [],
          hasMoved: false,
          terrainPoints: [],
          rectStart: gridPt,
          rectEnd: gridPt,
          marqueeAdditive: e.shiftKey,
          marqueeBaseSelection: marqueeBase,
          marqueeWorldBaseSelection: marqueeWorldBase,
          pendingFilterHint,
        };
        e.currentTarget.setPointerCapture(e.pointerId);
      }
      return;
    }

    // ── World Atlas Studio v1.5 Tools ──
    if (activeTool === "world_land" && doc.world) {
      // Raw Image Reference Magic Coastline & Lake Helper (1-Click Fill / 2-Click Livewire)
      if (st.worldLandTraceMode === "magic_fill") {
        const plate = getReferencePixelPlate();
        if (!plate) {
          st.pushToast("Load a Reference Overlay image first to use Magic Fill.", "warning");
          return;
        }
        const clickPx = worldCellToReferencePixel(
          gridPt,
          plate.overlay,
          plate.width,
          plate.height,
        );
        const fillRes = magicFillRegionOnRaster(plate.rgba, plate.width, plate.height, clickPx, {
          mode: st.worldLandMagicAction === "raise_land" ? "enclosure" : "color_flood",
          toleranceDeltaE: st.worldLandMagicTolerance,
        });
        if (!fillRes || fillRes.polygonPx.length < 3) {
          st.pushToast("No distinct island, bay, or lake found at click — adjust Sensitivity.", "info");
          return;
        }
        const polyCells = fillRes.polygonPx.map((p) =>
          referencePixelToWorldCell(p, plate.overlay, plate.width, plate.height),
        );
        let action: WorldMaskPatchAction = st.worldLandMagicAction;
        if (e.altKey) {
          action =
            action === "raise_land"
              ? "carve_ocean"
              : action === "carve_ocean"
                ? "raise_land"
                : action === "stamp_lake"
                  ? "erase_lake"
                  : "stamp_lake";
        }
        const labelByAction: Record<WorldMaskPatchAction, string> = {
          raise_land: "Magic-filled island / landmass from reference",
          carve_ocean: "Magic-carved ocean bay from reference",
          stamp_lake: "Magic-stamped lake basin from reference",
          erase_lake: "Magic-erased lake region",
        };
        st.applyWorldMaskRegionPatch(
          polyCells,
          action,
          st.worldLandMagicFeather,
          labelByAction[action],
        );
        bumpRender();
        return;
      }

      if (st.worldLandTraceMode === "livewire") {
        const plate = getReferencePixelPlate();
        if (!plate) {
          st.pushToast("Load a Reference Overlay image first to use Coastline Livewire.", "warning");
          return;
        }
        if (draftPoints.length >= 3) {
          const firstPt = draftPoints[0];
          if (Math.hypot(gridPt.x - firstPt.x, gridPt.y - firstPt.y) <= 0.65) {
            commitDraft(true);
            return;
          }
        }
        if (draftPoints.length === 0) {
          magicCoastSegsRef.current = [];
          magicHoverPreviewRef.current = null;
          setDraftPoints([gridPt]);
          bumpRender();
          return;
        }
        const prevAnchor = draftPoints[draftPoints.length - 1];
        const prevPx = worldCellToReferencePixel(
          prevAnchor,
          plate.overlay,
          plate.width,
          plate.height,
        );
        const nextPx = worldCellToReferencePixel(gridPt, plate.overlay, plate.width, plate.height);
        const segPx = traceCoastlineLivewire(plate.rgba, plate.width, plate.height, prevPx, nextPx, {
          maxRoiSide: 420,
        });
        const segCells = segPx.map((p) =>
          referencePixelToWorldCell(p, plate.overlay, plate.width, plate.height),
        );
        magicCoastSegsRef.current = [...magicCoastSegsRef.current, segCells];
        magicHoverPreviewRef.current = null;
        setDraftPoints((prev) => [...prev, gridPt]);
        bumpRender();
        return;
      }

      const effectiveMode: WorldLandBrushMode =
        e.altKey && st.worldLandMode === "raise"
          ? "lower"
          : e.altKey && st.worldLandMode === "lower"
            ? "raise"
            : st.worldLandMode;
      const liveSess = createLiveWorldSculptSession(
        doc.id,
        doc.activeLevelId || "default",
        doc.world,
        doc.canvas.widthCells,
        doc.canvas.heightCells,
      );
      // Lock live viewport bounds to the existing warm viewport cache (same overscan & Hi-DPI scale)
      // so `cachedWorldForeground` stays aligned across pointer-down, drag, and pointer-up!
      const curCache = viewportCacheRef.current;
      const wrapEl = wrapRef.current;
      const curCam = camRef.current;
      const curDpr = Math.min(window.devicePixelRatio || 1, 2);
      let lockedVp:
        | {
            rx0: number;
            ry0: number;
            rx1: number;
            ry1: number;
            bw: number;
            bh: number;
            bufScale: number;
          }
        | undefined;
      if (wrapEl) {
        const cwNow = wrapEl.clientWidth;
        const chNow = wrapEl.clientHeight;
        const visMinXNow = Math.max(0, -curCam.x / curCam.cellPx);
        const visMinYNow = Math.max(0, -curCam.y / curCam.cellPx);
        const visMaxXNow = Math.min(doc.canvas.widthCells, (cwNow - curCam.x) / curCam.cellPx);
        const visMaxYNow = Math.min(doc.canvas.heightCells, (chNow - curCam.y) / curCam.cellPx);
        if (
          curCache &&
          curCache.mode === "world" &&
          Math.abs(curCache.cellPx - curCam.cellPx) < 0.005 &&
          Math.abs(curCache.dpr - curDpr) < 0.01 &&
          curCache.cellX0 <= visMinXNow + 0.01 &&
          curCache.cellY0 <= visMinYNow + 0.01 &&
          curCache.cellX1 >= visMaxXNow - 0.01 &&
          curCache.cellY1 >= visMaxYNow - 0.01 &&
          curCache.canvas.width > 0 &&
          curCache.canvas.width <= 2048 &&
          curCache.canvas.height > 0 &&
          curCache.canvas.height <= 2048
        ) {
          const rx0 = Math.round(curCache.cellX0 * curCam.cellPx);
          const ry0 = Math.round(curCache.cellY0 * curCam.cellPx);
          const rx1 = Math.max(rx0 + 1, Math.round(curCache.cellX1 * curCam.cellPx));
          const ry1 = Math.max(ry0 + 1, Math.round(curCache.cellY1 * curCam.cellPx));
          lockedVp = {
            rx0,
            ry0,
            rx1,
            ry1,
            bw: curCache.canvas.width,
            bh: curCache.canvas.height,
            bufScale: curCache.canvas.width / Math.max(1, rx1 - rx0),
          };
          lastWorldSculptLockedViewportRef.current = {
            docId: doc.id,
            camX: curCam.x,
            camY: curCam.y,
            cellPx: curCam.cellPx,
            dpr: curDpr,
            ...lockedVp,
          };
        }
      }
      dragRef.current = {
        mode: "world_land",
        startScreenX: e.clientX,
        startScreenY: e.clientY,
        camStartX: 0,
        camStartY: 0,
        objStartX: 0,
        objStartY: 0,
        vertexIndex: -1,
        origPoints: [],
        hasMoved: false,
        terrainPoints: [gridPt],
        caveEraseHold: effectiveMode !== st.worldLandMode,
        liveWorldSculpt: liveSess,
        liveWorldSculptMode: effectiveMode,
        liveWorldSculptNeedsSettle: false,
        liveWorldSculptLockedViewport: lockedVp,
        lastWaterSentIdx: 0,
        lastWaterSculptMs: performance.now(),
      };
      e.currentTarget.setPointerCapture(e.pointerId);
      bumpRender();
      return;
    }

    if (activeTool === "world_biome" && doc.world) {
      const sampleLiveWorldCanvasColor = (): string => {
        let sampled = sampleWorldBiomeColor(doc.world!, gridPt);
        try {
          const cv = canvasRef.current;
          const ctx = cv?.getContext("2d");
          if (cv && ctx) {
            const rect = cv.getBoundingClientRect();
            const dpr = cv.width / Math.max(1, rect.width);
            const px = Math.max(1, Math.min(cv.width - 2, Math.round((e.clientX - rect.left) * dpr)));
            const py = Math.max(1, Math.min(cv.height - 2, Math.round((e.clientY - rect.top) * dpr)));
            // 3x3 averaged rendered-pixel readback smooths paper fiber noise and accurately samples
            // both live painted watercolor washes and active Reference Overlay / Split-Wipe areas!
            const pix = ctx.getImageData(px - 1, py - 1, 3, 3).data;
            let rSum = 0;
            let gSum = 0;
            let bSum = 0;
            let weight = 0;
            for (let i = 0; i < pix.length; i += 4) {
              if (pix[i + 3] > 20) {
                rSum += pix[i];
                gSum += pix[i + 1];
                bSum += pix[i + 2];
                weight++;
              }
            }
            if (weight > 0) {
              const r = Math.round(rSum / weight);
              const g = Math.round(gSum / weight);
              const b = Math.round(bSum / weight);
              sampled = `#${r.toString(16).padStart(2, "0")}${g.toString(16).padStart(2, "0")}${b.toString(16).padStart(2, "0")}`.toUpperCase();
            }
          }
        } catch {
          // Fallback to vector biome color sample
        }
        return sampled;
      };
      if (st.worldBiomeEyedropper || (e.altKey && !st.worldBiomeEraseMode)) {
        const sampledHex = sampleLiveWorldCanvasColor();
        st.setBrushParams({ worldBiomeColorHex: sampledHex, worldBiomeEyedropper: false });
        st.pushToast(`Sampled biome color ${sampledHex}`, "success");
        return;
      }
      const reqBiomeLayerKind: WorldCartographyLayerKind =
        st.worldBiomeTarget === "atmosphere" ? "world_fog" : "world_biomes";
      if (!hasWritableWorldCartographyLayer(reqBiomeLayerKind)) {
        const lyrTitle = reqBiomeLayerKind === "world_fog" ? "Atmosphere & Fog" : "Ground Biomes";
        st.pushToast(
          `${lyrTitle} layer is hidden or locked — enable & unlock it in Layers to paint`,
          "info",
        );
        return;
      }
      if (st.worldBiomeEraseMode) {
        const preEraseDoc = st.getActiveDoc();
        const didHit = st.eraseWorldBiomesInRadius(
          gridPt,
          st.worldBiomeRadiusCells,
          st.worldBiomeTarget,
          false,
        );
        if (didHit) {
          st.pushHistorySnapshot(preEraseDoc);
          triggerPaintBurst();
        }
        dragRef.current = {
          mode: "world_biome_erase",
          startScreenX: e.clientX,
          startScreenY: e.clientY,
          camStartX: 0,
          camStartY: 0,
          objStartX: 0,
          objStartY: 0,
          vertexIndex: -1,
          origPoints: [],
          hasMoved: false,
          terrainPoints: [gridPt],
          lastBiomeEraseMs: performance.now(),
          lastBiomeEraseIdx: 1,
          biomeErasePreDoc: didHit ? undefined : preEraseDoc,
          biomeEraseCheckpointed: didHit,
        };
        e.currentTarget.setPointerCapture(e.pointerId);
        bumpRender();
        return;
      }
      const blendHex = st.worldBiomeBlendSmudge ? sampleLiveWorldCanvasColor() : undefined;
      dragRef.current = {
        mode: "world_biome",
        startScreenX: e.clientX,
        startScreenY: e.clientY,
        camStartX: 0,
        camStartY: 0,
        objStartX: 0,
        objStartY: 0,
        vertexIndex: -1,
        origPoints: [],
        hasMoved: false,
        terrainPoints: [gridPt],
        worldBiomeSampledHex: blendHex,
        worldBiomeSeed: Math.floor(Math.random() * 99999),
        worldBiomeLastPreviewIdx: 0,
      };
      e.currentTarget.setPointerCapture(e.pointerId);
      bumpRender();
      return;
    }

    if (activeTool === "world_river" || activeTool === "world_trail" || activeTool === "world_region") {
      if (draftPoints.length === 0) {
        const reqKind: WorldCartographyLayerKind =
          activeTool === "world_river"
            ? "world_rivers"
            : activeTool === "world_trail"
              ? "world_trails"
              : "world_regions";
        if (!hasWritableWorldCartographyLayer(reqKind)) {
          const lyrLabel =
            reqKind === "world_rivers"
              ? "Rivers"
              : reqKind === "world_trails"
                ? "Roads & Trails"
                : "Political Regions";
          st.pushToast(
            `${lyrLabel} layer is hidden or locked — enable & unlock it in Layers to draw`,
            "info",
          );
          return;
        }
      }
      if (activeTool === "world_river" && st.worldRiverTraceMode !== "manual") {
        const plate = getReferencePixelPlate();
        if (!plate) {
          st.pushToast("Load a Reference Overlay image first to use Magic Trace River Wand.", "warning");
          return;
        }
        const cellsPerPx =
          (plate.overlay.widthCells / Math.max(1, plate.width) +
            plate.overlay.heightCells / Math.max(1, plate.height)) *
          0.5;
        if (st.worldRiverTraceMode === "magic_1click") {
          const clickPx = worldCellToReferencePixel(
            gridPt,
            plate.overlay,
            plate.width,
            plate.height,
          );
          const traced = traceRiverOnRaster(plate.rgba, plate.width, plate.height, clickPx, null, {
            mode: "auto_single",
            toleranceDeltaE: st.worldRiverMagicTolerance,
          });
          if (!traced || traced.pointsPx.length < 2) {
            st.pushToast(
              "Could not isolate a single river at click — try 2-Click Guided Trace or adjust Water Match.",
              "info",
            );
            return;
          }
          const cellPts = traced.pointsPx.map((p) =>
            referencePixelToWorldCell(p, plate.overlay, plate.width, plate.height),
          );
          const startW = Math.max(0.024, Math.min(0.055, traced.startWidthPx * cellsPerPx));
          const endW = Math.max(startW * 1.6, Math.min(0.165, traced.endWidthPx * cellsPerPx));
          st.addWorldRiver({
            id: `wriv-auto-${Date.now()}`,
            name: "Magic-Traced River",
            points: cellPts.length === 2
              ? [
                  cellPts[0],
                  { x: (cellPts[0].x + cellPts[1].x) * 0.5, y: (cellPts[0].y + cellPts[1].y) * 0.5 },
                  cellPts[1],
                ]
              : cellPts,
            startWidthCells: Math.round(startW * 1000) / 1000,
            endWidthCells: Math.round(endW * 1000) / 1000,
            meanderRoughness: 0,
            meanderScale: 0.5,
            curved: true,
            fadeMouth: st.worldRiverFadeMouth,
            fadeSource: st.worldRiverFadeSource,
            mouthFadeRatio: 0.08,
            colorHex: st.worldRiverColorHex || traced.sampledWaterHex || undefined,
            bankColorHex: st.worldRiverBankColorHex || "#2B2014",
            clipToLand: st.worldRiverClipToLand,
            seed: Math.floor(Math.random() * 99999),
          });
          st.pushToast("Auto-traced tapered river from reference overlay", "success");
          return;
        }

        // 2-Click Guided Geodesic Trace (Click Spring -> optional midpoints -> Double-Click / Enter at Mouth)
        if (draftPoints.length === 0) {
          magicRiverSegsRef.current = [];
          magicHoverPreviewRef.current = null;
          setDraftPoints([gridPt]);
          bumpRender();
          return;
        }
        const prevAnchor = draftPoints[draftPoints.length - 1];
        const prevPx = worldCellToReferencePixel(
          prevAnchor,
          plate.overlay,
          plate.width,
          plate.height,
        );
        const nextPx = worldCellToReferencePixel(gridPt, plate.overlay, plate.width, plate.height);
        const traced = traceRiverOnRaster(plate.rgba, plate.width, plate.height, prevPx, nextPx, {
          mode: "guided",
          toleranceDeltaE: st.worldRiverMagicTolerance,
          maxRoiSide: 520,
        });
        if (traced && traced.pointsPx.length >= 2) {
          const cellPts = traced.pointsPx.map((p) =>
            referencePixelToWorldCell(p, plate.overlay, plate.width, plate.height),
          );
          const startW = Math.max(0.024, Math.min(0.055, traced.startWidthPx * cellsPerPx));
          const endW = Math.max(startW * 1.6, Math.min(0.165, traced.endWidthPx * cellsPerPx));
          magicRiverSegsRef.current = [
            ...magicRiverSegsRef.current,
            {
              pts: cellPts,
              startW: Math.round(startW * 1000) / 1000,
              endW: Math.round(endW * 1000) / 1000,
              waterHex: traced.sampledWaterHex,
            },
          ];
        } else {
          magicRiverSegsRef.current = [
            ...magicRiverSegsRef.current,
            {
              pts: [prevAnchor, gridPt],
              startW: st.worldRiverStartWidth,
              endW: st.worldRiverEndWidth,
              waterHex: st.worldRiverColorHex || "#4E6868",
            },
          ];
        }
        magicHoverPreviewRef.current = null;
        setDraftPoints((prev) => [...prev, gridPt]);
        bumpRender();
        return;
      }

      if (activeTool === "world_region" && draftPoints.length >= 3) {
        const firstPt = draftPoints[0];
        if (Math.hypot(gridPt.x - firstPt.x, gridPt.y - firstPt.y) <= 0.65) {
          commitDraft(true);
          return;
        }
      }
      setDraftPoints((prev) => [...prev, e.altKey ? gridPt : snapped]);
      return;
    }

    if (activeTool === "world_label" && doc.world) {
      // 1. Check active Selected Label Gizmo handles (Rotate Knob / ✎ Edit Pill) first!
      const lblHandle = hitSelectedWorldLabelHandle(e.clientX, e.clientY);
      if (lblHandle) {
        if (lblHandle.kind === "edit") {
          setInlineLabelEdit({ id: lblHandle.label.id, text: lblHandle.label.text });
          return;
        }
        const rect = canvasRef.current!.getBoundingClientRect();
        const sx = e.clientX - rect.left;
        const sy = e.clientY - rect.top;
        dragRef.current = {
          mode: "world_label_rotate",
          startScreenX: e.clientX,
          startScreenY: e.clientY,
          camStartX: 0,
          camStartY: 0,
          objStartX: lblHandle.label.x,
          objStartY: lblHandle.label.y,
          origRotation: lblHandle.label.rotationDeg,
          groupStartAngleRad: Math.atan2(sy - lblHandle.anchorY, sx - lblHandle.anchorX),
          vertexIndex: -1,
          origPoints: [],
          hasMoved: false,
          terrainPoints: [],
        };
        e.currentTarget.setPointerCapture(e.pointerId);
        bumpRender();
        return;
      }

      // 2. Smart Labels mode: clicking an existing unlocked label selects & drags it (Alt+Click or Stamp Only forces new stamp)
      if (!e.altKey && !worldLabelStampOnly) {
        const lblHit = hitTestWorldLabelForTool(gridPt);
        if (lblHit?.status === "hit") {
          if (st.multiSelectedObjects.length > 0) {
            st.setMultiSelectedObjects([]);
          }
          if (st.multiSelectedWorldEntities.length > 0) {
            st.setMultiSelectedWorldEntities([]);
          }
          st.setSelection({ kind: "world_label", layerId: lblHit.layerId, id: lblHit.id });
          dragRef.current = {
            mode: "move",
            startScreenX: e.clientX,
            startScreenY: e.clientY,
            camStartX: 0,
            camStartY: 0,
            objStartX: lblHit.item.x,
            objStartY: lblHit.item.y,
            origWidth: 1,
            origHeight: 1,
            origRotation: 0,
            startDistPx: 1,
            vertexIndex: -1,
            origPoints: [],
            hasMoved: false,
            terrainPoints: [],
          };
          e.currentTarget.setPointerCapture(e.pointerId);
          return;
        }
        if (lblHit?.status === "locked") {
          notifyLockedWorldLabelsLayer(lblHit.layerName);
          return;
        }
      }

      // 3. Guard against stamping into a fully locked or hidden Map Labels layer stack
      if (!hasWritableWorldLabelsLayer()) {
        st.pushToast(
          "Map Labels layer is hidden or locked — enable & unlock it in Layers to stamp labels",
          "info",
        );
        return;
      }

      const text = st.worldLabelText.trim() || "Aldervale";
      st.addWorldLabel({
        id: `wlbl-${Date.now()}`,
        text,
        x: gridPt.x,
        y: gridPt.y,
        category: st.worldLabelCategory,
        fontFamily:
          st.worldLabelFontFamily ||
          (st.worldLabelCategory === "continent" || st.worldLabelCategory === "banner"
            ? doc.world.theme.fontFamilyDisplay
            : doc.world.theme.fontFamilyBody),
        fontSizePx: st.worldLabelFontSize,
        colorHex:
          st.worldLabelColorHex ||
          (st.worldLabelCategory === "ocean"
            ? doc.world.theme.coastalEffectColorHex
            : doc.world.theme.labelColorHex),
        outlineColorHex: st.worldLabelOutlineColorHex || doc.world.theme.labelOutlineHex,
        outlineWidth: st.worldLabelBoxStyle === "none" ? st.worldLabelOutlineWidth : 0,
        haloBlur: st.worldLabelHaloBlur > 0 ? st.worldLabelHaloBlur : undefined,
        letterSpacing: st.worldLabelLetterSpacing,
        lineHeight: st.worldLabelLineHeight,
        italic: st.worldLabelItalic,
        bold: st.worldLabelBold,
        uppercase: st.worldLabelUppercase,
        rotationDeg: st.worldLabelRotationDeg,
        curveBend: st.worldLabelCurveBend,
        boxStyle: st.worldLabelBoxStyle,
        opacity: st.worldLabelOpacity,
        shadowColorHex: st.worldLabelShadowEnabled ? st.worldLabelShadowColorHex : undefined,
        dmOnly: st.worldLabelDmOnly || undefined,
      });
      if (st.worldNameAutoRoll) {
        const existingNames = new Set(
          (doc.world.labels.map((l) => l.text.trim().toLowerCase())).concat(text.trim().toLowerCase()),
        );
        const customList = st.worldNameCustomListId
          ? loadCustomNameLists().find((l) => l.id === st.worldNameCustomListId) ?? null
          : null;
        let nextName = text;
        for (let attempt = 0; attempt < 16; attempt++) {
          const cand = generateWorldName(
            st.worldNameCulture,
            Math.floor(Math.random() * 1_000_000) + attempt * 7919,
            {
              placeType: st.worldNamePlaceType,
              labelCategory: st.worldLabelCategory,
              customList,
            },
          );
          if (!existingNames.has(cand.trim().toLowerCase())) {
            nextName = cand;
            break;
          }
        }
        st.setBrushParams({ worldLabelText: nextName });
        st.pushToast(`Stamped "${text}" → Next: "${nextName}"`, "success");
      } else {
        st.pushToast(`Stamped map label "${text}"`, "success");
      }
      return;
    }

    if (activeTool === "world_theme" && doc.world) {
      const ovScaleHandle = hitSelectedWorldOverlayScaleHandle(e.clientX, e.clientY);
      if (ovScaleHandle) {
        const rect = canvasRef.current!.getBoundingClientRect();
        const sx = e.clientX - rect.left;
        const sy = e.clientY - rect.top;
        const cam = camRef.current;
        const anchorScrX = cam.x + ovScaleHandle.anchorX * cam.cellPx;
        const anchorScrY = cam.y + ovScaleHandle.anchorY * cam.cellPx;
        const startDistPx = Math.max(12, Math.hypot(sx - anchorScrX, sy - anchorScrY));
        dragRef.current = {
          mode: "world_overlay_scale",
          startScreenX: e.clientX,
          startScreenY: e.clientY,
          camStartX: 0,
          camStartY: 0,
          objStartX: ovScaleHandle.anchorX,
          objStartY: ovScaleHandle.anchorY,
          startDistPx,
          vertexIndex: -1,
          origPoints: [],
          hasMoved: false,
          terrainPoints: [],
          worldOverlayKind: ovScaleHandle.kind,
          worldOverlayOrigScale: ovScaleHandle.origScale,
          worldOverlayAnchorX: ovScaleHandle.anchorX,
          worldOverlayAnchorY: ovScaleHandle.anchorY,
        };
        e.currentTarget.setPointerCapture(e.pointerId);
        bumpRender();
        return;
      }
      const ovRes = hitTestWorldOverlayForCanvas(gridPt);
      if (ovRes?.status === "hit") {
        st.setSelection({ kind: "world_overlay", layerId: ovRes.layerId, id: ovRes.id });
        startWorldOverlayMoveDrag(ovRes.item, e);
        return;
      }
      if (ovRes?.status === "locked") {
        notifyLockedWorldLabelsLayer(ovRes.layerName);
        return;
      }
      if (selection?.kind === "world_overlay") {
        st.setSelection(null);
      }
      return;
    }

    if (activeTool === "world_crop" && doc.world) {
      if (st.worldPinPlaceMode) {
        st.createLinkedBattlemapFromWorld(
          gridPt,
          st.worldCropTitle.trim() || `${doc.meta.title} Encounter`,
        );
        st.setBrushParams({ worldPinPlaceMode: false });
        return;
      }
      dragRef.current = {
        mode: "world_crop",
        startScreenX: e.clientX,
        startScreenY: e.clientY,
        camStartX: 0,
        camStartY: 0,
        objStartX: 0,
        objStartY: 0,
        vertexIndex: -1,
        origPoints: [],
        hasMoved: false,
        terrainPoints: [],
        rectStart: gridPt,
        rectEnd: gridPt,
      };
      e.currentTarget.setPointerCapture(e.pointerId);
      bumpRender();
      return;
    }

    if (activeTool === "terrain") {
      // Alt+Click or active Sample Floor eyedropper samples the existing terrain texture (and angle/scale) right under the cursor!
      if ((e.altKey || st.terrainEyedropper) && draftPoints.length === 0 && !pendingFreeArcEnd) {
        const sampled = hitTestTerrainAtPoint(gridPt, doc, doc.activeLevelId);
        if (sampled) {
          st.setBrushParams({
            activeTerrainAssetId: sampled.assetId,
            terrainEyedropper: false,
            ...(sampled.kind === "stroke"
              ? {
                  terrainRotationDeg: sampled.stroke.rotationDeg ?? 0,
                  terrainSlopeShade: sampled.stroke.slopeShade ?? 0,
                  terrainTextureScale: sampled.stroke.textureScale ?? 1.0,
                }
              : {}),
          });
          const label = assetLookup.get(sampled.assetId)?.displayName ?? "Floor Texture";
          st.pushToast(`Sampled floor texture: ${label}`, "success");
          return;
        }
        if (st.terrainEyedropper) {
          st.setBrushParams({ terrainEyedropper: false });
          st.pushToast("No floor texture found here to sample", "info");
          return;
        }
      }

      // Preload active terrain texture immediately so live painting/filling renders on the first frame!
      const terrainAsset = st.activeTerrainAssetId || "terrain/berlin_wet_cobble.png";
      texturePool.get(resolveAssetUrl(terrainAsset, assetLookup));

      if (st.terrainMode === "replace") {
        const hit = hitTestTerrainAtPoint(gridPt, doc, doc.activeLevelId);
        if (!hit) {
          st.pushToast("No painted terrain here — click an existing floor patch or switch to Smart Fill", "info");
          return;
        }
        const label = assetLookup.get(terrainAsset)?.displayName ?? "Terrain";
        const scope = st.terrainReplaceScope;
        if (hit.kind === "base") {
          if (scope === "patch" || scope === "layer") {
            st.setBaseTerrainAsset(terrainAsset);
            st.pushToast(`Replaced 1F Map Base with ${label}`, "success");
          } else {
            const n = st.replaceTerrainMaterial(
              hit.assetId,
              terrainAsset,
              scope,
              st.terrainReplaceApplyStyle,
            );
            st.pushToast(`Replaced ${n} matching area${n === 1 ? "" : "s"} with ${label}`, "success");
          }
        } else if (scope === "patch") {
          st.replaceTerrainStroke(
            hit.layerId,
            hit.strokeId,
            terrainAsset,
            st.terrainReplaceApplyStyle,
          );
          st.pushToast(`Replaced floor patch with ${label}`, "success");
        } else {
          const n = st.replaceTerrainMaterial(
            hit.assetId,
            terrainAsset,
            scope,
            st.terrainReplaceApplyStyle,
            hit.layerId,
          );
          st.pushToast(
            `Replaced ${n} matching area${n === 1 ? "" : "s"} (${scope}) with ${label}`,
            "success",
          );
        }
        return;
      }

      if (
        st.terrainMode === "flood" ||
        (st.terrainMode === "erase" && st.terrainEraseShape === "room")
      ) {
        const isEraseRoom = st.terrainMode === "erase";
        const res = wallBarrier ? computeSmartFloodFill(gridPt, wallBarrier) : null;
        if (!res) {
          st.pushToast(
            isEraseRoom
              ? "Click inside a room or open area to erase its terrain"
              : "Click inside an open room or map area to flood fill",
            "warning",
          );
          return;
        }
        st.addTerrainStroke(
          {
            id: `${isEraseRoom ? "terase-room" : "tflood"}-${Date.now()}`,
            assetId: terrainAsset,
            points: res.outer,
            holes: res.holes.length > 0 ? res.holes : undefined,
            radiusCells: 0,
            opacity: st.brushOpacity,
            softness: st.terrainFillSoftness,
            shape: "polygon",
            erase: isEraseRoom || undefined,
            rotationDeg: isEraseRoom ? undefined : st.terrainRotationDeg || undefined,
            slopeShade: isEraseRoom
              ? undefined
              : st.terrainSlopeShade > 0.02
                ? st.terrainSlopeShade
                : undefined,
            textureScale: isEraseRoom
              ? undefined
              : Math.abs(st.terrainTextureScale - 1) > 0.01
                ? st.terrainTextureScale
                : undefined,
            recolor:
              !isEraseRoom && st.toolRecolors.terrain.enabled
                ? { ...st.toolRecolors.terrain }
                : undefined,
          },
          { pruneContained: !isEraseRoom && st.terrainFloodReplaceUnderneath },
        );
        if (isEraseRoom) {
          st.pushToast(
            res.boundedByWalls
              ? `Erased room terrain (${res.areaSq.toFixed(1)} sq) on active layer`
              : `Erased open area terrain (${Math.round(res.areaSq)} sq)`,
            "success",
          );
        } else {
          const label = assetLookup.get(terrainAsset)?.displayName ?? "Terrain";
          st.pushToast(
            res.boundedByWalls
              ? `Filled room (${res.areaSq.toFixed(1)} sq) with ${label}`
              : `Filled open area (${Math.round(res.areaSq)} sq) with ${label}`,
            "success",
          );
        }
        return;
      }

      if (
        st.terrainMode === "rect" ||
        (st.terrainMode === "erase" && st.terrainEraseShape === "rect")
      ) {
        dragRef.current = {
          mode: "terrain_rect",
          startScreenX: e.clientX,
          startScreenY: e.clientY,
          camStartX: 0,
          camStartY: 0,
          objStartX: 0,
          objStartY: 0,
          vertexIndex: -1,
          origPoints: [],
          hasMoved: false,
          terrainPoints: [],
          rectStart: snapped,
          rectEnd: snapped,
          terrainRectErase: st.terrainMode === "erase",
        };
        e.currentTarget.setPointerCapture(e.pointerId);
        bumpRender();
        return;
      }

      if (
        st.terrainMode === "polygon" ||
        (st.terrainMode === "erase" && st.terrainEraseShape === "polygon")
      ) {
        const allowCurve = st.terrainMode === "polygon";
        // Step B of a Curved Polygon edge: lock bow sagitta!
        if (allowCurve && pendingFreeArcEnd && draftPoints.length >= 1) {
          const a = draftPoints[draftPoints.length - 1];
          const b = pendingFreeArcEnd;
          const chord = Math.hypot(b.x - a.x, b.y - a.y);
          const nx = chord > 1e-4 ? -(b.y - a.y) / chord : 0;
          const ny = chord > 1e-4 ? (b.x - a.x) / chord : -1;
          const midX = (a.x + b.x) * 0.5;
          const midY = (a.y + b.y) * 0.5;
          const bowPt = snapPoint(gridPt, e.altKey ? "free" : snapMode);
          const rawSag = (bowPt.x - midX) * nx + (bowPt.y - midY) * ny;
          const snappedSag = snapWallSegmentSagitta(chord, rawSag, e.shiftKey);
          const finalVal = Math.abs(snappedSag) >= 0.04 ? snappedSag : null;
          const closesStart =
            draftPoints.length >= 2 &&
            Math.hypot(b.x - draftPoints[0].x, b.y - draftPoints[0].y) <= 0.15;
          if (closesStart) {
            commitDraft(true, [...draftSegmentCurves, finalVal]);
            return;
          }
          setDraftPoints((prev) => [...prev, b]);
          setDraftSegmentCurves((prev) => [...prev, finalVal]);
          setPendingFreeArcEnd(null);
          return;
        }

        const anchor = draftPoints.length > 0 ? draftPoints[draftPoints.length - 1] : undefined;
        const nextPt = anchor && e.shiftKey ? constrainAngle45Deg(anchor, snapped) : snapped;

        if (draftPoints.length === 0) {
          setDraftPoints([nextPt]);
          setDraftSegmentCurves([]);
          setPendingFreeArcEnd(null);
          return;
        }

        const firstPt = draftPoints[0];
        const hitsStart = Math.hypot(nextPt.x - firstPt.x, nextPt.y - firstPt.y) <= 0.65;

        if (allowCurve && st.terrainPolygonCurved) {
          const endCorner = hitsStart && draftPoints.length >= 2 ? firstPt : nextPt;
          if (Math.hypot(endCorner.x - anchor!.x, endCorner.y - anchor!.y) < 0.2) return;
          setPendingFreeArcEnd(endCorner);
          return;
        }

        if (draftPoints.length >= 3 && hitsStart) {
          commitDraft(true, [...draftSegmentCurves, null]);
          return;
        }
        setDraftPoints((prev) => [...prev, nextPt]);
        setDraftSegmentCurves((prev) => [...prev, null]);
        return;
      }

      dragRef.current = {
        mode: "terrain",
        startScreenX: e.clientX,
        startScreenY: e.clientY,
        camStartX: 0,
        camStartY: 0,
        objStartX: 0,
        objStartY: 0,
        vertexIndex: -1,
        origPoints: [],
        hasMoved: false,
        terrainPoints: [gridPt],
        lastTerrainPreviewIdx: 0,
      };
      e.currentTarget.setPointerCapture(e.pointerId);
      bumpRender();
      return;
    }

    if (activeTool === "cave") {
      // 0. Check direct-manipulation Width / Fade / Slide handles on currently selected Cave Entrance!
      const entHandle = hitSelectedEntranceHandle(e.clientX, e.clientY);
      if (entHandle) {
        dragRef.current = {
          mode:
            entHandle.kind === "fade"
              ? "cave_entrance_fade"
              : entHandle.kind === "width"
                ? "cave_entrance_width"
                : "cave_entrance_move",
          startScreenX: e.clientX,
          startScreenY: e.clientY,
          camStartX: 0,
          camStartY: 0,
          objStartX: entHandle.ent.x,
          objStartY: entHandle.ent.y,
          vertexIndex: -1,
          origPoints: [],
          hasMoved: false,
          terrainPoints: [],
        };
        e.currentTarget.setPointerCapture(e.pointerId);
        bumpRender();
        return;
      }

      if (st.caveDrawMode === "entrance") {
        const caveLyr = doc.layers.find(
          (l) =>
            l.kind === "caves" &&
            l.visible &&
            !l.locked &&
            l.levelId === doc.activeLevelId &&
            l.caveSystem &&
            l.caveSystem.operations.length > 0,
        );
        if (!caveLyr?.caveSystem) {
          st.pushToast("Paint a cave or dungeon chamber first, then click its wall to add an entrance", "warning");
          return;
        }
        // Check if clicking an existing entrance to select & slide it along the perimeter
        const existingHit = caveLyr.caveSystem.entrances.find(
          (ent) => Math.hypot(gridPt.x - ent.x, gridPt.y - ent.y) <= Math.max(0.95, ent.widthCells * 0.45),
        );
        if (existingHit) {
          st.setSelection({ kind: "cave_entrance", layerId: caveLyr.id, id: existingHit.id });
          dragRef.current = {
            mode: "cave_entrance_move",
            startScreenX: e.clientX,
            startScreenY: e.clientY,
            camStartX: 0,
            camStartY: 0,
            objStartX: existingHit.x,
            objStartY: existingHit.y,
            vertexIndex: -1,
            origPoints: [],
            hasMoved: false,
            terrainPoints: [],
          };
          e.currentTarget.setPointerCapture(e.pointerId);
          return;
        }

        const geom = computeCaveGeometry(
          caveLyr.caveSystem,
          doc.canvas.widthCells,
          doc.canvas.heightCells,
          caveLyr.id,
        );
        const snap = snapEntranceToCavePerimeter(gridPt, geom, 3.2);
        if (!snap) {
          st.pushToast("Click closer to a cave or dungeon wall to punch an Entrance / Exit", "warning");
          return;
        }
        st.addCaveEntrance({
          id: `ent-${Date.now()}`,
          x: snap.x,
          y: snap.y,
          normalRad: snap.normalRad,
          widthCells: st.caveEntranceWidthCells,
          fadeLengthCells: st.caveEntranceFadeCells,
          thresholdStyle: st.caveEntranceThreshold,
          markerLabel: st.caveEntranceMarkerLabel,
          showMarker: st.caveEntranceShowMarker,
          markerDmOnly: st.caveEntranceDmOnly,
        });
        st.pushToast("Opened Cave / Dungeon Entrance with fade-to-terrain", "success");
        return;
      }

      if (st.caveDrawMode === "dungeon_rect") {
        dragRef.current = {
          mode: "cave_rect",
          startScreenX: e.clientX,
          startScreenY: e.clientY,
          camStartX: 0,
          camStartY: 0,
          objStartX: 0,
          objStartY: 0,
          vertexIndex: -1,
          origPoints: [],
          hasMoved: false,
          terrainPoints: [],
          rectStart: snapped,
          rectEnd: snapped,
        };
        e.currentTarget.setPointerCapture(e.pointerId);
        bumpRender();
        return;
      }

      if (st.caveDrawMode === "polygon") {
        if (draftPoints.length >= 3) {
          const firstPt = draftPoints[0];
          if (Math.hypot(snapped.x - firstPt.x, snapped.y - firstPt.y) <= 0.65) {
            commitDraft(true);
            return;
          }
        }
        setDraftPoints((prev) => [...prev, snapped]);
        return;
      }

      // Shift+Drag in Erase mode (or Alt+Shift+Drag in Cave Brush) carves a crisp rectangular column/notch!
      const isHoldErase = st.caveDrawMode === "cave_brush" && e.altKey;
      if ((st.caveDrawMode === "erase" || isHoldErase) && e.shiftKey) {
        dragRef.current = {
          mode: "cave_erase_rect",
          startScreenX: e.clientX,
          startScreenY: e.clientY,
          camStartX: 0,
          camStartY: 0,
          objStartX: 0,
          objStartY: 0,
          vertexIndex: -1,
          origPoints: [],
          hasMoved: false,
          terrainPoints: [],
          rectStart: snapped,
          rectEnd: snapped,
          caveEraseHold: isHoldErase,
        };
        e.currentTarget.setPointerCapture(e.pointerId);
        bumpRender();
        return;
      }

      // Cave Brush (Hold Alt = momentary Carve-Back Eraser!) or Carve-Back Eraser
      dragRef.current = {
        mode: "cave_brush",
        startScreenX: e.clientX,
        startScreenY: e.clientY,
        camStartX: 0,
        camStartY: 0,
        objStartX: 0,
        objStartY: 0,
        vertexIndex: -1,
        origPoints: [],
        hasMoved: false,
        terrainPoints: [gridPt],
        caveEraseHold: isHoldErase,
      };
      e.currentTarget.setPointerCapture(e.pointerId);
      bumpRender();
      return;
    }

    if (activeTool === "measure") {
      if (doc.mode === "world" && doc.world) {
        if (e.shiftKey) {
          const hitTrl = hitTestWorldTrail(gridPt, doc.world.trails);
          if (hitTrl && hitTrl.points.length >= 2) {
            const sampled = sampleWallPoints(
              {
                points: hitTrl.points,
                closed: false,
                curved: hitTrl.curved,
                segmentCurves: hitTrl.segmentCurves,
              },
              8,
            );
            st.setBrushParams({ worldMeasureWaypoints: sampled });
            setMeasurePts(null);
            st.pushToast(`Measuring route "${hitTrl.name || "Trail"}"`, "success");
            return;
          }
        }
        st.setBrushParams({ worldMeasureWaypoints: [...st.worldMeasureWaypoints, gridPt] });
      } else if (st.tacticalMeasureShape !== "line") {
        st.setBrushParams({
          tacticalAoEOrigin: snapped,
          tacticalAoETarget: snapped,
        });
      } else {
        st.setBrushParams({
          tacticalMeasureWaypoints: [...st.tacticalMeasureWaypoints, snapped],
        });
      }
      setMeasurePts({ a: snapped, b: snapped });
      dragRef.current.mode = "measure";
      e.currentTarget.setPointerCapture(e.pointerId);
      return;
    }

    if (activeTool === "water") {
      if (st.selection) {
        st.setSelection(null);
      }
      if (st.waterDrawMode === "lake_brush" || st.waterDrawMode === "erase") {
        const isHoldErase = st.waterDrawMode === "lake_brush" && e.altKey;
        const isEraseNow = st.waterDrawMode === "erase" || isHoldErase;
        const paintLayerId = isEraseNow ? "" : st.ensureActiveWaterLayer();
        const curDoc = useDocumentStore.getState().getActiveDoc();
        const activeWaterLayers = curDoc.layers
          .filter(
            (l) =>
              l.kind === "water" &&
              l.visible &&
              !l.locked &&
              l.levelId === curDoc.activeLevelId,
          )
          .map((l) => ({ id: l.id, waterRegions: [...(l.waterRegions ?? [])] }));

        const paintLayerObj = curDoc.layers.find((l) => l.id === paintLayerId);
        const liveSession = createLiveWaterSculptSession({
          mode: isEraseNow ? "erase" : "paint",
          meshSameLayer: paintLayerObj?.waterMeshEnabled !== false,
          radiusCells: st.waterBrushRadiusCells,
          organicRoughness: st.waterOrganicRoughness,
          seed: Math.floor(Math.random() * 99999),
          canvasW: curDoc.canvas.widthCells,
          canvasH: curDoc.canvas.heightCells,
          layers: activeWaterLayers,
          paintLayerId,
          paintStyle: {
            kind: st.waterKind,
            presetId: st.waterPresetId,
            textureAssetId: st.waterTextureAssetId,
            deepColorHex: st.waterDeepColorHex,
            shallowColorHex: st.waterShallowColorHex,
            rimColorHex: st.waterRimColorHex,
            opacity: st.waterOpacity,
            rippleIntensity: st.waterRippleIntensity,
            causticsIntensity: st.waterCausticsIntensity,
            depthFeather: st.waterDepthFeather,
            shoreBankIntensity: st.waterShoreBankIntensity,
          },
        });

        // Apply initial dab immediately so single clicks & drag starts sculpt live!
        const firstStep = stepLiveWaterSculptSession(liveSession, [gridPt]);
        if (firstStep.changed) {
          st.checkpointHistory();
          liveSession.hasRecordedHistory = true;
          const touchedId = Array.from(firstStep.updates.keys())[0] ?? paintLayerId;
          st.applyLiveWaterRegions(firstStep.updates, touchedId || undefined);
        }

        dragRef.current = {
          mode: "water_brush",
          startScreenX: e.clientX,
          startScreenY: e.clientY,
          camStartX: 0,
          camStartY: 0,
          objStartX: 0,
          objStartY: 0,
          vertexIndex: -1,
          origPoints: [],
          hasMoved: false,
          terrainPoints: [gridPt],
          caveEraseHold: isHoldErase,
          liveWaterSession: liveSession,
          lastWaterSentIdx: 1,
          lastWaterSculptMs: performance.now(),
        };
        e.currentTarget.setPointerCapture(e.pointerId);
        bumpRender();
        return;
      }
      if (st.waterDrawMode === "polygon" && draftPoints.length >= 3) {
        const firstPt = draftPoints[0];
        if (Math.hypot(snapped.x - firstPt.x, snapped.y - firstPt.y) <= 0.65) {
          commitDraft(true);
          return;
        }
      }
      setDraftPoints((prev) => [...prev, snapped]);
      return;
    }

    if (activeTool === "roof") {
      if (st.roofDrawMode === "auto_room") {
        const autoFit = computeAutoRoomRoof(doc, gridPt, st.roofOverhangCells);
        if (!autoFit) {
          st.pushToast(
            "Click inside an enclosed walled building to Auto-Roof (works on ROOF level over floor below too!)",
            "warning",
          );
          return;
        }
        const draftRoof = buildDraftRoof(autoFit.points, autoFit.widthCells);
        st.addRoof({
          ...draftRoof,
          id: `roof-${Date.now()}`,
        });
        const label = assetLookup.get(draftRoof.assetId)?.displayName ?? "Roof";
        st.pushToast(
          `Auto-Roofed building (${autoFit.areaSq.toFixed(0)} sq) with ${label}`,
          "success",
        );
        return;
      }

      if (st.roofDrawMode === "box") {
        dragRef.current = {
          mode: "roof_box",
          startScreenX: e.clientX,
          startScreenY: e.clientY,
          camStartX: 0,
          camStartY: 0,
          objStartX: 0,
          objStartY: 0,
          vertexIndex: -1,
          origPoints: [],
          hasMoved: false,
          terrainPoints: [],
          rectStart: snapped,
          rectEnd: snapped,
        };
        e.currentTarget.setPointerCapture(e.pointerId);
        bumpRender();
        return;
      }

      if (st.roofDrawMode === "cone") {
        dragRef.current = {
          mode: "roof_cone",
          startScreenX: e.clientX,
          startScreenY: e.clientY,
          camStartX: 0,
          camStartY: 0,
          objStartX: 0,
          objStartY: 0,
          vertexIndex: -1,
          origPoints: [],
          hasMoved: false,
          terrainPoints: [],
          rectStart: snapped,
          rectEnd: snapped,
        };
        e.currentTarget.setPointerCapture(e.pointerId);
        bumpRender();
        return;
      }

      // Default: Ridge Path (works just like Path tool — click ridge vertices, Double-click / Enter / Right-click to finish)
      setDraftPoints((prev) => [...prev, snapped]);
      return;
    }

    if (activeTool === "wall") {
      if (st.wallDrawMode === "split") {
        const hit = findWallCutHit(gridPt, doc.layers, doc.activeLevelId, 0.75);
        if (!hit) {
          st.pushToast("Hover directly over a wall on this floor to split or carve a breach", "info");
          return;
        }
        if (st.wallSplitSubMode === "breach") {
          st.breachWallAt(hit.layerId, hit.wall.id, hit.arcLength, st.wallBreachWidthCells);
        } else {
          st.splitWallAt(hit.layerId, hit.wall.id, hit.arcLength);
        }
        return;
      }

      if (st.wallDrawMode === "box") {
        const startPt = resolveWallPoint(gridPt, e.altKey).point;
        dragRef.current = {
          mode: "wall_box",
          startScreenX: e.clientX,
          startScreenY: e.clientY,
          camStartX: 0,
          camStartY: 0,
          objStartX: 0,
          objStartY: 0,
          vertexIndex: -1,
          origPoints: [],
          hasMoved: false,
          terrainPoints: [],
          rectStart: startPt,
          rectEnd: startPt,
          boxSquare: e.shiftKey,
          boxFromCenter: e.ctrlKey || e.metaKey,
        };
        e.currentTarget.setPointerCapture(e.pointerId);
        bumpRender();
        return;
      }

      if (st.wallDrawMode === "circle") {
        const centerPt = resolveWallPoint(gridPt, e.altKey).point;
        dragRef.current = {
          mode: "wall_circle",
          startScreenX: e.clientX,
          startScreenY: e.clientY,
          camStartX: 0,
          camStartY: 0,
          objStartX: 0,
          objStartY: 0,
          vertexIndex: -1,
          origPoints: [],
          hasMoved: false,
          terrainPoints: [],
          rectStart: centerPt,
          rectEnd: centerPt,
        };
        e.currentTarget.setPointerCapture(e.pointerId);
        bumpRender();
        return;
      }

      if (st.wallDrawMode === "arc") {
        if (draftPoints.length === 0) {
          const p0 = resolveWallPoint(gridPt, e.altKey).point;
          setDraftPoints([p0]);
          return;
        }
        if (draftPoints.length === 1) {
          const p1 = resolveWallPoint(gridPt, e.altKey, draftPoints[0], e.shiftKey).point;
          if (Math.hypot(p1.x - draftPoints[0].x, p1.y - draftPoints[0].y) < 0.25) return;
          setDraftPoints([draftPoints[0], p1]);
          return;
        }
        // Step 3: Commit exact 3-Point Arc Wall!
        const bulgePt = snapPoint(gridPt, e.altKey ? "free" : snapMode);
        const arc = buildThreePointArcWallPoints(draftPoints[0], draftPoints[1], bulgePt, {
          snapArcPreset: e.shiftKey,
        });
        setDraftPoints([]);
        if (arc) {
          const wallAsset = st.activeWallAssetId || "walls/grunderzeit_brick_wall.png";
          st.addWall({
            id: `warc-${Date.now()}`,
            assetId: wallAsset,
            points: arc.points,
            closed: false,
            curved: arc.curved,
            thicknessCells: st.wallThicknessCells,
            blocksLight: st.wallBlocksLight,
            recolor: st.toolRecolors.wall.enabled ? { ...st.toolRecolors.wall } : undefined,
          });
          const label = assetLookup.get(wallAsset)?.displayName ?? "Arc Wall";
          st.pushToast(
            arc.sweepDeg > 0 ? `Built ${arc.sweepDeg}° Arc Wall (${label})` : `Built Wall (${label})`,
            "success",
          );
        }
        return;
      }

      // Free Wall (1) with per-segment mixed Straight & Curved Arc support, OR Corridor Path (6):
      if (st.wallDrawMode === "free") {
        // Step B of a Curved Free-Wall section: lock the bow sagitta!
        if (pendingFreeArcEnd && draftPoints.length >= 1) {
          const a = draftPoints[draftPoints.length - 1];
          const b = pendingFreeArcEnd;
          const chord = Math.hypot(b.x - a.x, b.y - a.y);
          const nx = chord > 1e-4 ? -(b.y - a.y) / chord : 0;
          const ny = chord > 1e-4 ? (b.x - a.x) / chord : -1;
          const midX = (a.x + b.x) * 0.5;
          const midY = (a.y + b.y) * 0.5;
          const bowPt = snapPoint(gridPt, e.altKey ? "free" : snapMode);
          const rawSag = (bowPt.x - midX) * nx + (bowPt.y - midY) * ny;
          const snappedSag = snapWallSegmentSagitta(chord, rawSag, e.shiftKey);
          const finalVal = Math.abs(snappedSag) >= 0.04 ? snappedSag : null;

          // Check if this curved section closed cleanly back onto the starting corner!
          const closesStart =
            draftPoints.length >= 2 &&
            Math.hypot(b.x - draftPoints[0].x, b.y - draftPoints[0].y) <= 0.15;
          if (closesStart) {
            const nextCurves = [...draftSegmentCurves, finalVal];
            commitDraft(true, nextCurves);
            return;
          }
          setDraftPoints((prev) => [...prev, b]);
          setDraftSegmentCurves((prev) => [...prev, finalVal]);
          setPendingFreeArcEnd(null);
          return;
        }

        const anchor = draftPoints.length > 0 ? draftPoints[draftPoints.length - 1] : undefined;
        const nextPt = resolveWallPoint(gridPt, e.altKey, anchor, e.shiftKey).point;

        if (draftPoints.length === 0) {
          setDraftPoints([nextPt]);
          setDraftSegmentCurves([]);
          setPendingFreeArcEnd(null);
          return;
        }

        const firstPt = draftPoints[0];
        const hitsStart = Math.hypot(nextPt.x - firstPt.x, nextPt.y - firstPt.y) <= 0.65;

        if (st.wallCurved) {
          // Curved Next Section: lock end corner first, then pull live circular bow!
          const endCorner = hitsStart && draftPoints.length >= 2 ? firstPt : nextPt;
          if (Math.hypot(endCorner.x - anchor!.x, endCorner.y - anchor!.y) < 0.25) return;
          setPendingFreeArcEnd(endCorner);
          return;
        }

        if (draftPoints.length >= 3 && hitsStart) {
          commitDraft(true, [...draftSegmentCurves, null]);
          return;
        }
        setDraftPoints((prev) => [...prev, nextPt]);
        setDraftSegmentCurves((prev) => [...prev, null]);
        return;
      }

      // Corridor Path (6): magnetic snap + Shift 45° angle lock!
      const anchor = draftPoints.length > 0 ? draftPoints[draftPoints.length - 1] : undefined;
      const nextPt = resolveWallPoint(gridPt, e.altKey, anchor, e.shiftKey).point;
      setDraftPoints((prev) => [...prev, nextPt]);
      return;
    }

    if (activeTool === "path") {
      // Step B of a Curved Line/Path section: lock the bow sagitta!
      if (pendingFreeArcEnd && draftPoints.length >= 1) {
        const a = draftPoints[draftPoints.length - 1];
        const b = pendingFreeArcEnd;
        const chord = Math.hypot(b.x - a.x, b.y - a.y);
        const nx = chord > 1e-4 ? -(b.y - a.y) / chord : 0;
        const ny = chord > 1e-4 ? (b.x - a.x) / chord : -1;
        const midX = (a.x + b.x) * 0.5;
        const midY = (a.y + b.y) * 0.5;
        const bowPt = snapPoint(gridPt, e.altKey ? "free" : snapMode);
        const rawSag = (bowPt.x - midX) * nx + (bowPt.y - midY) * ny;
        const snappedSag = snapWallSegmentSagitta(chord, rawSag, e.shiftKey);
        const finalVal = Math.abs(snappedSag) >= 0.04 ? snappedSag : null;
        setDraftPoints((prev) => [...prev, b]);
        setDraftSegmentCurves((prev) => [...prev, finalVal]);
        setPendingFreeArcEnd(null);
        return;
      }

      const anchor = draftPoints.length > 0 ? draftPoints[draftPoints.length - 1] : undefined;
      const nextPt =
        anchor && e.shiftKey ? constrainAngle45Deg(anchor, snapped) : snapped;

      if (draftPoints.length === 0) {
        setDraftPoints([nextPt]);
        setDraftSegmentCurves([]);
        setPendingFreeArcEnd(null);
        return;
      }

      if (st.pathCurved) {
        if (Math.hypot(nextPt.x - anchor!.x, nextPt.y - anchor!.y) < 0.2) return;
        setPendingFreeArcEnd(nextPt);
        return;
      }

      setDraftPoints((prev) => [...prev, nextPt]);
      setDraftSegmentCurves((prev) => [...prev, null]);
      return;
    }

    if (activeTool === "scatter") {
      if (st.scatterDrawMode === "room_fill") {
        st.autoFurnishRoomAt(gridPt);
        return;
      }
      if (draftPoints.length >= 3) {
        const firstPt = draftPoints[0];
        if (Math.hypot(snapped.x - firstPt.x, snapped.y - firstPt.y) <= 0.65) {
          commitDraft(true);
          return;
        }
      }
      setDraftPoints((prev) => [...prev, snapped]);
      return;
    }

    if (activeTool === "portal") {
      const allWalls = doc.layers.flatMap((l) => {
        if (!l.visible) return [];
        const out = [...(l.walls ?? [])];
        if (l.kind === "caves" && l.caveSystem && l.caveSystem.operations.length > 0) {
          out.push(
            ...computeCaveGeometry(l.caveSystem, doc.canvas.widthCells, doc.canvas.heightCells, l.id)
              .wallSegments,
          );
        }
        return out;
      });
      const snap = findNearestWallSnap(gridPt, allWalls, 1.5);
      const portalAsset = st.activePortalAssetId || "portals/jugendstil_brass_door.png";
      const kind: PortalNode["kind"] =
        st.activePortalKind !== "auto"
          ? st.activePortalKind
          : portalAsset.includes("gate")
            ? "gate"
            : portalAsset.includes("window")
              ? "window"
              : portalAsset.includes("hatch")
                ? "hatch"
                : "door";
      st.addPortal({
        id: `portal-${Date.now()}`,
        assetId: portalAsset,
        kind,
        wallId: snap?.wallId,
        x: snap ? snap.x : snapped.x,
        y: snap ? snap.y : snapped.y,
        rotationRad: snap ? snap.rotationRad : 0,
        widthCells: st.activePortalWidthCells,
        closed: st.activePortalClosed,
        locked: st.activePortalLocked,
        blocksLightWhenClosed: kind === "window" ? false : st.activePortalBlocksLight,
        swingInvert: st.activePortalSwingInvert,
        hingeFlip: st.activePortalHingeFlip,
        recolor: st.toolRecolors.portal.enabled ? { ...st.toolRecolors.portal } : undefined,
      });
      const label = assetLookup.get(portalAsset)?.displayName ?? "Portal";
      st.pushToast(snap ? `Inset ${label} into wall` : `Placed ${label}`, "success");
      return;
    }

    if (activeTool === "stamp") {
      if (st.stampEraseMode) {
        st.checkpointHistory();
        st.eraseWorldSymbolsInRadius(
          gridPt,
          st.stampEraseRadiusCells,
          st.stampEraseFilter,
          resolveActiveStampAssetId(useVaultStore.getState(), "world"),
          false,
        );
        dragRef.current = {
          mode: "stamp_erase",
          startScreenX: e.clientX,
          startScreenY: e.clientY,
          camStartX: 0,
          camStartY: 0,
          objStartX: 0,
          objStartY: 0,
          vertexIndex: -1,
          origPoints: [],
          hasMoved: false,
          terrainPoints: [gridPt],
        };
        e.currentTarget.setPointerCapture(e.pointerId);
        bumpRender();
        return;
      }
      const placeStampAt = (
        pt: Point2D,
        recordHist: boolean,
        dragDirRad?: number,
        varyFromLastId?: string | null,
      ): { chosenId: string; washId?: string } | null => {
        const cur = useDocumentStore.getState();
        const curDoc = cur.getActiveDoc();
        const vaultState = useVaultStore.getState();
        let chosenId = resolveActiveStampAssetId(vaultState, curDoc.mode);
        let asset = assetLookup.get(chosenId);

        // World Atlas species-aware Multi-Variant Paint-In: cycle strictly within the exact
        // species family (`set_*` tag or Wonderdraft parent folder) + same drawMode without repeats!
        if (
          curDoc.mode === "world" &&
          cur.stampPaintDrag &&
          cur.worldSymbolMultiVariant &&
          asset?.category === "symbol" &&
          varyFromLastId !== undefined
        ) {
          const family = findWorldSymbolFamilyVariants(asset, vaultState.assets);
          if (family.variants.length > 1) {
            const picked = pickNextWorldVariant(family.variants, varyFromLastId);
            chosenId = picked.id;
            asset = picked;
          }
        }

        const isLandGroup =
          !asset?.worldGroup ||
          (asset.worldGroup !== "maritime" && asset.worldGroup !== "cartography");
        const onLand =
          curDoc.mode === "world" && curDoc.world
            ? isPointOnLand(curDoc.world, pt, curDoc.canvas.widthCells, curDoc.canvas.heightCells)
            : true;

        // World Atlas smart land check: skip open ocean when Avoid Water is ON for land symbols!
        if (
          curDoc.mode === "world" &&
          curDoc.world &&
          cur.worldSymbolAvoidWater &&
          asset?.worldGroup &&
          asset.worldGroup !== "maritime" &&
          asset.worldGroup !== "cartography" &&
          !onLand
        ) {
          if (!cur.stampPaintDrag) {
            cur.pushToast("Avoid Water is ON — click on land or toggle off in Inspector", "info");
          }
          return null;
        }

        const jitterScale = cur.stampRandomJitter ? 0.85 + Math.random() * 0.3 : 1;
        let rot = cur.stampRotationRad;
        if (cur.stampAutoRotate && cur.stampRotateMode === "follow" && dragDirRad !== undefined) {
          rot = dragDirRad;
        }
        const flipX = cur.stampRandomFlipX ? Math.random() < 0.5 : cur.stampFlipX;
        const wCells =
          ((asset?.widthPx ?? 256) / (asset?.defaultPpi ?? 256)) * cur.stampScale * jitterScale;
        const hCells =
          ((asset?.heightPx ?? 256) / (asset?.defaultPpi ?? 256)) * cur.stampScale * jitterScale;

        // Wonderdraft `sample_color` automatic ground biome color tinting!
        let recolor = applyStampColorJitter(cur.activeRecolor, cur.stampColorJitter);
        if (
          curDoc.mode === "world" &&
          curDoc.world &&
          cur.worldSymbolSampleBiome &&
          asset?.drawMode === "sample_color" &&
          !cur.activeRecolor.enabled
        ) {
          const sampledHex = sampleWorldBiomeColor(curDoc.world, pt);
          recolor = {
            ...recolor,
            enabled: true,
            mode: "tint",
            tintHex: sampledHex,
            strength: 0.82,
          };
        }

        const finalW = Math.max(0.16, wCells);
        const finalH = Math.max(0.16, hCells);
        const shouldAutoWash =
          curDoc.mode === "world" &&
          Boolean(curDoc.world) &&
          cur.worldSymbolAutoWash &&
          isLandGroup &&
          onLand;

        if (shouldAutoWash && recordHist) {
          cur.checkpointHistory();
        }
        cur.addObjectStamp(
          {
            id: `obj-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            assetId: chosenId,
            x: pt.x,
            y: pt.y,
            widthCells: finalW,
            heightCells: finalH,
            rotationRad: rot,
            flipX,
            flipY: cur.stampFlipY,
            opacity: cur.stampOpacity,
            castsShadow: cur.stampCastsShadow,
            blendMode: cur.stampBlendMode !== "normal" ? cur.stampBlendMode : undefined,
            locked: false,
            recolor,
            zOrder: 30,
          },
          shouldAutoWash ? false : recordHist,
        );
        let washId: string | undefined;
        if (shouldAutoWash) {
          washId = `wb-wash-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
          cur.addWorldBiomeStroke(
            buildWorldSymbolAutoWashStroke({
              id: washId,
              point: pt,
              symbolWidthCells: finalW,
              symbolHeightCells: finalH,
              asset,
              opacity: cur.worldSymbolWashOpacity,
              radiusMult: cur.worldSymbolWashRadiusMult,
            }),
            false,
          );
        }
        // Advance preview angle automatically for next stamp/paint dab!
        if (cur.stampAutoRotate) {
          if (cur.stampRotateMode === "random") {
            const spreadRad = (cur.stampRotateSpreadDeg * Math.PI) / 180;
            const nextRot =
              cur.stampRotateSpreadDeg >= 178
                ? Math.random() * Math.PI * 2
                : (Math.random() * 2 - 1) * spreadRad;
            cur.setBrushParams({ stampRotationRad: nextRot });
          } else if (cur.stampRotateMode === "step") {
            const stepRad = (cur.stampRotateStepDeg * Math.PI) / 180;
            cur.setBrushParams({
              stampRotationRad: (cur.stampRotationRad + stepRad) % (Math.PI * 2),
            });
          } else if (cur.stampRotateMode === "follow" && dragDirRad !== undefined) {
            cur.setBrushParams({ stampRotationRad: dragDirRad });
          }
        }
        return { chosenId, washId };
      };

      if (st.stampPaintDrag) {
        // Single Undo checkpoint for the entire painted brushstroke!
        st.checkpointHistory();
        // Dab #1 places the currently selected symbol (matching cursor ghost), and subsequent dabs cycle sibling variants!
        const firstRes = placeStampAt(snapped, false);
        dragRef.current = {
          mode: "stamp_paint",
          startScreenX: e.clientX,
          startScreenY: e.clientY,
          camStartX: 0,
          camStartY: 0,
          objStartX: 0,
          objStartY: 0,
          vertexIndex: -1,
          origPoints: [],
          hasMoved: false,
          terrainPoints: [],
          lastStampPt: snapped,
          lastVariantAssetId: firstRes?.chosenId,
          autoWashStrokeId: firstRes?.washId,
        };
        e.currentTarget.setPointerCapture(e.pointerId);
      } else {
        placeStampAt(snapped, true);
      }
      return;
    }

    if (activeTool === "template") {
      if (st.activeTemplateId) {
        st.stampObjectTemplateAt(snapped.x, snapped.y);
      } else {
        st.pushToast("Pick a premade object group in the Templates panel first!", "info");
      }
      return;
    }

    if (activeTool === "light") {
      // 1. Check Radius Resize / Spotlight Aim handles on currently selected light first
      const ltHandle = hitSelectedLightHandle(e.clientX, e.clientY);
      if (ltHandle) {
        dragRef.current = {
          mode:
            ltHandle.kind === "aim"
              ? "light_aim"
              : ltHandle.kind === "cone"
                ? "light_cone"
                : "light_radius",
          startScreenX: e.clientX,
          startScreenY: e.clientY,
          camStartX: 0,
          camStartY: 0,
          objStartX: ltHandle.light.x,
          objStartY: ltHandle.light.y,
          vertexIndex: -1,
          origPoints: [],
          hasMoved: false,
          terrainPoints: [],
        };
        e.currentTarget.setPointerCapture(e.pointerId);
        bumpRender();
        return;
      }

      // 2. Lights-first smart selection: clicking an existing light badge selects & immediately drags it!
      //    (Hold Shift+Click to force-place a new light near an existing bulb.)
      if (!e.shiftKey) {
        const hitLt = hitLightNodeScreen(e.clientX, e.clientY);
        if (hitLt) {
          st.setSelection({ kind: "light", layerId: hitLt.layerId, id: hitLt.id });
          dragRef.current = {
            mode: "move",
            startScreenX: e.clientX,
            startScreenY: e.clientY,
            camStartX: 0,
            camStartY: 0,
            objStartX: hitLt.item.x,
            objStartY: hitLt.item.y,
            vertexIndex: -1,
            origPoints: [],
            hasMoved: false,
            terrainPoints: [],
          };
          e.currentTarget.setPointerCapture(e.pointerId);
          bumpRender();
          return;
        }
      }

      // 3. Clicked open space -> place a new 2D raycast light & select it immediately (and allow drag to fine-tune!)
      const existingCount = doc.layers
        .filter((l) => l.levelId === doc.activeLevelId)
        .reduce((acc, l) => acc + (l.lights?.length ?? 0), 0);
      const newId = `lt-${Date.now()}`;
      st.addLight({
        id: newId,
        name: `Map Light #${existingCount + 1}`,
        x: snapped.x,
        y: snapped.y,
        radiusCells: st.activeLightRadiusCells,
        intensity: st.activeLightIntensity,
        colorHex: st.activeLightColorHex,
        castShadows: st.activeLightCastShadows,
        coneAngleDeg: st.activeLightConeDeg,
        directionRad: st.activeLightDirectionRad,
        flicker: st.activeLightFlicker,
      });
      dragRef.current = {
        mode: "move",
        startScreenX: e.clientX,
        startScreenY: e.clientY,
        camStartX: 0,
        camStartY: 0,
        objStartX: snapped.x,
        objStartY: snapped.y,
        vertexIndex: -1,
        origPoints: [],
        hasMoved: true, // Already recorded by addLight — live drag adjusts newly placed light cleanly!
        terrainPoints: [],
      };
      e.currentTarget.setPointerCapture(e.pointerId);
      st.pushToast("Placed 2D raycast light — drag to adjust or click any bulb to move", "success");
      return;
    }

    if (activeTool === "dm_note") {
      // Clicking an existing DM Note while in DM Note tool selects & drags it cleanly (never stacks duplicates!)
      const existingPin = hitDmNoteScreen(e.clientX, e.clientY);
      if (existingPin) {
        st.setSelection({ kind: "dm_note", layerId: existingPin.layerId, id: existingPin.id });
        if (st.dmNoteEditorTarget && st.dmNoteEditorTarget.id !== existingPin.id) {
          st.openDmNoteEditor(null);
        }
        dragRef.current = {
          mode: "move",
          startScreenX: e.clientX,
          startScreenY: e.clientY,
          camStartX: 0,
          camStartY: 0,
          objStartX: existingPin.item.x,
          objStartY: existingPin.item.y,
          vertexIndex: -1,
          origPoints: [],
          hasMoved: false,
          terrainPoints: [],
        };
        e.currentTarget.setPointerCapture(e.pointerId);
        return;
      }

      const defMeta = getDmNoteBadgeMeta(st.dmNoteDefaultBadge);
      const shouldOpenEditor = st.dmNoteAutoOpenEditor && !e.shiftKey;
      st.addDmNote(
        {
          id: `dm-${Date.now()}`,
          x: snapped.x,
          y: snapped.y,
          badge: st.dmNoteDefaultBadge,
          title: `New ${defMeta.label}`,
          body: "",
          colorHex: st.dmNoteDefaultColorHex || defMeta.defaultColorHex,
        },
        { openEditor: shouldOpenEditor },
      );
      if (!shouldOpenEditor) {
        st.pushToast(`Pinned DM ${defMeta.label} — double-click to edit`, "success");
      }
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const gridPt = screenToGrid(e.clientX, e.clientY);
    const now = performance.now();
    if (now - lastCursorUpdateRef.current > 90) {
      lastCursorUpdateRef.current = now;
      useDocumentStore.getState().setCursorGridPos({
        x: Math.round(gridPt.x * 10) / 10,
        y: Math.round(gridPt.y * 10) / 10,
      });
    }

    const needsHoverGhost =
      Boolean(referenceAlignState) ||
      draftPoints.length > 0 ||
      activeTool === "stamp" ||
      activeTool === "template" ||
      activeTool === "terrain" ||
      activeTool === "cave" ||
      activeTool === "water" ||
      activeTool === "wall" ||
      activeTool === "roof" ||
      activeTool === "portal" ||
      activeTool === "light" ||
      activeTool === "dm_note" ||
      activeTool === "world_land" ||
      activeTool === "world_biome" ||
      activeTool === "world_label" ||
      activeTool === "world_crop";
    if (needsHoverGhost) {
      scheduleHoverGrid(gridPt);
    }

    // Live throttled preview for Magic Coastline Livewire & Magic Trace River Wand
    if (draftPointsRef.current.length >= 1 && dragRef.current.mode === "none") {
      const stHover = useDocumentStore.getState();
      const nowMs = performance.now();
      const lastCalc = magicHoverPreviewRef.current?.lastMs ?? 0;
      if (
        activeTool === "world_land" &&
        stHover.worldLandTraceMode === "livewire" &&
        nowMs - lastCalc >= 65
      ) {
        const plate = getReferencePixelPlate();
        if (plate) {
          const prev = draftPointsRef.current[draftPointsRef.current.length - 1];
          const prevPx = worldCellToReferencePixel(prev, plate.overlay, plate.width, plate.height);
          const curPx = worldCellToReferencePixel(gridPt, plate.overlay, plate.width, plate.height);
          const segPx = traceCoastlineLivewire(plate.rgba, plate.width, plate.height, prevPx, curPx, {
            maxRoiSide: 280,
          });
          magicHoverPreviewRef.current = {
            kind: "livewire",
            pts: segPx.map((p) =>
              referencePixelToWorldCell(p, plate.overlay, plate.width, plate.height),
            ),
            lastMs: nowMs,
          };
          bumpRender();
        }
      } else if (
        activeTool === "world_river" &&
        stHover.worldRiverTraceMode === "magic_2click" &&
        nowMs - lastCalc >= 75
      ) {
        const plate = getReferencePixelPlate();
        if (plate) {
          const prev = draftPointsRef.current[draftPointsRef.current.length - 1];
          const prevPx = worldCellToReferencePixel(prev, plate.overlay, plate.width, plate.height);
          const curPx = worldCellToReferencePixel(gridPt, plate.overlay, plate.width, plate.height);
          const traced = traceRiverOnRaster(plate.rgba, plate.width, plate.height, prevPx, curPx, {
            mode: "guided",
            toleranceDeltaE: stHover.worldRiverMagicTolerance,
            maxRoiSide: 320,
          });
          if (traced && traced.pointsPx.length >= 2) {
            magicHoverPreviewRef.current = {
              kind: "magic_river",
              pts: traced.pointsPx.map((p) =>
                referencePixelToWorldCell(p, plate.overlay, plate.width, plate.height),
              ),
              lastMs: nowMs,
            };
            bumpRender();
          }
        }
      }
    }

    const drag = dragRef.current;
    if (drag.mode === "pan") {
      camRef.current.x = drag.camStartX + (e.clientX - drag.startScreenX);
      camRef.current.y = drag.camStartY + (e.clientY - drag.startScreenY);
      bumpRender();
      return;
    }

    if (drag.mode === "ref_curtain" && activeReferenceOverlay) {
      const rect = e.currentTarget.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const rawPos =
        activeReferenceOverlay.curtainAxis === "horizontal"
          ? sy / Math.max(1, rect.height)
          : sx / Math.max(1, rect.width);
      const nextPos = Math.max(0.05, Math.min(0.95, rawPos));
      drag.hasMoved = true;
      scheduleDragStoreUpdate(() => {
        useDocumentStore.getState().updateReferenceOverlay({ curtainPos: nextPos }, false);
      });
      bumpRender();
      return;
    }

    if (drag.mode === "ref_move" && drag.refStartOverlay) {
      const dxCells = (e.clientX - drag.startScreenX) / camRef.current.cellPx;
      const dyCells = (e.clientY - drag.startScreenY) / camRef.current.cellPx;
      const nextX = drag.refStartOverlay.centerXCells + dxCells;
      const nextY = drag.refStartOverlay.centerYCells + dyCells;
      drag.hasMoved = true;
      scheduleDragStoreUpdate(() => {
        useDocumentStore
          .getState()
          .updateReferenceOverlay({ centerXCells: nextX, centerYCells: nextY }, false);
      });
      bumpRender();
      return;
    }

    if (drag.mode === "ref_rotate" && drag.refStartOverlay) {
      const rect = e.currentTarget.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const cx = camRef.current.x + drag.refStartOverlay.centerXCells * camRef.current.cellPx;
      const cy = camRef.current.y + drag.refStartOverlay.centerYCells * camRef.current.cellPx;
      const curAngle = Math.atan2(sy - cy, sx - cx);
      const deltaDeg = ((curAngle - (drag.refStartAngleRad ?? curAngle)) * 180) / Math.PI;
      let nextDeg = drag.refStartOverlay.rotationDeg + deltaDeg;
      if (e.shiftKey) nextDeg = Math.round(nextDeg / 5) * 5;
      while (nextDeg > 180) nextDeg -= 360;
      while (nextDeg <= -180) nextDeg += 360;
      const roundedDeg = Math.round(nextDeg * 10) / 10;
      drag.hasMoved = true;
      scheduleDragStoreUpdate(() => {
        useDocumentStore.getState().updateReferenceOverlay({ rotationDeg: roundedDeg }, false);
      });
      bumpRender();
      return;
    }

    if (drag.mode === "ref_scale" && drag.refStartOverlay && activeReferenceOverlay) {
      const rect = e.currentTarget.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const cx = camRef.current.x + drag.refStartOverlay.centerXCells * camRef.current.cellPx;
      const cy = camRef.current.y + drag.refStartOverlay.centerYCells * camRef.current.cellPx;
      const keepAspect = activeReferenceOverlay.lockAspect && !e.shiftKey;
      let nextW: number;
      let nextH: number;
      if (keepAspect) {
        const curDist = Math.max(8, Math.hypot(sx - cx, sy - cy));
        const ratio = Math.max(0.08, Math.min(8, curDist / Math.max(8, drag.startDistPx ?? 1)));
        nextW = Math.max(0.5, drag.refStartOverlay.widthCells * ratio);
        nextH = Math.max(0.5, drag.refStartOverlay.heightCells * ratio);
      } else {
        const rad = -((drag.refStartOverlay.rotationDeg || 0) * Math.PI) / 180;
        const dx = sx - cx;
        const dy = sy - cy;
        const lx = Math.abs(dx * Math.cos(rad) - dy * Math.sin(rad));
        const ly = Math.abs(dx * Math.sin(rad) + dy * Math.cos(rad));
        nextW = Math.max(0.5, (lx * 2) / camRef.current.cellPx);
        nextH = Math.max(0.5, (ly * 2) / camRef.current.cellPx);
      }
      drag.hasMoved = true;
      scheduleDragStoreUpdate(() => {
        useDocumentStore
          .getState()
          .updateReferenceOverlay({ widthCells: nextW, heightCells: nextH }, false);
      });
      bumpRender();
      return;
    }

    // Hover feedback for Split-Curtain Divider & Unlocked Reference Overlay Handles
    if (drag.mode === "none" && activeReferenceOverlay) {
      const rect = e.currentTarget.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      if (activeReferenceOverlay.displayMode === "curtain") {
        const overDivider = hitTestCurtainDivider({ x: sx, y: sy }, activeReferenceOverlay, {
          w: rect.width,
          h: rect.height,
        });
        if (overDivider !== hoveredCurtain) setHoveredCurtain(overDivider);
        if (overDivider) {
          const nextCur =
            activeReferenceOverlay.curtainAxis === "horizontal" ? "ns-resize" : "ew-resize";
          if (hoverCursor !== nextCur) setHoverCursor(nextCur);
          return;
        }
      } else if (hoveredCurtain) {
        setHoveredCurtain(false);
      }

      if (!activeReferenceOverlay.locked && !referenceAlignState) {
        const hit = hitTestReferenceOverlayHandles(
          { x: sx, y: sy },
          activeReferenceOverlay,
          camRef.current,
        );
        if (hit !== hoveredRefHandle) setHoveredRefHandle(hit);
        if (hit) {
          const nextCur =
            hit === "body"
              ? "grab"
              : hit === "rotate"
                ? "crosshair"
                : hit === "nw" || hit === "se"
                  ? "nwse-resize"
                  : "nesw-resize";
          if (hoverCursor !== nextCur) setHoverCursor(nextCur);
          return;
        }
      } else if (hoveredRefHandle) {
        setHoveredRefHandle(null);
      }
    } else {
      if (hoveredCurtain) setHoveredCurtain(false);
      if (hoveredRefHandle) setHoveredRefHandle(null);
    }

    if (drag.mode === "canvas_edge_resize" && drag.canvasResizeEdge) {
      const edge = drag.canvasResizeEdge;
      let rawDelta = 0;
      if (edge === "top") {
        rawDelta = Math.round(-gridPt.y);
      } else if (edge === "bottom") {
        rawDelta = Math.round(gridPt.y - doc.canvas.heightCells);
      } else if (edge === "left") {
        rawDelta = Math.round(-gridPt.x);
      } else if (edge === "right") {
        rawDelta = Math.round(gridPt.x - doc.canvas.widthCells);
      }
      if (rawDelta !== drag.canvasResizeDelta) {
        drag.canvasResizeDelta = rawDelta;
        drag.hasMoved = true;
        bumpRender();
      }
      return;
    }

    if (canvasEdgeResizeMode && drag.mode === "none") {
      const edgeHit = hitCanvasResizeEdgeHandle(e.clientX, e.clientY);
      const nextCur = edgeHit ? edgeHit.cursor : "default";
      if (hoverCursor !== nextCur) setHoverCursor(nextCur);
      return;
    }

    if (drag.mode === "roof_width" && selection?.kind === "roof" && drag.roofAnchor && drag.roofNormal) {
      const curDoc = useDocumentStore.getState().getActiveDoc();
      const selRoof = curDoc.layers
        .find((l) => l.id === selection.layerId)
        ?.roofs?.find((r) => r.id === selection.id);
      if (selRoof) {
        const proj = Math.max(
          0.6,
          (gridPt.x - drag.roofAnchor.x) * drag.roofNormal.x +
            (gridPt.y - drag.roofAnchor.y) * drag.roofNormal.y,
        );
        let nextW: number;
        if (selRoof.style === "shed") {
          nextW = proj;
        } else {
          const offset = Math.max(-0.4, Math.min(0.4, selRoof.ridgeOffset ?? 0));
          const sideFrac = drag.roofSide === "left" ? 0.5 + offset : 0.5 - offset;
          nextW = proj / Math.max(0.15, sideFrac);
        }
        const effectiveSnap = e.altKey ? "free" : snapMode;
        const step = effectiveSnap === "grid" ? 0.5 : effectiveSnap === "half" ? 0.25 : 0.1;
        nextW = Math.max(1.2, Math.min(24, Math.round(nextW / step) * step));
        if (
          drag.livePreview?.kind === "roof" &&
          drag.livePreview.widthCells !== undefined &&
          Math.abs(drag.livePreview.widthCells - nextW) < 1e-4
        ) {
          return;
        }
        drag.hasMoved = true;
        drag.livePreview = {
          kind: "roof",
          layerId: selection.layerId,
          id: selection.id,
          points: selRoof.points.map((p) => ({ ...p })),
          origPoints: selRoof.points.map((p) => ({ ...p })),
          widthCells: nextW,
        };
        bumpRender();
      }
      return;
    }

    if (
      drag.mode === "wall_mid_pending" &&
      selection &&
      drag.wallSegIndex !== undefined
    ) {
      const distPx = Math.hypot(e.clientX - drag.startScreenX, e.clientY - drag.startScreenY);
      if (distPx < 4) return;
      if (e.shiftKey) {
        // User pressed Shift mid-drag -> curve ONLY this edge!
        drag.mode = "wall_curve";
      } else {
        // Plain drag on straight '+' handle -> insert sharp corner vertex cleanly!
        const st = useDocumentStore.getState();
        const curEnt = resolveCurveEditableEntity(st.getActiveDoc(), selection);
        if (curEnt) {
          const target = snapPoint(gridPt, e.altKey ? "free" : snapMode);
          const inserted = insertWallVertexWithCurves(curEnt, drag.wallSegIndex, target);
          if (selection.kind === "wall" || selection.kind === "path" || selection.kind === "roof") {
            // Zero-lag transient corner insertion: stays in livePreview at 60 FPS until pointerup!
            drag.mode = "vertex";
            drag.vertexIndex = drag.wallSegIndex + 1;
            drag.origPoints = inserted.points.map((p) => ({ ...p }));
            drag.hasMoved = true;
            drag.livePreview = {
              kind: selection.kind,
              layerId: selection.layerId,
              id: selection.id,
              points: inserted.points,
              segmentCurves: inserted.segmentCurves,
              curved: curEnt.curved,
              origPoints: inserted.points.map((p) => ({ ...p })),
              activeVertexIndex: drag.wallSegIndex + 1,
              insertedVertex: true,
            };
            bumpRender();
          } else {
            patchCurveEditablePoints(st, selection, inserted.points, inserted.segmentCurves, true);
            drag.mode = "vertex";
            drag.vertexIndex = drag.wallSegIndex + 1;
            drag.origPoints = inserted.points;
            drag.hasMoved = true;
            st.pushToast("Added vertex point — Shift+Drag + to curve a section instead");
          }
        }
        return;
      }
    }

    if (
      drag.mode === "wall_curve" &&
      selection &&
      drag.wallSegIndex !== undefined &&
      drag.wallEdgeA &&
      drag.wallEdgeB
    ) {
      const distPx = Math.hypot(e.clientX - drag.startScreenX, e.clientY - drag.startScreenY);
      if (!drag.hasMoved && distPx < 3) return;
      const a = drag.wallEdgeA;
      const b = drag.wallEdgeB;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const chord = Math.hypot(dx, dy);
      if (chord > 0.05) {
        const nx = -dy / chord;
        const ny = dx / chord;
        const midX = (a.x + b.x) * 0.5;
        const midY = (a.y + b.y) * 0.5;
        const rawSag = (gridPt.x - midX) * nx + (gridPt.y - midY) * ny;
        const nextSag = snapWallSegmentSagitta(chord, rawSag, e.shiftKey);
        const sagVal =
          Math.abs(nextSag) >= 0.04 ? Math.round(nextSag * 1000) / 1000 : null;
        if (selection.kind === "wall" || selection.kind === "path" || selection.kind === "roof") {
          if (
            drag.livePreview?.kind === selection.kind &&
            drag.livePreview.activeSegIndex === drag.wallSegIndex &&
            drag.livePreview.curveSagitta === sagVal
          ) {
            return;
          }
          const curEnt = resolveCurveEditableEntity(useDocumentStore.getState().getActiveDoc(), selection);
          if (curEnt) {
            const baseCurves = convertLegacyWallCurveToSegments(curEnt);
            baseCurves[drag.wallSegIndex] = sagVal;
            const normalized = normalizeWallSegmentCurves(
              curEnt.points.length,
              curEnt.closed,
              baseCurves,
            );
            drag.hasMoved = true;
            drag.wallLastSagitta = nextSag;
            drag.livePreview = {
              kind: selection.kind,
              layerId: selection.layerId,
              id: selection.id,
              points: curEnt.points.map((p) => ({ ...p })),
              segmentCurves: normalized,
              curved: false,
              origPoints: curEnt.points.map((p) => ({ ...p })),
              activeSegIndex: drag.wallSegIndex,
              curveSagitta: sagVal,
            };
            bumpRender();
          }
        } else {
          if (!drag.hasMoved) {
            useDocumentStore.getState().checkpointHistory();
            drag.hasMoved = true;
          }
          drag.wallLastSagitta = nextSag;
          const selSnap = selection;
          const segIdx = drag.wallSegIndex;
          scheduleDragStoreUpdate(() => {
            useDocumentStore.getState().setEntitySegmentCurve(selSnap, segIdx, sagVal, false);
          });
          bumpRender();
        }
      }
      return;
    }

    if (drag.mode === "vertex" && selection && drag.vertexIndex >= 0) {
      const distPx = Math.hypot(e.clientX - drag.startScreenX, e.clientY - drag.startScreenY);
      if (!drag.hasMoved && distPx < 3) return;
      const target = snapPoint(gridPt, e.altKey ? "free" : snapMode);
      const nextPts = drag.origPoints.map((pt, idx) =>
        idx === drag.vertexIndex ? { x: target.x, y: target.y } : { ...pt },
      );
      if (selection.kind === "wall" || selection.kind === "path" || selection.kind === "roof") {
        const prev =
          drag.livePreview &&
          drag.livePreview.kind === selection.kind &&
          drag.livePreview.id === selection.id
            ? drag.livePreview
            : null;
        const prevVtx = prev?.points[drag.vertexIndex];
        if (
          prevVtx &&
          Math.abs(prevVtx.x - target.x) < 1e-4 &&
          Math.abs(prevVtx.y - target.y) < 1e-4
        ) {
          return;
        }
        drag.hasMoved = true;
        drag.livePreview = {
          kind: selection.kind,
          layerId: selection.layerId,
          id: selection.id,
          points: nextPts,
          ...(prev?.segmentCurves !== undefined ? { segmentCurves: prev.segmentCurves } : {}),
          ...(prev?.curved !== undefined ? { curved: prev.curved } : {}),
          origPoints: drag.origPoints,
          activeVertexIndex: drag.vertexIndex,
          insertedVertex: prev?.insertedVertex,
        };
        bumpRender();
        return;
      }
      if (!drag.hasMoved) {
        useDocumentStore.getState().checkpointHistory();
        drag.hasMoved = true;
      }
      const selSnap = selection;
      scheduleDragStoreUpdate(() => {
        const st = useDocumentStore.getState();
        if (selSnap.kind === "water") {
          st.updateWaterRegion(selSnap.layerId, selSnap.id, { points: nextPts }, false);
        } else if (selSnap.kind === "world_river") {
          st.updateWorldRiver(selSnap.id, { points: nextPts }, false);
        } else if (selSnap.kind === "world_trail") {
          st.updateWorldTrail(selSnap.id, { points: nextPts }, false);
        } else if (selSnap.kind === "world_region") {
          st.updateWorldRegion(selSnap.id, { polygon: nextPts }, false);
        }
      });
      return;
    }

    if (
      drag.mode === "wall_rotate" &&
      selection?.kind === "wall" &&
      drag.wallRotatePivot &&
      drag.wallRotateStartAngle !== undefined &&
      drag.origPoints.length >= 2
    ) {
      const rect = canvasRef.current!.getBoundingClientRect();
      const cam = camRef.current;
      const pivotScrX = cam.x + drag.wallRotatePivot.x * cam.cellPx;
      const pivotScrY = cam.y + drag.wallRotatePivot.y * cam.cellPx;
      const curAngle = Math.atan2(e.clientY - rect.top - pivotScrY, e.clientX - rect.left - pivotScrX);
      let rawDelta = curAngle - drag.wallRotateStartAngle;
      while (rawDelta > Math.PI) rawDelta -= Math.PI * 2;
      while (rawDelta < -Math.PI) rawDelta += Math.PI * 2;
      const deltaRad = e.shiftKey
        ? Math.round(rawDelta / (Math.PI / 12)) * (Math.PI / 12)
        : rawDelta;
      if (
        drag.livePreview?.kind === "wall" &&
        Math.abs((drag.wallRotateDeltaRad ?? 0) - deltaRad) < 1e-4
      ) {
        return;
      }
      const nextPts = rotateWallPointsAroundPivot(
        drag.origPoints,
        drag.wallRotatePivot,
        deltaRad,
      );
      drag.hasMoved = Math.abs(deltaRad) > 1e-4;
      drag.wallRotateDeltaRad = deltaRad;
      drag.livePreview = {
        kind: "wall",
        layerId: selection.layerId,
        id: selection.id,
        points: nextPts,
        origPoints: drag.origPoints,
      };
      bumpRender();
      return;
    }

    if (drag.mode === "poly_move" && selection && drag.origPoints.length > 0) {
      const distPx = Math.hypot(e.clientX - drag.startScreenX, e.clientY - drag.startScreenY);
      if (!drag.hasMoved && distPx < 5) return;
      const dxRaw = (e.clientX - drag.startScreenX) / camRef.current.cellPx;
      const dyRaw = (e.clientY - drag.startScreenY) / camRef.current.cellPx;
      const effectiveSnap = e.altKey ? "free" : snapMode;
      const step = effectiveSnap === "grid" ? 1 : effectiveSnap === "half" ? 0.5 : 0;
      const dx = step > 0 ? Math.round(dxRaw / step) * step : dxRaw;
      const dy = step > 0 ? Math.round(dyRaw / step) * step : dyRaw;
      const nextPts = drag.origPoints.map((pt) => ({ x: pt.x + dx, y: pt.y + dy }));
      if (selection.kind === "wall" || selection.kind === "path" || selection.kind === "roof") {
        const prev =
          drag.livePreview &&
          drag.livePreview.kind === selection.kind &&
          drag.livePreview.id === selection.id
            ? drag.livePreview
            : null;
        if (
          prev &&
          Math.abs((prev.dx ?? 0) - dx) < 1e-4 &&
          Math.abs((prev.dy ?? 0) - dy) < 1e-4
        ) {
          return;
        }
        drag.hasMoved = true;
        drag.livePreview = {
          kind: selection.kind,
          layerId: selection.layerId,
          id: selection.id,
          points: nextPts,
          origPoints: drag.origPoints,
          dx,
          dy,
        };
        bumpRender();
        return;
      }
      if (!drag.hasMoved) {
        useDocumentStore.getState().checkpointHistory();
        drag.hasMoved = true;
      }
      const selSnap = selection;
      scheduleDragStoreUpdate(() => {
        const st = useDocumentStore.getState();
        if (selSnap.kind === "water") {
          st.updateWaterRegion(selSnap.layerId, selSnap.id, { points: nextPts }, false);
        } else if (selSnap.kind === "world_river") {
          st.updateWorldRiver(selSnap.id, { points: nextPts }, false);
        } else if (selSnap.kind === "world_trail") {
          st.updateWorldTrail(selSnap.id, { points: nextPts }, false);
        } else if (selSnap.kind === "world_region") {
          st.updateWorldRegion(selSnap.id, { polygon: nextPts }, false);
        }
      });
      return;
    }

    if (drag.mode === "obj_rotate" && selection?.kind === "object") {
      const rect = canvasRef.current!.getBoundingClientRect();
      const cam = camRef.current;
      const cx = cam.x + drag.objStartX * cam.cellPx;
      const cy = cam.y + drag.objStartY * cam.cellPx;
      const rawAngle = Math.atan2(e.clientY - rect.top - cy, e.clientX - rect.left - cx) + Math.PI / 2;
      const nextAngle = e.shiftKey
        ? Math.round(rawAngle / (Math.PI / 12)) * (Math.PI / 12)
        : rawAngle;
      if (
        drag.livePreview?.kind === "object" &&
        Math.abs(drag.livePreview.rotationRad - nextAngle) < 1e-4
      ) {
        return;
      }
      drag.hasMoved = true;
      drag.livePreview = {
        kind: "object",
        layerId: selection.layerId,
        id: selection.id,
        x: drag.objStartX,
        y: drag.objStartY,
        widthCells: drag.origWidth ?? 1,
        heightCells: drag.origHeight ?? 1,
        rotationRad: nextAngle,
        origX: drag.objStartX,
        origY: drag.objStartY,
      };
      bumpRender();
      return;
    }

    if (drag.mode === "obj_scale" && selection?.kind === "object") {
      const rect = canvasRef.current!.getBoundingClientRect();
      const cam = camRef.current;
      const cx = cam.x + drag.objStartX * cam.cellPx;
      const cy = cam.y + drag.objStartY * cam.cellPx;
      const curDistPx = Math.max(8, Math.hypot(e.clientX - rect.left - cx, e.clientY - rect.top - cy));
      drag.hasMoved = true;
      drag.isStretching = e.shiftKey;
      const minSize = doc.mode === "world" ? 0.1 : 0.12;
      let nextW: number;
      let nextH: number;
      if (e.shiftKey) {
        // Free non-uniform stretch in local rotated coordinates (Shift hotkey)
        const dx = e.clientX - rect.left - cx;
        const dy = e.clientY - rect.top - cy;
        const rot = drag.origRotation ?? 0;
        const cos = Math.cos(-rot);
        const sin = Math.sin(-rot);
        const lx = Math.abs(dx * cos - dy * sin);
        const ly = Math.abs(dx * sin + dy * cos);
        nextW = Math.max(minSize, Math.min(24, (lx * 2) / cam.cellPx));
        nextH = Math.max(minSize, Math.min(24, (ly * 2) / cam.cellPx));
      } else {
        // Strictly proportional aspect-ratio-locked scaling (uniformly clamped!)
        const origW = Math.max(0.1, drag.origWidth ?? 1);
        const origH = Math.max(0.1, drag.origHeight ?? 1);
        const rawRatio = curDistPx / Math.max(8, drag.startDistPx ?? 1);
        const minRatio = Math.max(minSize / origW, minSize / origH);
        const maxRatio = Math.min(24 / origW, 24 / origH);
        const clampedRatio = Math.max(minRatio, Math.min(maxRatio, rawRatio));
        nextW = origW * clampedRatio;
        nextH = origH * clampedRatio;
      }
      if (
        drag.livePreview?.kind === "object" &&
        Math.abs(drag.livePreview.widthCells - nextW) < 1e-4 &&
        Math.abs(drag.livePreview.heightCells - nextH) < 1e-4
      ) {
        return;
      }
      drag.livePreview = {
        kind: "object",
        layerId: selection.layerId,
        id: selection.id,
        x: drag.objStartX,
        y: drag.objStartY,
        widthCells: nextW,
        heightCells: nextH,
        rotationRad: drag.origRotation ?? 0,
        origX: drag.objStartX,
        origY: drag.objStartY,
      };
      bumpRender();
      return;
    }

    if (drag.mode === "obj_morph" && selection?.kind === "object") {
      const rect = canvasRef.current!.getBoundingClientRect();
      const cam = camRef.current;
      const cx = cam.x + drag.objStartX * cam.cellPx;
      const cy = cam.y + drag.objStartY * cam.cellPx;
      const dxPx = e.clientX - rect.left - cx;
      const dyPx = e.clientY - rect.top - cy;
      const origW = Math.max(0.1, drag.origWidth ?? 1);
      const origH = Math.max(0.1, drag.origHeight ?? 1);
      const rot = drag.origRotation ?? 0;
      const mode = drag.origMorph?.mode ?? "bend";
      const axis =
        drag.origMorph?.axis ?? (origW >= origH ? "x" : "y");

      let nextMorph: ObjectMorph | undefined;
      let clampedFlag = false;
      if (Math.hypot(dxPx, dyPx) <= 6) {
        // Gentle deadzone snaps cleanly back to flat 0%
        nextMorph = undefined;
      } else {
        const cos = Math.cos(-rot);
        const sin = Math.sin(-rot);
        const fx = (dxPx * cos - dyPx * sin) / cam.cellPx;
        const fy = (dxPx * sin + dyPx * cos) / cam.cellPx;
        const lx = drag.morphFlipX ? -fx : fx;
        const ly = drag.morphFlipY ? -fy : fy;
        let rawDx = lx / (origW * 0.5);
        let rawDy = ly / (origH * 0.5);
        if (mode === "bend" && e.shiftKey) {
          if (axis === "x") rawDx = 0;
          else rawDy = 0;
        }
        const clamped = clampObjectMorphOffset(
          { widthCells: origW, heightCells: origH },
          mode,
          axis,
          rawDx,
          rawDy,
        );
        clampedFlag = clamped.clamped;
        nextMorph = normalizeObjectMorph({
          mode,
          dx: clamped.dx,
          dy: clamped.dy,
          ...(mode === "bend" ? { axis } : {}),
        });
      }

      drag.hasMoved = true;
      drag.livePreview = {
        kind: "object",
        layerId: selection.layerId,
        id: selection.id,
        x: drag.objStartX,
        y: drag.objStartY,
        widthCells: origW,
        heightCells: origH,
        rotationRad: rot,
        origX: drag.objStartX,
        origY: drag.objStartY,
        morph: nextMorph,
        morphClamped: clampedFlag,
      };
      bumpRender();
      return;
    }

    if (drag.mode === "light_radius") {
      const activeSel = useDocumentStore.getState().selection;
      if (activeSel?.kind === "light") {
        const distCells = Math.hypot(gridPt.x - drag.objStartX, gridPt.y - drag.objStartY);
        const nextRadius = Math.max(1, Math.min(24, Math.round(distCells * 2) / 2));
        if (!drag.hasMoved) {
          useDocumentStore.getState().checkpointHistory();
          drag.hasMoved = true;
        }
        const layerId = activeSel.layerId;
        const lightId = activeSel.id;
        scheduleDragStoreUpdate(() => {
          useDocumentStore.getState().updateLight(layerId, lightId, { radiusCells: nextRadius }, false);
        });
        bumpRender();
      }
      return;
    }

    if (drag.mode === "light_aim") {
      const activeSel = useDocumentStore.getState().selection;
      if (activeSel?.kind === "light") {
        let ang = Math.atan2(gridPt.y - drag.objStartY, gridPt.x - drag.objStartX);
        if (snapMode !== "free" && !e.altKey) {
          const step = Math.PI / 12; // 15° snap
          ang = Math.round(ang / step) * step;
        }
        if (!drag.hasMoved) {
          useDocumentStore.getState().checkpointHistory();
          drag.hasMoved = true;
        }
        const layerId = activeSel.layerId;
        const lightId = activeSel.id;
        const targetAng = ang;
        scheduleDragStoreUpdate(() => {
          useDocumentStore.getState().updateLight(layerId, lightId, { directionRad: targetAng }, false);
        });
        bumpRender();
      }
      return;
    }

    if (drag.mode === "light_cone") {
      const activeSel = useDocumentStore.getState().selection;
      if (activeSel?.kind === "light") {
        const curDoc = useDocumentStore.getState().getActiveDoc();
        const curLt = curDoc.layers
          .find((l) => l.id === activeSel.layerId)
          ?.lights?.find((x) => x.id === activeSel.id);
        if (curLt) {
          const ptrAngle = Math.atan2(gridPt.y - drag.objStartY, gridPt.x - drag.objStartX);
          let delta = ptrAngle - curLt.directionRad;
          while (delta > Math.PI) delta -= Math.PI * 2;
          while (delta < -Math.PI) delta += Math.PI * 2;
          let coneDeg = Math.round((Math.abs(delta) * 360) / Math.PI);
          if (snapMode !== "free" && !e.altKey) {
            coneDeg = Math.round(coneDeg / 5) * 5;
          }
          if (coneDeg >= 352) coneDeg = 360;
          coneDeg = Math.max(20, Math.min(360, coneDeg));
          if (!drag.hasMoved) {
            useDocumentStore.getState().checkpointHistory();
            drag.hasMoved = true;
          }
          const layerId = activeSel.layerId;
          const lightId = activeSel.id;
          const targetCone = coneDeg;
          scheduleDragStoreUpdate(() => {
            useDocumentStore.getState().updateLight(layerId, lightId, { coneAngleDeg: targetCone }, false);
          });
          bumpRender();
        }
      }
      return;
    }

    if (drag.mode === "move") {
      const activeSel = useDocumentStore.getState().selection;
      if (!activeSel) return;
      const distPx = Math.hypot(e.clientX - drag.startScreenX, e.clientY - drag.startScreenY);
      if (!drag.hasMoved && distPx < 3) return;
      const dx = (e.clientX - drag.startScreenX) / camRef.current.cellPx;
      const dy = (e.clientY - drag.startScreenY) / camRef.current.cellPx;
      const target = snapPoint(
        { x: drag.objStartX + dx, y: drag.objStartY + dy },
        e.altKey ? "free" : snapMode,
      );

      // Zero-Lag 60 FPS Transient Drag Preview for Objects, DM Notes, World Labels & World Pins (0 Zustand writes mid-drag!)
      if (activeSel.kind === "object") {
        const prev = drag.livePreview?.kind === "object" ? drag.livePreview : null;
        if (prev && Math.abs(prev.x - target.x) < 1e-4 && Math.abs(prev.y - target.y) < 1e-4) {
          return;
        }
        let w = prev?.widthCells;
        let h = prev?.heightCells;
        let rot = prev?.rotationRad;
        if (w === undefined || h === undefined || rot === undefined) {
          const srcObj = useDocumentStore
            .getState()
            .getActiveDoc()
            .layers.find((l) => l.id === activeSel.layerId)
            ?.objects?.find((o) => o.id === activeSel.id);
          if (!srcObj) return;
          w = srcObj.widthCells;
          h = srcObj.heightCells;
          rot = srcObj.rotationRad;
        }
        drag.hasMoved = true;
        drag.livePreview = {
          kind: "object",
          layerId: activeSel.layerId,
          id: activeSel.id,
          x: target.x,
          y: target.y,
          widthCells: w,
          heightCells: h,
          rotationRad: rot,
          origX: drag.objStartX,
          origY: drag.objStartY,
        };
        bumpRender();
        return;
      }
      if (activeSel.kind === "dm_note") {
        const prev = drag.livePreview?.kind === "dm_note" ? drag.livePreview : null;
        if (prev && Math.abs(prev.x - target.x) < 1e-4 && Math.abs(prev.y - target.y) < 1e-4) {
          return;
        }
        drag.hasMoved = true;
        drag.livePreview = {
          kind: "dm_note",
          layerId: activeSel.layerId,
          id: activeSel.id,
          x: target.x,
          y: target.y,
          origX: drag.objStartX,
          origY: drag.objStartY,
        };
        bumpRender();
        return;
      }
      if (activeSel.kind === "world_label") {
        const prev = drag.livePreview?.kind === "world_label" ? drag.livePreview : null;
        if (prev && Math.abs(prev.x - target.x) < 1e-4 && Math.abs(prev.y - target.y) < 1e-4) {
          return;
        }
        drag.hasMoved = true;
        drag.livePreview = {
          kind: "world_label",
          id: activeSel.id,
          x: target.x,
          y: target.y,
          origX: drag.objStartX,
          origY: drag.objStartY,
        };
        bumpRender();
        return;
      }
      if (activeSel.kind === "world_pin") {
        const prev = drag.livePreview?.kind === "world_pin" ? drag.livePreview : null;
        if (prev && Math.abs(prev.x - target.x) < 1e-4 && Math.abs(prev.y - target.y) < 1e-4) {
          return;
        }
        drag.hasMoved = true;
        drag.livePreview = {
          kind: "world_pin",
          id: activeSel.id,
          x: target.x,
          y: target.y,
          origX: drag.objStartX,
          origY: drag.objStartY,
        };
        bumpRender();
        return;
      }

      // Live lighting / wall-carving portal drags: rAF-coalesced to <= 60 Hz so 1000 Hz mice never queue lag!
      if (!drag.hasMoved) {
        useDocumentStore.getState().checkpointHistory();
        drag.hasMoved = true;
      }
      const selSnap = activeSel;
      const altHeld = e.altKey;
      scheduleDragStoreUpdate(() => {
        const st = useDocumentStore.getState();
        if (selSnap.kind === "light") {
          st.updateLight(selSnap.layerId, selSnap.id, { x: target.x, y: target.y }, false);
        } else if (selSnap.kind === "portal") {
          const curDoc = st.getActiveDoc();
          const allWalls = curDoc.layers.flatMap((l) => (l.visible ? (l.walls ?? []) : []));
          const wallSnap = !altHeld ? findNearestWallSnap(target, allWalls, 1.2) : null;
          st.updatePortal(
            selSnap.layerId,
            selSnap.id,
            wallSnap
              ? { x: wallSnap.x, y: wallSnap.y, rotationRad: wallSnap.rotationRad, wallId: wallSnap.wallId }
              : { x: target.x, y: target.y, wallId: undefined },
            false,
          );
        }
      });
      return;
    }

    if (drag.mode === "world_label_rotate" && selection?.kind === "world_label" && doc.world) {
      const rect = canvasRef.current!.getBoundingClientRect();
      const cam = camRef.current;
      const ax = cam.x + drag.objStartX * cam.cellPx;
      const ay = cam.y + drag.objStartY * cam.cellPx;
      const curAngle = Math.atan2(e.clientY - rect.top - ay, e.clientX - rect.left - ax);
      const startAngle = drag.groupStartAngleRad ?? -Math.PI / 2;
      const deltaDeg = ((curAngle - startAngle) * 180) / Math.PI;
      let nextDeg = (drag.origRotation ?? 0) + deltaDeg;
      if (e.shiftKey) {
        nextDeg = Math.round(nextDeg / 15) * 15;
      } else {
        nextDeg = Math.round(nextDeg * 2) / 2;
      }
      while (nextDeg > 180) nextDeg -= 360;
      while (nextDeg < -180) nextDeg += 360;
      drag.hasMoved = true;
      drag.livePreview = {
        kind: "world_label",
        id: selection.id,
        x: drag.objStartX,
        y: drag.objStartY,
        origX: drag.objStartX,
        origY: drag.objStartY,
        rotationDeg: nextDeg,
        origRotationDeg: drag.origRotation ?? 0,
      };
      bumpRender();
      return;
    }

    // Dynamic hover cursor & tooltip feedback over DM Notes, Light Nodes, Light Handles, World Labels, Object Handles & Vertex Handles
    if (drag.mode === "none") {
      let nextCur: string | null = null;
      let nextHoverLt: string | null = null;
      let nextHoverDm: { layerId: string; id: string } | null = null;
      let nextHoverWorldLbl: { layerId: string; id: string } | null = null;
      let nextHoverLblHandle: null | "rotate" | "edit" = null;
      let nextHoverHandle: null | "aim" | "radius" | "cone_left" | "cone_right" | "cone_omni" =
        null;
      let nextHoverEntHandle: null | "slide" | "width_l" | "width_r" | "fade" = null;

      if (
        doc.mode === "world" &&
        doc.world &&
        (activeTool === "select" || activeTool === "world_label")
      ) {
        const lh = hitSelectedWorldLabelHandle(e.clientX, e.clientY);
        if (lh) {
          nextHoverLblHandle = lh.kind;
          nextCur = lh.kind === "rotate" ? "grab" : "pointer";
        }
      }

      if (!nextCur && dmViewMode && (activeTool === "select" || activeTool === "dm_note")) {
        const hitDm = hitDmNoteScreen(e.clientX, e.clientY);
        if (hitDm) {
          nextHoverDm = { layerId: hitDm.layerId, id: hitDm.id };
          nextCur = "grab";
        }
      }

      let nextHoverWorldOv: WorldOverlayKind | null = null;
      let nextHoverWorldOvScale = false;
      if (
        !nextCur &&
        doc.mode === "world" &&
        doc.world &&
        (activeTool === "select" || activeTool === "world_theme")
      ) {
        const ovScaleH = hitSelectedWorldOverlayScaleHandle(e.clientX, e.clientY);
        if (ovScaleH) {
          nextHoverWorldOvScale = true;
          nextHoverWorldOv = ovScaleH.kind;
          nextCur = "nwse-resize";
        }
      }

      if (
        !nextCur &&
        doc.mode === "world" &&
        doc.world &&
        ((activeTool === "world_label" && !e.altKey && !worldLabelStampOnly) ||
          (activeTool === "select" &&
            (useDocumentStore.getState().worldSelectFilter === "all" ||
              useDocumentStore.getState().worldSelectFilter === "world_label")))
      ) {
        const hitLblRes = hitTestWorldLabelForTool(gridPt);
        if (hitLblRes?.status === "hit") {
          nextHoverWorldLbl = { layerId: hitLblRes.layerId, id: hitLblRes.id };
          nextCur = "move";
        }
      }

      if (
        !nextCur &&
        doc.mode === "world" &&
        doc.world &&
        (activeTool === "world_theme" ||
          (activeTool === "select" &&
            (useDocumentStore.getState().worldSelectFilter === "all" ||
              useDocumentStore.getState().worldSelectFilter === "world_label")))
      ) {
        const ovRes = hitTestWorldOverlayForCanvas(gridPt);
        if (ovRes?.status === "hit") {
          nextHoverWorldOv = ovRes.item;
          nextCur = "grab";
        }
      }

      if (
        hoveredWorldOverlayRef.current !== nextHoverWorldOv ||
        hoveredWorldOverlayScaleRef.current !== nextHoverWorldOvScale
      ) {
        hoveredWorldOverlayRef.current = nextHoverWorldOv;
        hoveredWorldOverlayScaleRef.current = nextHoverWorldOvScale;
        bumpRender();
      }

      if (!nextCur && selection?.kind === "cave_entrance") {
        const eh = hitSelectedEntranceHandle(e.clientX, e.clientY);
        if (eh) {
          nextHoverEntHandle = eh.handleId;
          nextCur = eh.kind === "slide" ? "grab" : "ew-resize";
        }
      }

      if (!nextCur && areLightBadgesVisible()) {
        const lth = hitSelectedLightHandle(e.clientX, e.clientY);
        if (lth) {
          nextHoverHandle = lth.handleId;
          nextCur = lth.kind === "radius" ? "ew-resize" : "grab";
        } else {
          const hitLt = hitLightNodeScreen(e.clientX, e.clientY);
          if (hitLt) {
            nextHoverLt = hitLt.id;
            nextCur = "grab";
          }
        }
      }

      if (!nextCur && activeTool === "select") {
        const oh = hitSelectedObjectHandle(e.clientX, e.clientY);
        if (oh) {
          nextCur = oh.kind === "rotate" ? "grab" : oh.kind === "morph" ? "move" : oh.cursor;
        } else {
          const gh = hitMultiSelectedGroupHandle(e.clientX, e.clientY);
          if (gh?.kind === "rotate") {
            nextCur = "grab";
          } else if (gh?.kind === "scale") {
            nextCur = gh.cursor;
          } else if (gh?.kind === "interior") {
            nextCur = "move";
          } else {
            const rwh = hitSelectedRoofWidthHandle(e.clientX, e.clientY);
            if (rwh) {
              nextCur = "ew-resize";
            } else {
              const wrh = hitSelectedWallRotateHandle(e.clientX, e.clientY);
              const nextWallRotHover = Boolean(wrh);
              if (hoveredWallRotateRef.current !== nextWallRotHover) {
                hoveredWallRotateRef.current = nextWallRotHover;
                bumpRender();
              }
              if (wrh) {
                nextCur = "grab";
              } else {
                const ph = hitSelectedPolyHandle(e.clientX, e.clientY);
                if (ph) nextCur = "pointer";
              }
            }
          }
        }
      }

      if (hoverCursor !== nextCur) setHoverCursor(nextCur);
      if (hoveredLightId !== nextHoverLt) setHoveredLightId(nextHoverLt);
      if (
        hoveredDmNote?.id !== nextHoverDm?.id ||
        hoveredDmNote?.layerId !== nextHoverDm?.layerId
      ) {
        setHoveredDmNote(nextHoverDm);
      }
      if (
        hoveredWorldLabel?.id !== nextHoverWorldLbl?.id ||
        hoveredWorldLabel?.layerId !== nextHoverWorldLbl?.layerId
      ) {
        setHoveredWorldLabel(nextHoverWorldLbl);
      }
      if (hoveredLabelHandle !== nextHoverLblHandle) setHoveredLabelHandle(nextHoverLblHandle);
      if (hoveredLightHandle !== nextHoverHandle) setHoveredLightHandle(nextHoverHandle);
      if (hoveredEntranceHandle !== nextHoverEntHandle) setHoveredEntranceHandle(nextHoverEntHandle);
    } else {
      if (hoverCursor !== null) setHoverCursor(null);
      if (hoveredDmNote !== null) setHoveredDmNote(null);
      if (hoveredWorldLabel !== null) setHoveredWorldLabel(null);
      if (hoveredLabelHandle !== null) setHoveredLabelHandle(null);
      if (hoveredWallRotateRef.current) {
        hoveredWallRotateRef.current = false;
        bumpRender();
      }
      if (hoveredWorldOverlayRef.current !== null || hoveredWorldOverlayScaleRef.current) {
        hoveredWorldOverlayRef.current = null;
        hoveredWorldOverlayScaleRef.current = false;
        bumpRender();
      }
    }

    if (drag.mode === "world_land") {
      const last = drag.terrainPoints[drag.terrainPoints.length - 1];
      const minSpacing = Math.min(0.16, Math.max(0.05, worldLandRadiusCells * 0.35));
      if (!last || Math.hypot(gridPt.x - last.x, gridPt.y - last.y) > minSpacing) {
        drag.terrainPoints.push(gridPt);
        drag.hasMoved = true;
        bumpRender();
      }
      return;
    }

    if (drag.mode === "world_biome") {
      const last = drag.terrainPoints[drag.terrainPoints.length - 1];
      if (!last || Math.hypot(gridPt.x - last.x, gridPt.y - last.y) > 0.24) {
        drag.terrainPoints.push(gridPt);
        bumpRender();
      }
      return;
    }

    if (drag.mode === "world_biome_erase") {
      const last = drag.terrainPoints[drag.terrainPoints.length - 1];
      if (!last || Math.hypot(gridPt.x - last.x, gridPt.y - last.y) > 0.22) {
        drag.terrainPoints.push(gridPt);
        const now = performance.now();
        if (now - (drag.lastBiomeEraseMs ?? 0) >= 36) {
          const fromIdx = drag.lastBiomeEraseIdx ?? 0;
          const stNow = useDocumentStore.getState();
          let anyHit = false;
          for (let i = fromIdx; i < drag.terrainPoints.length; i++) {
            if (
              stNow.eraseWorldBiomesInRadius(
                drag.terrainPoints[i],
                stNow.worldBiomeRadiusCells,
                stNow.worldBiomeTarget,
                false,
              )
            ) {
              anyHit = true;
            }
          }
          if (anyHit) {
            if (!drag.biomeEraseCheckpointed && drag.biomeErasePreDoc) {
              stNow.pushHistorySnapshot(drag.biomeErasePreDoc);
              drag.biomeEraseCheckpointed = true;
              drag.biomeErasePreDoc = undefined;
            }
            triggerPaintBurst();
          }
          drag.lastBiomeEraseIdx = drag.terrainPoints.length;
          drag.lastBiomeEraseMs = now;
        }
        bumpRender();
      }
      return;
    }

    if (drag.mode === "stamp_erase") {
      const last = drag.terrainPoints[drag.terrainPoints.length - 1];
      if (!last || Math.hypot(gridPt.x - last.x, gridPt.y - last.y) > 0.2) {
        drag.terrainPoints.push(gridPt);
        const stNow = useDocumentStore.getState();
        stNow.eraseWorldSymbolsInRadius(
          gridPt,
          stNow.stampEraseRadiusCells,
          stNow.stampEraseFilter,
          resolveActiveStampAssetId(useVaultStore.getState(), "world"),
          false,
        );
        bumpRender();
      }
      return;
    }

    if (drag.mode === "marquee_select") {
      drag.rectEnd = gridPt;
      bumpRender();
      return;
    }

    if (drag.mode === "multi_move") {
      const distPx = Math.hypot(e.clientX - drag.startScreenX, e.clientY - drag.startScreenY);
      if (!drag.hasMoved && distPx < 3) return;
      const dxRaw = (e.clientX - drag.startScreenX) / camRef.current.cellPx;
      const dyRaw = (e.clientY - drag.startScreenY) / camRef.current.cellPx;
      const effectiveSnap = e.altKey ? "free" : snapMode;
      const step = effectiveSnap === "grid" ? 1 : effectiveSnap === "half" ? 0.5 : 0;
      const dx = step > 0 ? Math.round(dxRaw / step) * step : dxRaw;
      const dy = step > 0 ? Math.round(dyRaw / step) * step : dyRaw;
      const prev = drag.livePreview?.kind === "multi_objects" ? drag.livePreview : null;
      if (prev && Math.abs(prev.dx - dx) < 1e-4 && Math.abs(prev.dy - dy) < 1e-4) {
        return;
      }
      const items = prev ? prev.items : useDocumentStore.getState().multiSelectedObjects;
      if (items.length === 0) return;
      drag.hasMoved = true;
      drag.livePreview = {
        kind: "multi_objects",
        items,
        dx,
        dy,
        pivotX: 0,
        pivotY: 0,
        deltaRad: 0,
        scale: 1,
        scaleProps: false,
        rotateMode: "group",
      };
      bumpRender();
      return;
    }

    if (drag.mode === "world_multi_move") {
      const distPx = Math.hypot(e.clientX - drag.startScreenX, e.clientY - drag.startScreenY);
      if (!drag.hasMoved && distPx < 3) return;
      const prevPt = drag.multiLastPt ?? gridPt;
      const dx = gridPt.x - prevPt.x;
      const dy = gridPt.y - prevPt.y;
      if (Math.abs(dx) < 1e-4 && Math.abs(dy) < 1e-4) return;
      const stMove = useDocumentStore.getState();
      if (!drag.hasMoved) {
        stMove.checkpointHistory();
        drag.hasMoved = true;
      }
      stMove.bulkMoveSelectedWorldEntities(dx, dy, false);
      drag.multiLastPt = gridPt;
      bumpRender();
      return;
    }

    if (drag.mode === "multi_rotate" && drag.groupStartBounds) {
      const rect = canvasRef.current!.getBoundingClientRect();
      const cam = camRef.current;
      const b = drag.groupStartBounds;
      const cxScr = cam.x + b.cx * cam.cellPx;
      const cyScr = cam.y + b.cy * cam.cellPx;
      const curAngle = Math.atan2(e.clientY - rect.top - cyScr, e.clientX - rect.left - cxScr);
      let rawDelta = curAngle - (drag.groupStartAngleRad ?? -Math.PI / 2);
      // Normalize angle delta to [-PI, PI]
      while (rawDelta > Math.PI) rawDelta -= Math.PI * 2;
      while (rawDelta < -Math.PI) rawDelta += Math.PI * 2;
      const deltaRad = e.shiftKey
        ? Math.round(rawDelta / (Math.PI / 12)) * (Math.PI / 12)
        : rawDelta;
      const prev = drag.livePreview?.kind === "multi_objects" ? drag.livePreview : null;
      if (prev && Math.abs(prev.deltaRad - deltaRad) < 1e-4) {
        return;
      }
      const items = prev ? prev.items : useDocumentStore.getState().multiSelectedObjects;
      if (items.length < 2) return;
      drag.hasMoved = true;
      drag.livePreview = {
        kind: "multi_objects",
        items,
        dx: 0,
        dy: 0,
        pivotX: b.cx,
        pivotY: b.cy,
        deltaRad,
        scale: 1,
        scaleProps: false,
        rotateMode: "group",
        origBounds: b,
      };
      bumpRender();
      return;
    }

    if (drag.mode === "multi_scale" && drag.groupStartBounds && drag.groupScaleAnchor) {
      const b = drag.groupStartBounds;
      const pivot = e.altKey ? { x: b.cx, y: b.cy } : drag.groupScaleAnchor;
      const cornerStart: Point2D =
        drag.groupScaleCorner === "nw"
          ? { x: b.minX, y: b.minY }
          : drag.groupScaleCorner === "ne"
            ? { x: b.maxX, y: b.minY }
            : drag.groupScaleCorner === "se"
              ? { x: b.maxX, y: b.maxY }
              : { x: b.minX, y: b.maxY };
      const startDist = Math.max(0.12, Math.hypot(cornerStart.x - pivot.x, cornerStart.y - pivot.y));
      const curDist = Math.max(0.05, Math.hypot(gridPt.x - pivot.x, gridPt.y - pivot.y));
      const rawScale = curDist / startDist;
      const scaleProps = !e.shiftKey;
      const prev = drag.livePreview?.kind === "multi_objects" ? drag.livePreview : null;
      const items = prev ? prev.items : useDocumentStore.getState().multiSelectedObjects;
      if (items.length < 2) return;
      const resolved = resolveMultiSelectedObjects(doc, items);
      const minSize = doc.mode === "world" ? 0.1 : 0.12;
      const safeScale = computeSafeGroupScale(
        resolved.map((r) => r.obj),
        rawScale,
        minSize,
        24,
        scaleProps,
      );
      if (
        prev &&
        Math.abs(prev.scale - safeScale) < 1e-4 &&
        prev.scaleProps === scaleProps &&
        Math.abs(prev.pivotX - pivot.x) < 1e-4 &&
        Math.abs(prev.pivotY - pivot.y) < 1e-4
      ) {
        return;
      }
      drag.hasMoved = true;
      drag.livePreview = {
        kind: "multi_objects",
        items,
        dx: 0,
        dy: 0,
        pivotX: pivot.x,
        pivotY: pivot.y,
        deltaRad: 0,
        scale: safeScale,
        scaleProps,
        rotateMode: "group",
        origBounds: b,
      };
      bumpRender();
      return;
    }

    if (drag.mode === "world_overlay_move" && drag.worldOverlayKind) {
      const distPx = Math.hypot(e.clientX - drag.startScreenX, e.clientY - drag.startScreenY);
      if (!drag.hasMoved && distPx < 3) return;
      const dxCells = (e.clientX - drag.startScreenX) / camRef.current.cellPx;
      const dyCells = (e.clientY - drag.startScreenY) / camRef.current.cellPx;
      const clampX = (v: number) =>
        Math.round(Math.max(0.5, Math.min(doc.canvas.widthCells - 0.5, v)) * 20) / 20;
      const clampY = (v: number) =>
        Math.round(Math.max(0.5, Math.min(doc.canvas.heightCells - 0.5, v)) * 20) / 20;
      const nextX = clampX(drag.objStartX + dxCells);
      const nextY = clampY(drag.objStartY + dyCells);
      const kind = drag.worldOverlayKind;
      const movePaired = Boolean(drag.worldOverlayPaired) && !e.altKey;
      if (!drag.hasMoved) {
        useDocumentStore.getState().checkpointHistory();
        drag.hasMoved = true;
      }
      scheduleDragStoreUpdate(() => {
        const stOv = useDocumentStore.getState();
        if (kind === "compass") {
          stOv.updateWorldOverlays({ compass: { x: nextX, y: nextY } }, false);
        } else if (kind === "scaleBar") {
          const patch: Parameters<typeof stOv.updateWorldOverlays>[0] = {
            scaleBar: { x: nextX, y: nextY },
          };
          if (
            drag.worldOverlayPaired &&
            drag.worldOverlayPairStartX !== undefined &&
            drag.worldOverlayPairStartY !== undefined
          ) {
            patch.legend = movePaired
              ? {
                  x: clampX(drag.worldOverlayPairStartX + dxCells),
                  y: clampY(drag.worldOverlayPairStartY + dyCells),
                }
              : { x: drag.worldOverlayPairStartX, y: drag.worldOverlayPairStartY };
          }
          stOv.updateWorldOverlays(patch, false);
        } else if (kind === "legend") {
          const patch: Parameters<typeof stOv.updateWorldOverlays>[0] = {
            legend: { x: nextX, y: nextY },
          };
          if (
            drag.worldOverlayPaired &&
            drag.worldOverlayPairStartX !== undefined &&
            drag.worldOverlayPairStartY !== undefined
          ) {
            patch.scaleBar = movePaired
              ? {
                  x: clampX(drag.worldOverlayPairStartX + dxCells),
                  y: clampY(drag.worldOverlayPairStartY + dyCells),
                }
              : { x: drag.worldOverlayPairStartX, y: drag.worldOverlayPairStartY };
          }
          stOv.updateWorldOverlays(patch, false);
        }
      });
      bumpRender();
      return;
    }

    if (drag.mode === "world_overlay_scale" && drag.worldOverlayKind) {
      const rect = e.currentTarget.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const cam = camRef.current;
      const anchorScrX = cam.x + (drag.worldOverlayAnchorX ?? drag.objStartX) * cam.cellPx;
      const anchorScrY = cam.y + (drag.worldOverlayAnchorY ?? drag.objStartY) * cam.cellPx;
      const curDistPx = Math.max(12, Math.hypot(sx - anchorScrX, sy - anchorScrY));
      const ratio = curDistPx / Math.max(12, drag.startDistPx ?? 1);
      const kind = drag.worldOverlayKind;
      const origScale = drag.worldOverlayOrigScale ?? 1;
      const minSc = kind === "compass" ? 0.4 : 0.5;
      const maxSc = kind === "compass" ? 2.4 : 2.0;
      const nextScale = Math.round(Math.max(minSc, Math.min(maxSc, origScale * ratio)) * 20) / 20;
      if (!drag.hasMoved) {
        useDocumentStore.getState().checkpointHistory();
        drag.hasMoved = true;
      }
      scheduleDragStoreUpdate(() => {
        const stOv = useDocumentStore.getState();
        if (kind === "compass") {
          stOv.updateWorldOverlays({ compass: { scale: nextScale } }, false);
        } else if (kind === "scaleBar") {
          stOv.updateWorldOverlays({ scaleBar: { scale: nextScale } }, false);
        } else if (kind === "legend") {
          stOv.updateWorldOverlays({ legend: { scale: nextScale } }, false);
        }
      });
      bumpRender();
      return;
    }

    if (drag.mode === "world_crop") {
      drag.rectEnd = gridPt;
      bumpRender();
      return;
    }

    if (drag.mode === "terrain") {
      const last = drag.terrainPoints[drag.terrainPoints.length - 1];
      if (!last || Math.hypot(gridPt.x - last.x, gridPt.y - last.y) > 0.16) {
        drag.terrainPoints.push(gridPt);
        bumpRender();
      }
      return;
    }

    if (drag.mode === "terrain_rect" || drag.mode === "cave_rect" || drag.mode === "cave_erase_rect") {
      let endPt = snapPoint(gridPt, e.altKey ? "free" : snapMode);
      if (drag.mode === "terrain_rect" && e.shiftKey && drag.rectStart) {
        const dx = endPt.x - drag.rectStart.x;
        const dy = endPt.y - drag.rectStart.y;
        const side = Math.max(Math.abs(dx), Math.abs(dy));
        endPt = {
          x: drag.rectStart.x + (dx < 0 ? -side : side),
          y: drag.rectStart.y + (dy < 0 ? -side : side),
        };
      }
      drag.rectEnd = endPt;
      bumpRender();
      return;
    }

    if (drag.mode === "roof_box" && drag.rectStart) {
      let endPt = snapPoint(gridPt, e.altKey ? "free" : snapMode);
      if (e.shiftKey) {
        const dx = endPt.x - drag.rectStart.x;
        const dy = endPt.y - drag.rectStart.y;
        const side = Math.max(Math.abs(dx), Math.abs(dy));
        endPt = {
          x: drag.rectStart.x + (dx < 0 ? -side : side),
          y: drag.rectStart.y + (dy < 0 ? -side : side),
        };
      }
      drag.rectEnd = endPt;
      bumpRender();
      return;
    }

    if (drag.mode === "roof_cone") {
      drag.rectEnd = snapPoint(gridPt, e.altKey ? "free" : snapMode);
      bumpRender();
      return;
    }

    if (drag.mode === "wall_box" && drag.rectStart) {
      drag.rectEnd = resolveWallPoint(gridPt, e.altKey).point;
      drag.boxSquare = e.shiftKey;
      drag.boxFromCenter = e.ctrlKey || e.metaKey;
      bumpRender();
      return;
    }

    if (drag.mode === "wall_circle") {
      drag.rectEnd = resolveWallPoint(gridPt, e.altKey).point;
      bumpRender();
      return;
    }

    if (drag.mode === "cave_entrance_width") {
      const activeSel = useDocumentStore.getState().selection;
      if (activeSel?.kind === "cave_entrance") {
        const curDoc = useDocumentStore.getState().getActiveDoc();
        const ent = curDoc.layers
          .find((l) => l.id === activeSel.layerId)
          ?.caveSystem?.entrances?.find((x) => x.id === activeSel.id);
        if (ent) {
          const tx = -Math.sin(ent.normalRad);
          const ty = Math.cos(ent.normalRad);
          const halfProj = Math.abs((gridPt.x - ent.x) * tx + (gridPt.y - ent.y) * ty);
          const nextW = Math.max(1.0, Math.min(6.0, Math.round(halfProj * 2 * 5) / 5));
          const recordNow = !drag.hasMoved;
          drag.hasMoved = true;
          useDocumentStore
            .getState()
            .updateCaveEntrance(activeSel.layerId, activeSel.id, { widthCells: nextW }, recordNow);
          bumpRender();
        }
      }
      return;
    }

    if (drag.mode === "cave_entrance_fade") {
      const activeSel = useDocumentStore.getState().selection;
      if (activeSel?.kind === "cave_entrance") {
        const curDoc = useDocumentStore.getState().getActiveDoc();
        const ent = curDoc.layers
          .find((l) => l.id === activeSel.layerId)
          ?.caveSystem?.entrances?.find((x) => x.id === activeSel.id);
        if (ent) {
          const nx = Math.cos(ent.normalRad);
          const ny = Math.sin(ent.normalRad);
          const proj = (gridPt.x - ent.x) * nx + (gridPt.y - ent.y) * ny;
          const nextFade = Math.max(0.5, Math.min(5.5, Math.round(proj * 4) / 4));
          const recordNow = !drag.hasMoved;
          drag.hasMoved = true;
          useDocumentStore
            .getState()
            .updateCaveEntrance(
              activeSel.layerId,
              activeSel.id,
              { fadeLengthCells: nextFade },
              recordNow,
            );
          bumpRender();
        }
      }
      return;
    }

    if (drag.mode === "cave_brush" || drag.mode === "water_brush") {
      const last = drag.terrainPoints[drag.terrainPoints.length - 1];
      if (!last || Math.hypot(gridPt.x - last.x, gridPt.y - last.y) > 0.2) {
        drag.terrainPoints.push(gridPt);
        if (drag.mode === "water_brush" && drag.liveWaterSession) {
          const now = performance.now();
          if (now - (drag.lastWaterSculptMs ?? 0) >= 36) {
            const fromIdx = drag.lastWaterSentIdx ?? 0;
            const newPts = drag.terrainPoints.slice(fromIdx);
            if (newPts.length > 0) {
              drag.lastWaterSentIdx = drag.terrainPoints.length;
              drag.lastWaterSculptMs = now;
              const sess = drag.liveWaterSession;
              const res = stepLiveWaterSculptSession(sess, newPts);
              if (res.changed) {
                const stNow = useDocumentStore.getState();
                if (!sess.hasRecordedHistory) {
                  stNow.checkpointHistory();
                  sess.hasRecordedHistory = true;
                }
                const touchedId =
                  Array.from(res.updates.keys())[0] ?? sess.paintLayerId;
                stNow.applyLiveWaterRegions(res.updates, touchedId || undefined);
              }
            }
          }
        }
        bumpRender();
      }
      return;
    }

    if (drag.mode === "cave_entrance_move") {
      const activeSel = useDocumentStore.getState().selection;
      if (activeSel?.kind === "cave_entrance") {
        const curDoc = useDocumentStore.getState().getActiveDoc();
        const lyr = curDoc.layers.find((l) => l.id === activeSel.layerId);
        if (lyr?.caveSystem) {
          const geom = computeCaveGeometry(
            lyr.caveSystem,
            curDoc.canvas.widthCells,
            curDoc.canvas.heightCells,
            lyr.id,
          );
          const snap = snapEntranceToCavePerimeter(gridPt, geom, 3.5);
          if (snap) {
            const recordNow = !drag.hasMoved;
            drag.hasMoved = true;
            useDocumentStore
              .getState()
              .updateCaveEntrance(
                activeSel.layerId,
                activeSel.id,
                { x: snap.x, y: snap.y, normalRad: snap.normalRad },
                recordNow,
              );
          }
        }
      }
      return;
    }

    if (drag.mode === "stamp_paint" && drag.lastStampPt) {
      const cur = useDocumentStore.getState();
      const curDoc = cur.getActiveDoc();
      const targetPt = snapPoint(gridPt, e.altKey ? "free" : snapMode);
      const dist = Math.hypot(targetPt.x - drag.lastStampPt.x, targetPt.y - drag.lastStampPt.y);
      if (dist >= Math.max(0.35, cur.stampPaintSpacingCells)) {
        const dragDirRad = Math.atan2(
          targetPt.y - drag.lastStampPt.y,
          targetPt.x - drag.lastStampPt.x,
        );
        const vaultState = useVaultStore.getState();
        let chosenId = resolveActiveStampAssetId(vaultState, curDoc.mode);
        let asset = assetLookup.get(chosenId);

        // Species-aware non-repeating sibling cycling across the exact tree/mountain/settlement family!
        if (
          curDoc.mode === "world" &&
          cur.worldSymbolMultiVariant &&
          asset?.category === "symbol"
        ) {
          const family = findWorldSymbolFamilyVariants(asset, vaultState.assets);
          if (family.variants.length > 1) {
            const picked = pickNextWorldVariant(family.variants, drag.lastVariantAssetId ?? null);
            chosenId = picked.id;
            asset = picked;
          }
        }

        // Respect Avoid Ocean / Water on every painted dab along the brushstroke!
        if (
          curDoc.mode === "world" &&
          curDoc.world &&
          cur.worldSymbolAvoidWater &&
          asset?.worldGroup &&
          asset.worldGroup !== "maritime" &&
          asset.worldGroup !== "cartography" &&
          !isPointOnLand(curDoc.world, targetPt, curDoc.canvas.widthCells, curDoc.canvas.heightCells)
        ) {
          drag.lastStampPt = targetPt;
          return;
        }

        const jitterScale = cur.stampRandomJitter ? 0.85 + Math.random() * 0.3 : 1;
        let rot = cur.stampRotationRad;
        if (cur.stampAutoRotate && cur.stampRotateMode === "follow") {
          rot = dragDirRad;
        }
        const flipX = cur.stampRandomFlipX ? Math.random() < 0.5 : cur.stampFlipX;
        const wCells =
          ((asset?.widthPx ?? 256) / (asset?.defaultPpi ?? 256)) * cur.stampScale * jitterScale;
        const hCells =
          ((asset?.heightPx ?? 256) / (asset?.defaultPpi ?? 256)) * cur.stampScale * jitterScale;

        // Wonderdraft `sample_color` automatic ground biome sampling per painted stamp!
        let recolor = applyStampColorJitter(cur.activeRecolor, cur.stampColorJitter);
        if (
          curDoc.mode === "world" &&
          curDoc.world &&
          cur.worldSymbolSampleBiome &&
          asset?.drawMode === "sample_color" &&
          !cur.activeRecolor.enabled
        ) {
          const sampledHex = sampleWorldBiomeColor(curDoc.world, targetPt);
          recolor = {
            ...recolor,
            enabled: true,
            mode: "tint",
            tintHex: sampledHex,
            strength: 0.82,
          };
        }

        const finalW = Math.max(0.16, wCells);
        const finalH = Math.max(0.16, hCells);
        cur.addObjectStamp(
          {
            id: `obj-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            assetId: chosenId,
            x: targetPt.x,
            y: targetPt.y,
            widthCells: finalW,
            heightCells: finalH,
            rotationRad: rot,
            flipX,
            flipY: cur.stampFlipY,
            opacity: cur.stampOpacity,
            castsShadow: cur.stampCastsShadow,
            blendMode: cur.stampBlendMode !== "normal" ? cur.stampBlendMode : undefined,
            locked: false,
            recolor,
            zOrder: 30,
          },
          false,
        );
        const isLandGroup =
          !asset?.worldGroup ||
          (asset.worldGroup !== "maritime" && asset.worldGroup !== "cartography");
        if (
          curDoc.mode === "world" &&
          curDoc.world &&
          cur.worldSymbolAutoWash &&
          isLandGroup &&
          isPointOnLand(curDoc.world, targetPt, curDoc.canvas.widthCells, curDoc.canvas.heightCells)
        ) {
          if (drag.autoWashStrokeId) {
            cur.appendWorldBiomeStrokePoint(drag.autoWashStrokeId, targetPt);
          } else {
            const washId = `wb-wash-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
            cur.addWorldBiomeStroke(
              buildWorldSymbolAutoWashStroke({
                id: washId,
                point: targetPt,
                symbolWidthCells: finalW,
                symbolHeightCells: finalH,
                asset,
                opacity: cur.worldSymbolWashOpacity,
                radiusMult: cur.worldSymbolWashRadiusMult,
              }),
              false,
            );
            drag.autoWashStrokeId = washId;
          }
        }
        if (cur.stampAutoRotate) {
          if (cur.stampRotateMode === "random") {
            const spreadRad = (cur.stampRotateSpreadDeg * Math.PI) / 180;
            const nextRot =
              cur.stampRotateSpreadDeg >= 178
                ? Math.random() * Math.PI * 2
                : (Math.random() * 2 - 1) * spreadRad;
            cur.setBrushParams({ stampRotationRad: nextRot });
          } else if (cur.stampRotateMode === "step") {
            const stepRad = (cur.stampRotateStepDeg * Math.PI) / 180;
            cur.setBrushParams({
              stampRotationRad: (cur.stampRotationRad + stepRad) % (Math.PI * 2),
            });
          } else if (cur.stampRotateMode === "follow") {
            cur.setBrushParams({ stampRotationRad: dragDirRad });
          }
        }
        drag.lastStampPt = targetPt;
        drag.lastVariantAssetId = chosenId;
      }
      return;
    }

    if (drag.mode === "measure" && measurePts) {
      const nextPt = snapPoint(gridPt, snapMode);
      setMeasurePts({ a: measurePts.a, b: nextPt });
      const stMeas = useDocumentStore.getState();
      if (doc.mode !== "world" && stMeas.tacticalMeasureShape !== "line") {
        stMeas.setBrushParams({ tacticalAoETarget: nextPt });
      }
    }
  };

  const handlePointerUp = (e?: React.PointerEvent<HTMLCanvasElement>) => {
    flushPendingStoreDrag();
    const drag = dragRef.current;
    const lp = drag.livePreview;
    const hadMoved = drag.hasMoved;
    if (lp && hadMoved) {
      // Clear transient drag state BEFORE committing to Zustand so the very first post-drop
      // paint immediately clears HUD pills, restores backdrop exclusions, and settles shadows!
      drag.livePreview = undefined;
      drag.mode = "none";
      drag.hasMoved = false;
      drag.wallSegIndex = undefined;
      drag.wallEdgeA = undefined;
      drag.wallEdgeB = undefined;
      drag.wallLastSagitta = undefined;
      drag.groupStartBounds = undefined;
      drag.groupScaleAnchor = undefined;
      drag.groupScaleCorner = undefined;
      drag.groupStartAngleRad = undefined;
      const st = useDocumentStore.getState();
      if (lp.kind === "object") {
        const hasMorphPatch = "morph" in lp;
        const nextMorph = hasMorphPatch ? normalizeObjectMorph(lp.morph) : undefined;
        st.updateObjectStamp(
          lp.layerId,
          lp.id,
          {
            x: lp.x,
            y: lp.y,
            widthCells: lp.widthCells,
            heightCells: lp.heightCells,
            rotationRad: lp.rotationRad,
            ...(hasMorphPatch ? { morph: nextMorph } : {}),
          },
          true,
        );
        if (hasMorphPatch && !nextMorph) {
          st.setActiveMorphObjectId(null);
        }
      } else if (lp.kind === "multi_objects") {
        if (Math.abs(lp.deltaRad) > 1e-4 || Math.abs(lp.scale - 1) > 1e-4) {
          st.bulkTransformSelectedObjects(lp, true);
        } else if (Math.abs(lp.dx) > 1e-4 || Math.abs(lp.dy) > 1e-4) {
          st.bulkMoveSelectedObjects(lp.dx, lp.dy, true);
        }
      } else if (lp.kind === "dm_note") {
        st.updateDmNote(lp.layerId, lp.id, { x: lp.x, y: lp.y }, true);
      } else if (lp.kind === "world_label") {
        const patch: Partial<WorldLabel> = {};
        if (Math.abs(lp.x - lp.origX) > 1e-4 || Math.abs(lp.y - lp.origY) > 1e-4) {
          patch.x = lp.x;
          patch.y = lp.y;
        }
        if (lp.rotationDeg !== undefined && lp.rotationDeg !== lp.origRotationDeg) {
          patch.rotationDeg = lp.rotationDeg;
        }
        if (Object.keys(patch).length > 0) {
          st.updateWorldLabel(lp.id, patch, true);
        }
      } else if (lp.kind === "world_pin") {
        st.updateWorldSubMapPin(lp.id, { x: lp.x, y: lp.y }, true);
      } else if (lp.kind === "wall" || lp.kind === "path" || lp.kind === "roof") {
        if (lp.activeSegIndex !== undefined && lp.curveSagitta !== undefined) {
          st.setEntitySegmentCurve(
            { kind: lp.kind, layerId: lp.layerId, id: lp.id },
            lp.activeSegIndex,
            lp.curveSagitta,
            true,
          );
        } else if (lp.kind === "wall") {
          st.updateWall(
            lp.layerId,
            lp.id,
            {
              points: lp.points,
              ...(lp.segmentCurves !== undefined ? { segmentCurves: lp.segmentCurves } : {}),
              ...(lp.curved !== undefined ? { curved: lp.curved } : {}),
            },
            true,
          );
        } else if (lp.kind === "path") {
          st.updatePath(
            lp.layerId,
            lp.id,
            {
              points: lp.points,
              ...(lp.segmentCurves !== undefined ? { segmentCurves: lp.segmentCurves } : {}),
              ...(lp.curved !== undefined ? { curved: lp.curved } : {}),
            },
            true,
          );
        } else if (lp.kind === "roof") {
          st.updateRoof(
            lp.layerId,
            lp.id,
            {
              points: lp.points,
              ...(lp.segmentCurves !== undefined ? { segmentCurves: lp.segmentCurves } : {}),
              ...(lp.curved !== undefined ? { curved: lp.curved } : {}),
              ...(lp.widthCells !== undefined ? { widthCells: lp.widthCells } : {}),
            },
            true,
          );
        }
        if (lp.insertedVertex) {
          st.pushToast("Added vertex point — Shift+Drag + to curve a section instead");
        }
      }
      drag.livePreview = undefined;
    }
    if (drag.mode === "world_land" && drag.terrainPoints.length > 0) {
      if (drag.liveWorldSculpt) {
        commitActiveLiveWorldSculpt();
      } else {
        const fromIdx = drag.lastWaterSentIdx ?? 0;
        const remaining = drag.terrainPoints.slice(fromIdx);
        if (remaining.length > 0) {
          const stNow = useDocumentStore.getState();
          const modeOverride: WorldLandBrushMode = drag.caveEraseHold
            ? stNow.worldLandMode === "raise"
              ? "lower"
              : "raise"
            : stNow.worldLandMode;
          stNow.sculptWorldLand(remaining, modeOverride, false);
        }
      }
    } else if (drag.mode === "world_biome" && drag.terrainPoints.length > 0) {
      const st = useDocumentStore.getState();
      const isBlend = Boolean(st.worldBiomeBlendSmudge && drag.worldBiomeSampledHex);
      triggerPaintBurst();
      st.addWorldBiomeStroke({
        id: `wb-${Date.now()}`,
        points: [...drag.terrainPoints],
        radiusCells: st.worldBiomeRadiusCells,
        colorHex: isBlend ? drag.worldBiomeSampledHex! : st.worldBiomeColorHex,
        opacity: isBlend ? Math.min(0.28, st.worldBiomeOpacity * 0.45) : st.worldBiomeOpacity,
        softness: isBlend ? 0.96 : st.worldBiomeSoftness,
        roughness: isBlend ? 0.45 : st.worldBiomeRoughness,
        seed: drag.worldBiomeSeed ?? Math.floor(Math.random() * 99999),
        target: st.worldBiomeTarget,
        pattern: isBlend ? "watercolor_cloud" : st.worldBiomePattern,
        blendMode: isBlend ? "watercolor" : st.worldBiomeBlendMode,
        patternScale: st.worldBiomePatternScale,
        edgeNoise: isBlend ? 0.82 : st.worldBiomeEdgeNoise,
      });
      drag.worldBiomeSampledHex = undefined;
      drag.worldBiomeSeed = undefined;
      drag.worldBiomeLastPreviewIdx = 0;
    } else if (drag.mode === "world_biome_erase" && drag.terrainPoints.length > 0) {
      const fromIdx = drag.lastBiomeEraseIdx ?? 0;
      const stNow = useDocumentStore.getState();
      let anyHit = false;
      if (fromIdx < drag.terrainPoints.length) {
        for (let i = fromIdx; i < drag.terrainPoints.length; i++) {
          if (
            stNow.eraseWorldBiomesInRadius(
              drag.terrainPoints[i],
              stNow.worldBiomeRadiusCells,
              stNow.worldBiomeTarget,
              false,
            )
          ) {
            anyHit = true;
          }
        }
      }
      if (anyHit && !drag.biomeEraseCheckpointed && drag.biomeErasePreDoc) {
        stNow.pushHistorySnapshot(drag.biomeErasePreDoc);
        drag.biomeEraseCheckpointed = true;
        drag.biomeErasePreDoc = undefined;
      }
      if (drag.biomeEraseCheckpointed) {
        triggerPaintBurst();
      } else {
        const now = performance.now();
        if (now - lastEmptyBiomeEraseToastRef.current >= 8000) {
          const wNow = stNow.getActiveDoc().world;
          const target = stNow.worldBiomeTarget;
          if (wNow && target !== "atmosphere") {
            const otherTarget = target === "land" ? "ocean" : target === "ocean" ? "land" : null;
            const effR = Math.max(0.25, stNow.worldBiomeRadiusCells);
            let hitOtherTarget = false;
            if (otherTarget) {
              for (const s of wNow.biomeStrokes) {
                const sT = s.target ?? "land";
                if (sT !== otherTarget) continue;
                const hitR2 = (effR + s.radiusCells * 0.35) ** 2;
                for (const ep of drag.terrainPoints) {
                  for (const sp of s.points) {
                    const dx = sp.x - ep.x;
                    const dy = sp.y - ep.y;
                    if (dx * dx + dy * dy <= hitR2) {
                      hitOtherTarget = true;
                      break;
                    }
                  }
                  if (hitOtherTarget) break;
                }
                if (hitOtherTarget) break;
              }
            }
            if (hitOtherTarget && otherTarget) {
              lastEmptyBiomeEraseToastRef.current = now;
              stNow.pushToast(
                `No ${target} strokes here — switch Target to Both or ${otherTarget === "ocean" ? "Ocean" : "Land"} to erase`,
                "info",
              );
            } else if (wNow.biomeRasterB64 && wNow.biomeRasterVisible !== false) {
              lastEmptyBiomeEraseToastRef.current = now;
              stNow.pushToast(
                "No painted biome strokes here — base color is Imported Ground Watercolor (hide or adjust Raster Opacity in Inspector)",
                "info",
              );
            }
          }
        }
      }
      drag.lastBiomeEraseIdx = 0;
      drag.biomeErasePreDoc = undefined;
      drag.biomeEraseCheckpointed = false;
    } else if (drag.mode === "marquee_select" && drag.rectStart && drag.rectEnd) {
      const x0 = Math.min(drag.rectStart.x, drag.rectEnd.x);
      const x1 = Math.max(drag.rectStart.x, drag.rectEnd.x);
      const y0 = Math.min(drag.rectStart.y, drag.rectEnd.y);
      const y1 = Math.max(drag.rectStart.y, drag.rectEnd.y);
      const scrDragPx = Math.hypot(
        (x1 - x0) * camRef.current.cellPx,
        (y1 - y0) * camRef.current.cellPx,
      );
      if (x1 - x0 >= 0.15 || y1 - y0 >= 0.15 || scrDragPx >= 8) {
        const st = useDocumentStore.getState();
        const curDoc = st.getActiveDoc();
        const isWorldDoc = curDoc.mode === "world";
        const activeFilterNow = isWorldDoc ? st.worldSelectFilter : st.battlemapSelectFilter;
        const isWorldEntityFilter = isWorldDoc && isMultiWorldEntityKind(activeFilterNow);
        const allowsObjects = activeFilterNow === "all" || activeFilterNow === "object";
        const restrictFloor = !isWorldDoc && (st.isolateActiveFloor || st.lockLowerFloors);
        const hitMode: MarqueeHitMode = (e?.altKey ?? altDown) ? "contain" : "touch";
        const commitWorldEntities = (foundWorld: MultiWorldEntityRef[]) => {
          st.setMultiSelectedObjects([]);
          if (foundWorld.length === 1) {
            st.setMultiSelectedWorldEntities([]);
            st.setSelection({
              kind: foundWorld[0].kind,
              layerId: foundWorld[0].layerId,
              id: foundWorld[0].id,
            });
          } else if (foundWorld.length > 1) {
            st.setSelection(null);
            st.setMultiSelectedWorldEntities(foundWorld);
            const desc = describeMultiWorldEntities(foundWorld);
            st.pushToast(`Selected ${desc.label.toLowerCase()}`, "info");
          } else {
            st.setMultiSelectedWorldEntities([]);
          }
        };

        if (isWorldEntityFilter) {
          const foundWorld = collectMarqueeWorldEntities(
            curDoc,
            { x0, y0, x1, y1 },
            {
              filter: activeFilterNow,
              dmViewMode: st.dmViewMode,
              mode: hitMode,
              baseSelection: drag.marqueeWorldBaseSelection,
              additive: drag.marqueeAdditive,
            },
          );
          commitWorldEntities(foundWorld);
        } else if (!allowsObjects) {
          const found = collectMarqueeObjects(
            curDoc,
            { x0, y0, x1, y1 },
            {
              dmViewMode: st.dmViewMode,
              restrictFloor,
              mode: hitMode,
              baseSelection: drag.marqueeBaseSelection,
              additive: drag.marqueeAdditive,
            },
          );
          st.setMultiSelectedObjects([]);
          if (found.length > 0) {
            const filterNames: Record<string, string> = {
              wall: "Walls",
              portal: "Doors",
              path: "Paths",
              water: "Water",
              roof: "Roofs",
              light: "Lights",
              dm_note: "Notes",
              scatter: "Scatter",
            };
            const fLabel = filterNames[activeFilterNow] ?? activeFilterNow;
            st.pushToast(
              `Selection Filter is set to "${fLabel}" — click "Filter: ${fLabel} ×" at the top to box-select Props`,
              "info",
            );
          }
        } else {
          const additiveWorld =
            isWorldDoc &&
            Boolean(drag.marqueeAdditive) &&
            (drag.marqueeWorldBaseSelection?.length ?? 0) > 0;
          if (additiveWorld) {
            const foundWorld = collectMarqueeWorldEntities(
              curDoc,
              { x0, y0, x1, y1 },
              {
                filter: "all",
                dmViewMode: st.dmViewMode,
                mode: hitMode,
                baseSelection: drag.marqueeWorldBaseSelection,
                additive: true,
              },
            );
            commitWorldEntities(foundWorld);
          } else {
            const found = collectMarqueeObjects(
              curDoc,
              { x0, y0, x1, y1 },
              {
                dmViewMode: st.dmViewMode,
                restrictFloor,
                mode: hitMode,
                baseSelection: drag.marqueeBaseSelection,
                additive: drag.marqueeAdditive,
              },
            );
            if (found.length > 0) {
              st.setMultiSelectedWorldEntities([]);
              if (found.length === 1) {
                st.setMultiSelectedObjects([]);
                st.setSelection({ kind: "object", layerId: found[0].layerId, id: found[0].id });
              } else {
                st.setSelection(null);
                st.setMultiSelectedObjects(found);
                const noun = isWorldDoc ? "symbol" : "prop";
                st.pushToast(`Selected ${found.length} ${noun}s`, "info");
              }
            } else if (isWorldDoc && activeFilterNow === "all") {
              const foundWorld = collectMarqueeWorldEntities(
                curDoc,
                { x0, y0, x1, y1 },
                {
                  filter: "all",
                  dmViewMode: st.dmViewMode,
                  mode: hitMode,
                  baseSelection: drag.marqueeWorldBaseSelection,
                  additive: drag.marqueeAdditive,
                },
              );
              commitWorldEntities(foundWorld);
            } else {
              st.setMultiSelectedObjects([]);
              st.setMultiSelectedWorldEntities([]);
            }
          }
        }
      } else if (drag.pendingFilterHint) {
        const nowTs = Date.now();
        if (nowTs - lastFilterHintAtRef.current > 1800) {
          lastFilterHintAtRef.current = nowTs;
          useDocumentStore.getState().pushToast(drag.pendingFilterHint, "info");
        }
      }
      drag.marqueeAdditive = undefined;
      drag.marqueeBaseSelection = undefined;
      drag.marqueeWorldBaseSelection = undefined;
      drag.pendingFilterHint = undefined;
    } else if (drag.mode === "world_crop" && drag.rectStart && drag.rectEnd) {
      const rw = Math.abs(drag.rectEnd.x - drag.rectStart.x);
      const rh = Math.abs(drag.rectEnd.y - drag.rectStart.y);
      if (rw >= 2.0 && rh >= 1.5) {
        setPendingWorldCropRect({
          x0: Math.min(drag.rectStart.x, drag.rectEnd.x),
          y0: Math.min(drag.rectStart.y, drag.rectEnd.y),
          x1: Math.max(drag.rectStart.x, drag.rectEnd.x),
          y1: Math.max(drag.rectStart.y, drag.rectEnd.y),
        });
      } else {
        setPendingWorldCropRect(null);
        useDocumentStore
          .getState()
          .pushToast("Drag a wider box (2+ sq) to create a Region, City, Battlemap, or Crop", "info");
      }
    } else if (drag.mode === "terrain" && drag.terrainPoints.length > 0) {
      const st = useDocumentStore.getState();
      const isEraseBrush = st.terrainMode === "erase";
      const terrainAsset = st.activeTerrainAssetId || "terrain/berlin_wet_cobble.png";
      st.addTerrainStroke({
        id: `${isEraseBrush ? "terase-br" : "ts"}-${Date.now()}`,
        assetId: terrainAsset,
        points: [...drag.terrainPoints],
        radiusCells: st.brushRadiusCells,
        opacity: st.brushOpacity,
        softness: st.brushSoftness,
        continuous: true,
        erase: isEraseBrush || undefined,
        rotationDeg: isEraseBrush ? undefined : st.terrainRotationDeg || undefined,
        slopeShade: isEraseBrush
          ? undefined
          : st.terrainSlopeShade > 0.02
            ? st.terrainSlopeShade
            : undefined,
        textureScale: isEraseBrush
          ? undefined
          : Math.abs(st.terrainTextureScale - 1) > 0.01
            ? st.terrainTextureScale
            : undefined,
        recolor:
          !isEraseBrush && st.toolRecolors.terrain.enabled
            ? { ...st.toolRecolors.terrain }
            : undefined,
      });
    } else if (drag.mode === "terrain_rect" && drag.rectStart && drag.rectEnd) {
      const rw = Math.abs(drag.rectEnd.x - drag.rectStart.x);
      const rh = Math.abs(drag.rectEnd.y - drag.rectStart.y);
      if (rw >= 0.25 && rh >= 0.25) {
        const st = useDocumentStore.getState();
        const isEraseRect = drag.terrainRectErase ?? st.terrainMode === "erase";
        const terrainAsset = st.activeTerrainAssetId || "terrain/berlin_wet_cobble.png";
        st.addTerrainStroke({
          id: `${isEraseRect ? "terase-rect" : "trect"}-${Date.now()}`,
          assetId: terrainAsset,
          points: makeRectPolygon(drag.rectStart, drag.rectEnd),
          radiusCells: 0,
          opacity: st.brushOpacity,
          softness: st.terrainFillSoftness,
          shape: "polygon",
          erase: isEraseRect || undefined,
          rotationDeg: isEraseRect ? undefined : st.terrainRotationDeg || undefined,
          slopeShade: isEraseRect
            ? undefined
            : st.terrainSlopeShade > 0.02
              ? st.terrainSlopeShade
              : undefined,
          textureScale: isEraseRect
            ? undefined
            : Math.abs(st.terrainTextureScale - 1) > 0.01
              ? st.terrainTextureScale
              : undefined,
          recolor:
            !isEraseRect && st.toolRecolors.terrain.enabled
              ? { ...st.toolRecolors.terrain }
              : undefined,
        });
        if (isEraseRect) {
          st.pushToast(`Erased ${rw.toFixed(1)} × ${rh.toFixed(1)} sq cutout on active layer`, "success");
        } else {
          const label = assetLookup.get(terrainAsset)?.displayName ?? "Terrain";
          st.pushToast(
            `Filled ${rw.toFixed(1)} × ${rh.toFixed(1)} sq with ${label}`,
            "success",
          );
        }
      }
    } else if (drag.mode === "water_brush" && drag.terrainPoints.length > 0) {
      const st = useDocumentStore.getState();
      const sess = drag.liveWaterSession;
      if (sess) {
        const fromIdx = drag.lastWaterSentIdx ?? 0;
        const remaining = drag.terrainPoints.slice(fromIdx);
        if (remaining.length > 0) {
          const res = stepLiveWaterSculptSession(sess, remaining);
          if (res.changed) {
            if (!sess.hasRecordedHistory) {
              st.checkpointHistory();
              sess.hasRecordedHistory = true;
            }
            const touchedId =
              Array.from(res.updates.keys())[0] ?? sess.paintLayerId;
            st.applyLiveWaterRegions(res.updates, touchedId || undefined);
          }
        }
        st.setSelection(null);
        if (sess.mode === "erase") {
          if (!sess.didMutate) {
            st.pushToast("Drag across existing water to carve an island or trim coastline", "info");
          } else if (sess.removedCount > 0 && sess.updatedCount === 0) {
            st.pushToast("Erased water body cleanly", "success");
          } else {
            st.pushToast("Carved dry island / reshaped shoreline", "success");
          }
        } else if (sess.didMutate) {
          st.pushToast(
            sess.mergedIntoExisting
              ? "Merged brush stroke smoothly into water body"
              : "Painted organic water body",
            "success",
          );
        }
      } else {
        const isErase = st.waterDrawMode === "erase" || Boolean(drag.caveEraseHold);
        if (isErase) {
          st.eraseWaterBrush(drag.terrainPoints);
        } else {
          st.paintWaterBrush(drag.terrainPoints);
        }
      }
    } else if (drag.mode === "cave_brush" && drag.terrainPoints.length > 0) {
      const st = useDocumentStore.getState();
      const isErase = st.caveDrawMode === "erase" || Boolean(drag.caveEraseHold);
      st.addCaveOperation({
        id: `cave-br-${Date.now()}`,
        kind: isErase ? "erase_brush" : "brush",
        points: [...drag.terrainPoints],
        radiusCells: st.caveBrushRadiusCells,
        organicRoughness: st.caveRoughness,
        seed: Math.floor(Math.random() * 99999),
      });
    } else if (drag.mode === "cave_rect" && drag.rectStart && drag.rectEnd) {
      const rw = Math.abs(drag.rectEnd.x - drag.rectStart.x);
      const rh = Math.abs(drag.rectEnd.y - drag.rectStart.y);
      if (rw >= 0.5 && rh >= 0.5) {
        const st = useDocumentStore.getState();
        st.addCaveOperation({
          id: `cave-rect-${Date.now()}`,
          kind: "rect",
          points: [{ ...drag.rectStart }, { ...drag.rectEnd }],
          organicRoughness: 0,
          seed: Math.floor(Math.random() * 99999),
        });
        st.pushToast(`Added ${rw.toFixed(1)} × ${rh.toFixed(1)} sq Dungeon Room (auto-merged)`, "success");
      }
    } else if (drag.mode === "cave_erase_rect" && drag.rectStart && drag.rectEnd) {
      const rw = Math.abs(drag.rectEnd.x - drag.rectStart.x);
      const rh = Math.abs(drag.rectEnd.y - drag.rectStart.y);
      if (rw >= 0.4 && rh >= 0.4) {
        const st = useDocumentStore.getState();
        st.addCaveOperation({
          id: `cave-erect-${Date.now()}`,
          kind: "erase_rect",
          points: [{ ...drag.rectStart }, { ...drag.rectEnd }],
          organicRoughness: 0,
          seed: Math.floor(Math.random() * 99999),
        });
        st.pushToast(`Carved ${rw.toFixed(1)} × ${rh.toFixed(1)} sq rectangular pillar / notch`, "success");
      }
    } else if (drag.mode === "roof_box" && drag.rectStart && drag.rectEnd) {
      const st = useDocumentStore.getState();
      const boxParams = buildBoxRoofParams(
        drag.rectStart,
        drag.rectEnd,
        st.roofOverhangCells,
        st.roofRotateBoxRidge,
      );
      if (boxParams) {
        const draftRoof = buildDraftRoof(boxParams.points, boxParams.widthCells);
        st.addRoof({
          ...draftRoof,
          id: `roof-${Date.now()}`,
        });
        const label = assetLookup.get(draftRoof.assetId)?.displayName ?? "Roof";
        const rw = Math.abs(drag.rectEnd.x - drag.rectStart.x);
        const rh = Math.abs(drag.rectEnd.y - drag.rectStart.y);
        st.pushToast(
          `Built ${rw.toFixed(1)} × ${rh.toFixed(1)} sq ${draftRoof.style} roof (${label})`,
          "success",
        );
      }
    } else if (drag.mode === "roof_cone" && drag.rectStart && drag.rectEnd) {
      const radius = Math.hypot(
        drag.rectEnd.x - drag.rectStart.x,
        drag.rectEnd.y - drag.rectStart.y,
      );
      if (radius >= 0.55) {
        const st = useDocumentStore.getState();
        const draftRoof = buildDraftRoof(
          [{ ...drag.rectStart }, { ...drag.rectEnd }],
          Math.max(1.2, radius * 2),
          "cone",
        );
        st.addRoof({
          ...draftRoof,
          id: `roof-${Date.now()}`,
        });
        const label = assetLookup.get(draftRoof.assetId)?.displayName ?? "Turret Roof";
        st.pushToast(
          `Built Turret / Dome roof (R ${radius.toFixed(1)} sq · ${label})`,
          "success",
        );
      }
    } else if (drag.mode === "wall_box" && drag.rectStart && drag.rectEnd) {
      const st = useDocumentStore.getState();
      const box = buildBoxWallPoints(drag.rectStart, drag.rectEnd, {
        square: drag.boxSquare,
        fromCenter: drag.boxFromCenter,
        rotationDeg: st.wallBoxRotationDeg,
      });
      if (box) {
        const wallAsset = st.activeWallAssetId || "walls/grunderzeit_brick_wall.png";
        st.addWall({
          id: `wbox-${Date.now()}`,
          assetId: wallAsset,
          points: box.points,
          closed: true,
          curved: false,
          thicknessCells: st.wallThicknessCells,
          blocksLight: st.wallBlocksLight,
          recolor: st.toolRecolors.wall.enabled ? { ...st.toolRecolors.wall } : undefined,
        });
        const label = assetLookup.get(wallAsset)?.displayName ?? "Wall";
        st.pushToast(
          `Built ${box.width.toFixed(1)} × ${box.height.toFixed(1)} sq Box Room (${label})`,
          "success",
        );
      }
    } else if (drag.mode === "wall_circle" && drag.rectStart && drag.rectEnd) {
      const st = useDocumentStore.getState();
      const snapStep = shiftDown ? (st.snapMode === "grid" ? 1 : 0.5) : 0;
      const circ = buildCircleOrPolygonWallPoints(
        drag.rectStart,
        drag.rectEnd,
        st.wallPolygonShape,
        {
          rotationDeg: st.wallBoxRotationDeg,
          snapRadiusStep: snapStep,
        },
      );
      if (circ) {
        const wallAsset = st.activeWallAssetId || "walls/grunderzeit_brick_wall.png";
        st.addWall({
          id: `wcirc-${Date.now()}`,
          assetId: wallAsset,
          points: circ.points,
          closed: true,
          curved: circ.curved,
          thicknessCells: st.wallThicknessCells,
          blocksLight: st.wallBlocksLight,
          recolor: st.toolRecolors.wall.enabled ? { ...st.toolRecolors.wall } : undefined,
        });
        const shapeLbl =
          st.wallPolygonShape === "round"
            ? "Round Tower"
            : st.wallPolygonShape === "oval"
              ? "Oval Room"
              : st.wallPolygonShape === "hex"
                ? "Hexagon Tower"
                : st.wallPolygonShape === "octagon"
                  ? "Octagon Tower"
                  : "12-gon Tower";
        st.pushToast(
          `Built ${shapeLbl} (R ${circ.radiusX.toFixed(1)} sq)`,
          "success",
        );
      }
    } else if (
      drag.mode === "canvas_edge_resize" &&
      drag.canvasResizeEdge &&
      drag.canvasResizeDelta &&
      drag.canvasResizeDelta !== 0
    ) {
      const edge = drag.canvasResizeEdge;
      const d = drag.canvasResizeDelta;
      const res = useDocumentStore.getState().resizeActiveDocumentCanvas({
        deltas: {
          top: edge === "top" ? d : 0,
          right: edge === "right" ? d : 0,
          bottom: edge === "bottom" ? d : 0,
          left: edge === "left" ? d : 0,
        },
        pruneOutsideItems: false,
        worldStrategy: "pad_crop",
      });
      if (res) {
        camRef.current.x -= res.dx * camRef.current.cellPx;
        camRef.current.y -= res.dy * camRef.current.cellPx;
        battlemapOverviewRef.current = null;
        viewportCacheRef.current = null;
      }
    }
    dragRef.current.mode = "none";
    dragRef.current.canvasResizeEdge = undefined;
    dragRef.current.canvasResizeDelta = undefined;
    dragRef.current.wallSegIndex = undefined;
    dragRef.current.wallEdgeA = undefined;
    dragRef.current.wallEdgeB = undefined;
    dragRef.current.wallLastSagitta = undefined;
    dragRef.current.boxSquare = undefined;
    dragRef.current.boxFromCenter = undefined;
    dragRef.current.liveWaterSession = undefined;
    dragRef.current.terrainPoints = [];
    dragRef.current.rectStart = undefined;
    dragRef.current.rectEnd = undefined;
    dragRef.current.terrainRectErase = undefined;
    dragRef.current.lastStampPt = undefined;
    dragRef.current.roofAnchor = undefined;
    dragRef.current.roofNormal = undefined;
    dragRef.current.roofSide = undefined;
    dragRef.current.refHandle = undefined;
    dragRef.current.refStartOverlay = undefined;
    dragRef.current.refStartAngleRad = undefined;
    dragRef.current.worldOverlayKind = undefined;
    dragRef.current.worldOverlayPaired = undefined;
    dragRef.current.worldOverlayPairStartX = undefined;
    dragRef.current.worldOverlayPairStartY = undefined;
    dragRef.current.worldOverlayOrigScale = undefined;
    dragRef.current.worldOverlayAnchorX = undefined;
    dragRef.current.worldOverlayAnchorY = undefined;
    dragRef.current.biomeErasePreDoc = undefined;
    dragRef.current.biomeEraseCheckpointed = false;
    dragRef.current.livePreview = undefined;
    bumpRender();
  };

  const handlePointerCancel = () => {
    if (dragRef.current.mode === "world_land" && dragRef.current.liveWorldSculpt) {
      commitActiveLiveWorldSculpt();
    }
    resetTransientDrag();
  };

  const handleDoubleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (draftPoints.length >= 2) {
      const curSt = useDocumentStore.getState();
      commitDraft(
        activeTool === "water" ||
          activeTool === "scatter" ||
          activeTool === "world_region" ||
          (activeTool === "world_land" && curSt.worldLandTraceMode === "livewire") ||
          (activeTool === "terrain" &&
            (curSt.terrainMode === "polygon" ||
              (curSt.terrainMode === "erase" && curSt.terrainEraseShape === "polygon"))) ||
          (activeTool === "cave" && curSt.caveDrawMode === "polygon"),
      );
      return;
    }
    if (activeTool === "select" && selection) {
      const handleHit = hitSelectedPolyHandle(e.clientX, e.clientY);
      if (handleHit?.kind === "wall_edge") {
        const st = useDocumentStore.getState();
        st.setSelectedWallSegmentIndex(handleHit.segIndex);
        const nowCurved = st.toggleEntitySegmentCurve(selection, handleHit.segIndex, "90");
        const noun = (handleHit.curveEnt?.noun ?? "section").toLowerCase();
        st.pushToast(
          nowCurved
            ? `Curved ${noun} #${handleHit.segIndex + 1} (90° arch) — drag purple handle to reshape`
            : `Straightened ${noun} #${handleHit.segIndex + 1}`,
          "success",
        );
        return;
      }
    }
    const gridPt = screenToGrid(e.clientX, e.clientY);
    const visibleDmNoteHit = hitDmNoteScreen(e.clientX, e.clientY);
    if (visibleDmNoteHit) {
      const st = useDocumentStore.getState();
      st.setSelection({
        kind: "dm_note",
        layerId: visibleDmNoteHit.layerId,
        id: visibleDmNoteHit.id,
      });
      st.openDmNoteEditor({
        layerId: visibleDmNoteHit.layerId,
        id: visibleDmNoteHit.id,
      });
      return;
    }
    const directToolLabelHit =
      doc.mode === "world" && doc.world && activeTool === "world_label"
        ? hitTestWorldLabelForTool(gridPt)
        : null;
    if (directToolLabelHit?.status === "hit") {
      const st = useDocumentStore.getState();
      st.setSelection({
        kind: "world_label",
        layerId: directToolLabelHit.layerId,
        id: directToolLabelHit.id,
      });
      setInlineLabelEdit({ id: directToolLabelHit.id, text: directToolLabelHit.item.text });
      return;
    }
    if (directToolLabelHit?.status === "locked") {
      notifyLockedWorldLabelsLayer(directToolLabelHit.layerName);
      return;
    }
    const visibleLightHit = areLightBadgesVisible()
      ? hitLightNodeScreen(e.clientX, e.clientY)
      : null;
    const hit = visibleLightHit ?? hitTestGrid(gridPt, activeTool !== "light");
    if (hit?.kind === "world_label" && doc.world) {
      const targetLbl = doc.world.labels.find((l) => l.id === hit.id);
      if (targetLbl) {
        const st = useDocumentStore.getState();
        st.setSelection({ kind: "world_label", layerId: hit.layerId, id: targetLbl.id });
        setInlineLabelEdit({ id: targetLbl.id, text: targetLbl.text });
        return;
      }
    }
    if (hit?.kind === "world_overlay" && doc.world) {
      const st = useDocumentStore.getState();
      st.setSelection({ kind: "world_overlay", layerId: hit.layerId, id: hit.id });
      window.dispatchEvent(new CustomEvent("dcc:focus-overlay-editor", { detail: hit.id }));
      return;
    }
    if (hit?.kind === "world_pin") {
      const st = useDocumentStore.getState();
      if (hit.item.targetDocId && st.documents.some((d) => d.id === hit.item.targetDocId)) {
        st.switchDocument(hit.item.targetDocId);
        st.pushToast(`Jumped to "${hit.item.label}"`, "success");
      } else if (hit.item.targetKind === "battlemap") {
        st.switchToBattlemapMode();
        st.pushToast(`Opened Battlemap for "${hit.item.label}"`, "info");
      }
      return;
    }
    if (hit?.kind === "portal") {
      useDocumentStore.getState().togglePortalClosed(hit.layerId, hit.id);
      useDocumentStore
        .getState()
        .pushToast(hit.item.closed ? "Opened portal (light passes through)" : "Closed portal (blocks sight & light)");
    }
  };

  // Non-passive native wheel listener so Alt+Wheel / Ctrl+Wheel never trigger browser page zoom!
  const lastWheelCheckpointRef = useRef(0);
  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;

    const onNativeWheel = (e: WheelEvent) => {
      e.preventDefault();
      // On Windows Chrome/Edge/Tauri, Shift+Wheel converts deltaY into deltaX!
      const primaryDelta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (Math.abs(primaryDelta) < 0.01) return;
      const st = useDocumentStore.getState();
      const stepDir = primaryDelta < 0 ? 1 : -1;
      const isScaleMod = e.altKey || e.ctrlKey || e.metaKey;
      const rotStep = st.snapMode === "free" ? Math.PI / 36 : Math.PI / 12; // 5° free vs 15° snap
      const shouldRecordWheelUndo = () => {
        const now = Date.now();
        if (now - lastWheelCheckpointRef.current > 650) {
          lastWheelCheckpointRef.current = now;
          return true;
        }
        return false;
      };

      // 1. Scale / Resize before placing (Alt+Wheel or Ctrl+Wheel) across ALL tools!
      if (isScaleMod) {
        if (st.activeTool === "world_land") {
          const next = Math.max(0.15, Math.min(8.5, Math.round((st.worldLandRadiusCells + stepDir * 0.25) * 100) / 100));
          st.setBrushParams({ worldLandRadiusCells: next });
          return;
        }
        if (st.activeTool === "world_biome") {
          const next = Math.max(0.5, Math.min(10.0, Math.round((st.worldBiomeRadiusCells + stepDir * 0.4) * 100) / 100));
          st.setBrushParams({ worldBiomeRadiusCells: next });
          return;
        }
        if (st.activeTool === "world_label") {
          const next = Math.max(4, Math.min(72, Math.round((st.worldLabelFontSize + stepDir * 1.5) * 2) / 2));
          st.setBrushParams({ worldLabelFontSize: next });
          return;
        }
        if (st.activeTool === "stamp") {
          if (st.stampEraseMode) {
            const next = Math.max(0.4, Math.min(8.0, Math.round((st.stampEraseRadiusCells + stepDir * 0.3) * 100) / 100));
            st.setBrushParams({ stampEraseRadiusCells: next });
            return;
          }
          const maxScale = st.getActiveDoc().mode === "world" ? 8.0 : 4.0;
          const next = Math.max(0.15, Math.min(maxScale, Math.round((st.stampScale + stepDir * 0.1) * 100) / 100));
          st.setBrushParams({ stampScale: next });
          return;
        }
        if (st.activeTool === "template") {
          const next = Math.max(0.35, Math.min(3.0, Math.round((st.templateScale + stepDir * 0.1) * 100) / 100));
          st.setTemplateTransform({ scale: next });
          return;
        }
        if (st.activeTool === "terrain") {
          const next = Math.max(0.2, Math.min(8.0, Math.round((st.brushRadiusCells + stepDir * 0.2) * 100) / 100));
          st.setBrushParams({ brushRadiusCells: next });
          return;
        }
        if (st.activeTool === "water") {
          if (st.waterDrawMode === "river_path") {
            const next = Math.max(0.75, Math.min(8.0, Math.round((st.waterRiverWidthCells + stepDir * 0.25) * 100) / 100));
            st.setBrushParams({ waterRiverWidthCells: next });
          } else {
            const next = Math.max(0.65, Math.min(6.0, Math.round((st.waterBrushRadiusCells + stepDir * 0.25) * 100) / 100));
            st.setBrushParams({ waterBrushRadiusCells: next });
          }
          return;
        }
        if (st.activeTool === "cave") {
          if (st.caveDrawMode === "entrance") {
            const next = Math.max(1.0, Math.min(6.0, Math.round((st.caveEntranceWidthCells + stepDir * 0.25) * 100) / 100));
            st.setBrushParams({ caveEntranceWidthCells: next });
          } else {
            const next = Math.max(0.75, Math.min(6.0, Math.round((st.caveBrushRadiusCells + stepDir * 0.25) * 100) / 100));
            st.setBrushParams({ caveBrushRadiusCells: next });
          }
          return;
        }
        if (st.activeTool === "wall") {
          if (st.wallDrawMode === "split" && st.wallSplitSubMode === "breach") {
            const next = Math.max(0.6, Math.min(6.0, Math.round((st.wallBreachWidthCells + stepDir * 0.25) * 100) / 100));
            st.setBrushParams({ wallBreachWidthCells: next });
          } else if (st.wallDrawMode === "corridor") {
            const next = Math.max(1.0, Math.min(6.0, Math.round((st.wallCorridorWidthCells + stepDir * 0.25) * 100) / 100));
            st.setBrushParams({ wallCorridorWidthCells: next });
          } else {
            const next = Math.max(0.16, Math.min(0.85, Math.round((st.wallThicknessCells + stepDir * 0.04) * 100) / 100));
            st.setBrushParams({ wallThicknessCells: next });
          }
          return;
        }
        if (st.activeTool === "path") {
          const next = Math.max(0.3, Math.min(10.0, Math.round((st.pathWidthCells + stepDir * 0.25) * 100) / 100));
          st.setBrushParams({ pathWidthCells: next });
          return;
        }
        if (st.activeTool === "roof") {
          const next = Math.max(1.2, Math.min(20.0, Math.round((st.roofWidthCells + stepDir * 0.5) * 100) / 100));
          st.setBrushParams({ roofWidthCells: next });
          return;
        }
        if (st.activeTool === "portal") {
          const next = Math.max(0.7, Math.min(3.5, Math.round((st.activePortalWidthCells + stepDir * 0.15) * 100) / 100));
          st.setBrushParams({ activePortalWidthCells: next });
          return;
        }
        if (st.activeTool === "light") {
          const next = Math.max(1.0, Math.min(24.0, Math.round((st.activeLightRadiusCells + stepDir * 0.5) * 10) / 10));
          st.setBrushParams({ activeLightRadiusCells: next });
          return;
        }
        // In Select mode: scale selected Object or Light radius smoothly!
        if (st.selection) {
          const curDoc = st.getActiveDoc();
          const lyr = curDoc.layers.find((l) => l.id === st.selection!.layerId);
          if (st.selection.kind === "object") {
            const obj = lyr?.objects?.find((o) => o.id === st.selection!.id);
            if (obj) {
              const rawFactor = stepDir > 0 ? 1.08 : 1 / 1.08;
              const minSingle = curDoc.mode === "world" ? 0.1 : 0.12;
              const minFactor = Math.max(minSingle / Math.max(0.04, obj.widthCells), minSingle / Math.max(0.04, obj.heightCells));
              const maxFactor = Math.min(24 / Math.max(0.04, obj.widthCells), 24 / Math.max(0.04, obj.heightCells));
              const factor = Math.max(minFactor, Math.min(maxFactor, rawFactor));
              const nextW = obj.widthCells * factor;
              const nextH = obj.heightCells * factor;
              st.updateObjectStamp(
                st.selection.layerId,
                st.selection.id,
                {
                  widthCells: nextW,
                  heightCells: nextH,
                },
                shouldRecordWheelUndo(),
              );
              return;
            }
          } else if (st.selection.kind === "light") {
            const lt = lyr?.lights?.find((x) => x.id === st.selection!.id);
            if (lt) {
              st.updateLight(
                st.selection.layerId,
                st.selection.id,
                {
                  radiusCells: Math.max(1.5, Math.min(24, lt.radiusCells + stepDir * 0.5)),
                },
                shouldRecordWheelUndo(),
              );
              return;
            }
          } else if (st.selection.kind === "roof") {
            const rf = lyr?.roofs?.find((x) => x.id === st.selection!.id);
            if (rf) {
              if (rf.style === "cone" && rf.points.length >= 2) {
                const c = rf.points[0];
                const rim = rf.points[1];
                const curR = Math.max(0.6, Math.hypot(rim.x - c.x, rim.y - c.y));
                const nextR = Math.max(0.6, Math.min(12, curR + stepDir * 0.25));
                const scale = nextR / curR;
                const nextRim = { x: c.x + (rim.x - c.x) * scale, y: c.y + (rim.y - c.y) * scale };
                st.updateRoof(
                  st.selection.layerId,
                  st.selection.id,
                  { points: [c, nextRim], widthCells: nextR * 2 },
                  shouldRecordWheelUndo(),
                );
              } else {
                st.updateRoof(
                  st.selection.layerId,
                  st.selection.id,
                  { widthCells: Math.max(1.2, Math.min(24, rf.widthCells + stepDir * 0.5)) },
                  shouldRecordWheelUndo(),
                );
              }
              return;
            }
          }
        } else if (st.multiSelectedObjects.length > 0) {
          const rawFactor = stepDir > 0 ? 1.08 : 1 / 1.08;
          st.bulkScaleSelectedObjects(rawFactor, true, undefined, shouldRecordWheelUndo());
          return;
        }
      }

      // 2. Shift + Wheel rotates Stamp preview, Roof Sun Angle, World Label Angle, Selected Prop, Selected Group, Selected Roof Sun Angle, or Selected Light!
      if (e.shiftKey) {
        if (st.activeTool === "world_label") {
          const nextDeg = Math.max(-90, Math.min(90, Math.round(st.worldLabelRotationDeg + stepDir * 5)));
          st.setBrushParams({ worldLabelRotationDeg: nextDeg });
          return;
        }
        if (st.activeTool === "stamp") {
          st.setBrushParams({ stampRotationRad: st.stampRotationRad - stepDir * rotStep });
          return;
        }
        if (st.activeTool === "template") {
          st.setTemplateTransform({ rotationRad: st.templateRotationRad - stepDir * rotStep });
          return;
        }
        if (st.activeTool === "wall" && (st.wallDrawMode === "box" || st.wallDrawMode === "circle")) {
          const nextDeg = (st.wallBoxRotationDeg + stepDir * 15 + 360) % 360;
          st.setBrushParams({ wallBoxRotationDeg: nextDeg });
          return;
        }
        if (st.activeTool === "roof") {
          const nextDeg = (st.roofSunAngleDeg + stepDir * 15 + 360) % 360;
          st.setBrushParams({ roofSunAngleDeg: nextDeg });
          return;
        }
        if (st.selection) {
          const curDoc = st.getActiveDoc();
          const lyr = curDoc.layers.find((l) => l.id === st.selection!.layerId);
          if (st.selection.kind === "object") {
            const obj = lyr?.objects?.find((o) => o.id === st.selection!.id);
            if (obj) {
              st.updateObjectStamp(
                st.selection.layerId,
                st.selection.id,
                {
                  rotationRad: obj.rotationRad - stepDir * rotStep,
                },
                shouldRecordWheelUndo(),
              );
              return;
            }
          } else if (st.selection.kind === "light") {
            const lt = lyr?.lights?.find((x) => x.id === st.selection!.id);
            if (lt) {
              st.updateLight(
                st.selection.layerId,
                st.selection.id,
                {
                  directionRad: lt.directionRad - stepDir * rotStep,
                },
                shouldRecordWheelUndo(),
              );
              return;
            }
          } else if (st.selection.kind === "roof") {
            const rf = lyr?.roofs?.find((x) => x.id === st.selection!.id);
            if (rf) {
              const nextDeg = (rf.sunAngleDeg + stepDir * 15 + 360) % 360;
              st.updateRoof(
                st.selection.layerId,
                st.selection.id,
                { sunAngleDeg: nextDeg },
                shouldRecordWheelUndo(),
              );
              return;
            }
          }
        } else if (st.multiSelectedObjects.length > 0) {
          st.bulkRotateSelectedObjects(-stepDir * rotStep, "group", shouldRecordWheelUndo());
          return;
        }
      }

      // 3. Plain Scroll Wheel: smooth cursor-centered canvas zoom (up to 1600% for ultra-fine cartography!)
      const rect = el.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const dir = stepDir * (st.preferences.invertZoom ? -1 : 1);
      const factor = Math.pow(1.14, dir * st.preferences.wheelZoomSpeed);
      const oldCell = camRef.current.cellPx;
      const maxCell = st.getActiveDoc().mode === "world" ? 512 : 256;
      const nextCell = Math.max(8, Math.min(maxCell, oldCell * factor));
      const scale = nextCell / oldCell;

      camRef.current.x = mx - (mx - camRef.current.x) * scale;
      camRef.current.y = my - (my - camRef.current.y) * scale;
      camRef.current.cellPx = nextCell;

      // Throttle Zustand zoom readout during fast wheel bursts to avoid unnecessary React tree re-renders
      const nowMs = performance.now();
      if (nowMs - lastZoomSyncMsRef.current >= 80) {
        lastZoomSyncMsRef.current = nowMs;
        st.setZoomPercent(Math.round((nextCell / 32) * 100));
      }

      // Smooth <= 60 FPS transform blit during active wheel inertia, then sharpen 1:1 Hi-DPI on settle!
      wheelZoomingRef.current = true;
      if (wheelSettleTimerRef.current !== null) {
        window.clearTimeout(wheelSettleTimerRef.current);
      }
      wheelSettleTimerRef.current = window.setTimeout(() => {
        wheelZoomingRef.current = false;
        wheelSettleTimerRef.current = null;
        useDocumentStore
          .getState()
          .setZoomPercent(Math.round((camRef.current.cellPx / 32) * 100));
        bumpRender();
      }, 180);
      bumpRender();
    };

    el.addEventListener("wheel", onNativeWheel, { passive: false });
    return () => {
      el.removeEventListener("wheel", onNativeWheel);
      if (wheelSettleTimerRef.current !== null) {
        window.clearTimeout(wheelSettleTimerRef.current);
        wheelSettleTimerRef.current = null;
      }
    };
  }, [bumpRender]);

  const handleContextMenu = (e: React.MouseEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const gridPt = screenToGrid(e.clientX, e.clientY);
    const snapped = snapPoint(gridPt, snapMode);
    const st = useDocumentStore.getState();

    // Active polyline drawing right-click menu
    if (draftPoints.length > 0) {
      const finishLabel =
        activeTool === "roof"
          ? "Finish Roof"
          : activeTool === "water"
            ? "Finish Water"
            : activeTool === "world_river"
              ? "Finish River"
              : activeTool === "world_trail"
                ? "Finish Trail"
                : activeTool === "world_region"
                  ? "Finish Political Region"
                  : "Finish Path / Wall";
      onOpenContextMenu(e.clientX, e.clientY, "Drawing Actions", [
        {
          type: "item",
          id: "finish-open",
          label: finishLabel,
          shortcut: "Enter",
          disabled: draftPoints.length < 2,
          onSelect: () => commitDraft(false),
        },
        ...(activeTool !== "roof"
          ? [
              {
                type: "item" as const,
                id: "finish-closed",
                label: "Close Loop & Finish",
                disabled: draftPoints.length < 3,
                onSelect: () => commitDraft(true),
              },
            ]
          : []),
        {
          type: "item",
          id: "undo-pt",
          label: pendingFreeArcEnd ? "Cancel Curved Section Bow" : "Remove Last Control Point",
          onSelect: () => {
            if (pendingFreeArcEnd) {
              setPendingFreeArcEnd(null);
            } else {
              setDraftPoints((p) => p.slice(0, -1));
              setDraftSegmentCurves((c) => c.slice(0, -1));
            }
          },
        },
        { type: "separator" },
        {
          type: "item",
          id: "cancel-draft",
          label: "Cancel Drawing",
          shortcut: "Esc",
          danger: true,
          onSelect: () => {
            setDraftPoints([]);
            setDraftSegmentCurves([]);
            setPendingFreeArcEnd(null);
          },
        },
      ]);
      return;
    }

    // If right-clicking directly on a visible vertex node or + / curve midpoint handle of the
    // currently selected polyline/polygon entity, prioritize it ahead of underlying props/objects!
    const selectedPolyHandleHit = hitSelectedPolyHandle(e.clientX, e.clientY);
    const resolveSelectedPolyHit = (): ReturnType<typeof hitTestGrid> => {
      if (!selectedPolyHandleHit || !selection) return null;
      if (selection.kind === "world_river") {
        const item = doc.world?.rivers.find((r) => r.id === selection.id);
        return item ? { kind: "world_river" as const, layerId: "__world__", id: item.id, item } : null;
      }
      if (selection.kind === "world_trail") {
        const item = doc.world?.trails.find((t) => t.id === selection.id);
        return item ? { kind: "world_trail" as const, layerId: "__world__", id: item.id, item } : null;
      }
      if (selection.kind === "world_region") {
        const item = doc.world?.regions.find((rg) => rg.id === selection.id);
        return item ? { kind: "world_region" as const, layerId: "__world__", id: item.id, item } : null;
      }
      const layer = doc.layers.find((l) => l.id === selection.layerId);
      if (!layer || !layer.visible || layer.locked) return null;
      if (selection.kind === "wall") {
        const item = layer.walls?.find((w) => w.id === selection.id);
        return item ? { kind: "wall" as const, layerId: layer.id, id: item.id, item } : null;
      }
      if (selection.kind === "path") {
        const item = layer.paths?.find((p) => p.id === selection.id);
        return item ? { kind: "path" as const, layerId: layer.id, id: item.id, item } : null;
      }
      if (selection.kind === "roof") {
        const item = layer.roofs?.find((r) => r.id === selection.id);
        return item ? { kind: "roof" as const, layerId: layer.id, id: item.id, item } : null;
      }
      if (selection.kind === "water") {
        const item = layer.waterRegions?.find((w) => w.id === selection.id);
        return item ? { kind: "water" as const, layerId: layer.id, id: item.id, item } : null;
      }
      return null;
    };
    const selectedPolyHit = resolveSelectedPolyHit();
    const activePolyHandleHit = selectedPolyHit ? selectedPolyHandleHit : null;

    const computeSectionContextOptions = (
      shape: CurveEditableShape,
      clickedSegIdx: number,
      edgeClosest: Point2D,
      splitKind?: SectionContextOptions["splitKind"],
      breachWidthCells?: number,
    ): SectionContextOptions => {
      if (activePolyHandleHit?.kind === "vertex") {
        return {
          vertexIndex: activePolyHandleHit.index,
          splitKind,
          breachWidthCells,
          locked: shape.locked,
        };
      }
      const insertPoint =
        activePolyHandleHit?.kind === "wall_edge"
          ? (getSegmentMidpointPoint(shape, clickedSegIdx) ?? edgeClosest)
          : edgeClosest;
      const arcRes = splitKind ? computeArcLengthAtPoint(shape, insertPoint, clickedSegIdx) : null;
      const splitArcLength =
        arcRes &&
        (shape.closed ||
          (arcRes.arcLength >= 0.12 && arcRes.totalLength - arcRes.arcLength >= 0.12))
          ? arcRes.arcLength
          : undefined;
      return {
        insertPoint,
        splitArcLength,
        splitKind,
        breachWidthCells,
        locked: shape.locked,
      };
    };

    const selectedObjHandleHit =
      !selectedPolyHit ? hitSelectedObjectHandle(e.clientX, e.clientY) : null;
    const selectedObjMorphHit: ReturnType<typeof hitTestGrid> =
      selectedObjHandleHit?.kind === "morph" && selection?.kind === "object"
        ? {
            kind: "object" as const,
            layerId: selection.layerId,
            id: selection.id,
            item: selectedObjHandleHit.obj,
          }
        : null;

    const directToolLabelRes =
      doc.mode === "world" && doc.world && activeTool === "world_label"
        ? hitTestWorldLabelForTool(gridPt)
        : null;
    if (directToolLabelRes?.status === "locked") {
      notifyLockedWorldLabelsLayer(directToolLabelRes.layerName);
      return;
    }
    const directToolLabelHit =
      directToolLabelRes?.status === "hit"
        ? {
            kind: "world_label" as const,
            layerId: directToolLabelRes.layerId,
            id: directToolLabelRes.id,
            item: directToolLabelRes.item,
          }
        : null;

    const visibleDmNoteHit =
      !selectedPolyHit && !selectedObjMorphHit && !directToolLabelHit
        ? hitDmNoteScreen(e.clientX, e.clientY)
        : null;
    const visibleLightHit =
      !selectedPolyHit &&
      !selectedObjMorphHit &&
      !directToolLabelHit &&
      !visibleDmNoteHit &&
      areLightBadgesVisible()
        ? hitLightNodeScreen(e.clientX, e.clientY)
        : null;
    const hit =
      selectedPolyHit ??
      selectedObjMorphHit ??
      directToolLabelHit ??
      visibleDmNoteHit ??
      visibleLightHit ??
      hitTestGrid(gridPt, activeTool !== "light");

    // Preserve active Group Selection when right-clicking a member prop or inside the unified Group Frame!
    if (st.multiSelectedObjects.length >= 2) {
      const hitInGroup =
        hit?.kind === "object" &&
        st.multiSelectedObjects.some((m) => m.layerId === hit.layerId && m.id === hit.id);
      const groupHit = !hitInGroup ? hitMultiSelectedGroupHandle(e.clientX, e.clientY) : null;
      if (hitInGroup || groupHit !== null) {
        const count = st.multiSelectedObjects.length;
        const noun = doc.mode === "world" ? "Symbols" : "Props";
        const objectLayers = getMoveTargetLayers(doc, "objects", {
          levelId: doc.activeLevelId,
          includeAllLevelsInWorld: true,
        });
        onOpenContextMenu(e.clientX, e.clientY, `Group Actions (${count} ${noun})`, [
          {
            type: "item",
            id: "grp-dup",
            label: `Duplicate ${count} ${noun}`,
            shortcut: "Ctrl+D",
            onSelect: () => st.duplicateSelection(),
          },
          {
            type: "item",
            id: "grp-copy",
            label: `Copy ${count} ${noun}`,
            shortcut: "Ctrl+C",
            onSelect: () => st.copySelection(),
          },
          {
            type: "item",
            id: "grp-save-tpl",
            label: "Save Selection as Template…",
            onSelect: () => {
              const name = window.prompt(
                "Save selected group as reusable Object Template:",
                `Custom Group (${count})`,
              );
              if (!name?.trim()) return;
              st.saveCustomObjectTemplate({
                name: name.trim(),
                category: "saved",
                scope: "selection",
              });
            },
          },
          { type: "separator" },
          {
            type: "submenu",
            id: "grp-transform",
            label: "Transform Group",
            items: [
              {
                id: "grp-rot-ccw90",
                label: "Rotate Group -90° CCW",
                onSelect: () => st.bulkRotateSelectedObjects(-Math.PI / 2, "group", true),
              },
              {
                id: "grp-rot-cw90",
                label: "Rotate Group +90° CW",
                onSelect: () => st.bulkRotateSelectedObjects(Math.PI / 2, "group", true),
              },
              { type: "separator" },
              {
                id: "grp-flip-h",
                label: "Flip Group Horizontal",
                onSelect: () => st.bulkFlipSelectedObjects("horizontal", true),
              },
              {
                id: "grp-flip-v",
                label: "Flip Group Vertical",
                onSelect: () => st.bulkFlipSelectedObjects("vertical", true),
              },
            ],
          },
          {
            type: "submenu",
            id: "grp-arrange",
            label: "Arrange & Layer",
            items: [
              {
                id: "grp-z-front",
                label: "Bring Group to Front",
                onSelect: () => st.bulkZOrderSelectedObjects("front"),
              },
              {
                id: "grp-z-back",
                label: "Send Group to Back",
                onSelect: () => st.bulkZOrderSelectedObjects("back"),
              },
              ...(objectLayers.length > 1
                ? [
                    { type: "separator" as const },
                    { type: "label" as const, id: "grp-mv-lbl", label: "Move Group to Layer" },
                    ...objectLayers.map((l) => ({
                      id: `grp-mv-${l.id}`,
                      label: l.name,
                      onSelect: () => st.bulkMoveSelectedObjectsToLayer(l.id),
                    })),
                  ]
                : []),
            ],
          },
          { type: "separator" },
          {
            type: "item",
            id: "grp-lock",
            label: "Lock All Selected",
            onSelect: () => st.bulkUpdateSelectedObjects({ locked: true }, true),
          },
          {
            type: "item",
            id: "grp-del",
            label: `Delete ${count} ${noun}`,
            shortcut: "Del",
            danger: true,
            onSelect: () => st.bulkDeleteSelectedObjects(),
          },
        ]);
        return;
      }
    }

    // Preserve active World Entity Group Selection (Rivers / Labels / Trails / Regions / Pins) on right-click!
    if (doc.mode === "world" && st.multiSelectedWorldEntities.length >= 2) {
      const hitInWorldGroup =
        Boolean(hit) &&
        isMultiWorldEntityKind(hit!.kind) &&
        st.multiSelectedWorldEntities.some(
          (m) => m.kind === hit!.kind && m.layerId === hit!.layerId && m.id === hit!.id,
        );
      const wBounds = !hitInWorldGroup
        ? getWorldEntitiesBounds(doc, st.multiSelectedWorldEntities)
        : null;
      const inWorldBounds =
        Boolean(wBounds) &&
        gridPt.x >= wBounds!.minX &&
        gridPt.x <= wBounds!.maxX &&
        gridPt.y >= wBounds!.minY &&
        gridPt.y <= wBounds!.maxY;
      if (hitInWorldGroup || inWorldBounds) {
        const desc = describeMultiWorldEntities(st.multiSelectedWorldEntities);
        onOpenContextMenu(e.clientX, e.clientY, `Group Actions (${desc.label})`, [
          {
            type: "item",
            id: "wgrp-dup",
            label: `Duplicate ${desc.label}`,
            shortcut: "Ctrl+D",
            onSelect: () => st.bulkDuplicateSelectedWorldEntities(),
          },
          ...(desc.uniformKind === "world_river"
            ? [
                {
                  type: "item" as const,
                  id: "wgrp-rev-rivers",
                  label: `Reverse Flow (${desc.count} Rivers)`,
                  onSelect: () => st.bulkReverseSelectedWorldRivers(),
                },
              ]
            : []),
          { type: "separator" },
          {
            type: "item",
            id: "wgrp-clear",
            label: "Clear Selection",
            shortcut: "Esc",
            onSelect: () => st.setMultiSelectedWorldEntities([]),
          },
          {
            type: "item",
            id: "wgrp-del",
            label: `Delete ${desc.label}`,
            shortcut: "Del",
            danger: true,
            onSelect: () => st.bulkDeleteSelectedWorldEntities(),
          },
        ]);
        return;
      }
    }

    if (hit) {
      st.setSelection({ kind: hit.kind, layerId: hit.layerId, id: hit.id });

      if (hit.kind === "world_label" && doc.world) {
        setHoverGrid(null);
        setHoveredWorldLabel(null);
        setHoveredLabelHandle(null);
        const lbl = hit.item;
        const catMeta =
          WORLD_LABEL_CATEGORY_OPTIONS.find((c) => c.id === lbl.category)?.label ?? lbl.category;
        const boxMeta =
          WORLD_LABEL_BOX_STYLE_OPTIONS.find((b) => b.id === lbl.boxStyle)?.label ?? lbl.boxStyle;
        const currentOwnerLayerId =
          resolveWorldLabelLayerId(doc, lbl, doc.activeLevelId) ?? hit.layerId;
        const unlockedLabelLayers = doc.layers.filter(
          (l) =>
            l.levelId === doc.activeLevelId &&
            l.kind === "world_labels" &&
            !l.locked &&
            (!l.dmOnly || dmViewMode),
        );
        const entries: ContextMenuEntry[] = [
          {
            type: "item",
            id: "wlbl-edit-text",
            label: "Edit Label Text…",
            shortcut: "Dbl-Click",
            onSelect: () => setInlineLabelEdit({ id: lbl.id, text: lbl.text }),
          },
          {
            type: "item",
            id: "wlbl-sample-style",
            label: "Sample Style into Labels Tool",
            onSelect: () => sampleWorldLabelStyleToTool(lbl),
          },
          {
            type: "item",
            id: "wlbl-dup",
            label: "Duplicate Label",
            shortcut: "Ctrl+D",
            onSelect: () => st.duplicateSelection(),
          },
          { type: "separator" },
          {
            type: "submenu",
            id: "wlbl-cat-sub",
            label: `Category (${catMeta})`,
            items: WORLD_LABEL_CATEGORY_OPTIONS.map((c) => ({
              id: `wlbl-cat-${c.id}`,
              label: c.label,
              checked: lbl.category === c.id,
              onSelect: () => st.updateWorldLabel(lbl.id, { category: c.id }, true),
            })),
          },
          {
            type: "submenu",
            id: "wlbl-box-sub",
            label: `Cartouche / Box (${boxMeta})`,
            items: WORLD_LABEL_BOX_STYLE_OPTIONS.map((b) => ({
              id: `wlbl-box-${b.id}`,
              label: b.label,
              checked: lbl.boxStyle === b.id,
              onSelect: () =>
                st.updateWorldLabel(
                  lbl.id,
                  {
                    boxStyle: b.id,
                    outlineWidth: b.id === "none" ? Math.max(1.5, lbl.outlineWidth) : 0,
                  },
                  true,
                ),
            })),
          },
          {
            type: "submenu",
            id: "wlbl-style-sub",
            label: "Quick Style",
            items: [
              {
                id: "wlbl-bold",
                label: "Bold",
                checked: lbl.bold,
                onSelect: () => st.updateWorldLabel(lbl.id, { bold: !lbl.bold }, true),
              },
              {
                id: "wlbl-italic",
                label: "Italic",
                checked: lbl.italic,
                onSelect: () => st.updateWorldLabel(lbl.id, { italic: !lbl.italic }, true),
              },
              {
                id: "wlbl-caps",
                label: "ALL CAPS",
                checked: lbl.uppercase,
                onSelect: () => st.updateWorldLabel(lbl.id, { uppercase: !lbl.uppercase }, true),
              },
              { type: "separator" },
              {
                id: "wlbl-reset-rot",
                label: `Reset Rotation (${Math.round(lbl.rotationDeg)}° → 0°)`,
                disabled: Math.abs(lbl.rotationDeg) < 0.1,
                onSelect: () => st.updateWorldLabel(lbl.id, { rotationDeg: 0 }, true),
              },
              {
                id: "wlbl-flat-curve",
                label: "Flatten Curve (0)",
                disabled: Math.abs(lbl.curveBend) < 0.01,
                onSelect: () => st.updateWorldLabel(lbl.id, { curveBend: 0 }, true),
              },
            ],
          },
          ...(unlockedLabelLayers.length > 0
            ? [
                {
                  type: "submenu" as const,
                  id: "wlbl-move-layer-sub",
                  label: "Move to Layer",
                  items: [
                    ...unlockedLabelLayers.map((lyr) => ({
                      id: `wlbl-mv-${lyr.id}`,
                      label: lyr.name,
                      checked: currentOwnerLayerId === lyr.id,
                      onSelect: () => {
                        st.updateWorldLabel(lbl.id, { layerId: lyr.id }, true);
                        st.setSelection({ kind: "world_label", layerId: lyr.id, id: lbl.id });
                        st.pushToast(`Moved "${lbl.text}" to ${lyr.name}`, "success");
                      },
                    })),
                    { type: "separator" as const },
                    {
                      id: "wlbl-mv-new",
                      label: "+ Move to New Labels Layer",
                      onSelect: () => st.moveWorldLabelToNewLayer(lbl.id),
                    },
                  ],
                },
              ]
            : []),
          {
            type: "item",
            id: "wlbl-dm-only",
            label: "DM-Only Label (Hide in Player View)",
            checked: Boolean(lbl.dmOnly),
            onSelect: () => st.updateWorldLabel(lbl.id, { dmOnly: !lbl.dmOnly }, true),
          },
          { type: "separator" },
          {
            type: "item",
            id: "wlbl-del",
            label: "Delete Label",
            shortcut: "Del",
            danger: true,
            onSelect: () => st.deleteSelection(),
          },
        ];
        onOpenContextMenu(e.clientX, e.clientY, "Map Label Actions", entries);
        return;
      }

      if (hit.kind === "world_overlay" && doc.world) {
        setHoverGrid(null);
        const w = doc.world;
        const ovKind = hit.item;
        const ovLabel =
          ovKind === "scaleBar"
            ? "Scale Bar"
            : ovKind === "legend"
              ? "Travel Legend"
              : "Compass Rose";
        const curScale =
          ovKind === "compass"
            ? w.overlays.compass.scale
            : ovKind === "scaleBar"
              ? w.overlays.scaleBar.scale ?? 1
              : w.overlays.legend?.scale ?? 1;
        const scalePct = Math.round(curScale * 100);
        const ovObj =
          ovKind === "scaleBar"
            ? w.overlays.scaleBar
            : ovKind === "legend"
              ? w.overlays.legend
              : w.overlays.compass;
        const currentOwnerLayerId =
          resolveWorldOverlayLayerId(doc, ovObj, doc.activeLevelId) ?? hit.layerId;
        const unlockedLabelLayers = doc.layers.filter(
          (l) =>
            l.levelId === doc.activeLevelId &&
            l.kind === "world_labels" &&
            !l.locked &&
            (!l.dmOnly || dmViewMode),
        );
        const alignScaleAboveLegend = () => {
          if (!w.overlays.legend?.visible) return;
          const legRect = getWorldLegendBoundsCells(w, canvasRef.current?.getContext("2d") ?? null);
          const sbRect = getWorldScaleBarBoundsCells(w);
          const barHalf = sbRect ? sbRect.h * 0.3 : 0.28;
          const nextY = legRect
            ? Math.max(1.2, Math.round((legRect.y0 - barHalf - 0.14) * 1000) / 1000)
            : Math.max(1.2, w.overlays.legend.y - 1.45);
          st.updateWorldOverlays({ scaleBar: { x: w.overlays.legend.x, y: nextY } }, true);
          st.pushToast("Aligned Scale Bar directly above Travel Legend", "info");
        };
        const alignLegendBelowScale = () => {
          if (!w.overlays.scaleBar.visible) return;
          const sbRect = getWorldScaleBarBoundsCells(w);
          const legRect = getWorldLegendBoundsCells(w, canvasRef.current?.getContext("2d") ?? null);
          const halfH = legRect ? legRect.h * 0.5 : 0.9;
          const nextY = sbRect
            ? Math.min(
                doc.canvas.heightCells - 1.5,
                Math.round((sbRect.y0 + sbRect.h + halfH + 0.14) * 1000) / 1000,
              )
            : Math.min(doc.canvas.heightCells - 1.5, w.overlays.scaleBar.y + 1.45);
          st.updateWorldOverlays({ legend: { x: w.overlays.scaleBar.x, y: nextY } }, true);
          st.pushToast("Aligned Travel Legend directly below Scale Bar", "info");
        };

        const entries: ContextMenuEntry[] = [];

        if (ovKind === "scaleBar") {
          const sb = w.overlays.scaleBar;
          const legVis = Boolean(w.overlays.legend?.visible);
          entries.push(
            {
              type: "item",
              id: "wov-edit",
              label: "Calibrate Max Distance…",
              shortcut: "Dbl-Click",
              onSelect: () => {
                st.setSelection({ kind: "world_overlay", layerId: currentOwnerLayerId, id: "scaleBar" });
                window.dispatchEvent(new CustomEvent("dcc:focus-overlay-editor", { detail: "scaleBar" }));
              },
            },
            {
              type: "submenu",
              id: "wov-sb-style",
              label: `Style (${sb.style === "double_bar" ? "Double Bar" : sb.style === "minimal" ? "Minimal" : "Classic"})`,
              items: [
                {
                  id: "wov-sb-st-classic",
                  label: "Classic Alternating Bar",
                  checked: sb.style === "classic",
                  onSelect: () => st.updateWorldOverlays({ scaleBar: { style: "classic" } }, true),
                },
                {
                  id: "wov-sb-st-double",
                  label: "Double Bar",
                  checked: sb.style === "double_bar",
                  onSelect: () => st.updateWorldOverlays({ scaleBar: { style: "double_bar" } }, true),
                },
                {
                  id: "wov-sb-st-minimal",
                  label: "Minimal Ticks",
                  checked: sb.style === "minimal",
                  onSelect: () => st.updateWorldOverlays({ scaleBar: { style: "minimal" } }, true),
                },
              ],
            },
            {
              type: "submenu",
              id: "wov-sb-unit",
              label: `Distance Unit (${sb.unit})`,
              items: [
                {
                  id: "wov-sb-u-mi",
                  label: "Miles (mi)",
                  checked: sb.unit === "miles",
                  onSelect: () => st.updateWorldOverlays({ scaleBar: { unit: "miles" } }, true),
                },
                {
                  id: "wov-sb-u-km",
                  label: "Kilometers (km)",
                  checked: sb.unit === "km",
                  onSelect: () => st.updateWorldOverlays({ scaleBar: { unit: "km" } }, true),
                },
                {
                  id: "wov-sb-u-lg",
                  label: "Leagues",
                  checked: sb.unit === "leagues",
                  onSelect: () => st.updateWorldOverlays({ scaleBar: { unit: "leagues" } }, true),
                },
                { type: "separator" },
                {
                  id: "wov-sb-hide-unit",
                  label: "Hide Unit Suffix (Numeric Only)",
                  checked: Boolean(sb.hideUnit),
                  onSelect: () =>
                    st.updateWorldOverlays({ scaleBar: { hideUnit: !sb.hideUnit } }, true),
                },
              ],
            },
            {
              type: "submenu",
              id: "wov-sb-pair",
              label: "Align & Pair",
              items: [
                {
                  id: "wov-link-pair",
                  label: "Link Scale Bar & Travel Legend",
                  checked: st.worldOverlayLinkPair,
                  onSelect: () => st.setWorldOverlayLinkPair(!st.worldOverlayLinkPair),
                },
                {
                  id: "wov-align-above",
                  label: "Align Directly Above Travel Legend",
                  disabled: !legVis,
                  onSelect: alignScaleAboveLegend,
                },
                { type: "separator" },
                {
                  id: "wov-jump-leg",
                  label: "Edit Travel Legend",
                  disabled: !legVis,
                  onSelect: () =>
                    st.setSelection({
                      kind: "world_overlay",
                      layerId:
                        resolveWorldOverlayLayerId(doc, w.overlays.legend, doc.activeLevelId) ??
                        currentOwnerLayerId,
                      id: "legend",
                    }),
                },
                {
                  id: "wov-jump-ruler",
                  label: "Open Travel Ruler",
                  shortcut: "M",
                  onSelect: () => st.setActiveTool("measure"),
                },
              ],
            },
          );
        } else if (ovKind === "legend") {
          const sbVis = Boolean(w.overlays.scaleBar.visible);
          const curEntries = w.overlays.legend?.entries ?? [];
          entries.push(
            {
              type: "item",
              id: "wov-edit",
              label: "Edit Travel Rows in Inspector",
              shortcut: "Dbl-Click",
              onSelect: () => {
                st.setSelection({ kind: "world_overlay", layerId: currentOwnerLayerId, id: "legend" });
                window.dispatchEvent(new CustomEvent("dcc:focus-overlay-editor", { detail: "legend" }));
              },
            },
            {
              type: "submenu",
              id: "wov-leg-add",
              label: "Quick Add Travel Row",
              items: WORLD_TRAVEL_LEGEND_PRESETS.map((p) => ({
                id: `wov-leg-add-${p.chip.toLowerCase()}`,
                label: `+ ${p.entry.label}`,
                onSelect: () => {
                  st.updateWorldOverlays(
                    { legend: { entries: [...curEntries, { ...p.entry }] } },
                    true,
                  );
                  st.pushToast(`Added "${p.entry.label}" to Travel Legend`, "success");
                },
              })),
            },
            {
              type: "submenu",
              id: "wov-leg-pair",
              label: "Align & Pair",
              items: [
                {
                  id: "wov-link-pair",
                  label: "Link Scale Bar & Travel Legend",
                  checked: st.worldOverlayLinkPair,
                  onSelect: () => st.setWorldOverlayLinkPair(!st.worldOverlayLinkPair),
                },
                {
                  id: "wov-align-below",
                  label: "Align Directly Below Scale Bar",
                  disabled: !sbVis,
                  onSelect: alignLegendBelowScale,
                },
                { type: "separator" },
                {
                  id: "wov-jump-sb",
                  label: "Edit Scale Bar",
                  disabled: !sbVis,
                  onSelect: () =>
                    st.setSelection({
                      kind: "world_overlay",
                      layerId:
                        resolveWorldOverlayLayerId(doc, w.overlays.scaleBar, doc.activeLevelId) ??
                        currentOwnerLayerId,
                      id: "scaleBar",
                    }),
                },
              ],
            },
          );
        } else {
          const cmp = w.overlays.compass;
          entries.push(
            {
              type: "item",
              id: "wov-edit",
              label: "Edit Compass Rose in Inspector",
              shortcut: "Dbl-Click",
              onSelect: () => {
                st.setSelection({ kind: "world_overlay", layerId: currentOwnerLayerId, id: "compass" });
                window.dispatchEvent(new CustomEvent("dcc:focus-overlay-editor", { detail: "compass" }));
              },
            },
            {
              type: "submenu",
              id: "wov-cmp-opts",
              label: "Compass Options",
              items: [
                {
                  id: "wov-cmp-cardinals",
                  label: "Show Cardinals (N / E / S / W)",
                  checked: Boolean(cmp.showCardinals),
                  onSelect: () =>
                    st.updateWorldOverlays(
                      { compass: { showCardinals: !cmp.showCardinals } },
                      true,
                    ),
                },
                {
                  id: "wov-cmp-rhumb",
                  label: "Show Windrose Rhumb Lines",
                  checked: Boolean(cmp.showRhumbLines),
                  onSelect: () =>
                    st.updateWorldOverlays(
                      { compass: { showRhumbLines: !cmp.showRhumbLines } },
                      true,
                    ),
                },
                { type: "separator" },
                {
                  id: "wov-cmp-reset-rot",
                  label: `Reset Rotation (${Math.round(cmp.rotationDeg)}° → 0° North)`,
                  disabled: Math.abs(cmp.rotationDeg) < 0.1,
                  onSelect: () =>
                    st.updateWorldOverlays({ compass: { rotationDeg: 0 } }, true),
                },
              ],
            },
          );
        }

        entries.push(
          {
            type: "item",
            id: "wov-reset-scale",
            label: scalePct === 100 ? "Size is 100%" : `Reset Size (${scalePct}% → 100%)`,
            disabled: scalePct === 100,
            onSelect: () => {
              if (ovKind === "compass") {
                st.updateWorldOverlays({ compass: { scale: 1 } }, true);
              } else if (ovKind === "scaleBar") {
                st.updateWorldOverlays({ scaleBar: { scale: 1 } }, true);
              } else {
                st.updateWorldOverlays({ legend: { scale: 1 } }, true);
              }
            },
          },
          ...(unlockedLabelLayers.length > 0
            ? [
                {
                  type: "submenu" as const,
                  id: "wov-move-layer",
                  label: "Move to Layer",
                  items: [
                    ...unlockedLabelLayers.map((lyr) => ({
                      id: `wov-mv-${lyr.id}`,
                      label: lyr.name,
                      checked: currentOwnerLayerId === lyr.id,
                      onSelect: () => st.moveWorldOverlayToLayer(ovKind, lyr.id),
                    })),
                    { type: "separator" as const },
                    {
                      id: "wov-mv-new",
                      label: "+ Move to New Labels Layer",
                      onSelect: () => st.moveWorldOverlayToLayer(ovKind, "__new__"),
                    },
                  ],
                },
              ]
            : []),
          {
            type: "item",
            id: "wov-open-h",
            label: "Open Ornaments Studio",
            shortcut: "H",
            onSelect: () => {
              st.setWorldThemeTab("ornaments");
              st.setSelection(null);
              st.setActiveTool("world_theme");
            },
          },
          { type: "separator" },
          {
            type: "item",
            id: "wov-hide",
            label: `Hide ${ovLabel}`,
            shortcut: "Del",
            danger: true,
            onSelect: () => {
              st.setSelection({ kind: "world_overlay", layerId: currentOwnerLayerId, id: ovKind });
              st.deleteSelection();
            },
          },
        );
        onOpenContextMenu(e.clientX, e.clientY, `${ovLabel} Actions`, entries);
        return;
      }

      if (hit.kind === "world_pin" && doc.world) {
        setHoverGrid(null);
        const pin = hit.item;
        onOpenContextMenu(e.clientX, e.clientY, "Sub-Map Pin Actions", [
          {
            type: "item",
            id: "wpin-open",
            label: `Open "${pin.label}"`,
            shortcut: "Dbl-Click",
            onSelect: () => {
              if (pin.targetDocId && st.documents.some((d) => d.id === pin.targetDocId)) {
                st.switchDocument(pin.targetDocId);
                st.pushToast(`Jumped to "${pin.label}"`, "success");
              } else if (pin.targetKind === "battlemap") {
                st.switchToBattlemapMode();
                st.pushToast(`Opened Battlemap for "${pin.label}"`, "info");
              }
            },
          },
          {
            type: "item",
            id: "wpin-rename",
            label: "Rename Sub-Map Pin…",
            onSelect: () => {
              const next = window.prompt("Rename Sub-Map Pin:", pin.label);
              if (!next?.trim()) return;
              st.updateWorldSubMapPin(pin.id, { label: next.trim() }, true);
              st.pushToast(`Renamed pin to "${next.trim()}"`, "success");
            },
          },
          {
            type: "item",
            id: "wpin-dup",
            label: "Duplicate Pin",
            shortcut: "Ctrl+D",
            onSelect: () => st.duplicateSelection(1.0, 1.0),
          },
          { type: "separator" },
          {
            type: "item",
            id: "wpin-del",
            label: "Delete Sub-Map Pin",
            shortcut: "Del",
            danger: true,
            onSelect: () => st.deleteSelection(),
          },
        ]);
        return;
      }

      if (hit.kind === "dm_note") {
        setHoverGrid(null);
        setHoveredDmNote(null);
        const note = hit.item;
        const srcLayer = doc.layers.find((l) => l.id === hit.layerId);
        const noteMeta = getDmNoteBadgeMeta(note.badge);
        const pinNum = buildDmNoteNumberMap(doc).get(note.id);
        onOpenContextMenu(e.clientX, e.clientY, "DM Secret Note Actions", [
          {
            type: "item",
            id: "edit-dm-note",
            label: "Quick-Edit Note",
            shortcut: "Dbl-Click",
            onSelect: () => st.openDmNoteEditor({ layerId: hit.layerId, id: hit.id }),
          },
          {
            type: "submenu",
            id: "dm-note-badge-sub",
            label: `Badge (${noteMeta.shortLabel})`,
            items: DM_NOTE_BADGES.map((b) => {
              const bm = DM_NOTE_BADGE_META[b];
              return {
                id: `dm-badge-${b}`,
                label: `${bm.label} (${bm.hotkey})`,
                checked: note.badge === b,
                onSelect: () => {
                  const syncCol = isDefaultBadgeColor(note.colorHex);
                  st.updateDmNote(
                    hit.layerId,
                    hit.id,
                    { badge: b, ...(syncCol ? { colorHex: bm.defaultColorHex } : {}) },
                    true,
                  );
                },
              };
            }),
          },
          ...(doc.mode !== "world" && doc.levels.length > 1
            ? [
                {
                  type: "submenu" as const,
                  id: "dm-note-floor-sub",
                  label: "Move to Floor",
                  items: doc.levels.map((lv) => ({
                    id: `dm-floor-${lv.id}`,
                    label: `${lv.shortCode} — ${lv.name}`,
                    checked: srcLayer?.levelId === lv.id,
                    onSelect: () => st.moveDmNoteToLevel(hit.layerId, hit.id, lv.id),
                  })),
                },
              ]
            : []),
          { type: "separator" },
          {
            type: "item",
            id: "dup-dm-note",
            label: "Duplicate Note",
            shortcut: "Ctrl+D",
            onSelect: () => st.duplicateSelection(1.0, 1.0),
          },
          {
            type: "item",
            id: "copy-dm-note-text",
            label: "Copy Note Text",
            onSelect: () => {
              const txt = [
                `${pinNum ? `#${pinNum} ` : ""}[${noteMeta.shortLabel}] ${note.title || "DM Note"}`,
                note.readAloud?.trim() ? `\n> Read Aloud: ${note.readAloud.trim()}` : "",
                note.body?.trim() ? `\n${note.body.trim()}` : "",
              ].join("");
              navigator.clipboard?.writeText(txt).then(
                () => st.pushToast("Copied DM note to clipboard", "success"),
                () => st.pushToast("Clipboard unavailable", "warning"),
              );
            },
          },
          { type: "separator" },
          {
            type: "item",
            id: "del-dm-note",
            label: "Delete DM Note",
            shortcut: "Del",
            danger: true,
            onSelect: () => st.deleteSelection(),
          },
        ]);
        return;
      }

      if (hit.kind === "object") {
        const isWorld = doc.mode === "world";
        const objNoun = isWorld ? "Symbol" : "Prop";
        const objectLayers = getMoveTargetLayers(doc, "objects", {
          levelId: doc.activeLevelId,
          currentLayerId: hit.layerId,
          includeAllLevelsInWorld: true,
        });
        const isMorphed = hasActiveObjectMorph(hit.item);
        const morphShown = isMorphed || st.activeMorphObjectId === hit.id;
        const morphMode = hit.item.morph?.mode ?? "bend";
        const morphAxis = resolveObjectMorphAxis(hit.item);
        const switchObjectMorphMode = (nextMode: "bend" | "pull") => {
          st.setActiveMorphObjectId(hit.id);
          if (!isMorphed) {
            st.updateObjectStamp(
              hit.layerId,
              hit.id,
              {
                morph: {
                  mode: nextMode,
                  dx: 0,
                  dy: 0,
                  ...(nextMode === "bend" ? { axis: morphAxis } : {}),
                },
              },
              false,
            );
            st.pushToast(
              nextMode === "bend"
                ? "Morph mode: Bend / Arch — drag purple center dot"
                : "Morph mode: Elastic Pull — drag purple center dot",
              "info",
            );
            return;
          }
          const clamped = clampObjectMorphOffset(
            hit.item,
            nextMode,
            morphAxis,
            hit.item.morph?.dx ?? 0,
            hit.item.morph?.dy ?? 0,
          );
          st.updateObjectStamp(
            hit.layerId,
            hit.id,
            {
              morph: {
                mode: nextMode,
                dx: clamped.dx,
                dy: clamped.dy,
                ...(nextMode === "bend" ? { axis: morphAxis } : {}),
              },
            },
            true,
          );
        };
        const swapObjectBendAxis = () => {
          const nextAxis = morphAxis === "x" ? "y" : "x";
          st.setActiveMorphObjectId(hit.id);
          const prevDx = hit.item.morph?.dx ?? 0;
          const prevDy = hit.item.morph?.dy ?? 0;
          const clamped = clampObjectMorphOffset(
            hit.item,
            "bend",
            nextAxis,
            isMorphed ? prevDy : prevDx,
            isMorphed ? prevDx : prevDy,
          );
          st.updateObjectStamp(
            hit.layerId,
            hit.id,
            {
              morph: {
                mode: "bend",
                axis: nextAxis,
                dx: clamped.dx,
                dy: clamped.dy,
              },
            },
            isMorphed,
          );
          st.pushToast(
            `Swapped bend spine to ${nextAxis === "x" ? "Horizontal" : "Vertical"}`,
            "info",
          );
        };
        const morphEntry: ContextMenuEntry = !morphShown
          ? {
              type: "item",
              id: "morph-obj-show",
              label: "Morph Asset (Center Point)",
              disabled: Boolean(hit.item.locked),
              onSelect: () => {
                st.setActiveMorphObjectId(hit.id);
                st.pushToast(
                  "Drag purple center dot to morph · Shift locks centered arch · Alt+Click dot to reset",
                  "info",
                );
              },
            }
          : {
              type: "submenu",
              id: "morph-obj-sub",
              label: isMorphed
                ? `Morph Asset (${morphMode === "pull" ? "Elastic Pull" : "Bend / Arch"})`
                : "Morph Asset (Active)",
              items: [
                {
                  id: "morph-mode-bend",
                  label: "Bend / Arch Mode",
                  checked: morphMode === "bend",
                  onSelect: () => switchObjectMorphMode("bend"),
                },
                {
                  id: "morph-mode-pull",
                  label: "Elastic Center Pull Mode",
                  checked: morphMode === "pull",
                  onSelect: () => switchObjectMorphMode("pull"),
                },
                ...(morphMode === "bend"
                  ? [
                      {
                        id: "morph-swap-axis",
                        label: `Swap Bend Axis (${morphAxis === "x" ? "Horizontal → Vertical" : "Vertical → Horizontal"})`,
                        onSelect: swapObjectBendAxis,
                      },
                    ]
                  : []),
                { type: "separator" },
                {
                  id: "morph-reset",
                  label: isMorphed ? "Reset Morph to Flat" : "Hide Center Morph Point",
                  onSelect: () => {
                    if (isMorphed) {
                      st.updateObjectStamp(hit.layerId, hit.id, { morph: undefined }, true);
                      st.pushToast("Reset asset morph to flat");
                    }
                    st.setActiveMorphObjectId(null);
                  },
                },
              ],
            };
        onOpenContextMenu(e.clientX, e.clientY, `${objNoun} Actions`, [
          {
            type: "item",
            id: "dup-obj",
            label: `Duplicate ${objNoun}`,
            shortcut: "Ctrl+D",
            onSelect: () => st.duplicateSelection(),
          },
          {
            type: "item",
            id: "copy-obj",
            label: `Copy ${objNoun}`,
            shortcut: "Ctrl+C",
            onSelect: () => st.copySelection(),
          },
          morphEntry,
          { type: "separator" },
          {
            type: "submenu",
            id: "obj-transform",
            label: "Transform",
            items: [
              {
                id: "rot-cw",
                label: "Rotate 45° Clockwise",
                shortcut: "E",
                onSelect: () => st.transformSelectedObject("rotCW"),
              },
              {
                id: "rot-ccw",
                label: "Rotate 45° Counter-Clockwise",
                shortcut: "Q",
                onSelect: () => st.transformSelectedObject("rotCCW"),
              },
              { type: "separator" },
              {
                id: "flip-x",
                label: "Flip Horizontal",
                shortcut: "X",
                checked: hit.item.flipX,
                onSelect: () => st.transformSelectedObject("flipX"),
              },
              {
                id: "flip-y",
                label: "Flip Vertical",
                shortcut: "Y",
                checked: hit.item.flipY,
                onSelect: () => st.transformSelectedObject("flipY"),
              },
            ],
          },
          {
            type: "submenu",
            id: "obj-arrange",
            label: "Arrange & Layer",
            items: [
              {
                id: "z-front",
                label: "Bring to Front",
                onSelect: () => st.transformSelectedObject("front"),
              },
              {
                id: "z-back",
                label: "Send to Back",
                onSelect: () => st.transformSelectedObject("back"),
              },
              ...(objectLayers.length > 0
                ? [
                    { type: "separator" as const },
                    { type: "label" as const, id: "obj-mv-lbl", label: "Move to Layer" },
                    ...objectLayers.map((l) => ({
                      id: `mv-${l.id}`,
                      label: l.name,
                      checked: l.id === hit.layerId,
                      onSelect: () => st.moveSelectionToLayer(l.id),
                    })),
                  ]
                : []),
            ],
          },
          {
            type: "submenu",
            id: "obj-appearance",
            label: "Appearance",
            items: [
              {
                id: "copy-tint",
                label: "Copy RGB Shader Tint",
                onSelect: () => st.copySelectedRecolor(),
              },
              {
                id: "paste-tint",
                label: "Paste RGB Shader Tint",
                disabled: !st.copiedRecolor,
                onSelect: () => st.pasteRecolorToSelected(),
              },
              { type: "separator" },
              {
                id: "toggle-shadow",
                label: "Casts Drop Shadow",
                checked: hit.item.castsShadow,
                onSelect: () => st.transformSelectedObject("toggleShadow"),
              },
            ],
          },
          { type: "separator" },
          {
            type: "item",
            id: "save-cluster-tpl",
            label: "Save Nearby Group as Template…",
            onSelect: () => {
              const name = window.prompt("Save nearby objects (3.5 sq radius) as a Template:");
              if (!name) return;
              st.saveCustomObjectTemplate({
                name,
                category: "saved",
                scope: "cluster",
                radiusCells: 3.5,
              });
            },
          },
          {
            type: "item",
            id: "del-obj",
            label: `Delete ${objNoun}`,
            shortcut: "Del",
            danger: true,
            onSelect: () => st.deleteSelection(),
          },
        ]);
        return;
      }

      if (hit.kind === "wall") {
        const sel: SelectionRef = { kind: "wall", layerId: hit.layerId, id: hit.id };
        const wallLayer = doc.layers.find((l) => l.id === hit.layerId);
        const shape: CurveEditableShape = {
          points: hit.item.points,
          closed: hit.item.closed,
          curved: hit.item.curved,
          segmentCurves: hit.item.segmentCurves,
          noun: "Section",
          minPoints: 2,
          locked: Boolean(wallLayer?.locked),
        };
        const edgeHit = distanceToWall(gridPt, hit.item);
        const segCount = getWallSegmentCount(hit.item.points, hit.item.closed);
        const clickedSegIdx =
          activePolyHandleHit?.kind === "wall_edge"
            ? activePolyHandleHit.segIndex
            : edgeHit.segmentIndex >= 0 && edgeHit.segmentIndex < segCount
              ? edgeHit.segmentIndex
              : 0;
        st.setSelectedWallSegmentIndex(clickedSegIdx);

        const wallHasAnyCurve = hit.item.curved || hasWallSegmentCurves(hit.item);

        const activeFloorId = st.activeTerrainAssetId || "terrain/berlin_wet_cobble.png";
        const getFloorLabel = (id: string) =>
          assetLookup.get(id)?.displayName ??
          id.split("/").pop()?.replace(/\.[^.]+$/, "").replace(/_/g, " ") ??
          "Floor";
        const activeFloorLabel = getFloorLabel(activeFloorId);
        const otherRecentFloorIds = st.recentTerrainAssetIds
          .filter((fid) => fid !== activeFloorId)
          .slice(0, 3);

        const wallEntries: ContextMenuEntry[] = [
          ...buildSectionCurveContextEntries(st, sel, shape, clickedSegIdx, {
            ...computeSectionContextOptions(
              shape,
              clickedSegIdx,
              edgeHit.closest,
              "wall",
              st.wallBreachWidthCells,
            ),
            wholeLabel: "Wall",
            wholeHasAnyCurve: wallHasAnyCurve,
            onToggleWholeCurve: () => {
              if (wallHasAnyCurve) {
                st.updateWall(hit.layerId, hit.id, { curved: false, segmentCurves: undefined }, true);
                st.pushToast("Straightened all sections of wall");
              } else {
                st.bendSelectedIntoCurve();
              }
            },
          }),
        ];

        // Deduplicated Fill Room flyout (Active Floor first + other recent floors with thumbnails)
        if (hit.item.points.length >= 3) {
          wallEntries.push({
            type: "submenu",
            id: "wall-fill-room-sub",
            label: "Fill Room",
            thumbnailUrl: resolveAssetUrl(activeFloorId, assetLookup),
            items: [
              { type: "label", id: "wall-fill-active-lbl", label: "Active Floor Brush" },
              {
                id: "wall-fill-active",
                label: activeFloorLabel,
                checked: true,
                thumbnailUrl: resolveAssetUrl(activeFloorId, assetLookup),
                onSelect: () => {
                  const ok = st.fillWallInterior(hit.layerId, hit.id, activeFloorId);
                  if (ok) {
                    st.pushToast(`Filled room interior with ${activeFloorLabel}`, "success");
                  }
                },
              },
              ...(otherRecentFloorIds.length > 0
                ? [
                    { type: "separator" as const },
                    { type: "label" as const, id: "wall-fill-recent-lbl", label: "Recently Used Floors" },
                    ...otherRecentFloorIds.map((fid, idx) => {
                      const fname = getFloorLabel(fid);
                      return {
                        id: `wall-fill-rec-${idx}`,
                        label: fname,
                        thumbnailUrl: resolveAssetUrl(fid, assetLookup),
                        onSelect: () => {
                          const ok = st.fillWallInterior(hit.layerId, hit.id, fid);
                          if (ok) {
                            st.pushToast(`Filled room interior with ${fname}`, "success");
                          }
                        },
                      };
                    }),
                  ]
                : []),
            ],
          });
          wallEntries.push({
            type: "submenu",
            id: "wall-auto-furnish-sub",
            label: "Auto-Furnish Room",
            items: [
              { type: "label", id: "wall-furnish-lbl-acad", label: "Academic & Arcane" },
              ...ROOM_ARCHETYPES.filter((a) => a.category === "academic").map((arch) => ({
                id: `wall-furnish-${arch.id}`,
                label: arch.label,
                onSelect: () => st.autoFurnishWallRoom(hit.layerId, hit.id, arch.id),
              })),
              { type: "separator" },
              { type: "label", id: "wall-furnish-lbl-liv", label: "Living & Tavern" },
              ...ROOM_ARCHETYPES.filter((a) => a.category === "living").map((arch) => ({
                id: `wall-furnish-${arch.id}`,
                label: arch.label,
                onSelect: () => st.autoFurnishWallRoom(hit.layerId, hit.id, arch.id),
              })),
              { type: "separator" },
              { type: "label", id: "wall-furnish-lbl-util", label: "Utility & Sacred" },
              ...ROOM_ARCHETYPES.filter((a) => a.category === "utility").map((arch) => ({
                id: `wall-furnish-${arch.id}`,
                label: arch.label,
                onSelect: () => st.autoFurnishWallRoom(hit.layerId, hit.id, arch.id),
              })),
            ],
          });
        }

        wallEntries.push(
          {
            type: "submenu",
            id: "wall-props-sub",
            label: "Wall Properties",
            items: [
              {
                id: "wall-closed",
                label: "Closed Room Loop",
                checked: hit.item.closed,
                onSelect: () =>
                  st.updateWall(hit.layerId, hit.id, { closed: !hit.item.closed }, true),
              },
              {
                id: "wall-light",
                label: "Blocks Light & VTT Sight",
                checked: hit.item.blocksLight,
                onSelect: () =>
                  st.updateWall(hit.layerId, hit.id, { blocksLight: !hit.item.blocksLight }, true),
              },
            ],
          },
          { type: "separator" },
          {
            type: "item",
            id: "dup-wall",
            label: "Duplicate Wall",
            shortcut: "Ctrl+D",
            onSelect: () => st.duplicateSelection(1.0, 1.0),
          },
          {
            type: "item",
            id: "del-wall",
            label: "Delete Wall",
            shortcut: "Del",
            danger: true,
            onSelect: () => st.deleteSelection(),
          },
        );
        onOpenContextMenu(e.clientX, e.clientY, "Wall Actions", wallEntries);
        return;
      }

      if (hit.kind === "path") {
        const sel: SelectionRef = { kind: "path", layerId: hit.layerId, id: hit.id };
        const pathLayer = doc.layers.find((l) => l.id === hit.layerId);
        const pathLevelId = pathLayer?.levelId ?? doc.activeLevelId;
        const pathLocked = Boolean(pathLayer?.locked);
        const srcPaths = pathLayer?.paths ?? [];
        const pathIdx = srcPaths.findIndex((p) => p.id === hit.id);
        const pathLayers = getMoveTargetLayers(doc, "paths", {
          levelId: pathLevelId,
          currentLayerId: hit.layerId,
          includeAllLevelsInWorld: true,
        });
        const shape: CurveEditableShape = {
          points: hit.item.points,
          closed: false,
          curved: hit.item.curved !== false,
          segmentCurves: hit.item.segmentCurves,
          noun: "Section",
          minPoints: 2,
          locked: pathLocked,
        };
        const edgeHit = distanceToWall(gridPt, shape);
        const clickedSegIdx =
          activePolyHandleHit?.kind === "wall_edge"
            ? activePolyHandleHit.segIndex
            : Math.max(0, edgeHit.segmentIndex);
        st.setSelectedWallSegmentIndex(clickedSegIdx);
        const pathHasAnyCurve = shape.curved || hasWallSegmentCurves(shape);
        const pathEntries: ContextMenuEntry[] = [
          ...buildSectionCurveContextEntries(st, sel, shape, clickedSegIdx, {
            ...computeSectionContextOptions(shape, clickedSegIdx, edgeHit.closest, "path"),
            wholeLabel: "Line",
            wholeHasAnyCurve: pathHasAnyCurve,
            onToggleWholeCurve: () => {
              if (pathHasAnyCurve) {
                st.flattenEntityCurves(sel);
                st.pushToast("Straightened all sections of line");
              } else {
                st.bendSelectedIntoCurve();
              }
            },
          }),
          {
            type: "submenu",
            id: "path-arrange",
            label: "Arrange & Layer",
            items: [
              {
                id: "path-z-front",
                label: "Bring to Front",
                disabled: pathLocked || pathIdx < 0 || pathIdx >= srcPaths.length - 1,
                onSelect: () => st.reorderSelectedPath("front"),
              },
              {
                id: "path-z-back",
                label: "Send to Back",
                disabled: pathLocked || pathIdx <= 0,
                onSelect: () => st.reorderSelectedPath("back"),
              },
              ...(pathLayers.length > 0
                ? [
                    { type: "separator" as const },
                    { type: "label" as const, id: "path-mv-lbl", label: "Move to Layer" },
                    ...pathLayers.map((l) => ({
                      id: `path-mv-${l.id}`,
                      label: l.name,
                      checked: l.id === hit.layerId,
                      disabled: pathLocked && l.id !== hit.layerId,
                      onSelect: () => st.moveSelectionToLayer(l.id),
                    })),
                  ]
                : []),
              { type: "separator" as const },
              {
                id: "path-mv-new",
                label: "+ Move to New Lines Layer",
                disabled: pathLocked,
                onSelect: () => st.moveSelectedPathToNewLayer(),
              },
            ],
          },
          {
            type: "submenu",
            id: "path-options-sub",
            label: "Line Options",
            items: [
              {
                id: "path-flip-slope",
                label: "Flip Slope Side (Uphill ↔ Downhill)",
                checked: Boolean(hit.item.flipSide),
                onSelect: () => {
                  st.updatePath(hit.layerId, hit.id, { flipSide: !hit.item.flipSide }, true);
                  st.pushToast("Flipped embankment / path side direction", "success");
                },
              },
              {
                id: "path-taper",
                label: "Taper Line Ends",
                checked: hit.item.taperEnds,
                onSelect: () =>
                  st.updatePath(hit.layerId, hit.id, { taperEnds: !hit.item.taperEnds }, true),
              },
              {
                id: "path-fade",
                label: "Fade Line Ends",
                checked: hit.item.fadeEnds,
                onSelect: () =>
                  st.updatePath(hit.layerId, hit.id, { fadeEnds: !hit.item.fadeEnds }, true),
              },
            ],
          },
          { type: "separator" },
          {
            type: "item",
            id: "dup-path",
            label: "Duplicate Line / Path",
            shortcut: "Ctrl+D",
            onSelect: () => st.duplicateSelection(1.0, 1.0),
          },
          {
            type: "item",
            id: "del-path",
            label: "Delete Line / Path",
            shortcut: "Del",
            danger: true,
            onSelect: () => st.deleteSelection(),
          },
        ];
        onOpenContextMenu(e.clientX, e.clientY, "Line / Path Actions", pathEntries);
        return;
      }

      if (hit.kind === "portal") {
        const isSwingDoor = hit.item.kind !== "window" && hit.item.kind !== "gate";
        const linkedWallExists = Boolean(
          hit.item.wallId &&
            doc.layers.some(
              (l) => l.kind === "walls" && l.walls?.some((w) => w.id === hit.item.wallId),
            ),
        );
        onOpenContextMenu(e.clientX, e.clientY, "Portal Actions", [
          {
            type: "item",
            id: "toggle-portal",
            label: hit.item.closed ? "Open Door / Gate (Pass Light)" : "Close Door / Gate (Block Light)",
            onSelect: () => st.togglePortalClosed(hit.layerId, hit.id),
          },
          ...(isSwingDoor
            ? [
                {
                  type: "item" as const,
                  id: "flip-portal-swing",
                  label: hit.item.swingInvert
                    ? "Swing Direction: Switch to Inward"
                    : "Swing Direction: Switch to Outward",
                  shortcut: "X",
                  onSelect: () =>
                    st.updatePortal(
                      hit.layerId,
                      hit.id,
                      { swingInvert: !hit.item.swingInvert },
                      true,
                    ),
                },
                {
                  type: "item" as const,
                  id: "flip-portal-hinge",
                  label: hit.item.hingeFlip
                    ? "Hinge Side: Switch to Left Jamb"
                    : "Hinge Side: Switch to Right Jamb",
                  shortcut: "Y",
                  onSelect: () =>
                    st.updatePortal(
                      hit.layerId,
                      hit.id,
                      { hingeFlip: !hit.item.hingeFlip },
                      true,
                    ),
                },
              ]
            : []),
          { type: "separator" },
          linkedWallExists
            ? {
                type: "item",
                id: "detach-portal-wall",
                label: "Detach from Host Wall",
                onSelect: () => {
                  st.updatePortal(hit.layerId, hit.id, { wallId: undefined }, true);
                  st.pushToast("Detached door / window from wall");
                },
              }
            : {
                type: "item",
                id: "snap-portal-wall",
                label: "Snap & Link to Nearest Wall",
                onSelect: () => st.snapPortalToNearestWall(hit.layerId, hit.id),
              },
          { type: "separator" },
          {
            type: "item",
            id: "del-portal",
            label: "Delete Portal",
            shortcut: "Del",
            danger: true,
            onSelect: () => st.deleteSelection(),
          },
        ]);
        return;
      }

      if (hit.kind === "scatter") {
        const curLayoutMode = hit.item.layoutMode ?? "organic";
        onOpenContextMenu(e.clientX, e.clientY, "Scatter Zone Actions", [
          {
            type: "item",
            id: "reseed-scatter",
            label: "Re-Seed Layout",
            onSelect: () => {
              st.reseedScatterZone(hit.layerId, hit.id);
              st.pushToast("Re-seeded Smart Scatter Zone", "success");
            },
          },
          {
            type: "submenu",
            id: "scatter-mode-sub",
            label: "Layout Mode",
            items: [
              {
                id: "sc-mode-smart",
                label: "Smart Room Auto-Fill",
                checked: curLayoutMode === "smart_room",
                onSelect: () =>
                  st.updateScatterZone(hit.layerId, hit.id, { layoutMode: "smart_room" }, true, true),
              },
              {
                id: "sc-mode-wall",
                label: "Wall Perimeter Hug",
                checked: curLayoutMode === "wall_perimeter",
                onSelect: () =>
                  st.updateScatterZone(hit.layerId, hit.id, { layoutMode: "wall_perimeter" }, true, true),
              },
              {
                id: "sc-mode-surface",
                label: "Tabletop / Surface Dress",
                checked: curLayoutMode === "surface_dress",
                onSelect: () =>
                  st.updateScatterZone(hit.layerId, hit.id, { layoutMode: "surface_dress" }, true, true),
              },
              {
                id: "sc-mode-courtyard",
                label: "Courtyard / Quad Plaza",
                checked: curLayoutMode === "courtyard_quad",
                onSelect: () =>
                  st.updateScatterZone(hit.layerId, hit.id, { layoutMode: "courtyard_quad" }, true, true),
              },
              {
                id: "sc-mode-organic",
                label: "Organic Poisson Scatter",
                checked: curLayoutMode === "organic",
                onSelect: () =>
                  st.updateScatterZone(hit.layerId, hit.id, { layoutMode: "organic" }, true, true),
              },
            ],
          },
          {
            type: "item",
            id: "scatter-auto-lights",
            label: "Add Matching Atmospheric 2D Lights",
            disabled: hit.item.placements.length === 0,
            onSelect: () => st.addLightsForScatterZone(hit.layerId, hit.id),
          },
          ...(hit.item.sourceWallId
            ? [
                {
                  type: "item" as const,
                  id: "resync-scatter-walls",
                  label: "Re-Fit Zone to Room Walls",
                  onSelect: () => st.resyncScatterZoneToRoom(hit.layerId, hit.id),
                },
              ]
            : []),
          {
            type: "item",
            id: "bake-scatter",
            label: `Bake ${hit.item.placements.length} Props to Editable Objects`,
            disabled: hit.item.placements.length === 0,
            onSelect: () => st.bakeScatterZoneToObjects(hit.layerId, hit.id),
          },
          { type: "separator" },
          {
            type: "item",
            id: "toggle-outline",
            label: "Show Scatter Zone Outlines",
            checked: st.showScatterOutlines,
            onSelect: () => st.setShowScatterOutlines(!st.showScatterOutlines),
          },
          { type: "separator" },
          {
            type: "item",
            id: "del-scatter",
            label: "Delete Scatter Zone",
            shortcut: "Del",
            danger: true,
            onSelect: () => st.deleteSelection(),
          },
        ]);
        return;
      }

      if (hit.kind === "cave_entrance") {
        onOpenContextMenu(e.clientX, e.clientY, "Cave / Dungeon Entrance", [
          {
            type: "submenu",
            id: "ent-thresh",
            label: "Threshold Style",
            items: [
              {
                id: "ent-t-open",
                label: "Open Fade Only",
                checked: hit.item.thresholdStyle === "none",
                onSelect: () =>
                  st.updateCaveEntrance(hit.layerId, hit.id, { thresholdStyle: "none" }, true),
              },
              {
                id: "ent-t-rock",
                label: "Rock Mouth Boulders",
                checked: hit.item.thresholdStyle === "rock_mouth",
                onSelect: () =>
                  st.updateCaveEntrance(
                    hit.layerId,
                    hit.id,
                    { thresholdStyle: "rock_mouth" },
                    true,
                  ),
              },
              {
                id: "ent-t-arch",
                label: "Dungeon Stone Arch",
                checked: hit.item.thresholdStyle === "stone_arch",
                onSelect: () =>
                  st.updateCaveEntrance(
                    hit.layerId,
                    hit.id,
                    { thresholdStyle: "stone_arch" },
                    true,
                  ),
              },
            ],
          },
          {
            type: "item",
            id: "ent-marker",
            label: "Show Entrance Marker Badge",
            checked: hit.item.showMarker,
            onSelect: () =>
              st.updateCaveEntrance(hit.layerId, hit.id, { showMarker: !hit.item.showMarker }, true),
          },
          {
            type: "item",
            id: "ent-dmonly",
            label: "DM-Only Secret Exit",
            checked: hit.item.markerDmOnly,
            onSelect: () =>
              st.updateCaveEntrance(
                hit.layerId,
                hit.id,
                { markerDmOnly: !hit.item.markerDmOnly },
                true,
              ),
          },
          { type: "separator" },
          {
            type: "item",
            id: "del-ent",
            label: "Remove Entrance Opening",
            shortcut: "Del",
            danger: true,
            onSelect: () => st.deleteSelection(),
          },
        ]);
        return;
      }

      if (hit.kind === "roof") {
        const rf = hit.item;
        const sel: SelectionRef = { kind: "roof", layerId: hit.layerId, id: hit.id };
        const roofLayer = doc.layers.find((l) => l.id === hit.layerId);
        const roofSectionEntries: ContextMenuEntry[] = [];
        let roofHasAnyCurve = Boolean(rf.curved);
        if (rf.style !== "cone") {
          const shape: CurveEditableShape = {
            points: rf.points,
            closed: false,
            curved: Boolean(rf.curved),
            segmentCurves: rf.segmentCurves,
            noun: "Ridge",
            minPoints: 2,
            locked: Boolean(roofLayer?.locked),
          };
          const edgeHit = distanceToWall(gridPt, shape);
          const clickedSegIdx =
            activePolyHandleHit?.kind === "wall_edge"
              ? activePolyHandleHit.segIndex
              : Math.max(0, edgeHit.segmentIndex);
          st.setSelectedWallSegmentIndex(clickedSegIdx);
          roofHasAnyCurve = shape.curved || hasWallSegmentCurves(shape);
          roofSectionEntries.push(
            ...buildSectionCurveContextEntries(st, sel, shape, clickedSegIdx, {
              ...computeSectionContextOptions(shape, clickedSegIdx, edgeHit.closest),
              wholeLabel: "Ridge",
              wholeHasAnyCurve: roofHasAnyCurve,
              onToggleWholeCurve: () => {
                if (roofHasAnyCurve) {
                  st.flattenEntityCurves(sel);
                  st.pushToast("Straightened entire roof ridge");
                } else {
                  st.bendSelectedIntoCurve();
                }
              },
            }),
          );
        }
        const styleOptions: Array<{ id: RoofStyle; label: string }> = [
          { id: "gable", label: "Gable (Classic Pitched)" },
          { id: "hip", label: "Hip (4-Slope Slanted Ends)" },
          { id: "shed", label: "Shed / Lean-To (Single Slope)" },
          { id: "mansard", label: "Mansard (4 Skirts + Flat Crown)" },
          { id: "cone", label: "Cone / Turret (Radial Spire)" },
        ];
        onOpenContextMenu(e.clientX, e.clientY, "Roof Actions", [
          ...roofSectionEntries,
          {
            type: "submenu",
            id: "roof-style",
            label: "Architectural Style",
            items: styleOptions.map((opt) => ({
              id: `rf-st-${opt.id}`,
              label: opt.label,
              checked: rf.style === opt.id,
              onSelect: () => st.updateRoof(hit.layerId, hit.id, { style: opt.id }, true),
            })),
          },
          {
            type: "submenu",
            id: "roof-options-sub",
            label: "Roof & Sun Options",
            items: [
              ...(rf.style === "shed"
                ? [
                    {
                      id: "roof-flip",
                      label: "Flip Lean-To Slope Side",
                      shortcut: "X",
                      checked: rf.flipSlope,
                      onSelect: () =>
                        st.updateRoof(hit.layerId, hit.id, { flipSlope: !rf.flipSlope }, true),
                    },
                    { type: "separator" as const },
                  ]
                : []),
              {
                id: "roof-front",
                label: "Bring Roof to Front (Overlap)",
                onSelect: () => st.reorderRoofInLayer(hit.layerId, hit.id, "front"),
              },
              {
                id: "roof-back",
                label: "Send Roof to Back",
                onSelect: () => st.reorderRoofInLayer(hit.layerId, hit.id, "back"),
              },
              { type: "separator" },
              {
                id: "roof-sync-sun",
                label: `Sync Sun Angle (${Math.round(rf.sunAngleDeg)}°) to All Roofs`,
                onSelect: () => {
                  st.syncSunAngleToAllRoofs(rf.sunAngleDeg);
                  st.pushToast(`Synced all roofs to ${Math.round(rf.sunAngleDeg)}° sunlight`, "success");
                },
              },
            ],
          },
          { type: "separator" },
          {
            type: "item",
            id: "dup-roof",
            label: "Duplicate Roof",
            shortcut: "Ctrl+D",
            onSelect: () => st.duplicateSelection(),
          },
          {
            type: "item",
            id: "del-roof",
            label: "Delete Roof",
            shortcut: "Del",
            danger: true,
            onSelect: () => st.deleteSelection(),
          },
        ]);
        return;
      }

      if (hit.kind === "light") {
        onOpenContextMenu(e.clientX, e.clientY, "Light Actions", [
          {
            type: "item",
            id: "lt-shadows",
            label: "Cast 2D Raycast Shadows",
            checked: hit.item.castShadows,
            onSelect: () =>
              st.updateLight(hit.layerId, hit.id, { castShadows: !hit.item.castShadows }, true),
          },
          {
            type: "submenu",
            id: "lt-preset",
            label: "Light Color Temperature",
            items: [
              {
                id: "lp-torch",
                label: "Warm Torch (#FF9B3D)",
                onSelect: () => st.updateLight(hit.layerId, hit.id, { colorHex: "#FF9B3D" }, true),
              },
              {
                id: "lp-headlamp",
                label: "Funicular Headlamp (#FFE4A3)",
                onSelect: () => st.updateLight(hit.layerId, hit.id, { colorHex: "#FFE4A3" }, true),
              },
              {
                id: "lp-furnace",
                label: "Boiler Firebox (#FF5A1A)",
                onSelect: () => st.updateLight(hit.layerId, hit.id, { colorHex: "#FF5A1A" }, true),
              },
              {
                id: "lp-arcane",
                label: "Arcane Violet (#A78BFA)",
                onSelect: () => st.updateLight(hit.layerId, hit.id, { colorHex: "#A78BFA" }, true),
              },
            ],
          },
          {
            type: "item",
            id: "dup-lt",
            label: "Duplicate Light",
            shortcut: "Ctrl+D",
            onSelect: () => st.duplicateSelection(),
          },
          { type: "separator" },
          {
            type: "item",
            id: "del-lt",
            label: "Delete Light",
            shortcut: "Del",
            danger: true,
            onSelect: () => st.deleteSelection(),
          },
        ]);
        return;
      }

      if (
        hit.kind === "water" ||
        hit.kind === "world_river" ||
        hit.kind === "world_trail" ||
        hit.kind === "world_region"
      ) {
        const sel: SelectionRef = { kind: hit.kind, layerId: hit.layerId, id: hit.id };
        const shape = resolveCurveEditableEntity(doc, sel);
        if (shape) {
          const edgeHit = distanceToWall(gridPt, shape);
          const clickedSegIdx =
            activePolyHandleHit?.kind === "wall_edge"
              ? activePolyHandleHit.segIndex
              : Math.max(0, edgeHit.segmentIndex);
          st.setSelectedWallSegmentIndex(clickedSegIdx);
          const hasAnyCurve = shape.curved || hasWallSegmentCurves(shape);
          const titleMap: Record<typeof hit.kind, string> = {
            water: hit.kind === "water" && hit.item.shape === "river" ? "River Actions" : "Water Basin Actions",
            world_river: "World River Actions",
            world_trail: "World Route Actions",
            world_region: "Political Realm Actions",
          };
          const wholeMap: Record<typeof hit.kind, string> = {
            water: hit.kind === "water" && hit.item.shape === "river" ? "River" : "Basin",
            world_river: "River",
            world_trail: "Route",
            world_region: "Border",
          };
          const wholeLabel = wholeMap[hit.kind];
          const splitKind: SectionContextOptions["splitKind"] =
            hit.kind === "world_river" || hit.kind === "world_trail" ? hit.kind : undefined;
          const worldLayerKind: WorldCartographyLayerKind | null =
            hit.kind === "world_river"
              ? "world_rivers"
              : hit.kind === "world_trail"
                ? "world_trails"
                : hit.kind === "world_region"
                  ? "world_regions"
                  : null;
          const worldTargetLayers = worldLayerKind
            ? getMoveTargetLayers(doc, worldLayerKind, {
                levelId: doc.activeLevelId,
                dmViewMode,
              })
            : [];
          const currentWorldOwnerId =
            worldLayerKind && hit.kind !== "water"
              ? resolveWorldEntityLayerId(doc, worldLayerKind, hit.item, doc.activeLevelId) ?? hit.layerId
              : null;
          const entries: ContextMenuEntry[] = [
            ...buildSectionCurveContextEntries(st, sel, shape, clickedSegIdx, {
              ...computeSectionContextOptions(shape, clickedSegIdx, edgeHit.closest, splitKind),
              wholeLabel,
              wholeHasAnyCurve: hasAnyCurve,
              onToggleWholeCurve: () => {
                if (hasAnyCurve) {
                  st.flattenEntityCurves(sel);
                  st.pushToast(`Straightened entire ${wholeLabel.toLowerCase()}`);
                } else {
                  st.bendSelectedIntoCurve();
                }
              },
            }),
            ...(hit.kind === "world_trail" && doc.world
              ? [
                  {
                    type: "item" as const,
                    id: "wtrail-add-legend",
                    label: "Add Route Style to Travel Legend",
                    onSelect: () => {
                      const tr = hit.item;
                      const legStyle =
                        tr.style === "dotted" ||
                        tr.style === "solid" ||
                        tr.style === "sea_lane" ||
                        tr.style === "border"
                          ? tr.style
                          : "dashed";
                      const curEntries = doc.world?.overlays.legend?.entries ?? [];
                      const entryLabel = tr.name?.trim() || "Overland Route";
                      st.updateWorldOverlays(
                        {
                          legend: {
                            visible: true,
                            entries: [
                              ...curEntries,
                              {
                                label: entryLabel,
                                style: legStyle,
                                colorHex: tr.colorHex || "#382B1E",
                                dashScale: tr.dashScale ?? 1.0,
                                barScale: 0.78,
                              },
                            ],
                          },
                        },
                        true,
                      );
                      st.pushToast(`Added "${entryLabel}" to Travel Legend`, "success");
                    },
                  },
                ]
              : []),
            {
              type: "item",
              id: "dup-shape",
              label: `Duplicate ${wholeLabel}`,
              shortcut: "Ctrl+D",
              onSelect: () => st.duplicateSelection(1.0, 1.0),
            },
            ...(worldLayerKind && worldTargetLayers.length > 1
              ? [
                  {
                    type: "submenu" as const,
                    id: "world-shape-move-layer",
                    label: "Move to Layer",
                    items: worldTargetLayers.map((lyr) => ({
                      id: `wshp-mv-${lyr.id}`,
                      label: lyr.name,
                      checked: currentWorldOwnerId === lyr.id,
                      onSelect: () => {
                        if (hit.kind === "world_river") {
                          st.updateWorldRiver(hit.id, { layerId: lyr.id }, true);
                        } else if (hit.kind === "world_trail") {
                          st.updateWorldTrail(hit.id, { layerId: lyr.id }, true);
                        } else if (hit.kind === "world_region") {
                          st.updateWorldRegion(hit.id, { layerId: lyr.id }, true);
                        }
                        st.setSelection({ kind: hit.kind, layerId: lyr.id, id: hit.id });
                        st.pushToast(`Moved ${wholeLabel.toLowerCase()} to ${lyr.name}`, "success");
                      },
                    })),
                  },
                ]
              : []),
            {
              type: "item",
              id: "del-item",
              label: `Delete ${wholeLabel}`,
              shortcut: "Del",
              danger: true,
              onSelect: () => st.deleteSelection(),
            },
          ];
          onOpenContextMenu(e.clientX, e.clientY, titleMap[hit.kind], entries);
          return;
        }
      }

      onOpenContextMenu(e.clientX, e.clientY, "Selection Actions", [
        {
          type: "item",
          id: "del-item",
          label: "Delete Selected",
          shortcut: "Del",
          danger: true,
          onSelect: () => st.deleteSelection(),
        },
      ]);
      return;
    }

    // Empty Canvas Context Menu (Mode-Aware: Battlemap vs. World Atlas)
    const isWorld = doc.mode === "world";
    const hasCopiedGroup = Boolean(st.copiedObjects && st.copiedObjects.length > 1);
    const hasPastePayload = Boolean(
      st.copiedObject || (st.copiedObjects && st.copiedObjects.length > 0),
    );
    const pasteLabel = hasCopiedGroup
      ? isWorld
        ? "Paste Symbol Group Here"
        : "Paste Prop Group Here"
      : isWorld
        ? "Paste Symbol Here"
        : "Paste Prop Here";
    const worldGridOn = Boolean(doc.world && doc.world.overlays.grid.style !== "none");
    const worldPoliticalOn = doc.world?.politicalOverlayVisible !== false;
    const worldLabelsOn = doc.world?.labelsVisible !== false;
    const worldScaleBarOn = Boolean(doc.world?.overlays.scaleBar.visible);
    const worldLegendOn = Boolean(doc.world?.overlays.legend?.visible);
    const worldCompassOn = Boolean(doc.world?.overlays.compass.visible);

    const viewOverlayItems: Extract<ContextMenuEntry, { type: "submenu" }>["items"] = isWorld
      ? [
          ...(doc.world
            ? [
                {
                  id: "toggle-world-labels",
                  label: "Show Map Labels",
                  checked: worldLabelsOn,
                  onSelect: () =>
                    st.updateWorldMeta({ labelsVisible: !worldLabelsOn }, true),
                },
                {
                  id: "toggle-world-scalebar",
                  label: "Show Scale Bar",
                  checked: worldScaleBarOn,
                  onSelect: () =>
                    st.updateWorldOverlays({ scaleBar: { visible: !worldScaleBarOn } }, true),
                },
                {
                  id: "toggle-world-legend",
                  label: "Show Travel Legend",
                  checked: worldLegendOn,
                  onSelect: () =>
                    st.updateWorldOverlays({ legend: { visible: !worldLegendOn } }, true),
                },
                {
                  id: "toggle-world-compass",
                  label: "Show Compass Rose",
                  checked: worldCompassOn,
                  onSelect: () =>
                    st.updateWorldOverlays({ compass: { visible: !worldCompassOn } }, true),
                },
                { type: "separator" as const },
                {
                  id: "toggle-world-grid",
                  label: "Show Overland Grid",
                  checked: worldGridOn,
                  onSelect: () => {
                    const curGrid = doc.world?.overlays.grid;
                    if (!curGrid) return;
                    st.updateWorldOverlays(
                      { grid: { ...curGrid, style: worldGridOn ? "none" : "hex_flat" } },
                      true,
                    );
                  },
                },
                {
                  id: "toggle-world-political",
                  label: "Show Political Borders",
                  checked: worldPoliticalOn,
                  onSelect: () =>
                    st.updateWorldMeta({ politicalOverlayVisible: !worldPoliticalOn }, true),
                },
                { type: "separator" as const },
                {
                  id: "open-ornaments-studio",
                  label: "Open Ornaments Studio (H)",
                  onSelect: () => {
                    st.setWorldThemeTab("ornaments");
                    st.setSelection(null);
                    st.setActiveTool("world_theme");
                  },
                },
                { type: "separator" as const },
              ]
            : []),
          {
            id: "toggle-dm",
            label: "DM View (Show Spoiler Notes)",
            checked: st.dmViewMode,
            onSelect: () => st.setDmViewMode(!st.dmViewMode),
          },
        ]
      : [
          {
            id: "toggle-grid",
            label: "Show Tactical Grid",
            checked: doc.canvas.grid.visible,
            onSelect: () => st.setGridSettings({ visible: !doc.canvas.grid.visible }),
          },
          {
            id: "toggle-lighting",
            label: "Real-Time 2D Raycast Lighting",
            checked: doc.lighting.enabled,
            onSelect: () => st.setLightingSettings({ enabled: !doc.lighting.enabled }),
          },
          {
            id: "toggle-vtt",
            label: "Show VTT Wall & Light Overlay",
            checked: st.showVttOverlay,
            onSelect: () => st.setShowVttOverlay(!st.showVttOverlay),
          },
          { type: "separator" },
          {
            id: "toggle-dm",
            label: "DM View (Show Spoiler Notes)",
            checked: st.dmViewMode,
            onSelect: () => st.setDmViewMode(!st.dmViewMode),
          },
        ];

    onOpenContextMenu(e.clientX, e.clientY, isWorld ? "World Atlas Actions" : "Canvas Actions", [
      {
        type: "item",
        id: "paste-here",
        label: pasteLabel,
        shortcut: "Ctrl+V",
        disabled: !hasPastePayload,
        onSelect: () => st.pasteAt(snapped.x, snapped.y),
      },
      ...(isWorld && doc.world
        ? [
            {
              type: "item" as const,
              id: "quick-world-label",
              label: "Add Map Label Here…",
              onSelect: () => {
                if (!doc.world) return;
                const targetLblLayer = findPreferredLayerForKind(doc, "world_labels");
                if (
                  doc.layers.some(
                    (l) => l.levelId === doc.activeLevelId && l.kind === "world_labels",
                  ) &&
                  !targetLblLayer
                ) {
                  st.pushToast(
                    "Map Labels layer is hidden or locked — enable & unlock it in Layers first",
                    "info",
                  );
                  return;
                }
                const newId = `wlbl-${Date.now()}`;
                const initText = st.worldLabelText.trim() || "New Region";
                st.addWorldLabel({
                  id: newId,
                  text: initText,
                  x: gridPt.x,
                  y: gridPt.y,
                  category: st.worldLabelCategory,
                  fontFamily:
                    st.worldLabelFontFamily ||
                    (st.worldLabelCategory === "continent" || st.worldLabelCategory === "banner"
                      ? doc.world.theme.fontFamilyDisplay
                      : doc.world.theme.fontFamilyBody),
                  fontSizePx: st.worldLabelFontSize,
                  colorHex:
                    st.worldLabelColorHex ||
                    (st.worldLabelCategory === "ocean"
                      ? doc.world.theme.coastalEffectColorHex
                      : doc.world.theme.labelColorHex),
                  outlineColorHex: st.worldLabelOutlineColorHex || doc.world.theme.labelOutlineHex,
                  outlineWidth: st.worldLabelBoxStyle === "none" ? st.worldLabelOutlineWidth : 0,
                  haloBlur: st.worldLabelHaloBlur > 0 ? st.worldLabelHaloBlur : undefined,
                  letterSpacing: st.worldLabelLetterSpacing,
                  lineHeight: st.worldLabelLineHeight,
                  italic: st.worldLabelItalic,
                  bold: st.worldLabelBold,
                  uppercase: st.worldLabelUppercase,
                  rotationDeg: st.worldLabelRotationDeg,
                  curveBend: st.worldLabelCurveBend,
                  boxStyle: st.worldLabelBoxStyle,
                  opacity: st.worldLabelOpacity,
                  shadowColorHex: st.worldLabelShadowEnabled ? st.worldLabelShadowColorHex : undefined,
                  dmOnly: st.worldLabelDmOnly || undefined,
                  layerId: targetLblLayer?.id,
                });
                setInlineLabelEdit({ id: newId, text: initText });
              },
            },
            {
              type: "submenu" as const,
              id: "world-place-here",
              label: "Place / Move Ornaments Here",
              items: [
                {
                  id: "place-scale-legend-here",
                  label:
                    worldScaleBarOn || worldLegendOn
                      ? "Move Scale Bar & Legend Here"
                      : "Place Scale Bar & Legend Here",
                  onSelect: () => {
                    const cx = Math.max(2, Math.min(doc.canvas.widthCells - 2, Math.round(gridPt.x * 20) / 20));
                    const sbY = Math.max(1.5, Math.min(doc.canvas.heightCells - 3.5, Math.round((gridPt.y - 0.85) * 20) / 20));
                    const legY = Math.min(doc.canvas.heightCells - 1.5, Math.round((sbY + 1.7) * 20) / 20);
                    const targetLyr = findPreferredLayerForKind(doc, "world_labels");
                    st.updateWorldOverlays(
                      {
                        scaleBar: { visible: true, x: cx, y: sbY, ...(targetLyr ? { layerId: targetLyr.id } : {}) },
                        legend: { visible: true, x: cx, y: legY, ...(targetLyr ? { layerId: targetLyr.id } : {}) },
                      },
                      true,
                    );
                    st.setSelection({
                      kind: "world_overlay",
                      layerId: targetLyr?.id ?? "__world__",
                      id: "scaleBar",
                    });
                    st.pushToast("Placed Scale Bar & Travel Legend", "success");
                  },
                },
                {
                  id: "place-compass-here",
                  label: worldCompassOn ? "Move Compass Rose Here" : "Place Compass Rose Here",
                  onSelect: () => {
                    const cx = Math.max(1.5, Math.min(doc.canvas.widthCells - 1.5, Math.round(gridPt.x * 20) / 20));
                    const cy = Math.max(1.5, Math.min(doc.canvas.heightCells - 1.5, Math.round(gridPt.y * 20) / 20));
                    const targetLyr = findPreferredLayerForKind(doc, "world_labels");
                    st.updateWorldOverlays(
                      {
                        compass: { visible: true, x: cx, y: cy, ...(targetLyr ? { layerId: targetLyr.id } : {}) },
                      },
                      true,
                    );
                    st.setSelection({
                      kind: "world_overlay",
                      layerId: targetLyr?.id ?? "__world__",
                      id: "compass",
                    });
                    st.pushToast("Placed Compass Rose", "success");
                  },
                },
              ],
            },
          ]
        : []),
      ...(!isWorld
        ? [
            {
              type: "item" as const,
              id: "quick-light",
              label: "Add 2D Light Here",
              onSelect: () => {
                st.addLight({
                  id: `lt-${Date.now()}`,
                  name: "Station Lantern",
                  x: snapped.x,
                  y: snapped.y,
                  radiusCells: 7.0,
                  intensity: 1.1,
                  colorHex: "#FFBE5C",
                  castShadows: true,
                  coneAngleDeg: 360,
                  directionRad: 0,
                  flicker: false,
                });
                st.pushToast("Placed 2D Light", "success");
              },
            },
          ]
        : []),
      {
        type: "item",
        id: "quick-note",
        label: "Pin DM-Only Secret Note Here",
        onSelect: () => {
          const defMeta = getDmNoteBadgeMeta(st.dmNoteDefaultBadge);
          st.addDmNote(
            {
              id: `dm-${Date.now()}`,
              x: snapped.x,
              y: snapped.y,
              badge: st.dmNoteDefaultBadge,
              title: `New ${defMeta.label}`,
              body: "",
              colorHex: st.dmNoteDefaultColorHex || defMeta.defaultColorHex,
            },
            { openEditor: true },
          );
        },
      },
      { type: "separator" },
      {
        type: "item",
        id: "fit-view",
        label: "Fit Map to Screen",
        shortcut: "F",
        onSelect: fitToScreen,
      },
      {
        type: "submenu",
        id: "canvas-view-overlays",
        label: "View & Overlays",
        items: viewOverlayItems,
      },
      {
        type: "submenu",
        id: "canvas-project-sub",
        label: "Canvas & Project",
        items: [
          {
            id: "resize-canvas",
            label: "Resize Canvas & Map Settings…",
            shortcut: "Ctrl+Shift+R",
            onSelect: () => st.setResizeMapModalOpen(true),
          },
          {
            id: "drag-canvas-edges",
            label: st.canvasEdgeResizeMode
              ? "Exit Canvas Edge Resize Mode"
              : "Drag Canvas Edges on Viewport",
            checked: st.canvasEdgeResizeMode,
            onSelect: () => st.setCanvasEdgeResizeMode(!st.canvasEdgeResizeMode),
          },
          { type: "separator" },
          {
            id: "open-export",
            label: "Open Export Studio…",
            shortcut: "Ctrl+E",
            onSelect: () => st.setExportModalOpen(true),
          },
          {
            id: "open-prefs",
            label: "Studio Preferences…",
            shortcut: "Ctrl+,",
            onSelect: () => st.setPreferencesModalOpen(true),
          },
        ],
      },
    ]);
  };

  // Drag-and-drop an asset or premade template straight from the Asset Vault onto the canvas!
  const handleDrop = (e: React.DragEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const gridPt = snapPoint(screenToGrid(e.clientX, e.clientY), e.altKey ? "free" : snapMode);
    const st = useDocumentStore.getState();

    const templateId = e.dataTransfer.getData("application/x-dicechaos-template");
    if (templateId) {
      st.selectObjectTemplate(templateId);
      st.stampObjectTemplateAt(gridPt.x, gridPt.y, templateId);
      return;
    }

    const assetId = e.dataTransfer.getData("application/x-dicechaos-asset");
    if (!assetId) return;
    const asset = assetLookup.get(assetId);
    if (!asset) return;

    if (asset.category === "terrain") {
      st.addTerrainStroke({
        id: `ts-${Date.now()}`,
        assetId,
        points: [gridPt],
        radiusCells: st.brushRadiusCells + 1,
        opacity: 0.95,
        softness: 0.4,
      });
      st.pushToast(`Painted ${asset.displayName}`, "success");
      return;
    }

    const wCells = (asset.widthPx / asset.defaultPpi) * st.stampScale;
    const hCells = (asset.heightPx / asset.defaultPpi) * st.stampScale;
    st.addObjectStamp({
      id: `obj-${Date.now()}`,
      assetId,
      x: gridPt.x,
      y: gridPt.y,
      widthCells: Math.max(doc.mode === "world" ? 0.16 : 0.75, wCells),
      heightCells: Math.max(doc.mode === "world" ? 0.16 : 0.75, hCells),
      rotationRad: st.stampRotationRad,
      flipX: st.stampFlipX,
      flipY: false,
      opacity: 1,
      castsShadow: asset.castsShadow,
      locked: false,
      recolor: { ...st.activeRecolor },
      zOrder: 30,
    });
    st.pushToast(`Stamped ${asset.displayName}`, "success");
  };

  const adjustZoom = useCallback(
    (factor: number) => {
      const wrap = wrapRef.current;
      if (!wrap) return;
      const cx = wrap.clientWidth / 2;
      const cy = wrap.clientHeight / 2;
      const oldCell = camRef.current.cellPx;
      const maxCell = useDocumentStore.getState().getActiveDoc().mode === "world" ? 512 : 256;
      const nextCell = Math.max(8, Math.min(maxCell, oldCell * factor));
      const s = nextCell / oldCell;
      camRef.current.x = cx - (cx - camRef.current.x) * s;
      camRef.current.y = cy - (cy - camRef.current.y) * s;
      camRef.current.cellPx = nextCell;
      useDocumentStore.getState().setZoomPercent(Math.round((nextCell / 32) * 100));
      bumpRender();
    },
    [bumpRender],
  );

  const setZoomPercentCentered = useCallback(
    (pct: number) => {
      const wrap = wrapRef.current;
      if (!wrap) return;
      const cx = wrap.clientWidth / 2;
      const cy = wrap.clientHeight / 2;
      const oldCell = camRef.current.cellPx;
      const maxCell = useDocumentStore.getState().getActiveDoc().mode === "world" ? 512 : 256;
      const nextCell = Math.max(8, Math.min(maxCell, (pct / 100) * 32));
      const s = nextCell / oldCell;
      camRef.current.x = cx - (cx - camRef.current.x) * s;
      camRef.current.y = cy - (cy - camRef.current.y) * s;
      camRef.current.cellPx = nextCell;
      useDocumentStore.getState().setZoomPercent(Math.round((nextCell / 32) * 100));
      bumpRender();
    },
    [bumpRender],
  );

  const hudBadge = useMemo(
    () => formatCanvasHudBadge(doc, preferences),
    [doc, preferences],
  );

  const selectionDetails = useMemo(
    () => describeSelection(doc, selection, assetLookup),
    [doc, selection, assetLookup],
  );

  const groupHudDetails = useMemo(() => {
    if (selection) return null;
    if (multiSelectedObjects.length >= 2) {
      const resolved = resolveMultiSelectedObjects(doc, multiSelectedObjects);
      if (resolved.length < 2) return null;
      const bounds = getGroupBounds(resolved.map((r) => r.obj));
      if (!bounds) return null;
      const activeLv = doc.levels.find((lv) => lv.id === doc.activeLevelId);
      return {
        count: resolved.length,
        noun: doc.mode === "world" ? "Symbols" : "Props",
        widthSq: bounds.width,
        heightSq: bounds.height,
        floorCode: doc.mode === "world" ? "WORLD" : activeLv?.shortCode ?? "",
      };
    }
    if (doc.mode === "world" && multiSelectedWorldEntities.length >= 2) {
      const bounds = getWorldEntitiesBounds(doc, multiSelectedWorldEntities);
      if (!bounds) return null;
      const desc = describeMultiWorldEntities(multiSelectedWorldEntities);
      return {
        count: desc.count,
        noun: desc.noun,
        widthSq: bounds.width,
        heightSq: bounds.height,
        floorCode: "WORLD",
      };
    }
    return null;
  }, [doc, selection, multiSelectedObjects, multiSelectedWorldEntities]);

  const activeFloorAutoLightPlan = useMemo(() => {
    if (activeTool !== "light" || doc.mode === "world") return null;
    return planAutoLightsForDocument(doc, {
      scope: "floor",
      includeScatterZones: true,
      vaultLookup: assetLookup,
    });
  }, [activeTool, doc, assetLookup]);

  const activeAutoFloorAsset =
    activeTool === "wall" && wallAutoFillClosed && doc.mode === "battlemap"
      ? assetLookup.get(activeTerrainAssetId)
      : undefined;

  const activeDrawAsset =
    activeTool === "wall"
      ? assetLookup.get(activeWallAssetId)
      : activeTool === "path"
        ? assetLookup.get(activePathAssetId)
        : activeTool === "roof"
          ? assetLookup.get(activeRoofAssetId)
          : activeTool === "cave"
            ? assetLookup.get(caveFloorAssetId)
            : activeTool === "water"
              ? assetLookup.get(waterTextureAssetId)
              : activeTool === "portal"
                ? assetLookup.get(activePortalAssetId)
                : activeTool === "terrain"
                  ? assetLookup.get(activeTerrainAssetId)
                  : activeTool === "stamp" && resolvedStampAssetId
                    ? assetLookup.get(resolvedStampAssetId)
                    : undefined;

  const handleMapFileDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    if (!e.dataTransfer.types.includes("Files")) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "copy";
    if (!mapDropActive) setMapDropActive(true);
  };

  const handleMapFileDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
    setMapDropActive(false);
  };

  const handleMapFileDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setMapDropActive(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    const st = useDocumentStore.getState();
    const kind = classifyImportFile(file.name);

    if (kind === "image") {
      const curDoc = st.getActiveDoc();
      st.pushToast(`Loading reference image "${file.name}"...`, "info");
      try {
        const { overlay } = await importReferenceImageFile(
          file,
          curDoc.canvas.widthCells,
          curDoc.canvas.heightCells,
        );
        st.setReferenceOverlay(overlay, true);
        st.toggleReferencePanel(true);
        if (!st.dmViewMode) st.setDmViewMode(true);
        st.pushToast(
          `Loaded reference "${file.name}" (${overlay.naturalWidth.toLocaleString()}×${overlay.naturalHeight.toLocaleString()} px)`,
          "success",
        );
      } catch (err) {
        st.pushToast(
          err instanceof Error ? err.message : "Could not decode dropped image.",
          "warning",
        );
      }
      return;
    }

    if (kind === "asset_zip") {
      st.pushToast(`Mounting Wonderdraft asset pack "${file.name}"…`, "info");
      try {
        const res = await useVaultStore.getState().importWonderdraftPack(file);
        if (res.count > 0) {
          st.pushToast(
            `Mounted Wonderdraft pack "${res.name}" (${res.count} symbols)!`,
            "success",
          );
        } else {
          st.pushToast(`No PNG/WebP symbols found inside "${file.name}"`, "warning");
        }
      } catch (err) {
        st.pushToast(`Failed importing Wonderdraft zip: ${String(err)}`, "warning");
      }
      return;
    }

    if (kind === "unsupported") {
      st.pushToast(buildUnsupportedFileToast(file.name), "warning");
      return;
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    if (kind === "wonderdraft" || kind === "dungeondraft") {
      st.openExternalMapImport(file.name, bytes);
      return;
    }
    const text = new TextDecoder("utf-8").decode(bytes);
    const ok = st.loadDocumentJson(text);
    if (ok) {
      st.pushToast(
        `Opened ${file.name} · Press Ctrl+S to bind disk Auto-Save`,
        "success",
      );
    } else {
      st.openExternalMapImport(file.name, bytes);
    }
  };

  return (
    <div
      ref={wrapRef}
      className="dc-viewport-wrap"
      onDragOver={handleMapFileDragOver}
      onDragLeave={handleMapFileDragLeave}
      onDrop={(e) => void handleMapFileDrop(e)}
    >
      {mapDropActive && (
        <div
          style={{
            position: "absolute",
            inset: 12,
            zIndex: 60,
            borderRadius: 12,
            border: "2px dashed var(--accent-gold)",
            background: "rgba(14, 17, 24, 0.84)",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            pointerEvents: "none",
            gap: 6,
          }}
        >
          <strong style={{ color: "var(--accent-gold)", fontSize: 16 }}>
            Drop Map, Reference Image, or Asset Pack
          </strong>
          <span style={{ color: "var(--text-secondary)", fontSize: 12 }}>
            Opens .dcmap / .wonderdraft_map / .dungeondraft_map · Loads .png / .jpg / .webp as Reference Trace · Mounts .zip Asset Packs
          </span>
        </div>
      )}
      {/* Floating Canvas HUD Bar */}
      <div className="dc-canvas-hud-top">
        <div className="dc-hud-cluster">
          <button
            type="button"
            className={`dc-btn dc-btn-ghost ${dmViewMode ? "active" : ""}`}
            style={{ height: 26, padding: "0 8px", fontSize: 11 }}
            onClick={() => useDocumentStore.getState().setDmViewMode(!dmViewMode)}
            title="Toggle DM View (Spoiler Notes) vs Clean Player TV View"
          >
            {dmViewMode ? <Eye size={13} /> : <EyeOff size={13} />}
            <span>{dmViewMode ? "DM View" : "Player View"}</span>
          </button>

          {dmViewMode && (
            <button
              type="button"
              className="dc-btn dc-btn-ghost"
              style={{ height: 26, padding: "0 7px", fontSize: 10.5, fontFamily: "var(--font-mono)" }}
              onClick={() => {
                const next =
                  dmPinDisplayStyle === "pill"
                    ? "numbered"
                    : dmPinDisplayStyle === "numbered"
                      ? "icon"
                      : "pill";
                useDocumentStore.getState().setDmPinDisplayStyle(next);
              }}
              title="Cycle DM Note Pin Display Style: Title Pills -> Compact #Numbers -> Minimal Dots"
            >
              <span>
                {dmPinDisplayStyle === "pill"
                  ? "Pins: Pills"
                  : dmPinDisplayStyle === "numbered"
                    ? "Pins: #Keys"
                    : "Pins: Dots"}
              </span>
            </button>
          )}

          {dmViewMode && (
            <button
              type="button"
              className={`dc-btn dc-btn-ghost ${referencePanelOpen || doc.referenceOverlay?.visible ? "active" : ""}`}
              style={{
                height: 26,
                padding: "0 8px",
                fontSize: 11,
                borderColor: doc.referenceOverlay?.visible ? "rgba(56, 189, 248, 0.55)" : undefined,
                color: doc.referenceOverlay?.visible ? "#7DD3FC" : undefined,
              }}
              onClick={() => useDocumentStore.getState().toggleReferencePanel()}
              title="Reference & Trace Image Overlay Studio (Overlay · Split Wipe · Diff Glow · 2-Point Align · Key: \)"
            >
              <ImageIcon size={13} />
              <span>
                {!doc.referenceOverlay
                  ? "Trace"
                  : !doc.referenceOverlay.visible
                    ? "Trace Off"
                    : doc.referenceOverlay.displayMode === "curtain"
                      ? "Wipe"
                      : doc.referenceOverlay.displayMode === "difference"
                        ? "Diff"
                        : `Trace ${Math.round(doc.referenceOverlay.opacity * 100)}%`}
              </span>
            </button>
          )}

          {doc.mode !== "world" && (
            <>
              <button
                type="button"
                className={`dc-btn dc-btn-ghost ${showVttOverlay ? "active" : ""}`}
                style={{ height: 26, padding: "0 8px", fontSize: 11 }}
                onClick={() => useDocumentStore.getState().setShowVttOverlay(!showVttOverlay)}
                title="Preview Universal VTT Wall Occluders & Light Radii"
              >
                <Shield size={13} />
                <span>VTT</span>
              </button>
              <button
                type="button"
                className={`dc-btn dc-btn-ghost ${doc.lighting.enabled ? "active" : ""}`}
                style={{ height: 26, padding: "0 8px", fontSize: 11 }}
                onClick={() =>
                  useDocumentStore
                    .getState()
                    .setLightingSettings({ enabled: !doc.lighting.enabled })
                }
                onContextMenu={(e) => {
                  e.preventDefault();
                  const st = useDocumentStore.getState();
                  onOpenContextMenu(e.clientX, e.clientY, "Quick Lighting & Presets", [
                    {
                      type: "item",
                      id: "hud-light-toggle",
                      label: "Dynamic 2D Raycast Lighting",
                      checked: doc.lighting.enabled,
                      onSelect: () => st.setLightingSettings({ enabled: !doc.lighting.enabled }),
                    },
                    { type: "separator" },
                    ...(doc.lighting.presets ?? []).map((p) => ({
                      type: "item" as const,
                      id: `hud-preset-${p.id}`,
                      label: `${p.name} (${Math.round(p.ambientIntensity * 100)}%)`,
                      checked: doc.lighting.activePresetId === p.id,
                      onSelect: () => {
                        st.applyLightingPreset(p.id);
                        if (!doc.lighting.enabled) st.setLightingSettings({ enabled: true });
                      },
                    })),
                    { type: "separator" },
                    {
                      type: "item",
                      id: "hud-open-light-tool",
                      label: "Open Lighting & Atmosphere Studio",
                      shortcut: "L",
                      onSelect: () => st.setActiveTool("light"),
                    },
                  ]);
                }}
                title={
                  doc.lighting.enabled
                    ? `Dynamic Lighting: ON (${Math.round(doc.lighting.ambientIntensity * 100)}% ambient) · Click for flat unlit editing view · Right-click for Day/Twilight/Night presets`
                    : "Dynamic Lighting: OFF (Flat full-bright editing view) · Click to enable 2D raycast shadows & ambient lighting · Right-click for presets"
                }
              >
                <Sun size={13} />
                <span>{doc.lighting.enabled ? "Light: ON" : "Light: OFF"}</span>
              </button>
            </>
          )}
          <button
            type="button"
            className={`dc-btn dc-btn-ghost ${
              doc.mode === "world"
                ? doc.world?.overlays.grid.style !== "none"
                  ? "active"
                  : ""
                : doc.canvas.grid.visible
                  ? "active"
                  : ""
            }`}
            style={{ height: 26, padding: "0 7px", fontSize: 11 }}
            onClick={() => {
              const st = useDocumentStore.getState();
              if (doc.mode === "world" && doc.world) {
                const isOn = doc.world.overlays.grid.style !== "none";
                st.updateWorldOverlays({ grid: { style: isOn ? "none" : "hex_flat" } }, true);
              } else {
                st.setGridSettings({ visible: !doc.canvas.grid.visible });
              }
            }}
            onContextMenu={(e) => {
              e.preventDefault();
              const st = useDocumentStore.getState();
              onOpenContextMenu(e.clientX, e.clientY, "Tactical Grid Style", [
                {
                  type: "item",
                  id: "hud-grid-vis",
                  label: "Show Tactical Grid",
                  checked: doc.canvas.grid.visible,
                  onSelect: () => st.setGridSettings({ visible: !doc.canvas.grid.visible }),
                },
                { type: "separator" },
                {
                  type: "item",
                  id: "hud-grid-sq",
                  label: 'Square (1" / 5ft)',
                  checked: doc.canvas.grid.type === "square",
                  onSelect: () => st.setGridSettings({ type: "square", visible: true }),
                },
                {
                  type: "item",
                  id: "hud-grid-hf",
                  label: "Hex (Flat Top)",
                  checked: doc.canvas.grid.type === "hex_flat",
                  onSelect: () => st.setGridSettings({ type: "hex_flat", visible: true }),
                },
                {
                  type: "item",
                  id: "hud-grid-hp",
                  label: "Hex (Pointy Top)",
                  checked: doc.canvas.grid.type === "hex_pointy",
                  onSelect: () => st.setGridSettings({ type: "hex_pointy", visible: true }),
                },
                {
                  type: "item",
                  id: "hud-grid-none",
                  label: "Gridless",
                  checked: doc.canvas.grid.type === "none",
                  onSelect: () => st.setGridSettings({ type: "none" }),
                },
              ]);
            }}
            title="Click to toggle Tactical Grid · Right-click to switch Square / Hex / Gridless"
          >
            <Grid3x3 size={13} />
            <span>Grid</span>
          </button>
          <button
            type="button"
            className={`dc-btn dc-btn-ghost ${snapMode !== "free" ? "active" : ""}`}
            style={{ height: 26, padding: "0 8px", fontSize: 11 }}
            onClick={() => useDocumentStore.getState().toggleSnapEnabled()}
            onContextMenu={(e) => {
              e.preventDefault();
              const st = useDocumentStore.getState();
              onOpenContextMenu(e.clientX, e.clientY, "Grid Snapping Mode", [
                {
                  type: "item",
                  id: "snap-half",
                  label: "Half-Square Snap (0.5 sq)",
                  checked: snapMode === "half",
                  onSelect: () => st.setSnapMode("half"),
                },
                {
                  type: "item",
                  id: "snap-grid",
                  label: "Full-Square Snap (1.0 sq)",
                  checked: snapMode === "grid",
                  onSelect: () => st.setSnapMode("grid"),
                },
                {
                  type: "item",
                  id: "snap-free",
                  label: "Snapping OFF (Free Placement)",
                  checked: snapMode === "free",
                  onSelect: () => st.setSnapMode("free"),
                },
              ]);
            }}
            title="Click to toggle Grid Snapping ON / OFF · Right-click for Half / Grid / Free · Hold Alt anytime for temporary free placement"
          >
            <Magnet size={12} />
            <span>
              {snapMode === "free"
                ? "Snap: OFF"
                : snapMode === "half"
                  ? "Snap: ½"
                  : "Snap: 1"}
            </span>
          </button>
          {(() => {
            const activeFlt = doc.mode === "world" ? worldSelectFilter : battlemapSelectFilter;
            if (activeFlt === "all") return null;
            const labels: Record<string, string> = {
              object: doc.mode === "world" ? "Symbols" : "Props",
              wall: "Walls",
              portal: "Doors",
              path: "Paths",
              water: "Water",
              roof: "Roofs",
              light: "Lights",
              dm_note: "Notes",
              scatter: "Scatter",
              world_label: "Labels",
              world_pin: "Pins",
              world_river: "Rivers",
              world_trail: "Trails",
              world_region: "Regions",
              world_overlay: "Ornaments",
            };
            const label = labels[activeFlt] ?? activeFlt;
            return (
              <button
                type="button"
                aria-label={`Reset Selection Filter (${label} only)`}
                onClick={() => {
                  const stNow = useDocumentStore.getState();
                  if (doc.mode === "world") {
                    stNow.setBrushParams({ worldSelectFilter: "all" });
                  } else {
                    stNow.setBrushParams({ battlemapSelectFilter: "all" });
                  }
                  stNow.pushToast("Selection Filter reset to All", "info");
                }}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 4,
                  height: 24,
                  padding: "0 8px",
                  borderRadius: 6,
                  border: "1px solid rgba(245, 158, 11, 0.85)",
                  background: "rgba(245, 158, 11, 0.22)",
                  color: "#FDE68A",
                  fontSize: 11,
                  fontWeight: 700,
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                }}
                title={`Selection Filter is active (${label} only) — click to reset to All (or press Esc)`}
              >
                <Filter size={11} />
                <span>Filter: {label}</span>
                <X size={11} />
              </button>
            );
          })()}
        </div>

        {selectionDetails && (
          <div
            className="dc-hud-cluster"
            role="status"
            aria-label="Selected Item"
            style={{
              borderColor: `${selectionDetails.accentHex}88`,
              background: "rgba(15, 19, 28, 0.94)",
              padding: "3px 6px 3px 6px",
              gap: 7,
              maxWidth: 360,
            }}
            title={`${selectionDetails.typeLabel}: ${selectionDetails.name} · ${selectionDetails.subtitle} · Layer: ${selectionDetails.layerName}`}
          >
            {selectionDetails.thumbUrl ? (
              <img
                src={selectionDetails.thumbUrl}
                alt=""
                style={{
                  width: 22,
                  height: 22,
                  objectFit: "contain",
                  borderRadius: 4,
                  background: "#0E1016",
                  border: "1px solid var(--border-strong)",
                  flexShrink: 0,
                }}
              />
            ) : (
              <span
                style={{
                  width: 10,
                  height: 10,
                  borderRadius: "50%",
                  background: selectionDetails.accentHex,
                  boxShadow: `0 0 8px ${selectionDetails.accentHex}`,
                  flexShrink: 0,
                  marginLeft: 3,
                }}
              />
            )}
            <span
              style={{
                fontSize: 9.5,
                fontWeight: 700,
                fontFamily: "var(--font-mono)",
                textTransform: "uppercase",
                letterSpacing: "0.05em",
                color: selectionDetails.accentHex,
                background: `${selectionDetails.accentHex}1F`,
                border: `1px solid ${selectionDetails.accentHex}55`,
                borderRadius: 4,
                padding: "1px 5px",
                flexShrink: 0,
              }}
            >
              {selectionDetails.typeLabel}
            </span>
            <span
              style={{
                fontSize: 11.5,
                fontWeight: 600,
                color: "var(--text-primary)",
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              {selectionDetails.name}
            </span>
            <span
              style={{
                fontSize: 10,
                fontFamily: "var(--font-mono)",
                color: "var(--text-muted)",
                flexShrink: 0,
              }}
            >
              {selectionDetails.floorCode}
            </span>
            <button
              type="button"
              className="dc-mini-icon-btn"
              title="Deselect (Esc)"
              aria-label="Deselect"
              style={{ width: 20, height: 20, flexShrink: 0 }}
              onClick={() => useDocumentStore.getState().setSelection(null)}
            >
              <X size={11} />
            </button>
          </div>
        )}

        {!selectionDetails && groupHudDetails && (
          <div
            className="dc-hud-cluster"
            role="status"
            aria-label="Selected Group"
            style={{
              borderColor: "rgba(229, 169, 60, 0.72)",
              background: "rgba(15, 19, 28, 0.94)",
              padding: "3px 6px 3px 8px",
              gap: 7,
              maxWidth: 360,
            }}
            title={`Group Selection: ${groupHudDetails.count} ${groupHudDetails.noun} (${groupHudDetails.widthSq.toFixed(1)} × ${groupHudDetails.heightSq.toFixed(1)} sq) · Drag gold handles to scale/rotate · Q/E or Shift+Wheel rotate · Alt+Wheel scale`}
          >
            <span
              style={{
                fontSize: 9.5,
                fontWeight: 700,
                fontFamily: "var(--font-mono)",
                textTransform: "uppercase",
                letterSpacing: "0.05em",
                color: "#FDE68A",
                background: "rgba(229, 169, 60, 0.18)",
                border: "1px solid rgba(229, 169, 60, 0.55)",
                borderRadius: 4,
                padding: "1px 5px",
                flexShrink: 0,
              }}
            >
              GROUP
            </span>
            <span
              style={{
                fontSize: 11.5,
                fontWeight: 600,
                color: "var(--text-primary)",
                whiteSpace: "nowrap",
              }}
            >
              {groupHudDetails.count} {groupHudDetails.noun}
            </span>
            <span
              style={{
                fontSize: 10,
                fontFamily: "var(--font-mono)",
                color: "#7DD3FC",
                flexShrink: 0,
              }}
            >
              {groupHudDetails.widthSq.toFixed(1)}×{groupHudDetails.heightSq.toFixed(1)} sq
            </span>
            {groupHudDetails.floorCode && (
              <span
                style={{
                  fontSize: 10,
                  fontFamily: "var(--font-mono)",
                  color: "var(--text-muted)",
                  flexShrink: 0,
                }}
              >
                {groupHudDetails.floorCode}
              </span>
            )}
            <button
              type="button"
              className="dc-mini-icon-btn"
              title="Clear Group Selection (Esc)"
              aria-label="Clear Group Selection"
              style={{ width: 20, height: 20, flexShrink: 0 }}
              onClick={() => {
                const stNow = useDocumentStore.getState();
                stNow.setMultiSelectedObjects([]);
                stNow.setMultiSelectedWorldEntities([]);
              }}
            >
              <X size={11} />
            </button>
          </div>
        )}

        {activeDrawAsset && !selectionDetails && !groupHudDetails && (
          <div
            className="dc-hud-cluster"
            style={{
              borderColor: activeAutoFloorAsset
                ? "rgba(52, 211, 153, 0.45)"
                : "rgba(229, 169, 60, 0.45)",
              padding: "3px 8px 3px 5px",
              gap: 6,
            }}
            title="Switch styles in the right-hand Inspector or Asset Vault"
          >
            <button
              type="button"
              onClick={() => {
                if (activeTool === "wall") {
                  useDocumentStore.getState().setVaultDrawerOpen(true);
                  const v = useVaultStore.getState();
                  v.setActiveCategory("wall");
                  v.setActiveCategoryFacet(null);
                }
              }}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                border: "none",
                background: "transparent",
                padding: 0,
                cursor: activeTool === "wall" ? "pointer" : "default",
              }}
              title={
                activeTool === "wall"
                  ? `Wall: ${activeDrawAsset.displayName} — Click to browse Walls in Asset Vault`
                  : activeDrawAsset.displayName
              }
            >
              <img
                src={activeDrawAsset.thumbUrl}
                alt=""
                style={{
                  width: 22,
                  height: 22,
                  objectFit: "contain",
                  borderRadius: 4,
                  background: "#0E1016",
                  border: "1px solid var(--border-strong)",
                }}
              />
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 600,
                  color: "var(--accent-gold)",
                  whiteSpace: "nowrap",
                  maxWidth: activeAutoFloorAsset ? 132 : 170,
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                }}
              >
                {activeDrawAsset.displayName}
              </span>
            </button>

            {activeAutoFloorAsset && (
              <>
                <span
                  aria-hidden="true"
                  style={{
                    width: 1,
                    height: 16,
                    background: "rgba(255, 255, 255, 0.14)",
                    flexShrink: 0,
                  }}
                />
                <button
                  type="button"
                  onClick={() => {
                    useDocumentStore.getState().setVaultDrawerOpen(true);
                    const v = useVaultStore.getState();
                    v.setActiveCategory("terrain");
                    v.setActiveCategoryFacet(null);
                  }}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 5,
                    border: "none",
                    background: "transparent",
                    padding: 0,
                    cursor: "pointer",
                  }}
                  title={`Auto-Floor: ${activeAutoFloorAsset.displayName} — Click to pick Auto-Floor in Asset Vault`}
                >
                  <img
                    src={activeAutoFloorAsset.thumbUrl}
                    alt=""
                    style={{
                      width: 20,
                      height: 20,
                      objectFit: "cover",
                      borderRadius: 4,
                      background: "#0E1016",
                      border: "1px solid rgba(52, 211, 153, 0.55)",
                    }}
                  />
                  <span
                    style={{
                      fontSize: 10.5,
                      fontWeight: 600,
                      color: "#6EE7B7",
                      whiteSpace: "nowrap",
                      maxWidth: 132,
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                    }}
                  >
                    {activeAutoFloorAsset.displayName}
                  </span>
                </button>
              </>
            )}
          </div>
        )}

        <div className="dc-hud-cluster" style={{ flexShrink: 0 }}>
          <button
            type="button"
            onClick={() => useDocumentStore.getState().setResizeMapModalOpen(true)}
            onContextMenu={(e) => {
              e.preventDefault();
              const st = useDocumentStore.getState();
              onOpenContextMenu(e.clientX, e.clientY, "Canvas Size & Target Options", [
                {
                  type: "item",
                  id: "hud-resize-modal",
                  label: "Resize Canvas & Map Settings…",
                  shortcut: "Ctrl+Shift+R",
                  onSelect: () => st.setResizeMapModalOpen(true),
                },
                {
                  type: "item",
                  id: "hud-drag-edges",
                  label: st.canvasEdgeResizeMode
                    ? "Exit Drag Canvas Edges Mode"
                    : "Drag Canvas Edges Directly",
                  checked: st.canvasEdgeResizeMode,
                  onSelect: () => st.setCanvasEdgeResizeMode(!st.canvasEdgeResizeMode),
                },
              ]);
            }}
            style={{
              fontFamily: "var(--font-mono)",
              fontSize: 11,
              color:
                hudBadge.kind === "tv"
                  ? "var(--accent-gold)"
                  : hudBadge.kind === "print"
                    ? "#6EE7B7"
                    : hudBadge.kind === "vtt"
                      ? "#93C5FD"
                      : "var(--text-primary)",
              padding: "2px 7px",
              borderRadius: 5,
              border: "1px solid transparent",
              background: canvasEdgeResizeMode ? "rgba(229, 169, 60, 0.2)" : "transparent",
              whiteSpace: "nowrap",
              cursor: "pointer",
            }}
            title={hudBadge.tooltip}
            aria-label="Resize Canvas or Change Map Target Profile"
          >
            {hudBadge.text}
          </button>
          <ZoomControlsHud
            isWorld={doc.mode === "world"}
            onAdjustZoom={adjustZoom}
            onSetZoomPercent={setZoomPercentCentered}
            onFitToScreen={fitToScreen}
          />
        </div>
      </div>

      <canvas
        ref={canvasRef}
        className="dc-viewport-canvas"
        style={{
          cursor:
            eyedropperTarget || referenceAlignState
              ? "crosshair"
              : spaceDown
                ? "grab"
                : dragRef.current.mode === "ref_curtain"
                  ? activeReferenceOverlay?.curtainAxis === "horizontal"
                    ? "ns-resize"
                    : "ew-resize"
                  : dragRef.current.mode === "ref_move" ||
                      dragRef.current.mode === "move" ||
                      dragRef.current.mode === "multi_move" ||
                      dragRef.current.mode === "multi_rotate" ||
                      dragRef.current.mode === "obj_rotate" ||
                      dragRef.current.mode === "wall_rotate" ||
                      dragRef.current.mode === "light_aim" ||
                      dragRef.current.mode === "light_cone"
                    ? "grabbing"
                    : dragRef.current.mode === "multi_scale"
                      ? "nwse-resize"
                      : dragRef.current.mode === "light_radius"
                        ? "ew-resize"
                        : hoverCursor
                          ? hoverCursor
                          : activeTool === "select"
                            ? "default"
                            : "crosshair",
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        onLostPointerCapture={() => {
          if (dragRef.current.mode === "world_land" && dragRef.current.liveWorldSculpt) {
            commitActiveLiveWorldSculpt();
          }
          if (dragRef.current.mode !== "none") {
            resetTransientDrag();
          }
        }}
        onPointerLeave={() => {
          if (hoveredDmNote) setHoveredDmNote(null);
          if (hoveredWorldLabel) setHoveredWorldLabel(null);
          if (hoveredLabelHandle) setHoveredLabelHandle(null);
          hoveredWallRotateRef.current = false;
          hoveredWorldOverlayRef.current = null;
          hoveredWorldOverlayScaleRef.current = false;
          hoverGridRef.current = null;
          pendingHoverGridRef.current = undefined;
          if (hoverGrid) setHoverGrid(null);
          bumpRender();
        }}
        onDoubleClick={handleDoubleClick}
        onContextMenu={handleContextMenu}
        onDragOver={(e) => e.preventDefault()}
        onDrop={handleDrop}
      />

      {/* Vertical Architectural "Elevator Shaft" Level Rail (Battlemap Mode only) */}
      <ElevationRail onOpenContextMenu={onOpenContextMenu} />

      {/* Direct On-Canvas Edge Resize Mode Action Bar */}
      {canvasEdgeResizeMode && (
        <div
          role="toolbar"
          aria-label="Canvas Edge Resize Controls"
          style={{
            position: "absolute",
            top: 52,
            left: "50%",
            transform: "translateX(-50%)",
            zIndex: 24,
            display: "inline-flex",
            alignItems: "center",
            gap: 8,
            padding: "5px 10px",
            borderRadius: 9,
            background: "rgba(15, 18, 26, 0.96)",
            border: "1px solid rgba(229, 169, 60, 0.85)",
            backdropFilter: "blur(10px)",
            boxShadow: "0 10px 26px rgba(0, 0, 0, 0.55)",
          }}
        >
          <Maximize2 size={13} style={{ color: "var(--accent-gold)" }} />
          <span style={{ fontSize: 11.5, fontWeight: 700, color: "#FDE68A", whiteSpace: "nowrap" }}>
            Canvas Edge Resize ({doc.canvas.widthCells}×{doc.canvas.heightCells})
          </span>
          <span style={{ fontSize: 11, color: "var(--text-secondary)", whiteSpace: "nowrap" }}>
            Drag any gold N / S / E / W edge handle · Ctrl+Z undoes
          </span>
          <button
            type="button"
            className="dc-btn"
            style={{ height: 24, fontSize: 11, padding: "0 8px" }}
            onClick={() => {
              const st = useDocumentStore.getState();
              st.setCanvasEdgeResizeMode(false);
              st.setResizeMapModalOpen(true);
            }}
          >
            Resize Modal…
          </button>
          <button
            type="button"
            className="dc-btn dc-btn-gold"
            style={{ height: 24, fontSize: 11, padding: "0 9px" }}
            onClick={() => useDocumentStore.getState().setCanvasEdgeResizeMode(false)}
          >
            Done (Esc)
          </button>
        </div>
      )}

      {/* Contextual Floating World Landmass Sculpt Quick Bar */}
      {doc.mode === "world" && activeTool === "world_land" && (
        <div
          role="toolbar"
          aria-label="Landmass Sculpt Brush Modes"
          style={{
            position: "absolute",
            top: 52,
            left: 14,
            zIndex: 18,
            display: "inline-flex",
            alignItems: "center",
            gap: 3,
            padding: 4,
            borderRadius: 9,
            background: "rgba(15, 18, 26, 0.92)",
            border: "1px solid var(--border-strong)",
            backdropFilter: "blur(10px)",
            boxShadow: "0 10px 24px rgba(0, 0, 0, 0.45)",
          }}
        >
          {(
            [
              { id: "raise" as WorldLandBrushMode, label: "Raise Land", key: "1", accent: "#F59E0B" },
              { id: "lower" as WorldLandBrushMode, label: "Lower Ocean", key: "2", accent: "#38BDF8" },
              { id: "smooth" as WorldLandBrushMode, label: "Smooth", key: "3", accent: "#34D399" },
              { id: "lake_carve" as WorldLandBrushMode, label: "Carve Lake", key: "4", accent: "#22D3EE" },
              { id: "lake_erase" as WorldLandBrushMode, label: "Fill Lake", key: "5", accent: "#FBBF24" },
            ]
          ).map((m) => {
            const effMode =
              altDown && worldLandMode === "raise"
                ? "lower"
                : altDown && worldLandMode === "lower"
                  ? "raise"
                  : worldLandMode;
            const isAct = effMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                aria-pressed={isAct}
                onClick={() => useDocumentStore.getState().setBrushParams({ worldLandMode: m.id })}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 4,
                  height: 24,
                  padding: "0 8px",
                  borderRadius: 6,
                  border: `1px solid ${isAct ? `${m.accent}CC` : "transparent"}`,
                  background: isAct ? `${m.accent}29` : "transparent",
                  color: isAct ? "#F8FAFC" : "var(--text-secondary)",
                  fontSize: 11,
                  fontWeight: isAct ? 700 : 500,
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                }}
              >
                <span>{m.label}</span>
                <span style={{ fontFamily: "var(--font-mono)", fontSize: 9, opacity: 0.65 }}>
                  {m.key}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Contextual Floating World Biome Quick Bar */}
      {doc.mode === "world" && activeTool === "world_biome" && (
        <div
          role="toolbar"
          aria-label={worldBiomeTarget === "atmosphere" ? "Atmosphere Brush Quick Bar" : "Biome Brush Quick Bar"}
          style={{
            position: "absolute",
            top: 52,
            left: 14,
            zIndex: 18,
            display: "inline-flex",
            alignItems: "center",
            gap: 3,
            padding: 4,
            borderRadius: 9,
            background: "rgba(15, 18, 26, 0.92)",
            border: `1px solid ${worldBiomeTarget === "atmosphere" ? "rgba(125,211,252,0.45)" : "var(--border-strong)"}`,
            backdropFilter: "blur(10px)",
            boxShadow: "0 10px 24px rgba(0, 0, 0, 0.45)",
          }}
        >
          {worldBiomeTarget === "atmosphere" ? (
            <button
              type="button"
              aria-pressed={doc.world?.atmosphereVisible !== false}
              title="Toggle overhead Atmosphere Fog visibility on / off"
              onClick={() =>
                useDocumentStore
                  .getState()
                  .updateWorldMeta({ atmosphereVisible: doc.world?.atmosphereVisible === false }, true)
              }
              style={{
                height: 24,
                padding: "0 8px",
                borderRadius: 6,
                border: `1px solid ${doc.world?.atmosphereVisible !== false ? "#7DD3FCCC" : "rgba(148,163,184,0.45)"}`,
                background: doc.world?.atmosphereVisible !== false ? "rgba(125,211,252,0.18)" : "rgba(100,116,139,0.2)",
                color: doc.world?.atmosphereVisible !== false ? "#E0F2FE" : "var(--text-muted)",
                fontSize: 10.5,
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              {doc.world?.atmosphereVisible !== false ? "Fog: ON" : "Fog: OFF"}
            </button>
          ) : (
            (
              [
                { id: "land" as const, label: "Land", accent: "#34D399" },
                { id: "ocean" as const, label: "Ocean", accent: "#38BDF8" },
                { id: "both" as const, label: "Both", accent: "#E5A93C" },
              ]
            ).map((t) => {
              const act = worldBiomeTarget === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  aria-pressed={act}
                  onClick={() => useDocumentStore.getState().selectWorldBiomeTarget(t.id)}
                  style={{
                    height: 24,
                    padding: "0 8px",
                    borderRadius: 6,
                    border: `1px solid ${act ? `${t.accent}CC` : "transparent"}`,
                    background: act ? `${t.accent}29` : "transparent",
                    color: act ? "#F8FAFC" : "var(--text-secondary)",
                    fontSize: 11,
                    fontWeight: act ? 700 : 500,
                    cursor: "pointer",
                  }}
                >
                  {t.label}
                </button>
              );
            })
          )}
          <div style={{ width: 1, height: 16, background: "var(--border-subtle)", margin: "0 2px" }} />
          <button
            type="button"
            aria-pressed={!worldBiomeEraseMode && !worldBiomeEyedropper && !worldBiomeBlendSmudge}
            onClick={() =>
              useDocumentStore.getState().setBrushParams({
                worldBiomeEraseMode: false,
                worldBiomeEyedropper: false,
                worldBiomeBlendSmudge: false,
              })
            }
            style={{
              height: 24,
              padding: "0 8px",
              borderRadius: 6,
              border: `1px solid ${!worldBiomeEraseMode && !worldBiomeEyedropper && !worldBiomeBlendSmudge ? "#E5A93CCC" : "transparent"}`,
              background: !worldBiomeEraseMode && !worldBiomeEyedropper && !worldBiomeBlendSmudge ? "rgba(229,169,60,0.2)" : "transparent",
              color: !worldBiomeEraseMode && !worldBiomeEyedropper && !worldBiomeBlendSmudge ? "#FDE68A" : "var(--text-secondary)",
              fontSize: 11,
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Paint
          </button>
          <button
            type="button"
            aria-pressed={worldBiomeBlendSmudge && !worldBiomeEraseMode && !worldBiomeEyedropper}
            title="Soften / Smudge Blend mode — drag across biome borders to feather harsh seams cleanly"
            onClick={() =>
              useDocumentStore.getState().setBrushParams({
                worldBiomeBlendSmudge: !worldBiomeBlendSmudge,
                worldBiomeEraseMode: false,
                worldBiomeEyedropper: false,
              })
            }
            style={{
              height: 24,
              padding: "0 8px",
              borderRadius: 6,
              border: `1px solid ${worldBiomeBlendSmudge && !worldBiomeEraseMode && !worldBiomeEyedropper ? "#34D399CC" : "transparent"}`,
              background: worldBiomeBlendSmudge && !worldBiomeEraseMode && !worldBiomeEyedropper ? "rgba(52,211,153,0.22)" : "transparent",
              color: worldBiomeBlendSmudge && !worldBiomeEraseMode && !worldBiomeEyedropper ? "#A7F3D0" : "var(--text-secondary)",
              fontSize: 11,
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Blend
          </button>
          <button
            type="button"
            aria-pressed={worldBiomeEraseMode}
            onClick={() =>
              useDocumentStore.getState().setBrushParams({
                worldBiomeEraseMode: true,
                worldBiomeEyedropper: false,
                worldBiomeBlendSmudge: false,
              })
            }
            style={{
              height: 24,
              padding: "0 8px",
              borderRadius: 6,
              border: `1px solid ${worldBiomeEraseMode ? "#F43F5ECC" : "transparent"}`,
              background: worldBiomeEraseMode ? "rgba(244,63,94,0.22)" : "transparent",
              color: worldBiomeEraseMode ? "#FDA4AF" : "var(--text-secondary)",
              fontSize: 11,
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Eraser
          </button>
          <button
            type="button"
            aria-pressed={worldBiomeEyedropper}
            onClick={() =>
              useDocumentStore.getState().setBrushParams({
                worldBiomeEyedropper: !worldBiomeEyedropper,
                worldBiomeEraseMode: false,
                worldBiomeBlendSmudge: false,
              })
            }
            style={{
              height: 24,
              padding: "0 8px",
              borderRadius: 6,
              border: `1px solid ${worldBiomeEyedropper ? "#38BDF8CC" : "transparent"}`,
              background: worldBiomeEyedropper ? "rgba(56,189,248,0.22)" : "transparent",
              color: worldBiomeEyedropper ? "#BAE6FD" : "var(--text-secondary)",
              fontSize: 11,
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Sample
          </button>
          <div style={{ width: 1, height: 16, background: "var(--border-subtle)", margin: "0 2px" }} />
          {(worldBiomeTarget === "atmosphere"
            ? [
                { id: "solid" as const, label: "Soft Veil" },
                { id: "watercolor_cloud" as const, label: "Cloud" },
                { id: "vellum_mottle" as const, label: "Mottle" },
              ]
            : [
                { id: "solid" as const, label: "Wash" },
                { id: "watercolor_cloud" as const, label: "Cloud" },
                { id: "vellum_mottle" as const, label: "Mottle" },
                { id: "dry_brush" as const, label: "Dry" },
                { id: "stipple" as const, label: "Stipple" },
                { id: "cracked_earth" as const, label: "Cracked" },
              ]
          ).map((pt) => {
            const act = worldBiomePattern === pt.id;
            return (
              <button
                key={pt.id}
                type="button"
                aria-pressed={act}
                onClick={() =>
                  useDocumentStore.getState().setBrushParams({
                    worldBiomePattern: pt.id,
                    worldBiomeBlendSmudge: false,
                  })
                }
                style={{
                  height: 24,
                  padding: "0 7px",
                  borderRadius: 6,
                  border: `1px solid ${act ? "rgba(167,139,250,0.8)" : "transparent"}`,
                  background: act ? "rgba(167,139,250,0.22)" : "transparent",
                  color: act ? "#DDD6FE" : "var(--text-secondary)",
                  fontSize: 10.5,
                  fontWeight: act ? 700 : 500,
                  cursor: "pointer",
                }}
              >
                {pt.label}
              </button>
            );
          })}
          <div style={{ width: 1, height: 16, background: "var(--border-subtle)", margin: "0 2px" }} />
          {(
            [
              { id: "watercolor" as const, label: "Pigment" },
              { id: "color_tint" as const, label: "Tint" },
              { id: "multiply" as const, label: "Mult" },
              { id: "soft_light" as const, label: "Glaze" },
              { id: "darken" as const, label: "Dark" },
              { id: "lighten" as const, label: "Lift" },
              { id: "opaque" as const, label: "Opaque" },
            ]
          ).map((bm) => {
            const act = worldBiomeBlendMode === bm.id;
            return (
              <button
                key={bm.id}
                type="button"
                aria-pressed={act}
                onClick={() =>
                  useDocumentStore.getState().setBrushParams({
                    worldBiomeBlendMode: bm.id,
                    worldBiomeBlendSmudge: false,
                  })
                }
                style={{
                  height: 24,
                  padding: "0 6px",
                  borderRadius: 6,
                  border: `1px solid ${act ? "rgba(52,211,153,0.8)" : "transparent"}`,
                  background: act ? "rgba(52,211,153,0.2)" : "transparent",
                  color: act ? "#A7F3D0" : "var(--text-secondary)",
                  fontSize: 10,
                  fontWeight: act ? 700 : 500,
                  cursor: "pointer",
                }}
              >
                {bm.label}
              </button>
            );
          })}
        </div>
      )}

      {/* Contextual Floating World River Quick Bar */}
      {doc.mode === "world" && activeTool === "world_river" && (
        <div
          role="toolbar"
          aria-label="River Style Quick Bar"
          style={{
            position: "absolute",
            top: 52,
            left: 14,
            zIndex: 18,
            display: "inline-flex",
            alignItems: "center",
            gap: 3,
            padding: 4,
            borderRadius: 9,
            background: "rgba(15, 18, 26, 0.92)",
            border: "1px solid var(--border-strong)",
            backdropFilter: "blur(10px)",
            boxShadow: "0 10px 24px rgba(0, 0, 0, 0.45)",
          }}
        >
          {(
            [
              { id: "brook", label: "Brook", start: 0.02, end: 0.08, meander: 0.35, fadeRatio: 0.18 },
              { id: "river", label: "River", start: 0.03, end: 0.18, meander: 0.45, fadeRatio: 0.22 },
              { id: "great", label: "Great", start: 0.05, end: 0.36, meander: 0.55, fadeRatio: 0.26 },
              { id: "delta", label: "Delta", start: 0.06, end: 0.68, meander: 0.65, fadeRatio: 0.34 },
            ]
          ).map((rp) => {
            const act =
              Math.abs(worldRiverStartWidth - rp.start) < 0.006 &&
              Math.abs(worldRiverEndWidth - rp.end) < 0.025;
            return (
              <button
                key={rp.id}
                type="button"
                aria-pressed={act}
                onClick={() =>
                  useDocumentStore.getState().setBrushParams({
                    worldRiverStartWidth: rp.start,
                    worldRiverEndWidth: rp.end,
                    worldRiverMeander: rp.meander,
                    worldRiverMouthFadeRatio: rp.fadeRatio,
                    worldRiverFadeSource: true,
                    worldRiverFadeMouth: true,
                  })
                }
                style={{
                  height: 24,
                  padding: "0 8px",
                  borderRadius: 6,
                  border: `1px solid ${act ? "#38BDF8CC" : "transparent"}`,
                  background: act ? "rgba(56,189,248,0.22)" : "transparent",
                  color: act ? "#E0F2FE" : "var(--text-secondary)",
                  fontSize: 11,
                  fontWeight: act ? 700 : 500,
                  cursor: "pointer",
                }}
              >
                {rp.label}
              </button>
            );
          })}
          <div style={{ width: 1, height: 16, background: "var(--border-subtle)", margin: "0 2px" }} />
          <button
            type="button"
            aria-pressed={worldRiverCurved}
            onClick={() =>
              useDocumentStore.getState().setBrushParams({ worldRiverCurved: !worldRiverCurved })
            }
            style={{
              height: 24,
              padding: "0 8px",
              borderRadius: 6,
              border: `1px solid ${worldRiverCurved ? "#38BDF8CC" : "transparent"}`,
              background: worldRiverCurved ? "rgba(56,189,248,0.18)" : "transparent",
              color: worldRiverCurved ? "#BAE6FD" : "var(--text-secondary)",
              fontSize: 10.5,
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Spline: {worldRiverCurved ? "ON" : "OFF"}
          </button>
          <button
            type="button"
            aria-pressed={worldRiverClipToLand}
            onClick={() =>
              useDocumentStore.getState().setBrushParams({ worldRiverClipToLand: !worldRiverClipToLand })
            }
            style={{
              height: 24,
              padding: "0 8px",
              borderRadius: 6,
              border: `1px solid ${worldRiverClipToLand ? "#34D399CC" : "transparent"}`,
              background: worldRiverClipToLand ? "rgba(52,211,153,0.18)" : "transparent",
              color: worldRiverClipToLand ? "#A7F3D0" : "var(--text-secondary)",
              fontSize: 10.5,
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Clip Coast: {worldRiverClipToLand ? "ON" : "OFF"}
          </button>
        </div>
      )}

      {/* Contextual Floating World Trail Quick Bar */}
      {doc.mode === "world" && activeTool === "world_trail" && (
        <div
          role="toolbar"
          aria-label="Trail Style Quick Bar"
          style={{
            position: "absolute",
            top: 52,
            left: 14,
            zIndex: 18,
            display: "inline-flex",
            alignItems: "center",
            gap: 3,
            padding: 4,
            borderRadius: 9,
            background: "rgba(15, 18, 26, 0.92)",
            border: "1px solid var(--border-strong)",
            backdropFilter: "blur(10px)",
            boxShadow: "0 10px 24px rgba(0, 0, 0, 0.45)",
          }}
        >
          {(
            [
              { id: "dotted" as const, label: "Dotted" },
              { id: "dashed" as const, label: "Dashed" },
              { id: "solid" as const, label: "Solid" },
              { id: "double_road" as const, label: "Imperial Road" },
              { id: "sea_lane" as const, label: "Sea Lane" },
            ]
          ).map((ts) => {
            const act = worldTrailStyle === ts.id;
            return (
              <button
                key={ts.id}
                type="button"
                aria-pressed={act}
                onClick={() => useDocumentStore.getState().setBrushParams({ worldTrailStyle: ts.id })}
                style={{
                  height: 24,
                  padding: "0 8px",
                  borderRadius: 6,
                  border: `1px solid ${act ? "rgba(229,169,60,0.8)" : "transparent"}`,
                  background: act ? "rgba(229,169,60,0.2)" : "transparent",
                  color: act ? "#FDE68A" : "var(--text-secondary)",
                  fontSize: 11,
                  fontWeight: act ? 700 : 500,
                  cursor: "pointer",
                }}
              >
                {ts.label}
              </button>
            );
          })}
          <div style={{ width: 1, height: 16, background: "var(--border-subtle)", margin: "0 2px" }} />
          <button
            type="button"
            aria-pressed={worldTrailCurved}
            onClick={() => useDocumentStore.getState().setBrushParams({ worldTrailCurved: !worldTrailCurved })}
            style={{
              height: 24,
              padding: "0 8px",
              borderRadius: 6,
              border: `1px solid ${worldTrailCurved ? "rgba(56,189,248,0.8)" : "transparent"}`,
              background: worldTrailCurved ? "rgba(56,189,248,0.2)" : "transparent",
              color: worldTrailCurved ? "#BAE6FD" : "var(--text-secondary)",
              fontSize: 11,
              fontWeight: worldTrailCurved ? 700 : 500,
              cursor: "pointer",
            }}
          >
            Curved
          </button>
        </div>
      )}

      {/* Contextual Floating World Label Quick Bar */}
      {doc.mode === "world" && activeTool === "world_label" && (() => {
        const selLbl =
          selection?.kind === "world_label" && doc.world
            ? doc.world.labels.find((l) => l.id === selection.id) ?? null
            : null;
        const effCategory = selLbl ? selLbl.category : worldLabelCategory;
        const effFontSize = selLbl ? selLbl.fontSizePx : worldLabelFontSize;
        const effBoxStyle = selLbl ? selLbl.boxStyle : worldLabelBoxStyle;
        const effBold = selLbl ? selLbl.bold : worldLabelBold;
        const effItalic = selLbl ? selLbl.italic : worldLabelItalic;
        const effUpper = selLbl ? selLbl.uppercase : worldLabelUppercase;
        const applyLabelQuickPatch = (patch: Partial<WorldLabel>, brushPatch: Record<string, unknown>) => {
          const stNow = useDocumentStore.getState();
          if (selLbl) {
            stNow.updateWorldLabel(selLbl.id, patch, true);
          } else {
            stNow.setBrushParams(brushPatch as Parameters<typeof stNow.setBrushParams>[0]);
          }
        };
        return (
        <div
          role="toolbar"
          aria-label="World Label Quick Bar"
          style={{
            position: "absolute",
            top: 52,
            left: 14,
            zIndex: 18,
            display: "inline-flex",
            alignItems: "center",
            gap: 3,
            padding: 4,
            borderRadius: 9,
            background: "rgba(15, 18, 26, 0.92)",
            border: "1px solid var(--border-strong)",
            backdropFilter: "blur(10px)",
            boxShadow: "0 10px 24px rgba(0, 0, 0, 0.45)",
            flexWrap: "wrap",
            maxWidth: "calc(100% - 28px)",
          }}
        >
          <button
            type="button"
            aria-pressed={worldLabelStampOnly}
            title={
              worldLabelStampOnly
                ? "Stamp Only Mode: every click places a new label. Click to switch back to Smart Mode (click existing labels to select/drag)."
                : "Smart Mode: click existing labels to select/drag, double-click to edit, click empty space (or Alt+Click) to stamp new."
            }
            onClick={() => setWorldLabelStampOnly((v) => !v)}
            style={{
              height: 24,
              padding: "0 8px",
              borderRadius: 6,
              border: `1px solid ${worldLabelStampOnly ? "rgba(244,114,182,0.75)" : "rgba(52,211,153,0.7)"}`,
              background: worldLabelStampOnly ? "rgba(244,114,182,0.18)" : "rgba(52,211,153,0.16)",
              color: worldLabelStampOnly ? "#FBCFE8" : "#A7F3D0",
              fontSize: 10,
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            {worldLabelStampOnly ? "Stamp Only" : "Smart"}
          </button>
          {selLbl && (
            <span
              title={`Style buttons apply live to "${selLbl.text}" — click × to deselect and configure new stamps`}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 4,
                height: 24,
                padding: "0 6px 0 8px",
                borderRadius: 6,
                border: "1px solid rgba(229,169,60,0.68)",
                background: "rgba(229,169,60,0.16)",
                color: "#FDE68A",
                fontSize: 10,
                fontWeight: 700,
                maxWidth: 165,
              }}
            >
              <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                Editing: {selLbl.text.replace(/\s+/g, " ")}
              </span>
              <button
                type="button"
                aria-label="Deselect label"
                onClick={() => useDocumentStore.getState().setSelection(null)}
                style={{
                  border: "none",
                  background: "transparent",
                  color: "#FDE68A",
                  padding: 0,
                  display: "inline-flex",
                  cursor: "pointer",
                }}
              >
                <X size={11} />
              </button>
            </span>
          )}
          <div style={{ width: 1, height: 16, background: "var(--border-subtle)", margin: "0 2px" }} />
          {WORLD_LABEL_STYLE_PRESETS.filter((p) => p.id !== "continent").map((preset) => {
            const act =
              effCategory === preset.category &&
              Math.abs(effFontSize - preset.fontSizePx) < 0.6 &&
              effBoxStyle === preset.boxStyle;
            return (
              <button
                key={preset.id}
                type="button"
                aria-pressed={act}
                onClick={() =>
                  applyLabelQuickPatch(
                    {
                      category: preset.category,
                      fontFamily: preset.fontFamily ?? "",
                      fontSizePx: preset.fontSizePx,
                      bold: preset.bold,
                      italic: preset.italic,
                      uppercase: preset.uppercase,
                      colorHex: preset.colorHex,
                      outlineColorHex: preset.outlineColorHex,
                      outlineWidth: preset.outlineWidth,
                      haloBlur: preset.haloBlur > 0 ? preset.haloBlur : undefined,
                      letterSpacing: preset.letterSpacing,
                      boxStyle: preset.boxStyle,
                      shadowColorHex: preset.shadowColorHex,
                    },
                    {
                      worldLabelCategory: preset.category,
                      worldLabelFontFamily: preset.fontFamily ?? "",
                      worldLabelFontSize: preset.fontSizePx,
                      worldLabelBold: preset.bold,
                      worldLabelItalic: preset.italic,
                      worldLabelUppercase: preset.uppercase,
                      worldLabelColorHex: preset.colorHex,
                      worldLabelOutlineColorHex: preset.outlineColorHex,
                      worldLabelOutlineWidth: preset.outlineWidth,
                      worldLabelHaloBlur: preset.haloBlur,
                      worldLabelLetterSpacing: preset.letterSpacing,
                      worldLabelBoxStyle: preset.boxStyle,
                      worldLabelShadowEnabled: Boolean(preset.shadowColorHex),
                      worldLabelShadowColorHex: preset.shadowColorHex ?? "rgba(0,0,0,0.45)",
                    },
                  )
                }
                style={{
                  height: 24,
                  padding: "0 7px",
                  borderRadius: 6,
                  border: `1px solid ${act ? "rgba(229,169,60,0.8)" : "transparent"}`,
                  background: act ? "rgba(229,169,60,0.2)" : "transparent",
                  color: act ? "#FDE68A" : "var(--text-secondary)",
                  fontSize: 10.5,
                  fontWeight: act ? 700 : 500,
                  cursor: "pointer",
                }}
              >
                {preset.label}
              </button>
            );
          })}
          <div style={{ width: 1, height: 16, background: "var(--border-subtle)", margin: "0 2px" }} />
          <button
            type="button"
            aria-pressed={effBold}
            onClick={() =>
              applyLabelQuickPatch({ bold: !effBold }, { worldLabelBold: !worldLabelBold })
            }
            style={{
              height: 24,
              padding: "0 7px",
              borderRadius: 6,
              border: `1px solid ${effBold ? "rgba(56,189,248,0.8)" : "transparent"}`,
              background: effBold ? "rgba(56,189,248,0.2)" : "transparent",
              color: effBold ? "#BAE6FD" : "var(--text-secondary)",
              fontSize: 11,
              fontWeight: 800,
              cursor: "pointer",
            }}
          >
            B
          </button>
          <button
            type="button"
            aria-pressed={effItalic}
            onClick={() =>
              applyLabelQuickPatch({ italic: !effItalic }, { worldLabelItalic: !worldLabelItalic })
            }
            style={{
              height: 24,
              padding: "0 7px",
              borderRadius: 6,
              border: `1px solid ${effItalic ? "rgba(56,189,248,0.8)" : "transparent"}`,
              background: effItalic ? "rgba(56,189,248,0.2)" : "transparent",
              color: effItalic ? "#BAE6FD" : "var(--text-secondary)",
              fontSize: 11,
              fontStyle: "italic",
              cursor: "pointer",
            }}
          >
            I
          </button>
          <button
            type="button"
            aria-pressed={effUpper}
            onClick={() =>
              applyLabelQuickPatch(
                { uppercase: !effUpper },
                { worldLabelUppercase: !worldLabelUppercase },
              )
            }
            style={{
              height: 24,
              padding: "0 7px",
              borderRadius: 6,
              border: `1px solid ${effUpper ? "rgba(56,189,248,0.8)" : "transparent"}`,
              background: effUpper ? "rgba(56,189,248,0.2)" : "transparent",
              color: effUpper ? "#BAE6FD" : "var(--text-secondary)",
              fontSize: 10,
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            AA
          </button>
          <div style={{ width: 1, height: 16, background: "var(--border-subtle)", margin: "0 2px" }} />
          <button
            type="button"
            aria-pressed={worldNameAutoRoll}
            title="Auto-Roll next fantasy name after every click on the map"
            onClick={() =>
              useDocumentStore.getState().setBrushParams({ worldNameAutoRoll: !worldNameAutoRoll })
            }
            style={{
              height: 24,
              padding: "0 7px",
              borderRadius: 6,
              border: `1px solid ${worldNameAutoRoll ? "rgba(52,211,153,0.8)" : "transparent"}`,
              background: worldNameAutoRoll ? "rgba(52,211,153,0.2)" : "transparent",
              color: worldNameAutoRoll ? "#6EE7B7" : "var(--text-secondary)",
              fontSize: 10,
              fontWeight: 700,
              display: "inline-flex",
              alignItems: "center",
              gap: 4,
              cursor: "pointer",
            }}
          >
            <Dices size={11} />
            Auto-Roll
          </button>
          <span style={{ fontSize: 10, fontFamily: "var(--font-mono)", color: "var(--text-muted)", padding: "0 4px" }}>
            {effFontSize}px
          </span>
        </div>
        );
      })()}

      {/* Double-Click Inline World Label Text Editor */}
      {doc.mode === "world" && doc.world && inlineLabelEdit && (() => {
        const editLbl = doc.world.labels.find((l) => l.id === inlineLabelEdit.id);
        if (!editLbl) return null;
        const scrX = editLbl.x * camRef.current.cellPx + camRef.current.x;
        const scrY = editLbl.y * camRef.current.cellPx + camRef.current.y;
        const scaleFactor = camRef.current.cellPx / 32;
        const editFontPx = Math.max(12, Math.min(36, editLbl.fontSizePx * scaleFactor));
        const commitInline = () => {
          const trimmed = inlineLabelEdit.text.trim();
          if (trimmed && trimmed !== editLbl.text) {
            useDocumentStore.getState().updateWorldLabel(editLbl.id, { text: trimmed }, true);
          }
          setInlineLabelEdit(null);
        };
        return (
          <div
            style={{
              position: "absolute",
              left: scrX,
              top: scrY,
              transform: "translate(-50%, -50%)",
              zIndex: 40,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 3,
              pointerEvents: "auto",
            }}
            onPointerDown={(e) => e.stopPropagation()}
            onDoubleClick={(e) => e.stopPropagation()}
          >
            <textarea
              ref={inlineLabelInputRef}
              aria-label="Inline Edit Label Text"
              rows={Math.max(1, inlineLabelEdit.text.split("\n").length)}
              value={inlineLabelEdit.text}
              onChange={(e) =>
                setInlineLabelEdit((prev) => (prev ? { ...prev, text: e.target.value } : null))
              }
              onBlur={commitInline}
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.key === "Escape") {
                  e.preventDefault();
                  setInlineLabelEdit(null);
                } else if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  commitInline();
                }
              }}
              style={{
                minWidth: 160,
                maxWidth: 420,
                padding: "4px 10px",
                borderRadius: 7,
                border: "1.5px solid #E5A93C",
                background: "rgba(18, 21, 30, 0.92)",
                color: "#FAF4E4",
                fontFamily: editLbl.fontFamily || doc.world.theme.fontFamilyDisplay,
                fontSize: editFontPx,
                fontWeight: editLbl.bold ? 700 : 500,
                fontStyle: editLbl.italic ? "italic" : "normal",
                textTransform: editLbl.uppercase ? "uppercase" : "none",
                textAlign: "center",
                lineHeight: editLbl.lineHeight ?? 1.15,
                boxShadow: "0 10px 28px rgba(0, 0, 0, 0.55)",
                outline: "none",
                resize: "none",
              }}
            />
            <span
              style={{
                fontSize: 9.5,
                fontFamily: "var(--font-mono)",
                padding: "2px 6px",
                borderRadius: 4,
                background: "rgba(15, 18, 26, 0.92)",
                border: "1px solid rgba(229, 169, 60, 0.35)",
                color: "var(--text-secondary)",
                whiteSpace: "nowrap",
              }}
            >
              Enter save · Shift+Enter line · Esc cancel
            </span>
          </div>
        );
      })()}

      {/* Contextual Floating Terrain Mode Bar (Brush / Smart Flood Fill / Rectangle / Polygon) */}
      {activeTool === "terrain" && (
        <div
          role="toolbar"
          aria-label="Terrain Paint & Fill Modes"
          style={{
            position: "absolute",
            top: 52,
            left: "50%",
            transform: "translateX(-50%)",
            zIndex: 18,
            display: "inline-flex",
            alignItems: "center",
            gap: 4,
            padding: "4px 6px",
            borderRadius: 9,
            background: "rgba(15, 18, 26, 0.92)",
            border: "1px solid var(--border-strong)",
            backdropFilter: "blur(10px)",
            boxShadow: "0 10px 24px rgba(0, 0, 0, 0.45)",
          }}
        >
          {(
            [
              { id: "brush" as TerrainMode, label: "Brush", key: "1", icon: <Paintbrush size={12} /> },
              { id: "flood" as TerrainMode, label: "Smart Fill", key: "2", icon: <PaintBucket size={12} /> },
              { id: "replace" as TerrainMode, label: "Replace", key: "3", icon: <RefreshCw size={12} /> },
              { id: "rect" as TerrainMode, label: "Rect", key: "4", icon: <Square size={12} /> },
              { id: "polygon" as TerrainMode, label: "Polygon", key: "5", icon: <Pentagon size={12} /> },
              { id: "erase" as TerrainMode, label: "Erase", key: "6", icon: <Eraser size={12} /> },
            ]
          ).map((m) => {
            const isAct = terrainMode === m.id;
            const isEr = m.id === "erase";
            const isRep = m.id === "replace";
            return (
              <button
                key={m.id}
                type="button"
                aria-pressed={isAct}
                onClick={() => {
                  setDraftPoints([]);
                  setDraftSegmentCurves([]);
                  setPendingFreeArcEnd(null);
                  useDocumentStore.getState().setBrushParams({ terrainMode: m.id });
                }}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 5,
                  height: 24,
                  padding: "0 8px",
                  borderRadius: 6,
                  border: `1px solid ${
                    isAct
                      ? isEr
                        ? "rgba(248, 113, 113, 0.78)"
                        : isRep
                          ? "rgba(52, 211, 153, 0.78)"
                          : "rgba(229, 169, 60, 0.72)"
                      : "transparent"
                  }`,
                  background: isAct
                    ? isEr
                      ? "rgba(248, 113, 113, 0.2)"
                      : isRep
                        ? "rgba(52, 211, 153, 0.18)"
                        : "rgba(229, 169, 60, 0.18)"
                    : "transparent",
                  color: isAct
                    ? isEr
                      ? "#FCA5A5"
                      : isRep
                        ? "#6EE7B7"
                        : "#FDE68A"
                    : "var(--text-secondary)",
                  fontSize: 11,
                  fontWeight: isAct ? 700 : 500,
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                }}
              >
                {m.icon}
                <span>{m.label}</span>
                {m.key && (
                  <span style={{ fontFamily: "var(--font-mono)", fontSize: 9, opacity: 0.65 }}>
                    {m.key}
                  </span>
                )}
              </button>
            );
          })}

          {terrainMode === "replace" && (
            <>
              <span style={{ width: 1, height: 16, background: "var(--border-subtle)", margin: "0 2px" }} />
              {(
                [
                  { id: "patch" as TerrainReplaceScope, label: "Patch" },
                  { id: "layer" as TerrainReplaceScope, label: "Layer" },
                  { id: "floor" as TerrainReplaceScope, label: "Floor" },
                  { id: "map" as TerrainReplaceScope, label: "Map" },
                ]
              ).map((sc) => {
                const act = terrainReplaceScope === sc.id;
                return (
                  <button
                    key={sc.id}
                    type="button"
                    aria-pressed={act}
                    onClick={() => useDocumentStore.getState().setBrushParams({ terrainReplaceScope: sc.id })}
                    style={{
                      height: 22,
                      padding: "0 7px",
                      borderRadius: 5,
                      border: `1px solid ${act ? "rgba(52, 211, 153, 0.75)" : "transparent"}`,
                      background: act ? "rgba(52, 211, 153, 0.18)" : "transparent",
                      color: act ? "#6EE7B7" : "var(--text-muted)",
                      fontSize: 10,
                      fontWeight: act ? 700 : 500,
                      cursor: "pointer",
                    }}
                  >
                    {sc.label}
                  </button>
                );
              })}
            </>
          )}

          {terrainMode === "erase" && (
            <>
              <span style={{ width: 1, height: 16, background: "var(--border-subtle)", margin: "0 2px" }} />
              {(
                [
                  { id: "brush" as TerrainEraseShape, label: "Brush" },
                  { id: "room" as TerrainEraseShape, label: "Room" },
                  { id: "rect" as TerrainEraseShape, label: "Rect" },
                  { id: "polygon" as TerrainEraseShape, label: "Poly" },
                ]
              ).map((sh) => {
                const act = terrainEraseShape === sh.id;
                return (
                  <button
                    key={sh.id}
                    type="button"
                    aria-pressed={act}
                    onClick={() => useDocumentStore.getState().setBrushParams({ terrainEraseShape: sh.id })}
                    style={{
                      height: 22,
                      padding: "0 7px",
                      borderRadius: 5,
                      border: `1px solid ${act ? "rgba(248, 113, 113, 0.75)" : "transparent"}`,
                      background: act ? "rgba(248, 113, 113, 0.18)" : "transparent",
                      color: act ? "#FCA5A5" : "var(--text-muted)",
                      fontSize: 10,
                      fontWeight: act ? 700 : 500,
                      cursor: "pointer",
                    }}
                  >
                    {sh.label}
                  </button>
                );
              })}
            </>
          )}

          {terrainMode === "flood" && (
            <>
              <span style={{ width: 1, height: 16, background: "var(--border-subtle)", margin: "0 2px" }} />
              {(
                [
                  { key: "terrainBarrierWalls" as const, label: "Walls", on: terrainBarrierWalls },
                  { key: "terrainBarrierCaves" as const, label: "Caves", on: terrainBarrierCaves },
                  { key: "terrainBarrierWater" as const, label: "Water", on: terrainBarrierWater },
                ]
              ).map((b) => (
                <button
                  key={b.key}
                  type="button"
                  aria-pressed={b.on}
                  title={`${b.on ? "Stopping" : "Ignoring"} ${b.label} during Smart Fill`}
                  onClick={() => useDocumentStore.getState().setBrushParams({ [b.key]: !b.on })}
                  style={{
                    height: 22,
                    padding: "0 7px",
                    borderRadius: 5,
                    border: `1px solid ${b.on ? "rgba(34, 211, 238, 0.65)" : "transparent"}`,
                    background: b.on ? "rgba(34, 211, 238, 0.15)" : "transparent",
                    color: b.on ? "#67E8F9" : "var(--text-muted)",
                    fontSize: 10,
                    fontWeight: b.on ? 700 : 500,
                    cursor: "pointer",
                  }}
                >
                  {b.label}
                </button>
              ))}
            </>
          )}
        </div>
      )}

      {/* Contextual Floating Cave & Dungeon Mode Bar (Cave Brush · Dungeon Rect · Polygon · Erase · Entrance · Underground) */}
      {activeTool === "cave" && (
        <div
          role="toolbar"
          aria-label="Cave & Dungeon Builder Modes"
          style={{
            position: "absolute",
            top: 52,
            left: "50%",
            transform: "translateX(-50%)",
            zIndex: 18,
            display: "inline-flex",
            alignItems: "center",
            gap: 4,
            padding: "4px 6px",
            borderRadius: 9,
            background: "rgba(15, 18, 26, 0.92)",
            border: "1px solid var(--border-strong)",
            backdropFilter: "blur(10px)",
            boxShadow: "0 10px 24px rgba(0, 0, 0, 0.45)",
          }}
        >
          {(
            [
              { id: "cave_brush" as CaveDrawMode, label: "Cave Brush", key: "1", icon: <Mountain size={12} /> },
              { id: "dungeon_rect" as CaveDrawMode, label: "Dungeon Room", key: "2", icon: <Square size={12} /> },
              { id: "polygon" as CaveDrawMode, label: "Polygon", key: "3", icon: <Pentagon size={12} /> },
              { id: "erase" as CaveDrawMode, label: "Erase / Pillar", key: "4 / E", icon: <Eraser size={12} /> },
              { id: "entrance" as CaveDrawMode, label: "Entrance / Exit", key: "5", icon: <DoorOpen size={12} /> },
            ]
          ).map((m) => {
            const isAltErasing = caveDrawMode === "cave_brush" && altDown;
            const isAct = isAltErasing ? m.id === "erase" : caveDrawMode === m.id;
            const isErase = m.id === "erase";
            const isEnt = m.id === "entrance";
            return (
              <button
                key={m.id}
                type="button"
                aria-pressed={isAct}
                title={
                  m.id === "erase"
                    ? "Carve-Back Eraser (4 or E · or Hold Alt in Cave Brush) · Click-drag organic pillar or Shift+Drag crisp rectangular pillar"
                    : m.id === "cave_brush"
                      ? "Cave Brush (1) · Drag chambers & tunnels · Hold Alt (or press E) to erase rock back"
                      : `${m.label} (${m.key})`
                }
                onClick={() => {
                  setDraftPoints([]);
                  useDocumentStore.getState().setBrushParams({ caveDrawMode: m.id });
                }}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 5,
                  height: 24,
                  padding: "0 8px",
                  borderRadius: 6,
                  border: `1px solid ${
                    isAct
                      ? isErase
                        ? "rgba(248, 113, 113, 0.75)"
                        : isEnt
                          ? "rgba(34, 211, 238, 0.78)"
                          : "rgba(52, 211, 153, 0.78)"
                      : "transparent"
                  }`,
                  background: isAct
                    ? isErase
                      ? "rgba(239, 68, 68, 0.2)"
                      : isEnt
                        ? "rgba(34, 211, 238, 0.18)"
                        : "rgba(16, 185, 129, 0.2)"
                    : "transparent",
                  color: isAct
                    ? isErase
                      ? "#FCA5A5"
                      : isEnt
                        ? "#A5F3FC"
                        : "#6EE7B7"
                    : "var(--text-secondary)",
                  fontSize: 11,
                  fontWeight: isAct ? 700 : 500,
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                }}
              >
                {m.icon}
                <span>{m.label}</span>
                <span style={{ fontFamily: "var(--font-mono)", fontSize: 9, opacity: 0.6 }}>
                  {m.key}
                </span>
              </button>
            );
          })}
          <span style={{ width: 1, height: 16, background: "var(--border-subtle)", margin: "0 2px" }} />
          <button
            type="button"
            aria-pressed={caveUndergroundFill}
            title="Toggle solid subterranean rock/void outside carved chambers vs outdoor rock rim"
            onClick={() =>
              useDocumentStore
                .getState()
                .updateActiveCaveSystem({ undergroundFill: !caveUndergroundFill }, true)
            }
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 4,
              height: 24,
              padding: "0 8px",
              borderRadius: 6,
              border: `1px solid ${caveUndergroundFill ? "rgba(229, 169, 60, 0.75)" : "transparent"}`,
              background: caveUndergroundFill ? "rgba(229, 169, 60, 0.18)" : "transparent",
              color: caveUndergroundFill ? "#FDE68A" : "var(--text-secondary)",
              fontSize: 11,
              fontWeight: caveUndergroundFill ? 700 : 500,
              cursor: "pointer",
              whiteSpace: "nowrap",
            }}
          >
            <Layers size={12} />
            <span>{caveUndergroundFill ? "Underground: ON" : "Outdoor Rim"}</span>
          </button>
        </div>
      )}

      {/* Contextual Floating Object Stamp Bar (Above/Below Order · Auto-Rotate · Paint-In Drag) */}
      {activeTool === "stamp" && (
        <div
          role="toolbar"
          aria-label="Stamp Placement & Auto-Rotate Options"
          style={{
            position: "absolute",
            top: 52,
            left: "50%",
            transform: "translateX(-50%)",
            zIndex: 18,
            display: "inline-flex",
            alignItems: "center",
            gap: 4,
            padding: "4px 6px",
            borderRadius: 9,
            background: "rgba(15, 18, 26, 0.92)",
            border: "1px solid var(--border-strong)",
            backdropFilter: "blur(10px)",
            boxShadow: "0 10px 24px rgba(0, 0, 0, 0.45)",
          }}
        >
          <button
            type="button"
            aria-pressed={stampPlacementOrder === "above"}
            title="Place next asset ABOVE existing / last placed props on the same layer (U)"
            onClick={() => useDocumentStore.getState().setBrushParams({ stampPlacementOrder: "above" })}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 4,
              height: 24,
              padding: "0 8px",
              borderRadius: 6,
              border: `1px solid ${stampPlacementOrder === "above" ? "rgba(229, 169, 60, 0.72)" : "transparent"}`,
              background: stampPlacementOrder === "above" ? "rgba(229, 169, 60, 0.18)" : "transparent",
              color: stampPlacementOrder === "above" ? "#FDE68A" : "var(--text-secondary)",
              fontSize: 11,
              fontWeight: stampPlacementOrder === "above" ? 700 : 500,
              cursor: "pointer",
              whiteSpace: "nowrap",
            }}
          >
            <ArrowUpToLine size={12} />
            <span>Above</span>
          </button>
          <button
            type="button"
            aria-pressed={stampPlacementOrder === "below"}
            title="Slip next asset BELOW existing / last placed props on the same layer (U)"
            onClick={() => useDocumentStore.getState().setBrushParams({ stampPlacementOrder: "below" })}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 4,
              height: 24,
              padding: "0 8px",
              borderRadius: 6,
              border: `1px solid ${stampPlacementOrder === "below" ? "rgba(34, 211, 238, 0.72)" : "transparent"}`,
              background: stampPlacementOrder === "below" ? "rgba(34, 211, 238, 0.16)" : "transparent",
              color: stampPlacementOrder === "below" ? "#67E8F9" : "var(--text-secondary)",
              fontSize: 11,
              fontWeight: stampPlacementOrder === "below" ? 700 : 500,
              cursor: "pointer",
              whiteSpace: "nowrap",
            }}
          >
            <ArrowDownToLine size={12} />
            <span>Below</span>
          </button>

          <div style={{ width: 1, height: 16, background: "var(--border-subtle)", margin: "0 2px" }} />

          <button
            type="button"
            aria-pressed={stampAutoRotate}
            title="Automatically rotate assets as you stamp or paint them in (configure Random / Follow Path / Step in Right Inspector)"
            onClick={() =>
              useDocumentStore.getState().setBrushParams({ stampAutoRotate: !stampAutoRotate })
            }
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 5,
              height: 24,
              padding: "0 8px",
              borderRadius: 6,
              border: `1px solid ${stampAutoRotate ? "rgba(167, 139, 250, 0.72)" : "transparent"}`,
              background: stampAutoRotate ? "rgba(139, 92, 246, 0.22)" : "transparent",
              color: stampAutoRotate ? "#DDD6FE" : "var(--text-secondary)",
              fontSize: 11,
              fontWeight: stampAutoRotate ? 700 : 500,
              cursor: "pointer",
              whiteSpace: "nowrap",
            }}
          >
            <RotateCw size={12} />
            <span>
              Auto-Rotate
              {stampAutoRotate
                ? ` · ${stampRotateMode === "follow" ? "Follow" : stampRotateMode === "step" ? "Step" : "Random"}`
                : ""}
            </span>
          </button>

          <button
            type="button"
            aria-pressed={stampPaintDrag}
            title="Click and drag to paint spaced trails of props onto the map in a single stroke"
            onClick={() =>
              useDocumentStore.getState().setBrushParams({ stampPaintDrag: !stampPaintDrag })
            }
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 5,
              height: 24,
              padding: "0 8px",
              borderRadius: 6,
              border: `1px solid ${stampPaintDrag ? "rgba(52, 211, 153, 0.72)" : "transparent"}`,
              background: stampPaintDrag ? "rgba(16, 185, 129, 0.18)" : "transparent",
              color: stampPaintDrag ? "#6EE7B7" : "var(--text-secondary)",
              fontSize: 11,
              fontWeight: stampPaintDrag ? 700 : 500,
              cursor: "pointer",
              whiteSpace: "nowrap",
            }}
          >
            <Paintbrush size={12} />
            <span>Paint-In</span>
          </button>

          <div style={{ width: 1, height: 16, background: "var(--border-subtle)", margin: "0 2px" }} />
          <button
            type="button"
            aria-pressed={stampFlipX}
            title="Mirror next stamped prop horizontally (X)"
            onClick={() =>
              useDocumentStore.getState().setBrushParams({ stampFlipX: !stampFlipX })
            }
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 4,
              height: 24,
              padding: "0 7px",
              borderRadius: 6,
              border: `1px solid ${stampFlipX ? "rgba(34, 211, 238, 0.78)" : "transparent"}`,
              background: stampFlipX ? "rgba(34, 211, 238, 0.18)" : "transparent",
              color: stampFlipX ? "#A5F3FC" : "var(--text-secondary)",
              fontSize: 11,
              fontWeight: stampFlipX ? 700 : 500,
              cursor: "pointer",
              whiteSpace: "nowrap",
            }}
          >
            <FlipHorizontal2 size={12} />
            <span>Flip H</span>
          </button>
          <button
            type="button"
            aria-pressed={stampEraseMode}
            title="Toggle Prop / Symbol Sweep-Eraser Brush to clear clutter, trees, or props in one Undo step"
            onClick={() =>
              useDocumentStore.getState().setBrushParams({ stampEraseMode: !stampEraseMode })
            }
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 4,
              height: 24,
              padding: "0 8px",
              borderRadius: 6,
              border: `1px solid ${stampEraseMode ? "rgba(244, 63, 94, 0.8)" : "transparent"}`,
              background: stampEraseMode ? "rgba(244, 63, 94, 0.22)" : "transparent",
              color: stampEraseMode ? "#FDA4AF" : "var(--text-secondary)",
              fontSize: 11,
              fontWeight: stampEraseMode ? 700 : 500,
              cursor: "pointer",
              whiteSpace: "nowrap",
            }}
          >
            <Eraser size={12} />
            <span>Sweep-Erase</span>
          </button>
          {doc.mode === "world" && (
            <>
              <button
                type="button"
                aria-pressed={stampBlendMode === "multiply"}
                title="Toggle Multiply ink blend mode for parchment-integrated woodcut art"
                onClick={() =>
                  useDocumentStore.getState().setBrushParams({
                    stampBlendMode: stampBlendMode === "multiply" ? "normal" : "multiply",
                  })
                }
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 4,
                  height: 24,
                  padding: "0 8px",
                  borderRadius: 6,
                  border: `1px solid ${stampBlendMode === "multiply" ? "rgba(229, 169, 60, 0.78)" : "transparent"}`,
                  background: stampBlendMode === "multiply" ? "rgba(229, 169, 60, 0.2)" : "transparent",
                  color: stampBlendMode === "multiply" ? "#FDE68A" : "var(--text-secondary)",
                  fontSize: 11,
                  fontWeight: stampBlendMode === "multiply" ? 700 : 500,
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                }}
              >
                <span>Multiply Ink</span>
              </button>
              <button
                type="button"
                aria-pressed={worldSymbolAutoWash}
                title="Automatically paint a soft organic watercolor ground wash beneath stamped land symbols"
                onClick={() =>
                  useDocumentStore.getState().setBrushParams({
                    worldSymbolAutoWash: !worldSymbolAutoWash,
                  })
                }
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 4,
                  height: 24,
                  padding: "0 8px",
                  borderRadius: 6,
                  border: `1px solid ${worldSymbolAutoWash ? "rgba(52, 211, 153, 0.78)" : "transparent"}`,
                  background: worldSymbolAutoWash ? "rgba(16, 185, 129, 0.2)" : "transparent",
                  color: worldSymbolAutoWash ? "#6EE7B7" : "var(--text-secondary)",
                  fontSize: 11,
                  fontWeight: worldSymbolAutoWash ? 700 : 500,
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                }}
              >
                <span>Auto Wash</span>
              </button>
            </>
          )}
        </div>
      )}

      {activeTool === "water" && (() => {
        const activeWaterLayer = findPreferredLayerForKind(doc, "water");
        const isMeshOn = activeWaterLayer?.waterMeshEnabled !== false;
        return (
        <div
          role="group"
          aria-label="Water Studio Mode"
          style={{
            position: "absolute",
            top: 52,
            left: 14,
            zIndex: 18,
            display: "inline-flex",
            alignItems: "center",
            gap: 3,
            padding: 4,
            borderRadius: 9,
            background: "rgba(15, 18, 26, 0.92)",
            border: "1px solid var(--border-strong)",
            backdropFilter: "blur(10px)",
            boxShadow: "0 10px 24px rgba(0, 0, 0, 0.45)",
          }}
        >
          {(
            [
              { id: "lake_brush" as WaterDrawMode, label: "Lake Brush", key: "1", icon: <Droplets size={12} /> },
              { id: "river_path" as WaterDrawMode, label: "River Path", key: "2", icon: <Waves size={12} /> },
              { id: "polygon" as WaterDrawMode, label: "Lake Polygon", key: "3", icon: <Pentagon size={12} /> },
              { id: "erase" as WaterDrawMode, label: "Island / Erase", key: "4 / E", icon: <Eraser size={12} /> },
            ]
          ).map((m) => {
            const isAltErasing = waterDrawMode === "lake_brush" && altDown;
            const isAct = isAltErasing ? m.id === "erase" : waterDrawMode === m.id;
            const isErase = m.id === "erase";
            return (
              <button
                key={m.id}
                type="button"
                aria-pressed={isAct}
                title={
                  m.id === "erase"
                    ? "Carve Dry Island / Sandbar (4 or E · or Hold Alt in Lake Brush)"
                    : m.id === "lake_brush"
                      ? "Lake Brush (1) · Drag organic lakes & coves · Hold Alt (or press E) to carve islands"
                      : m.id === "river_path"
                        ? "River Path (2) · Click points to trace a smooth variable-width river · Double-click or Enter to finish"
                        : "Lake Polygon (3) · Click vertices for precise shorelines, moats, canals, or chasms"
                }
                onClick={() => {
                  setDraftPoints([]);
                  const st = useDocumentStore.getState();
                  st.setSelection(null);
                  st.setBrushParams({ waterDrawMode: m.id });
                }}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 5,
                  height: 24,
                  padding: "0 8px",
                  borderRadius: 6,
                  border: `1px solid ${
                    isAct
                      ? isErase
                        ? "rgba(251, 191, 36, 0.78)"
                        : "rgba(56, 189, 248, 0.8)"
                      : "transparent"
                  }`,
                  background: isAct
                    ? isErase
                      ? "rgba(251, 191, 36, 0.18)"
                      : "rgba(56, 189, 248, 0.2)"
                    : "transparent",
                  color: isAct
                    ? isErase
                      ? "#FDE68A"
                      : "#BAE6FD"
                    : "var(--text-secondary)",
                  fontSize: 11,
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                {m.icon}
                <span>{m.label}</span>
              </button>
            );
          })}
          <span style={{ width: 1, height: 16, background: "var(--border-subtle)", margin: "0 2px" }} />
          <button
            type="button"
            aria-pressed={waterCurved}
            title="Toggle Smooth Curved Shorelines vs Crisp Angular Edges (C)"
            onClick={() => useDocumentStore.getState().setBrushParams({ waterCurved: !waterCurved })}
            style={{
              display: "inline-flex",
              alignItems: "center",
              height: 24,
              padding: "0 7px",
              borderRadius: 6,
              border: `1px solid ${waterCurved ? "rgba(34, 211, 238, 0.72)" : "transparent"}`,
              background: waterCurved ? "rgba(34, 211, 238, 0.16)" : "transparent",
              color: waterCurved ? "#A5F3FC" : "var(--text-secondary)",
              fontSize: 10.5,
              fontWeight: waterCurved ? 700 : 500,
              cursor: "pointer",
              whiteSpace: "nowrap",
            }}
          >
            {waterCurved ? "Smooth (C)" : "Crisp (C)"}
          </button>
          <button
            type="button"
            aria-pressed={isMeshOn}
            title="Toggle Same-Layer Water Meshing vs Stacked Separate Shorelines"
            onClick={() => {
              const st = useDocumentStore.getState();
              const lyrId = activeWaterLayer?.id ?? st.ensureActiveWaterLayer();
              if (lyrId) st.updateLayerWaterSettings(lyrId, { waterMeshEnabled: !isMeshOn }, true);
            }}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 4,
              height: 24,
              padding: "0 7px",
              borderRadius: 6,
              border: `1px solid ${isMeshOn ? "rgba(56, 189, 248, 0.72)" : "rgba(229, 169, 60, 0.65)"}`,
              background: isMeshOn ? "rgba(56, 189, 248, 0.16)" : "rgba(229, 169, 60, 0.16)",
              color: isMeshOn ? "#BAE6FD" : "#FDE68A",
              fontSize: 10.5,
              fontWeight: 700,
              cursor: "pointer",
              whiteSpace: "nowrap",
            }}
          >
            <Layers size={11} />
            <span>{isMeshOn ? "Mesh" : "Stack"}</span>
          </button>
        </div>
        );
      })()}

      {activeTool === "wall" && (
        <div
          role="toolbar"
          aria-label="Wall Builder Mode"
          style={{
            position: "absolute",
            top: 52,
            left: 14,
            zIndex: 18,
            display: "inline-flex",
            alignItems: "center",
            gap: 3,
            padding: 4,
            borderRadius: 9,
            background: "rgba(15, 18, 26, 0.92)",
            border: "1px solid var(--border-strong)",
            backdropFilter: "blur(10px)",
            boxShadow: "0 10px 24px rgba(0, 0, 0, 0.45)",
            flexWrap: "wrap",
            maxWidth: "calc(100% - 28px)",
          }}
        >
          {(
            [
              {
                id: "free" as WallDrawMode,
                label: "Free",
                key: "1",
                title: "Free Wall (1) · Click vertices · Hold Shift for 45°/90° lock · C curves · Click start dot to close",
                icon: <Spline size={12} />,
              },
              {
                id: "box" as WallDrawMode,
                label: "Box",
                key: "2",
                title: "Box Room (2) · Drag corner-to-corner · Shift = Square · Ctrl = Center-Out · Q/E rotates for angled streets",
                icon: <Square size={12} />,
              },
              {
                id: "circle" as WallDrawMode,
                label: "Tower",
                key: "3",
                title: "Circle / Polygon Tower (3) · Drag from center · Round, Oval, Hex (6), Octagon (8), or 12-gon · Q/E rotates",
                icon: <Circle size={12} />,
              },
              {
                id: "arc" as WallDrawMode,
                label: "Arc",
                key: "4",
                title: "3-Point Arc / Bay Wall (4) · Click Start → Click End → Pull circular bulge · Shift snaps to 90°/180°",
                icon: (
                  <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
                    <path d="M1.5 9.5 Q6 1 10.5 9.5" />
                    <circle cx="1.5" cy="9.5" r="1" fill="currentColor" stroke="none" />
                    <circle cx="10.5" cy="9.5" r="1" fill="currentColor" stroke="none" />
                  </svg>
                ),
              },
              {
                id: "split" as WallDrawMode,
                label: "Split / Cut",
                key: "5",
                title: "Split / Breach (5) · Click any wall to carve an open archway/breach or split a wall segment cleanly",
                icon: <Scissors size={12} />,
              },
              {
                id: "corridor" as WallDrawMode,
                label: "Corridor",
                key: "6",
                title: "Corridor Path (6) · Click hallway centerline points · Double-click / Enter builds parallel corridor walls · [ / ] width",
                icon: (
                  <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
                    <path d="M1.5 3.5 H8.5 V10.5" />
                    <path d="M1.5 8.5 H3.5 V10.5" />
                  </svg>
                ),
              },
            ]
          ).map((m) => {
            const isAct = wallDrawMode === m.id;
            const isCut = m.id === "split";
            return (
              <button
                key={m.id}
                type="button"
                aria-pressed={isAct}
                title={m.title}
                onClick={() => {
                  setDraftPoints([]);
                  useDocumentStore.getState().setBrushParams({ wallDrawMode: m.id });
                }}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 4,
                  height: 24,
                  padding: "0 8px",
                  borderRadius: 6,
                  border: `1px solid ${
                    isAct
                      ? isCut
                        ? "rgba(248, 113, 113, 0.8)"
                        : "rgba(245, 158, 11, 0.82)"
                      : "transparent"
                  }`,
                  background: isAct
                    ? isCut
                      ? "rgba(248, 113, 113, 0.18)"
                      : "rgba(245, 158, 11, 0.2)"
                    : "transparent",
                  color: isAct
                    ? isCut
                      ? "#FCA5A5"
                      : "#FDE68A"
                    : "var(--text-secondary)",
                  fontSize: 11,
                  fontWeight: isAct ? 700 : 500,
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                }}
              >
                {m.icon}
                <span>{m.label}</span>
                <span style={{ fontFamily: "var(--font-mono)", fontSize: 9, opacity: 0.6 }}>
                  {m.key}
                </span>
              </button>
            );
          })}

          <span style={{ width: 1, height: 16, background: "var(--border-subtle)", margin: "0 2px" }} />

          {(wallDrawMode === "free" || wallDrawMode === "corridor") && (
            <button
              type="button"
              aria-pressed={wallCurved}
              title="Toggle Curved Spline vs Straight Wall Segments (C)"
              onClick={() => useDocumentStore.getState().setBrushParams({ wallCurved: !wallCurved })}
              style={{
                display: "inline-flex",
                alignItems: "center",
                height: 24,
                padding: "0 7px",
                borderRadius: 6,
                border: `1px solid ${wallCurved ? "rgba(34, 211, 238, 0.75)" : "transparent"}`,
                background: wallCurved ? "rgba(34, 211, 238, 0.16)" : "transparent",
                color: wallCurved ? "#A5F3FC" : "var(--text-secondary)",
                fontSize: 11,
                fontWeight: wallCurved ? 700 : 500,
                cursor: "pointer",
                whiteSpace: "nowrap",
              }}
            >
              Curved
            </button>
          )}

          {wallDrawMode === "box" && (
            <button
              type="button"
              title="Box Rotation Angle (Q / E or Shift+Wheel to rotate 15° · Click to reset to 0°)"
              onClick={() =>
                useDocumentStore.getState().setBrushParams({
                  wallBoxRotationDeg: wallBoxRotationDeg === 0 ? 45 : 0,
                })
              }
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 4,
                height: 24,
                padding: "0 7px",
                borderRadius: 6,
                border: `1px solid ${wallBoxRotationDeg !== 0 ? "rgba(34, 211, 238, 0.75)" : "transparent"}`,
                background: wallBoxRotationDeg !== 0 ? "rgba(34, 211, 238, 0.16)" : "transparent",
                color: wallBoxRotationDeg !== 0 ? "#A5F3FC" : "var(--text-secondary)",
                fontFamily: "var(--font-mono)",
                fontSize: 10.5,
                fontWeight: wallBoxRotationDeg !== 0 ? 700 : 500,
                cursor: "pointer",
                whiteSpace: "nowrap",
              }}
            >
              <RotateCw size={11} />
              <span>{Math.round(wallBoxRotationDeg)}°</span>
            </button>
          )}

          {wallDrawMode === "circle" && (
            <>
              {(
                [
                  { id: "round" as WallPolygonShape, label: "Round" },
                  { id: "oval" as WallPolygonShape, label: "Oval" },
                  { id: "hex" as WallPolygonShape, label: "6" },
                  { id: "octagon" as WallPolygonShape, label: "8" },
                  { id: "dodecagon" as WallPolygonShape, label: "12" },
                ]
              ).map((sh) => {
                const act = wallPolygonShape === sh.id;
                return (
                  <button
                    key={sh.id}
                    type="button"
                    aria-pressed={act}
                    onClick={() => useDocumentStore.getState().setBrushParams({ wallPolygonShape: sh.id })}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      height: 24,
                      padding: "0 6px",
                      borderRadius: 6,
                      border: `1px solid ${act ? "rgba(229, 169, 60, 0.78)" : "transparent"}`,
                      background: act ? "rgba(229, 169, 60, 0.18)" : "transparent",
                      color: act ? "#FDE68A" : "var(--text-secondary)",
                      fontSize: 10.5,
                      fontWeight: act ? 700 : 500,
                      cursor: "pointer",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {sh.label}
                  </button>
                );
              })}
            </>
          )}

          {wallDrawMode === "split" && (
            <>
              {(
                [
                  { id: "breach" as WallSplitSubMode, label: `Breach (${wallBreachWidthCells.toFixed(1)}sq)` },
                  { id: "split" as WallSplitSubMode, label: "Split Point" },
                ]
              ).map((sub) => {
                const act = wallSplitSubMode === sub.id;
                return (
                  <button
                    key={sub.id}
                    type="button"
                    aria-pressed={act}
                    onClick={() => useDocumentStore.getState().setBrushParams({ wallSplitSubMode: sub.id })}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      height: 24,
                      padding: "0 7px",
                      borderRadius: 6,
                      border: `1px solid ${act ? "rgba(248, 113, 113, 0.75)" : "transparent"}`,
                      background: act ? "rgba(248, 113, 113, 0.16)" : "transparent",
                      color: act ? "#FCA5A5" : "var(--text-secondary)",
                      fontSize: 10.5,
                      fontWeight: act ? 700 : 500,
                      cursor: "pointer",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {sub.label}
                  </button>
                );
              })}
            </>
          )}

          {wallDrawMode === "corridor" && (
            <>
              <button
                type="button"
                title="Cycle Corridor Hallway Width (1.5 / 2.0 / 2.5 / 3.0 / 4.0 sq · or use [ / ] / Alt+Wheel)"
                onClick={() => {
                  const steps = [1.5, 2.0, 2.5, 3.0, 4.0];
                  const next = steps.find((v) => v > wallCorridorWidthCells + 0.05) ?? steps[0];
                  useDocumentStore.getState().setBrushParams({ wallCorridorWidthCells: next });
                }}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  height: 24,
                  padding: "0 7px",
                  borderRadius: 6,
                  border: "1px solid rgba(245, 158, 11, 0.45)",
                  background: "rgba(245, 158, 11, 0.12)",
                  color: "#FDE68A",
                  fontFamily: "var(--font-mono)",
                  fontSize: 10.5,
                  fontWeight: 700,
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                }}
              >
                W {wallCorridorWidthCells.toFixed(1)}sq
              </button>
              <button
                type="button"
                aria-pressed={wallCorridorCapEnds}
                title="Seal Corridor End Caps into a Closed Room Loop"
                onClick={() =>
                  useDocumentStore.getState().setBrushParams({ wallCorridorCapEnds: !wallCorridorCapEnds })
                }
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  height: 24,
                  padding: "0 7px",
                  borderRadius: 6,
                  border: `1px solid ${wallCorridorCapEnds ? "rgba(229, 169, 60, 0.75)" : "transparent"}`,
                  background: wallCorridorCapEnds ? "rgba(229, 169, 60, 0.16)" : "transparent",
                  color: wallCorridorCapEnds ? "#FDE68A" : "var(--text-secondary)",
                  fontSize: 10.5,
                  fontWeight: wallCorridorCapEnds ? 700 : 500,
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                }}
              >
                Cap Ends
              </button>
            </>
          )}

          {wallDrawMode !== "split" && (
            <>
              <span style={{ width: 1, height: 16, background: "var(--border-subtle)", margin: "0 2px" }} />
              <button
                type="button"
                aria-pressed={wallSnapToWalls}
                title="Magnetic Wall Snap — Snap starts & corners cleanly onto existing wall endpoints & edges (Hold Alt to bypass)"
                onClick={() =>
                  useDocumentStore.getState().setBrushParams({ wallSnapToWalls: !wallSnapToWalls })
                }
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 4,
                  height: 24,
                  padding: "0 7px",
                  borderRadius: 6,
                  border: `1px solid ${wallSnapToWalls ? "rgba(34, 211, 238, 0.72)" : "transparent"}`,
                  background: wallSnapToWalls ? "rgba(34, 211, 238, 0.14)" : "transparent",
                  color: wallSnapToWalls ? "#67E8F9" : "var(--text-secondary)",
                  fontSize: 10.5,
                  fontWeight: wallSnapToWalls ? 700 : 500,
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                }}
              >
                <Magnet size={11} />
                <span>Snap</span>
              </button>
              <button
                type="button"
                aria-pressed={wallAutoFillClosed}
                title="Auto-Fill Closed Rooms — Automatically fill interior floor terrain when creating a Box, Tower, Corridor, or closed loop"
                onClick={() =>
                  useDocumentStore.getState().setBrushParams({ wallAutoFillClosed: !wallAutoFillClosed })
                }
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 4,
                  height: 24,
                  padding: "0 7px",
                  borderRadius: 6,
                  border: `1px solid ${wallAutoFillClosed ? "rgba(52, 211, 153, 0.72)" : "transparent"}`,
                  background: wallAutoFillClosed ? "rgba(16, 185, 129, 0.16)" : "transparent",
                  color: wallAutoFillClosed ? "#6EE7B7" : "var(--text-secondary)",
                  fontSize: 10.5,
                  fontWeight: wallAutoFillClosed ? 700 : 500,
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                }}
              >
                <PaintBucket size={11} />
                <span>Auto-Floor</span>
              </button>
              <button
                type="button"
                aria-pressed={wallBlocksLight}
                title="Toggle VTT Vision & 2D Raycast Light Blocking (turn OFF for low fences, railings & counters)"
                onClick={() =>
                  useDocumentStore.getState().setBrushParams({ wallBlocksLight: !wallBlocksLight })
                }
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 4,
                  height: 24,
                  padding: "0 7px",
                  borderRadius: 6,
                  border: `1px solid ${wallBlocksLight ? "rgba(229, 169, 60, 0.72)" : "rgba(148, 163, 184, 0.4)"}`,
                  background: wallBlocksLight ? "rgba(229, 169, 60, 0.16)" : "transparent",
                  color: wallBlocksLight ? "#FDE68A" : "var(--text-muted)",
                  fontSize: 10.5,
                  fontWeight: 600,
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                }}
              >
                <Shield size={11} />
                <span>{wallBlocksLight ? "Blocks Light" : "Low Wall"}</span>
              </button>
            </>
          )}
        </div>
      )}

      {activeTool === "roof" && (
        <div
          role="toolbar"
          aria-label="Roof Studio Mode & Style"
          style={{
            position: "absolute",
            top: 52,
            left: 14,
            zIndex: 18,
            display: "inline-flex",
            alignItems: "center",
            gap: 3,
            padding: 4,
            borderRadius: 9,
            background: "rgba(15, 18, 26, 0.92)",
            border: "1px solid var(--border-strong)",
            backdropFilter: "blur(10px)",
            boxShadow: "0 10px 24px rgba(0, 0, 0, 0.45)",
            flexWrap: "wrap",
            maxWidth: "calc(100% - 28px)",
          }}
        >
          {(
            [
              { id: "ridge_path" as RoofDrawMode, label: "Ridge Path", key: "1", icon: <Spline size={12} /> },
              { id: "box" as RoofDrawMode, label: "Box Roof", key: "2", icon: <Square size={12} /> },
              { id: "cone" as RoofDrawMode, label: "Tower / Dome", key: "3", icon: <Circle size={12} /> },
              { id: "auto_room" as RoofDrawMode, label: "Auto-Room", key: "4", icon: <Sparkles size={12} /> },
            ]
          ).map((m) => {
            const isAct = roofDrawMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                aria-pressed={isAct}
                title={
                  m.id === "ridge_path"
                    ? "Ridge Path (1) · Click points along roof ridge (works like Path tool · Double-click / Enter to finish)"
                    : m.id === "box"
                      ? "Box Roof (2) · Click & drag corner-to-corner over walls (+ auto eave overhang · Shift for square · Q/E rotates ridge 90°)"
                      : m.id === "cone"
                        ? "Tower / Dome (3) · Click center and drag outward for conical or polygonal turret roof"
                        : "Auto-Roof Room (4) · 1-click inside any walled room to fit an oriented roof with overhang"
                }
                onClick={() => {
                  setDraftPoints([]);
                  const st = useDocumentStore.getState();
                  st.setBrushParams({
                    roofDrawMode: m.id,
                    ...(m.id === "cone"
                      ? { roofStyle: "cone" }
                      : st.roofStyle === "cone"
                        ? { roofStyle: "hip" }
                        : {}),
                  });
                }}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 4,
                  height: 24,
                  padding: "0 8px",
                  borderRadius: 6,
                  border: `1px solid ${isAct ? "rgba(251, 146, 60, 0.82)" : "transparent"}`,
                  background: isAct ? "rgba(251, 146, 60, 0.2)" : "transparent",
                  color: isAct ? "#FED7AA" : "var(--text-secondary)",
                  fontSize: 11,
                  fontWeight: isAct ? 700 : 500,
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                }}
              >
                {m.icon}
                <span>{m.label}</span>
                <span style={{ fontFamily: "var(--font-mono)", fontSize: 9, opacity: 0.6 }}>
                  {m.key}
                </span>
              </button>
            );
          })}

          {roofDrawMode !== "cone" && (
            <>
              <span style={{ width: 1, height: 16, background: "var(--border-subtle)", margin: "0 2px" }} />
              {(
                [
                  { id: "gable" as RoofStyle, label: "Gable" },
                  { id: "hip" as RoofStyle, label: "Hip" },
                  { id: "shed" as RoofStyle, label: "Shed" },
                  { id: "mansard" as RoofStyle, label: "Mansard" },
                ]
              ).map((s) => {
                const isAct = roofStyle === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    aria-pressed={isAct}
                    onClick={() => useDocumentStore.getState().setBrushParams({ roofStyle: s.id })}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      height: 24,
                      padding: "0 7px",
                      borderRadius: 6,
                      border: `1px solid ${isAct ? "rgba(229, 169, 60, 0.78)" : "transparent"}`,
                      background: isAct ? "rgba(229, 169, 60, 0.18)" : "transparent",
                      color: isAct ? "#FDE68A" : "var(--text-secondary)",
                      fontSize: 11,
                      fontWeight: isAct ? 700 : 500,
                      cursor: "pointer",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {s.label}
                  </button>
                );
              })}
            </>
          )}

          {roofDrawMode === "ridge_path" && (
            <button
              type="button"
              aria-pressed={roofCurved}
              title="Toggle Smooth Curved Ridge vs Crisp Mitered Corner Ridge (C)"
              onClick={() => useDocumentStore.getState().setBrushParams({ roofCurved: !roofCurved })}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 4,
                height: 24,
                padding: "0 7px",
                borderRadius: 6,
                border: `1px solid ${roofCurved ? "rgba(34, 211, 238, 0.75)" : "transparent"}`,
                background: roofCurved ? "rgba(34, 211, 238, 0.16)" : "transparent",
                color: roofCurved ? "#A5F3FC" : "var(--text-secondary)",
                fontSize: 11,
                fontWeight: roofCurved ? 700 : 500,
                cursor: "pointer",
                whiteSpace: "nowrap",
              }}
            >
              <span>Curved</span>
            </button>
          )}

          {roofStyle === "shed" && roofDrawMode !== "cone" && (
            <button
              type="button"
              aria-pressed={roofFlipSlope}
              title="Flip Lean-To Slope Direction (X)"
              onClick={() =>
                useDocumentStore.getState().setBrushParams({ roofFlipSlope: !roofFlipSlope })
              }
              style={{
                display: "inline-flex",
                alignItems: "center",
                height: 24,
                padding: "0 7px",
                borderRadius: 6,
                border: `1px solid ${roofFlipSlope ? "rgba(34, 211, 238, 0.75)" : "transparent"}`,
                background: roofFlipSlope ? "rgba(34, 211, 238, 0.16)" : "transparent",
                color: roofFlipSlope ? "#A5F3FC" : "var(--text-secondary)",
                fontSize: 11,
                fontWeight: roofFlipSlope ? 700 : 500,
                cursor: "pointer",
                whiteSpace: "nowrap",
              }}
            >
              <span>Flip Slope</span>
            </button>
          )}

          {roofDrawMode === "box" && (
            <button
              type="button"
              aria-pressed={roofRotateBoxRidge}
              title="Rotate Box Roof Ridge Axis 90° (Q / E)"
              onClick={() =>
                useDocumentStore
                  .getState()
                  .setBrushParams({ roofRotateBoxRidge: !roofRotateBoxRidge })
              }
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 4,
                height: 24,
                padding: "0 7px",
                borderRadius: 6,
                border: `1px solid ${roofRotateBoxRidge ? "rgba(34, 211, 238, 0.75)" : "transparent"}`,
                background: roofRotateBoxRidge ? "rgba(34, 211, 238, 0.16)" : "transparent",
                color: roofRotateBoxRidge ? "#A5F3FC" : "var(--text-secondary)",
                fontSize: 11,
                fontWeight: roofRotateBoxRidge ? 700 : 500,
                cursor: "pointer",
                whiteSpace: "nowrap",
              }}
            >
              <RotateCw size={11} />
              <span>Ridge 90°</span>
            </button>
          )}

          <span style={{ width: 1, height: 16, background: "var(--border-subtle)", margin: "0 2px" }} />
          <button
            type="button"
            aria-pressed={roofOpacity < 0.7}
            title="Toggle 45% Roof Peek Opacity to align eaves cleanly over lower-floor walls"
            onClick={() =>
              useDocumentStore
                .getState()
                .setBrushParams({ roofOpacity: roofOpacity < 0.7 ? 1.0 : 0.45 })
            }
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 4,
              height: 24,
              padding: "0 7px",
              borderRadius: 6,
              border: `1px solid ${roofOpacity < 0.7 ? "rgba(251, 146, 60, 0.78)" : "transparent"}`,
              background: roofOpacity < 0.7 ? "rgba(251, 146, 60, 0.2)" : "transparent",
              color: roofOpacity < 0.7 ? "#FED7AA" : "var(--text-secondary)",
              fontSize: 10.5,
              fontWeight: roofOpacity < 0.7 ? 700 : 500,
              cursor: "pointer",
              whiteSpace: "nowrap",
            }}
          >
            <Eye size={11} />
            <span>{roofOpacity < 0.7 ? "Peek 45%" : "Peek"}</span>
          </button>
        </div>
      )}

      {/* 5 New Contextual Battlemap Floating Quick-Bars (Portal, Path, Templates, Light, DM Notes) */}
      {activeTool === "portal" && (
        <div
          role="toolbar"
          aria-label="Door & Window Quick Bar"
          style={{
            position: "absolute",
            top: 52,
            left: 14,
            zIndex: 18,
            display: "inline-flex",
            alignItems: "center",
            gap: 3,
            padding: 4,
            borderRadius: 9,
            background: "rgba(15, 18, 26, 0.92)",
            border: "1px solid var(--border-strong)",
            backdropFilter: "blur(10px)",
            boxShadow: "0 10px 24px rgba(0, 0, 0, 0.45)",
            flexWrap: "wrap",
          }}
        >
          <button
            type="button"
            aria-pressed={activePortalClosed}
            onClick={() =>
              useDocumentStore.getState().setBrushParams({ activePortalClosed: !activePortalClosed })
            }
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 4,
              height: 24,
              padding: "0 8px",
              borderRadius: 6,
              border: `1px solid ${activePortalClosed ? "rgba(229, 169, 60, 0.78)" : "rgba(52, 211, 153, 0.72)"}`,
              background: activePortalClosed ? "rgba(229, 169, 60, 0.18)" : "rgba(16, 185, 129, 0.16)",
              color: activePortalClosed ? "#FDE68A" : "#6EE7B7",
              fontSize: 10.5,
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            <DoorOpen size={11} />
            <span>{activePortalClosed ? "Closed" : "Open"}</span>
          </button>
          <button
            type="button"
            aria-pressed={activePortalSwingInvert}
            title="Flip Door Swing Inward / Outward (X)"
            onClick={() =>
              useDocumentStore
                .getState()
                .setBrushParams({ activePortalSwingInvert: !activePortalSwingInvert })
            }
            style={{
              height: 24,
              padding: "0 7px",
              borderRadius: 6,
              border: `1px solid ${activePortalSwingInvert ? "rgba(34, 211, 238, 0.72)" : "transparent"}`,
              background: activePortalSwingInvert ? "rgba(34, 211, 238, 0.16)" : "transparent",
              color: activePortalSwingInvert ? "#A5F3FC" : "var(--text-secondary)",
              fontSize: 10.5,
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            {activePortalSwingInvert ? "Outward (X)" : "Inward (X)"}
          </button>
          <button
            type="button"
            aria-pressed={activePortalHingeFlip}
            title="Flip Door Hinge Left / Right (Y)"
            onClick={() =>
              useDocumentStore
                .getState()
                .setBrushParams({ activePortalHingeFlip: !activePortalHingeFlip })
            }
            style={{
              height: 24,
              padding: "0 7px",
              borderRadius: 6,
              border: `1px solid ${activePortalHingeFlip ? "rgba(34, 211, 238, 0.72)" : "transparent"}`,
              background: activePortalHingeFlip ? "rgba(34, 211, 238, 0.16)" : "transparent",
              color: activePortalHingeFlip ? "#A5F3FC" : "var(--text-secondary)",
              fontSize: 10.5,
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            {activePortalHingeFlip ? "Right Hinge (Y)" : "Left Hinge (Y)"}
          </button>
          <button
            type="button"
            aria-pressed={activePortalBlocksLight}
            onClick={() =>
              useDocumentStore
                .getState()
                .setBrushParams({ activePortalBlocksLight: !activePortalBlocksLight })
            }
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 4,
              height: 24,
              padding: "0 7px",
              borderRadius: 6,
              border: `1px solid ${activePortalBlocksLight ? "rgba(229, 169, 60, 0.65)" : "transparent"}`,
              background: activePortalBlocksLight ? "rgba(229, 169, 60, 0.14)" : "transparent",
              color: activePortalBlocksLight ? "#FDE68A" : "var(--text-muted)",
              fontSize: 10.5,
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            <Shield size={11} />
            <span>{activePortalBlocksLight ? "Blocks Light" : "Clear"}</span>
          </button>
          <span
            style={{
              fontFamily: "var(--font-mono)",
              fontSize: 10,
              color: "var(--text-muted)",
              padding: "0 6px",
            }}
          >
            {activePortalWidthCells.toFixed(1)} sq
          </span>
        </div>
      )}

      {activeTool === "path" && (
        <div
          role="toolbar"
          aria-label="Spline Path Quick Bar"
          style={{
            position: "absolute",
            top: 52,
            left: 14,
            zIndex: 18,
            display: "inline-flex",
            alignItems: "center",
            gap: 3,
            padding: 4,
            borderRadius: 9,
            background: "rgba(15, 18, 26, 0.92)",
            border: "1px solid var(--border-strong)",
            backdropFilter: "blur(10px)",
            boxShadow: "0 10px 24px rgba(0, 0, 0, 0.45)",
            flexWrap: "wrap",
          }}
        >
          <button
            type="button"
            aria-pressed={pathCurved}
            title="Toggle Straight vs Curved Next Section (C)"
            onClick={() => useDocumentStore.getState().setBrushParams({ pathCurved: !pathCurved })}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 4,
              height: 24,
              padding: "0 8px",
              borderRadius: 6,
              border: `1px solid ${pathCurved ? "rgba(192, 132, 252, 0.78)" : "rgba(229, 169, 60, 0.65)"}`,
              background: pathCurved ? "rgba(192, 132, 252, 0.2)" : "rgba(229, 169, 60, 0.14)",
              color: pathCurved ? "#E9D5FF" : "#FDE68A",
              fontSize: 10.5,
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            <Spline size={11} />
            <span>{pathCurved ? "Curved (C)" : "Straight (C)"}</span>
          </button>
          <button
            type="button"
            aria-pressed={pathFlipSide}
            onClick={() =>
              useDocumentStore.getState().setBrushParams({ pathFlipSide: !pathFlipSide })
            }
            style={{
              height: 24,
              padding: "0 7px",
              borderRadius: 6,
              border: `1px solid ${pathFlipSide ? "rgba(34, 211, 238, 0.72)" : "transparent"}`,
              background: pathFlipSide ? "rgba(34, 211, 238, 0.16)" : "transparent",
              color: pathFlipSide ? "#A5F3FC" : "var(--text-secondary)",
              fontSize: 10.5,
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Flip Side
          </button>
          <button
            type="button"
            aria-pressed={pathTaperEnds}
            onClick={() =>
              useDocumentStore.getState().setBrushParams({ pathTaperEnds: !pathTaperEnds })
            }
            style={{
              height: 24,
              padding: "0 7px",
              borderRadius: 6,
              border: `1px solid ${pathTaperEnds ? "rgba(229, 169, 60, 0.72)" : "transparent"}`,
              background: pathTaperEnds ? "rgba(229, 169, 60, 0.16)" : "transparent",
              color: pathTaperEnds ? "#FDE68A" : "var(--text-secondary)",
              fontSize: 10.5,
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Taper
          </button>
          <button
            type="button"
            aria-pressed={pathFadeEnds}
            onClick={() =>
              useDocumentStore.getState().setBrushParams({ pathFadeEnds: !pathFadeEnds })
            }
            style={{
              height: 24,
              padding: "0 7px",
              borderRadius: 6,
              border: `1px solid ${pathFadeEnds ? "rgba(229, 169, 60, 0.72)" : "transparent"}`,
              background: pathFadeEnds ? "rgba(229, 169, 60, 0.16)" : "transparent",
              color: pathFadeEnds ? "#FDE68A" : "var(--text-secondary)",
              fontSize: 10.5,
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Fade
          </button>
          <button
            type="button"
            aria-pressed={pathBlocksScatter}
            onClick={() =>
              useDocumentStore.getState().setBrushParams({ pathBlocksScatter: !pathBlocksScatter })
            }
            style={{
              height: 24,
              padding: "0 7px",
              borderRadius: 6,
              border: `1px solid ${pathBlocksScatter ? "rgba(52, 211, 153, 0.65)" : "transparent"}`,
              background: pathBlocksScatter ? "rgba(16, 185, 129, 0.14)" : "transparent",
              color: pathBlocksScatter ? "#6EE7B7" : "var(--text-muted)",
              fontSize: 10.5,
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Clear Scatter
          </button>
          <span
            style={{
              fontFamily: "var(--font-mono)",
              fontSize: 10,
              color: "var(--text-muted)",
              padding: "0 6px",
            }}
          >
            {pathWidthCells.toFixed(1)} sq
          </span>
        </div>
      )}

      {activeTool === "template" && (
        <div
          role="toolbar"
          aria-label="Object Template Transform Bar"
          style={{
            position: "absolute",
            top: 52,
            left: 14,
            zIndex: 18,
            display: "inline-flex",
            alignItems: "center",
            gap: 3,
            padding: 4,
            borderRadius: 9,
            background: "rgba(15, 18, 26, 0.92)",
            border: "1px solid var(--border-strong)",
            backdropFilter: "blur(10px)",
            boxShadow: "0 10px 24px rgba(0, 0, 0, 0.45)",
          }}
        >
          <button
            type="button"
            title="Rotate Template -45° (Q)"
            onClick={() =>
              useDocumentStore
                .getState()
                .setTemplateTransform({ rotationRad: templateRotationRad - Math.PI / 4 })
            }
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 3,
              height: 24,
              padding: "0 7px",
              borderRadius: 6,
              border: "1px solid transparent",
              background: "transparent",
              color: "var(--text-secondary)",
              fontSize: 10.5,
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            <RotateCcw size={11} />
            <span>-45°</span>
          </button>
          <button
            type="button"
            title="Rotate Template +45° (E)"
            onClick={() =>
              useDocumentStore
                .getState()
                .setTemplateTransform({ rotationRad: templateRotationRad + Math.PI / 4 })
            }
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 3,
              height: 24,
              padding: "0 7px",
              borderRadius: 6,
              border: "1px solid transparent",
              background: "transparent",
              color: "var(--text-secondary)",
              fontSize: 10.5,
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            <RotateCw size={11} />
            <span>+45°</span>
          </button>
          <button
            type="button"
            aria-pressed={templateFlipX}
            onClick={() =>
              useDocumentStore.getState().setTemplateTransform({ flipX: !templateFlipX })
            }
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 4,
              height: 24,
              padding: "0 7px",
              borderRadius: 6,
              border: `1px solid ${templateFlipX ? "rgba(34, 211, 238, 0.72)" : "transparent"}`,
              background: templateFlipX ? "rgba(34, 211, 238, 0.16)" : "transparent",
              color: templateFlipX ? "#A5F3FC" : "var(--text-secondary)",
              fontSize: 10.5,
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            <FlipHorizontal2 size={11} />
            <span>Flip H</span>
          </button>
          <button
            type="button"
            aria-pressed={templateFlipY}
            onClick={() =>
              useDocumentStore.getState().setTemplateTransform({ flipY: !templateFlipY })
            }
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 4,
              height: 24,
              padding: "0 7px",
              borderRadius: 6,
              border: `1px solid ${templateFlipY ? "rgba(34, 211, 238, 0.72)" : "transparent"}`,
              background: templateFlipY ? "rgba(34, 211, 238, 0.16)" : "transparent",
              color: templateFlipY ? "#A5F3FC" : "var(--text-secondary)",
              fontSize: 10.5,
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            <FlipVertical2 size={11} />
            <span>Flip V</span>
          </button>
          <button
            type="button"
            onClick={() =>
              useDocumentStore
                .getState()
                .setTemplateTransform({ rotationRad: 0, scale: 1, flipX: false, flipY: false })
            }
            style={{
              height: 24,
              padding: "0 7px",
              borderRadius: 6,
              border: "1px solid var(--border-subtle)",
              background: "transparent",
              color: "var(--text-muted)",
              fontSize: 10,
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Reset
          </button>
          <span
            style={{
              fontFamily: "var(--font-mono)",
              fontSize: 10,
              color: "var(--accent-gold)",
              padding: "0 6px",
            }}
          >
            {Math.round(templateScale * 100)}% ·{" "}
            {Math.round((((templateRotationRad * 180) / Math.PI) % 360 + 360) % 360)}°
          </span>
        </div>
      )}

      {activeTool === "light" && (
        <div
          role="toolbar"
          aria-label="Lighting Quick Bar"
          style={{
            position: "absolute",
            top: 52,
            left: 14,
            zIndex: 18,
            display: "inline-flex",
            alignItems: "center",
            gap: 3,
            padding: 4,
            borderRadius: 9,
            background: "rgba(15, 18, 26, 0.92)",
            border: "1px solid var(--border-strong)",
            backdropFilter: "blur(10px)",
            boxShadow: "0 10px 24px rgba(0, 0, 0, 0.45)",
            flexWrap: "wrap",
          }}
        >
          <button
            type="button"
            aria-pressed={doc.lighting.enabled}
            onClick={() =>
              useDocumentStore
                .getState()
                .setLightingSettings({ enabled: !doc.lighting.enabled })
            }
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 4,
              height: 24,
              padding: "0 8px",
              borderRadius: 6,
              border: `1px solid ${doc.lighting.enabled ? "rgba(229, 169, 60, 0.8)" : "var(--border-subtle)"}`,
              background: doc.lighting.enabled ? "rgba(229, 169, 60, 0.2)" : "transparent",
              color: doc.lighting.enabled ? "#FDE68A" : "var(--text-muted)",
              fontSize: 10.5,
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            <Lightbulb size={11} />
            <span>{doc.lighting.enabled ? "Lighting ON" : "Lighting OFF"}</span>
          </button>
          <span style={{ width: 1, height: 16, background: "var(--border-subtle)", margin: "0 2px" }} />
          {([360, 90, 60] as const).map((deg) => (
            <button
              key={deg}
              type="button"
              aria-pressed={activeLightConeDeg === deg}
              onClick={() =>
                useDocumentStore.getState().setBrushParams({ activeLightConeDeg: deg })
              }
              style={{
                height: 24,
                padding: "0 7px",
                borderRadius: 6,
                border: `1px solid ${activeLightConeDeg === deg ? "rgba(34, 211, 238, 0.78)" : "transparent"}`,
                background: activeLightConeDeg === deg ? "rgba(34, 211, 238, 0.18)" : "transparent",
                color: activeLightConeDeg === deg ? "#A5F3FC" : "var(--text-secondary)",
                fontSize: 10.5,
                fontWeight: activeLightConeDeg === deg ? 700 : 500,
                cursor: "pointer",
              }}
            >
              {deg === 360 ? "360° Point" : `${deg}° Cone`}
            </button>
          ))}
          <button
            type="button"
            aria-pressed={activeLightCastShadows}
            onClick={() =>
              useDocumentStore
                .getState()
                .setBrushParams({ activeLightCastShadows: !activeLightCastShadows })
            }
            style={{
              height: 24,
              padding: "0 7px",
              borderRadius: 6,
              border: `1px solid ${activeLightCastShadows ? "rgba(229, 169, 60, 0.72)" : "transparent"}`,
              background: activeLightCastShadows ? "rgba(229, 169, 60, 0.16)" : "transparent",
              color: activeLightCastShadows ? "#FDE68A" : "var(--text-muted)",
              fontSize: 10.5,
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Shadows
          </button>
          <button
            type="button"
            aria-pressed={activeLightFlicker}
            onClick={() =>
              useDocumentStore
                .getState()
                .setBrushParams({ activeLightFlicker: !activeLightFlicker })
            }
            style={{
              height: 24,
              padding: "0 7px",
              borderRadius: 6,
              border: `1px solid ${activeLightFlicker ? "rgba(251, 146, 60, 0.78)" : "transparent"}`,
              background: activeLightFlicker ? "rgba(251, 146, 60, 0.18)" : "transparent",
              color: activeLightFlicker ? "#FED7AA" : "var(--text-muted)",
              fontSize: 10.5,
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Flicker
          </button>
          <span
            style={{
              fontFamily: "var(--font-mono)",
              fontSize: 10,
              color: "var(--text-muted)",
              padding: "0 6px",
            }}
          >
            {activeLightRadiusCells.toFixed(1)} sq
          </span>
          <span style={{ width: 1, height: 16, background: "var(--border-subtle)", margin: "0 2px" }} />
          {(() => {
            const pendingCount = activeFloorAutoLightPlan?.totalNewLights ?? 0;
            const totalEmitters = activeFloorAutoLightPlan?.totalEmitters ?? 0;
            const allLit = pendingCount === 0 && totalEmitters > 0;
            return (
              <button
                type="button"
                disabled={pendingCount === 0}
                onClick={() =>
                  useDocumentStore.getState().autoLightPropsOnScope({ scope: "floor" })
                }
                title={
                  pendingCount > 0
                    ? `Auto-place ${pendingCount} matching 2D light${pendingCount === 1 ? "" : "s"} on this floor in one undoable step (Ctrl+Z to undo · use Lighting panel on the right for All Floors or By Floor)`
                    : allLit
                      ? `All ${totalEmitters} detected emissive props on this floor are already lit`
                      : "No unlit lamps, hearths, braziers, or glowing magic props detected on this floor"
                }
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 4,
                  height: 24,
                  padding: "0 8px",
                  borderRadius: 6,
                  border: `1px solid ${
                    pendingCount > 0
                      ? "rgba(229, 169, 60, 0.55)"
                      : allLit
                        ? "rgba(16, 185, 129, 0.38)"
                        : "var(--border-subtle)"
                  }`,
                  background:
                    pendingCount > 0
                      ? "rgba(229, 169, 60, 0.14)"
                      : allLit
                        ? "rgba(16, 185, 129, 0.1)"
                        : "transparent",
                  color:
                    pendingCount > 0
                      ? "#FDE68A"
                      : allLit
                        ? "#6EE7B7"
                        : "var(--text-muted)",
                  fontSize: 10.5,
                  fontWeight: 600,
                  opacity: pendingCount === 0 && !allLit ? 0.55 : 1,
                  cursor: pendingCount > 0 ? "pointer" : "default",
                }}
              >
                {allLit ? <Check size={11} /> : <Sparkles size={11} />}
                <span>
                  {pendingCount > 0
                    ? `Auto-Light Floor (+${pendingCount})`
                    : allLit
                      ? `All Lit (${totalEmitters})`
                      : "Auto-Light Floor"}
                </span>
              </button>
            );
          })()}
        </div>
      )}

      {activeTool === "dm_note" && (
        <div
          role="toolbar"
          aria-label="DM Notes Badge & Display Bar"
          style={{
            position: "absolute",
            top: 52,
            left: 14,
            zIndex: 18,
            display: "inline-flex",
            alignItems: "center",
            gap: 3,
            padding: 4,
            borderRadius: 9,
            background: "rgba(15, 18, 26, 0.92)",
            border: "1px solid var(--border-strong)",
            backdropFilter: "blur(10px)",
            boxShadow: "0 10px 24px rgba(0, 0, 0, 0.45)",
            flexWrap: "wrap",
            maxWidth: "calc(100% - 28px)",
          }}
        >
          {DM_NOTE_BADGES.map((b) => {
            const bm = DM_NOTE_BADGE_META[b];
            const active = dmNoteDefaultBadge === b;
            return (
              <button
                key={b}
                type="button"
                aria-pressed={active}
                title={`${bm.label} (${bm.hotkey})`}
                onClick={() =>
                  useDocumentStore.getState().setDmNoteDefaults({
                    badge: b,
                    colorHex: bm.defaultColorHex,
                  })
                }
                style={{
                  height: 23,
                  padding: "0 6px",
                  borderRadius: 6,
                  border: `1px solid ${active ? bm.defaultColorHex : "transparent"}`,
                  background: active ? `${bm.defaultColorHex}2A` : "transparent",
                  color: active ? bm.defaultColorHex : "var(--text-secondary)",
                  fontSize: 9.5,
                  fontWeight: 800,
                  cursor: "pointer",
                }}
              >
                {bm.shortLabel}
              </button>
            );
          })}
          <span style={{ width: 1, height: 16, background: "var(--border-subtle)", margin: "0 2px" }} />
          {(
            [
              { id: "pill" as const, label: "Pills" },
              { id: "numbered" as const, label: "#Keys" },
              { id: "icon" as const, label: "Dots" },
            ]
          ).map((stOpt) => (
            <button
              key={stOpt.id}
              type="button"
              aria-pressed={dmPinDisplayStyle === stOpt.id}
              onClick={() => useDocumentStore.getState().setDmPinDisplayStyle(stOpt.id)}
              style={{
                height: 23,
                padding: "0 6px",
                borderRadius: 6,
                border: `1px solid ${dmPinDisplayStyle === stOpt.id ? "rgba(229, 169, 60, 0.78)" : "transparent"}`,
                background: dmPinDisplayStyle === stOpt.id ? "rgba(229, 169, 60, 0.18)" : "transparent",
                color: dmPinDisplayStyle === stOpt.id ? "#FDE68A" : "var(--text-muted)",
                fontSize: 9.5,
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              {stOpt.label}
            </button>
          ))}
        </div>
      )}

      {preferences.showToolHints && !referenceAlignState && (
        <div className="dc-canvas-hint-pill">
          {eyedropperTarget
            ? "Eyedropper Active · Click anywhere on the map to sample a color · Press Esc to cancel"
            : activeTool === "wall"
              ? wallDrawMode === "box"
                ? "Box Room (2) · Drag corner-to-corner for a closed room · Hold Shift for square · Hold Ctrl for center-out · Q/E or Shift+Wheel rotates 15°"
                : wallDrawMode === "circle"
                  ? "Circle / Tower (3) · Click center & drag outward · Pick Round / Oval / 6 / 8 / 12 in bar · Hold Shift to snap radius · Q/E rotates"
                  : wallDrawMode === "arc"
                    ? draftPoints.length === 0
                      ? "3-Point Arc (4) · Step 1/3: Click arc start point (snaps magnetically to existing wall corners & edges)"
                      : draftPoints.length === 1
                        ? "3-Point Arc (4) · Step 2/3: Click arc end point · Hold Shift for 45°/90° chord alignment"
                        : "3-Point Arc (4) · Step 3/3: Move cursor to shape the circular bow & click to commit · Hold Shift to snap 90° / 180°"
                    : wallDrawMode === "split"
                      ? wallSplitSubMode === "breach"
                        ? "Carve Breach (5) · Click any wall to punch a clean open archway/breach · [ / ] or Alt+Wheel adjusts breach width"
                        : "Split Seam (5) · Click any wall to split it into independent segments (or open a closed Box Room loop)"
                      : wallDrawMode === "corridor"
                        ? "Corridor Path (6) · Click centerline points (Shift = 45° lock · C = Curved) · Double-click / Enter builds parallel walls · [ / ] adjusts width"
                        : "Free Wall (1) · Click points (Shift = 45°/90° lock · C = Curved · Backspace = undo point · Click start dot to close) · Alt bypasses snap"
              : activeTool === "roof"
              ? roofDrawMode === "box"
                ? "Box Roof (2) · Drag corner-to-corner over walls (+ auto overhang) · Hold Shift for square · Q/E flips ridge 90° · Shift+Wheel rotates sun"
                : roofDrawMode === "cone"
                  ? "Tower / Dome (3) · Click spire center and drag outward to set turret radius · Shift+Wheel rotates sun · Pick Round/6/8/12 facets in Inspector"
                  : roofDrawMode === "auto_room"
                    ? "Auto-Roof Room (4) · Click inside any enclosed walled building to fit a roof automatically (works on ROOF level over floor below too!)"
                    : "Ridge Path (1) · Click points along the roof ridge (like Path tool) · Double-click / Enter to finish · [ / ] or Alt+Wheel adjusts span · C curves"
              : activeTool === "water"
              ? waterDrawMode === "river_path"
                ? "River Path (2) · Click points along stream course · Double-click or Enter to finish · [ / ] or Alt+Wheel adjusts width"
                : waterDrawMode === "polygon"
                  ? "Lake Polygon (3) · Click coastline vertices · Click start dot, Double-click, or Enter to close · Backspace undoes vertex"
                  : waterDrawMode === "erase"
                    ? "Island / Erase (4 / E) · Drag to carve dry islands or trim shorelines · Press E to return to Lake Brush"
                    : altDown
                      ? "Lake Brush → ISLAND / ERASE (Alt Held) · Drag to carve dry islands or trim shorelines · Release Alt to paint"
                      : "Lake Brush (1) · Drag to paint or seamlessly extend matching water · Hold Alt (or E) to carve islands/trim shores · [ / ] resizes"
              : activeTool === "terrain"
              ? terrainEyedropper
                ? "Sample Floor Eyedropper · Click any floor tile to sample texture, angle, scale & slope shade · Esc cancels"
                : terrainMode === "flood"
                  ? "Smart Room Fill (K) · Click inside any walled room or open yard to fill cleanly to the walls · Pick texture in Vault"
                  : terrainMode === "rect"
                    ? "Rectangle Fill (R) · Click & drag corner-to-corner to fill crisp buildings or plazas · Hold Alt for free snap"
                    : terrainMode === "polygon"
                      ? "Polygon Fill · Click corners of any custom area · Click start dot, Double-click, or Enter to fill · Backspace undoes corner"
                      : TOOL_HINTS.terrain
              : activeTool === "cave"
                ? caveDrawMode === "entrance"
                  ? "Entrance / Exit (5) · Click wall to open with fade-to-terrain · Drag gold knobs for Width, cyan arrow for Fade, or center dot to slide"
                  : caveDrawMode === "dungeon_rect"
                    ? "Dungeon Room (2) · Click & drag corner-to-corner to carve crisp auto-walled rooms (overlapping rooms auto-merge!)"
                    : caveDrawMode === "erase"
                      ? "Carve-Back Eraser (4 / E) · Drag organic rock pillar, or hold Shift+Drag for crisp rectangular column · Press E to return to Brush · [ / ] or Alt+Wheel resizes"
                      : caveDrawMode === "polygon"
                        ? "Polygon Chamber (3) · Click corners, then click start dot / Double-click / Enter to carve custom angled chamber"
                        : altDown
                          ? "Cave Brush → ERASE (Alt Held) · Drag to carve back rock/pillars · Add Shift for crisp rectangle · Release Alt to paint"
                          : "Cave Brush (1) · Drag organic chambers & tunnels · Hold Alt (or press E) to Erase · [ / ] or Alt+Wheel resizes"
                : doc.mode === "world" && activeTool === "measure"
                  ? "Overland Travel Ruler (M) · Click to drop multi-waypoint route legs · Shift+Click any Trail to time it · Esc clears · Save as Trail in Inspector"
                  : doc.mode !== "world" && activeTool === "measure"
                    ? tacticalMeasureShape === "line"
                      ? "Tactical Path Ruler (M) · Click to drop multi-waypoint movement legs around corners · Choose Exact / 5e / PF2e in Inspector · Esc clears"
                      : `Spell AoE ${tacticalMeasureShape.toUpperCase()} (M) · Click & drag from origin to sweep template & highlight affected squares · Esc clears`
                    : doc.mode === "world" && activeTool === "select"
                      ? "Select & Navigate (V) · Click symbols, labels, rivers, roads, or realms · Drag empty space to Marquee Multi-Select · Shift+Click to add/remove"
                      : activeTool === "stamp" && stampEraseMode
                        ? "Sweep-Eraser · Drag across props or symbols to erase matching items in one Undo step · [ / ] or Alt+Wheel resizes eraser ring"
                        : doc.mode === "world" && activeTool === "world_biome" && worldBiomeEraseMode
                            ? worldBiomeTarget === "atmosphere"
                              ? "Fog / Mist Eraser · Drag to carve peaks or erase localized overhead fog without touching land or ocean · [ / ] or Alt+Wheel resizes"
                              : "Biome Local Eraser · Drag to erase painted biome strokes inside brush ring · [ / ] or Alt+Wheel resizes"
                            : doc.mode === "world" && activeTool === "world_biome" && worldBiomeEyedropper
                              ? "Biome Eyedropper · Click anywhere on land or ocean to sample painted color into your brush · Esc cancels"
                              : doc.mode === "world" && activeTool === "world_biome" && worldBiomeBlendSmudge
                                ? "Biome Soften Blend · Drag across biome borders to pull & feather harsh seams with a soft watercolor glaze · [ / ] or Alt+Wheel resizes"
                                : doc.mode === "world" && activeTool === "world_biome" && worldBiomeTarget === "atmosphere"
                                  ? "Drag to paint overhead Fog / Mist above mountains & coastlines (beneath labels) · [ / ] or Alt+Wheel resizes"
                                  : doc.mode === "world" && activeTool === "world_biome" && worldBiomeTarget === "ocean"
                                    ? "Drag to paint ocean-clipped seas & trenches (never bleeds onto land) · [ / ] or Alt+Wheel resizes"
                                    : doc.mode === "world" && activeTool === "world_biome" && worldBiomeTarget === "both"
                                      ? "Drag to paint ground washes freely across both land & ocean · [ / ] or Alt+Wheel resizes"
                                      : TOOL_HINTS[activeTool]}
        </div>
      )}

      {/* Floating Universal Reference & Trace Overlay Studio HUD (DM / Editor Mode only) */}
      {dmViewMode && <ReferenceOverlayPanel />}

      {/* Guided 2-Point Landmark Auto-Align Top Banner */}
      {dmViewMode && referenceAlignState && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          style={{
            position: "absolute",
            top: 52,
            left: "50%",
            transform: "translateX(-50%)",
            zIndex: 52,
            background: "rgba(11, 14, 22, 0.96)",
            border: "1px solid rgba(52, 211, 153, 0.65)",
            borderRadius: 10,
            padding: "8px 14px",
            boxShadow: "0 12px 32px rgba(0, 0, 0, 0.6)",
            display: "flex",
            alignItems: "center",
            gap: 12,
            fontSize: 12,
            color: "#ECFDF5",
            whiteSpace: "nowrap",
          }}
        >
          <span
            style={{
              background:
                referenceAlignState.step === "refA" || referenceAlignState.step === "refB"
                  ? "rgba(56, 189, 248, 0.22)"
                  : "rgba(251, 191, 36, 0.22)",
              color:
                referenceAlignState.step === "refA" || referenceAlignState.step === "refB"
                  ? "#7DD3FC"
                  : "#FDE68A",
              fontWeight: 700,
              fontSize: 10.5,
              padding: "2px 7px",
              borderRadius: 5,
              fontFamily: "var(--font-mono)",
            }}
          >
            {referenceAlignState.step === "refA"
              ? "STEP 1 / 4 · REFERENCE"
              : referenceAlignState.step === "mapA"
                ? "STEP 2 / 4 · LIVE MAP"
                : referenceAlignState.step === "refB"
                  ? "STEP 3 / 4 · REFERENCE"
                  : "STEP 4 / 4 · LIVE MAP"}
          </span>
          <span>
            {referenceAlignState.step === "refA"
              ? "Click a crisp mainland coastline corner (A) on the REFERENCE (bright)"
              : referenceAlignState.step === "mapA"
                ? "Click that exact same coastline corner (A) on your LIVE MAP (reference dimmed)"
                : referenceAlignState.step === "refB"
                  ? "Click a far opposite coastline corner (B) on the REFERENCE (bright)"
                  : "Click that exact same coastline corner (B) on your LIVE MAP to lock 1:1"}
          </span>
          {referenceAlignState.step !== "refA" && (
            <button
              type="button"
              className="dc-btn dc-btn-ghost"
              style={{ height: 22, padding: "0 8px", fontSize: 10.5, color: "#BAE6FD" }}
              onClick={() => useDocumentStore.getState().stepBackReferenceAlign()}
              title="Undo previous alignment click (Backspace)"
            >
              ← Back
            </button>
          )}
          <button
            type="button"
            className="dc-btn dc-btn-ghost"
            style={{ height: 22, padding: "0 8px", fontSize: 10.5, color: "#FCA5A5" }}
            onClick={() => useDocumentStore.getState().cancelReferenceTwoPointAlign()}
          >
            Cancel (Esc)
          </button>
        </div>
      )}

      {/* Hover-to-Read Tabletop DM Note Card (DM View, non-blocking tooltip while gliding mouse over pins) */}
      {dmViewMode &&
        hoveredDmNote &&
        dragRef.current.mode === "none" &&
        dmNoteEditorTarget?.id !== hoveredDmNote.id &&
        (() => {
          const lyr = doc.layers.find((l) => l.id === hoveredDmNote.layerId);
          const note = lyr?.dmNotes?.find((n) => n.id === hoveredDmNote.id);
          if (!lyr || !note || !lyr.visible) return null;
          const wrap = wrapRef.current;
          const cam = camRef.current;
          const anchorScreen = {
            x: cam.x + note.x * cam.cellPx,
            y: cam.y + note.y * cam.cellPx,
          };
          const viewportSize = {
            w: wrap?.clientWidth ?? 1200,
            h: wrap?.clientHeight ?? 800,
          };
          const lv = doc.levels.find((x) => x.id === lyr.levelId);
          const pinNum = buildDmNoteNumberMap(doc).get(note.id);
          return (
            <DmNoteHoverCard
              note={note}
              pinNumber={pinNum}
              levelCode={doc.mode === "world" ? "ATLAS" : lv?.shortCode}
              anchorScreen={anchorScreen}
              viewportSize={viewportSize}
            />
          );
        })()}

      {/* World Sub-Region Crop Action Popover (Region / City / Battlemap / Link / Undoable Crop) */}
      {doc.mode === "world" &&
        pendingWorldCropRect &&
        (() => {
          const wrap = wrapRef.current;
          const cam = camRef.current;
          const anchorScreen = {
            x: cam.x + pendingWorldCropRect.x1 * cam.cellPx,
            y: cam.y + ((pendingWorldCropRect.y0 + pendingWorldCropRect.y1) * 0.5) * cam.cellPx,
          };
          const viewportSize = {
            w: wrap?.clientWidth ?? 1200,
            h: wrap?.clientHeight ?? 800,
          };
          return (
            <WorldCropActionPopover
              bounds={pendingWorldCropRect}
              anchorScreen={anchorScreen}
              viewportSize={viewportSize}
              onClose={() => {
                setPendingWorldCropRect(null);
                bumpRender();
              }}
            />
          );
        })()}

      {/* Floating On-Canvas Quick-Edit Popover (auto-opens on pin drop or double-click) */}
      {dmViewMode &&
        dmNoteEditorTarget &&
        (() => {
          const lyr = doc.layers.find((l) => l.id === dmNoteEditorTarget.layerId);
          const note = lyr?.dmNotes?.find((n) => n.id === dmNoteEditorTarget.id);
          if (!lyr || !note) return null;
          const wrap = wrapRef.current;
          const cam = camRef.current;
          const anchorScreen = {
            x: cam.x + note.x * cam.cellPx,
            y: cam.y + note.y * cam.cellPx,
          };
          const viewportSize = {
            w: wrap?.clientWidth ?? 1200,
            h: wrap?.clientHeight ?? 800,
          };
          const pinNum = buildDmNoteNumberMap(doc).get(note.id);
          return (
            <DmNoteQuickEditorPopover
              note={note}
              layerId={lyr.id}
              pinNumber={pinNum}
              levels={doc.levels}
              currentLevelId={lyr.levelId}
              isWorld={doc.mode === "world"}
              anchorScreen={anchorScreen}
              viewportSize={viewportSize}
              onClose={() => useDocumentStore.getState().openDmNoteEditor(null)}
            />
          );
        })()}
    </div>
  );
});
