import React from "react";
import { FolderPlus, Sparkles, Star, Tag, X } from "lucide-react";
import { useDocumentStore } from "@/store/documentStore";
import { useVaultStore } from "@/store/vaultStore";
import type { ContextMenuEntry } from "@/ui/common/ContextMenu";

interface VaultBatchBarProps {
  onOpenContextMenu: (
    x: number,
    y: number,
    ariaLabel: string,
    entries: ContextMenuEntry[],
  ) => void;
}

export const VaultBatchBar: React.FC<VaultBatchBarProps> = React.memo(({ onOpenContextMenu }) => {
  const multiSelectedIds = useVaultStore((s) => s.multiSelectedIds);
  const assetById = useVaultStore((s) => s.assetById);
  const biomeKits = useVaultStore((s) => s.biomeKits);

  if (multiSelectedIds.length === 0) return null;

  const vault = useVaultStore.getState();
  const docStore = useDocumentStore.getState();

  const objectIds = multiSelectedIds.filter((id) => assetById.get(id)?.category === "object");

  const handleAddToScatter = () => {
    if (objectIds.length === 0) return;
    const cur = useDocumentStore.getState().scatterAssetIds;
    const next = Array.from(new Set([...cur, ...objectIds]));
    const added = next.length - cur.length;
    docStore.setBrushParams({ scatterAssetIds: next });
    docStore.pushToast(
      added > 0
        ? `Added ${added} prop${added === 1 ? "" : "s"} to Smart Scatter Pool (${next.length} total)`
        : "Selected props are already in Smart Scatter Pool",
      added > 0 ? "success" : "info",
    );
  };

  const handleOpenCollectionsMenu = (e: React.MouseEvent<HTMLButtonElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const entries: ContextMenuEntry[] = [
      ...biomeKits.map((k) => ({
        type: "item" as const,
        id: `batch-col-${k.id}`,
        label: `${k.name} (${k.assetIds.length})`,
        onSelect: () => {
          const added = vault.batchAddAssetsToKit(k.id, multiSelectedIds);
          docStore.pushToast(
            added > 0
              ? `Added ${added} asset${added === 1 ? "" : "s"} to "${k.name}"`
              : `All selected assets are already in "${k.name}"`,
            added > 0 ? "success" : "info",
          );
        },
      })),
      ...(biomeKits.length > 0 ? [{ type: "separator" as const }] : []),
      {
        type: "item",
        id: "batch-col-new",
        label: "+ New Collection from Selection…",
        onSelect: () => {
          const name = window.prompt("New Collection name:");
          if (!name) return;
          const newId = vault.createBiomeKit(name);
          if (newId) {
            vault.batchAddAssetsToKit(newId, multiSelectedIds);
            docStore.pushToast(
              `Created "${name.trim()}" with ${multiSelectedIds.length} asset${multiSelectedIds.length === 1 ? "" : "s"}`,
              "success",
            );
          }
        },
      },
    ];
    onOpenContextMenu(Math.max(8, r.left), Math.max(8, r.top - 120), "Add Selection to Collection", entries);
  };

  const handleBatchTag = () => {
    const tag = window.prompt(`Add custom tag to ${multiSelectedIds.length} selected assets:`);
    if (!tag) return;
    vault.batchAddTag(multiSelectedIds, tag);
    docStore.pushToast(
      `Tagged ${multiSelectedIds.length} assets with #${tag.trim().replace(/^#/, "").toLowerCase()}`,
      "success",
    );
  };

  return (
    <div className="dc-vault-batch-bar" role="toolbar" aria-label="Multi-select batch actions">
      <span className="dc-vault-batch-count">
        {multiSelectedIds.length} selected
      </span>

      <div style={{ display: "flex", alignItems: "center", gap: 5, flexWrap: "wrap" }}>
        {objectIds.length > 0 && (
          <button
            type="button"
            className="dc-btn dc-btn-ghost"
            style={{ height: 22, fontSize: 10, padding: "0 7px", gap: 4 }}
            onClick={handleAddToScatter}
            title="Add all selected Battlemap props to the Smart Scatter brush pool (Z)"
          >
            <Sparkles size={10} aria-hidden="true" style={{ color: "#34D399" }} />
            <span>+ Scatter ({objectIds.length})</span>
          </button>
        )}

        <button
          type="button"
          className="dc-btn dc-btn-ghost"
          style={{ height: 22, fontSize: 10, padding: "0 7px", gap: 4 }}
          onClick={handleOpenCollectionsMenu}
        >
          <FolderPlus size={10} aria-hidden="true" style={{ color: "#C4B5FD" }} />
          <span>+ Collection ▾</span>
        </button>

        <button
          type="button"
          className="dc-btn dc-btn-ghost"
          style={{ height: 22, fontSize: 10, padding: "0 7px", gap: 4 }}
          onClick={() => {
            vault.batchToggleFavorites(multiSelectedIds);
            docStore.pushToast(`Updated Favorites for ${multiSelectedIds.length} assets`, "success");
          }}
        >
          <Star size={10} aria-hidden="true" style={{ color: "var(--accent-gold)" }} />
          <span>Favorite</span>
        </button>

        <button
          type="button"
          className="dc-btn dc-btn-ghost"
          style={{ height: 22, fontSize: 10, padding: "0 7px", gap: 4 }}
          onClick={handleBatchTag}
        >
          <Tag size={10} aria-hidden="true" />
          <span># Tag…</span>
        </button>

        <button
          type="button"
          className="dc-mini-icon-btn"
          style={{ width: 20, height: 20 }}
          aria-label="Clear multi-selection"
          title="Clear selection"
          onClick={() => vault.clearMultiSelect()}
        >
          <X size={11} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
});
