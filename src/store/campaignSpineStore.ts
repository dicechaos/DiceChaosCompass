import { create } from "zustand";
import { parseConnectionsCampaignJson } from "@/engine/wikiLinkSpine";
import type { ConnectionsSpineSnapshot } from "@/types/map";

const SPINE_STORAGE_KEY = "dc-compass-connections-spine-v1";

function loadPersistedSpine(): ConnectionsSpineSnapshot | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(SPINE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ConnectionsSpineSnapshot;
    if (!parsed || !Array.isArray(parsed.nodes)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function persistSpineSafely(snapshot: ConnectionsSpineSnapshot | null): boolean {
  if (typeof window === "undefined") return false;
  try {
    if (!snapshot) {
      window.localStorage.removeItem(SPINE_STORAGE_KEY);
      return true;
    }
    const serialized = JSON.stringify(snapshot);
    window.localStorage.setItem(SPINE_STORAGE_KEY, serialized);
    return true;
  } catch {
    // If large embedded portraits exceed localStorage quota, persist a lightweight copy without portraits
    if (snapshot) {
      try {
        const slim: ConnectionsSpineSnapshot = {
          ...snapshot,
          nodes: snapshot.nodes.map(({ portrait: _p, ...rest }) => rest),
        };
        window.localStorage.setItem(SPINE_STORAGE_KEY, JSON.stringify(slim));
        return true;
      } catch {
        return false;
      }
    }
    return false;
  }
}

interface CampaignSpineState {
  /** Workspace-level read-only snapshot of an imported DiceChaosConnections campaign file */
  connectionsSpine: ConnectionsSpineSnapshot | null;
  /** Currently open Connections Entity Dossier Popover node ID (null when closed) */
  activeDossierNodeId: string | null;
  /** Import a raw DiceChaosConnections (.dcc / .json) campaign file into the workspace spine */
  importConnectionsJson: (
    rawText: string,
    fileName: string,
  ) => { ok: boolean; error?: string; nodeCount?: number; campaignTitle?: string };
  /** Directly load a pre-parsed snapshot (useful for tests & future live bridge) */
  setConnectionsSpine: (snapshot: ConnectionsSpineSnapshot | null) => void;
  /** Detach the imported DiceChaosConnections campaign spine */
  clearConnectionsSpine: () => void;
  /** Open or close the read-only Connections Entity Dossier Popover */
  openConnectionsDossier: (nodeId: string | null) => void;
}

export const useCampaignSpineStore = create<CampaignSpineState>((set) => ({
  connectionsSpine: loadPersistedSpine(),
  activeDossierNodeId: null,

  importConnectionsJson: (rawText, fileName) => {
    const { snapshot, error } = parseConnectionsCampaignJson(rawText, fileName);
    if (!snapshot) {
      return { ok: false, error: error ?? "Unable to import Connections file." };
    }
    persistSpineSafely(snapshot);
    set({ connectionsSpine: snapshot, activeDossierNodeId: null });
    return {
      ok: true,
      nodeCount: snapshot.nodes.length,
      campaignTitle: snapshot.campaignTitle,
    };
  },

  setConnectionsSpine: (snapshot) => {
    persistSpineSafely(snapshot);
    set({ connectionsSpine: snapshot, activeDossierNodeId: null });
  },

  clearConnectionsSpine: () => {
    persistSpineSafely(null);
    set({ connectionsSpine: null, activeDossierNodeId: null });
  },

  openConnectionsDossier: (nodeId) => set({ activeDossierNodeId: nodeId }),
}));
