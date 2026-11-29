import React from "react";
import { Check, Eye, Star } from "lucide-react";
import {
  describeAssetColorCapability,
  isNativeColorableAsset,
} from "@/engine/colorShader";
import { formatAssetFootprint } from "@/engine/vaultTaxonomy";
import { formatVaultSourceLabel, useVaultStore } from "@/store/vaultStore";
import { SOURCE_BADGE } from "@/ui/vault/vaultShared";
import type { VaultAsset } from "@/types/map";

interface VaultTileCardProps {
  asset: VaultAsset;
  variant: "drawer" | "modal";
  selected: boolean;
  multiSelected: boolean;
  multiSelectActive: boolean;
  orderedIds: string[];
  mapUsageCount?: number;
  modalThumbPx?: number;
  onActivate: (asset: VaultAsset) => void;
  onDoubleActivate?: (asset: VaultAsset) => void;
  onContextMenu: (e: React.MouseEvent, asset: VaultAsset) => void;
}

export const VaultTileCard: React.FC<VaultTileCardProps> = React.memo(
  ({
    asset,
    variant,
    selected,
    multiSelected,
    multiSelectActive,
    orderedIds,
    mapUsageCount,
    modalThumbPx,
    onActivate,
    onDoubleActivate,
    onContextMenu,
  }) => {
    const vault = useVaultStore.getState();
    const nativeColorable = isNativeColorableAsset(asset);
    const cap = nativeColorable ? describeAssetColorCapability(asset) : null;
    const isExternalSource = asset.sourceKind !== "dcpack";
    const footprint = formatAssetFootprint(asset);

    const handleClick = (e: React.MouseEvent) => {
      if (e.ctrlKey || e.metaKey || e.shiftKey) {
        e.preventDefault();
        vault.toggleMultiSelectAsset(asset.id, orderedIds, e.shiftKey);
        return;
      }
      if (multiSelectActive) {
        vault.clearMultiSelect();
      }
      onActivate(asset);
    };

    const handleDragStart = (e: React.DragEvent) => {
      vault.recordRecentAsset(asset.id);
      e.dataTransfer.setData("application/x-dicechaos-asset", asset.id);
      const batch = useVaultStore.getState().multiSelectedIds;
      if (batch.length > 1 && batch.includes(asset.id)) {
        e.dataTransfer.setData("application/x-dicechaos-asset-batch", JSON.stringify(batch));
      }
      e.dataTransfer.effectAllowed = "copy";
    };

    const cls =
      variant === "modal"
        ? `dc-asset-card ${selected ? "selected" : ""} ${multiSelected ? "multi-selected" : ""}`
        : `dc-vault-tile ${selected ? "selected" : ""} ${multiSelected ? "multi-selected" : ""}`;

    return (
      <div
        role="button"
        tabIndex={0}
        className={cls}
        style={
          variant === "modal" && modalThumbPx
            ? { width: "auto", minHeight: modalThumbPx + 26 }
            : undefined
        }
        draggable
        title={`${asset.displayName}${footprint ? ` (${footprint} grid)` : ""} · ${formatVaultSourceLabel(asset.sourceName)}${cap ? ` · ${cap.badge}` : ""} — Click to equip, Ctrl/Shift+Click to multi-select, Space for Quick-Look`}
        onDragStart={handleDragStart}
        onClick={handleClick}
        onDoubleClick={onDoubleActivate ? () => onDoubleActivate(asset) : undefined}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            onActivate(asset);
          } else if (e.key === " ") {
            e.preventDefault();
            vault.setSelectedAssetId(asset.id);
            vault.setQuickLookAssetId(asset.id);
          }
        }}
        onContextMenu={(e) => onContextMenu(e, asset)}
      >
        <div
          className="dc-asset-thumb-box"
          style={
            variant === "modal" && modalThumbPx
              ? { minHeight: modalThumbPx - 14 }
              : undefined
          }
        >
          {/* Multi-select checkbox badge (visible when selected or in multi-select mode) */}
          {(multiSelected || multiSelectActive) && (
            <button
              type="button"
              className={`dc-vault-check-btn ${multiSelected ? "checked" : ""}`}
              aria-label={multiSelected ? `Deselect ${asset.displayName}` : `Select ${asset.displayName}`}
              aria-pressed={multiSelected}
              onClick={(e) => {
                e.stopPropagation();
                vault.toggleMultiSelectAsset(asset.id, orderedIds, e.shiftKey);
              }}
            >
              {multiSelected && <Check size={9} strokeWidth={3} aria-hidden="true" />}
            </button>
          )}

          {/* Decluttered: show source pill ONLY for external third-party / local packs */}
          {isExternalSource && !multiSelected && !multiSelectActive && (
            <span className="dc-source-pill external">{SOURCE_BADGE[asset.sourceKind]}</span>
          )}

          {/* Top-right hover Quick-Look (Drawer) + Star actions */}
          <div className="dc-vault-tile-actions">
            {variant === "drawer" && (
              <button
                type="button"
                className="dc-vault-eye-btn"
                aria-label={`Quick-Look preview of ${asset.displayName}`}
                title="Quick-Look Preview (Space)"
                onClick={(e) => {
                  e.stopPropagation();
                  vault.setSelectedAssetId(asset.id);
                  vault.setQuickLookAssetId(asset.id);
                }}
              >
                <Eye size={10} aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              className={`dc-fav-btn ${asset.isFavorite ? "active" : ""}`}
              aria-label={
                asset.isFavorite
                  ? `Remove ${asset.displayName} from favorites`
                  : `Add ${asset.displayName} to favorites`
              }
              aria-pressed={asset.isFavorite}
              onClick={(e) => {
                e.stopPropagation();
                vault.toggleFavoriteAsset(asset.id);
              }}
            >
              <Star
                size={10}
                aria-hidden="true"
                fill={asset.isFavorite ? "currentColor" : "none"}
              />
            </button>
          </div>

          {/* Bottom-left: Map usage count OR subtle grid footprint cue */}
          {mapUsageCount && mapUsageCount > 0 ? (
            <span
              className="dc-vault-footprint-pill usage"
              title={`Placed ${mapUsageCount} time${mapUsageCount === 1 ? "" : "s"} on this map`}
            >
              ×{mapUsageCount}
            </span>
          ) : footprint ? (
            <span className="dc-vault-footprint-pill" aria-hidden="true">
              {footprint}
            </span>
          ) : null}

          {/* Bottom-right: Native colorable rainbow dot */}
          {nativeColorable && (
            <span
              title={cap?.badge ?? "Colorable Asset"}
              aria-label={cap?.badge ?? "Colorable Asset"}
              className="dc-vault-color-dot"
            />
          )}

          <img src={asset.thumbUrl} alt={asset.displayName} loading="lazy" />
        </div>
        <div className="dc-asset-title">{asset.displayName}</div>
      </div>
    );
  },
);
