import React, { useEffect, useRef } from "react";
import { Palette, Stamp, Star, X } from "lucide-react";
import {
  describeAssetColorCapability,
  isNativeColorableAsset,
} from "@/engine/colorShader";
import {
  BATTLEMAP_THEME_BY_ID,
  WORLD_BIOME_BY_ID,
  formatAssetFootprint,
  getAssetBattlemapThemes,
  getAssetWorldBiomes,
  isWorldModeAsset,
} from "@/engine/vaultTaxonomy";
import { useDocumentStore } from "@/store/documentStore";
import { formatAssetCategoryLabel, formatVaultSourceLabel, useVaultStore } from "@/store/vaultStore";
import { equipVaultAsset } from "@/ui/vault/vaultShared";

/**
 * Lightweight native [popover="auto"] Quick-Look preview card triggered by clicking a tile's
 * Eye icon or pressing Space on a focused tile. Opens in the Top Layer without closing the canvas.
 */
export const VaultQuickLookPopover: React.FC = () => {
  const quickLookAssetId = useVaultStore((s) => s.quickLookAssetId);
  const asset = useVaultStore((s) =>
    s.quickLookAssetId ? s.assetById.get(s.quickLookAssetId) : undefined,
  );
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = popoverRef.current;
    if (!el) return;
    if (asset) {
      try {
        if (!el.matches(":popover-open")) el.showPopover();
      } catch {
        // Fallback if popover API unavailable
      }
    } else if (el.matches(":popover-open")) {
      try {
        el.hidePopover();
      } catch {
        // ignore
      }
    }
  }, [asset, quickLookAssetId]);

  const closeQuickLook = () => {
    const el = popoverRef.current;
    if (el?.matches(":popover-open")) {
      try {
        el.hidePopover();
      } catch {
        // ignore
      }
    }
    useVaultStore.getState().setQuickLookAssetId(null);
  };

  const vault = useVaultStore.getState();
  const docStore = useDocumentStore.getState();
  const nativeColorable = asset ? isNativeColorableAsset(asset) : false;
  const colorCap = asset && nativeColorable ? describeAssetColorCapability(asset) : null;
  const footprint = asset ? formatAssetFootprint(asset) : null;
  const isWorld = asset ? isWorldModeAsset(asset) : false;
  const badges = asset
    ? isWorld
      ? getAssetWorldBiomes(asset)
          .slice(0, 3)
          .map((id) => WORLD_BIOME_BY_ID.get(id))
          .filter(Boolean)
      : getAssetBattlemapThemes(asset)
          .slice(0, 3)
          .map((id) => BATTLEMAP_THEME_BY_ID.get(id))
          .filter(Boolean)
    : [];

  return (
    <div
      ref={popoverRef}
      popover="auto"
      className="dc-vault-quicklook"
      aria-label={asset ? `Quick-Look: ${asset.displayName}` : "Asset Quick-Look"}
      onToggle={(e) => {
        const nextOpen = (e as unknown as { newState?: string }).newState === "open";
        if (!nextOpen && useVaultStore.getState().quickLookAssetId !== null) {
          useVaultStore.getState().setQuickLookAssetId(null);
        }
      }}
    >
      {asset && (
        <>
          <div className="dc-vault-quicklook-head">
            <div style={{ minWidth: 0 }}>
              <div className="dc-vault-quicklook-title">{asset.displayName}</div>
              <div className="dc-vault-quicklook-sub">
                {formatVaultSourceLabel(asset.sourceName)} · {formatAssetCategoryLabel(asset)}
              </div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 4, flexShrink: 0 }}>
              <button
                type="button"
                className={`dc-mini-icon-btn ${asset.isFavorite ? "active" : ""}`}
                aria-label={asset.isFavorite ? "Remove from Favorites" : "Add to Favorites"}
                aria-pressed={asset.isFavorite}
                onClick={() => vault.toggleFavoriteAsset(asset.id)}
              >
                <Star
                  size={13}
                  aria-hidden="true"
                  fill={asset.isFavorite ? "var(--accent-gold)" : "none"}
                  style={asset.isFavorite ? { color: "var(--accent-gold)" } : undefined}
                />
              </button>
              <button
                type="button"
                className="dc-mini-icon-btn"
                aria-label="Close Quick-Look"
                onClick={closeQuickLook}
              >
                <X size={14} aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="dc-vault-quicklook-stage">
            <img src={asset.url} alt={asset.displayName} />
          </div>

          <div className="dc-vault-quicklook-meta">
            {footprint && <span className="dc-badge">{footprint} Grid</span>}
            <span className="dc-badge">
              {asset.widthPx}×{asset.heightPx}px · {asset.defaultPpi} PPI
            </span>
            {colorCap && (
              <span className="dc-badge" style={{ color: "#C4B5FD", borderColor: "rgba(139,92,246,0.4)" }}>
                {colorCap.badge}
              </span>
            )}
          </div>

          {badges.length > 0 && (
            <div className="dc-vault-quicklook-themes">
              {badges.map(
                (b) =>
                  b && (
                    <span
                      key={b.id}
                      className="dc-vault-world-pill"
                      style={{ height: 19, fontSize: 9.5, cursor: "default" }}
                    >
                      <span
                        aria-hidden="true"
                        style={{
                          width: 6,
                          height: 6,
                          borderRadius: "50%",
                          background: b.accentHex,
                        }}
                      />
                      <span>{b.shortLabel}</span>
                    </span>
                  ),
              )}
            </div>
          )}

          {asset.tags.length > 0 && (
            <div className="dc-vault-quicklook-tags" aria-label="Click any tag to filter vault">
              {asset.tags.slice(0, 12).map((tag) => (
                <button
                  key={tag}
                  type="button"
                  className="dc-vault-quicklook-tag"
                  title={`Filter Asset Vault by #${tag}`}
                  onClick={() => {
                    vault.toggleTagFilter(tag);
                    closeQuickLook();
                  }}
                >
                  #{tag}
                </button>
              ))}
            </div>
          )}

          <div className="dc-vault-quicklook-foot">
            <button
              type="button"
              className="dc-btn dc-btn-ghost"
              style={{ flex: 1, justifyContent: "center", height: 28, fontSize: 11 }}
              onClick={() => {
                vault.setSelectedAssetId(asset.id);
                closeQuickLook();
                docStore.setVaultExpandedModal(true);
              }}
            >
              <Palette size={12} aria-hidden="true" />
              <span>Recolor &amp; Tags</span>
            </button>
            <button
              type="button"
              className="dc-btn dc-btn-gold"
              style={{ flex: 1, justifyContent: "center", height: 28, fontSize: 11 }}
              onClick={() => {
                equipVaultAsset(asset, { toast: true });
                closeQuickLook();
              }}
            >
              <Stamp size={12} aria-hidden="true" />
              <span>Equip Asset</span>
            </button>
          </div>
        </>
      )}
    </div>
  );
};
