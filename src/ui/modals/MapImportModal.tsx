import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  FileUp,
  FolderOpen,
  Globe,
  Image as ImageIcon,
  Layers,
  Loader2,
  PackagePlus,
  RefreshCw,
  RotateCcw,
  Search,
  Sparkles,
  Swords,
  X,
} from "lucide-react";
import type { AssetSwapEntry, AssetSwapPolicy } from "@/engine/assetSwapEngine";
import { decodeDraftMapBytes, type DecodedDraftMap } from "@/engine/draftMapDecoder";
import { importDungeondraftMapData } from "@/engine/dungeondraftMapImport";
import {
  ACCEPT_BY_FILTER_PRESET,
  buildUnsupportedFileToast,
  classifyImportFile,
  SUPPORTED_IMPORT_EXTENSIONS,
  type OpenFileFilterPreset,
} from "@/engine/importRouting";
import { importReferenceImageFile } from "@/engine/referenceOverlayEngine";
import {
  importWonderdraftMapData,
  type ExternalImportSummary,
} from "@/engine/wonderdraftMapImport";
import {
  getLocalAutosaveSummary,
  useDocumentStore,
  type LocalAutosaveSummary,
} from "@/store/documentStore";
import { useVaultStore } from "@/store/vaultStore";
import { ModalDialog } from "@/ui/common/ModalDialog";
import { ImageMapImportStudio } from "@/ui/modals/ImageMapImportStudio";
import type { DcMapDocument, VaultAsset } from "@/types/map";

const IMAGE_FILE_RE = /\.(jpe?g|png|webp|bmp)$/i;

interface PendingImageIntent {
  file: File;
  bytes: Uint8Array;
  previewUrl: string;
  width?: number;
  height?: number;
}

function formatByteSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

const CONFIDENCE_BADGE: Record<
  AssetSwapEntry["confidence"],
  { label: string; bg: string; color: string }
> = {
  exact: { label: "Exact", bg: "rgba(16, 185, 129, 0.18)", color: "#34D399" },
  high: { label: "Smart CC0", bg: "rgba(56, 189, 248, 0.16)", color: "#38BDF8" },
  medium: { label: "Suggested", bg: "rgba(229, 169, 60, 0.18)", color: "#F5C35A" },
  fallback: { label: "Fallback", bg: "rgba(244, 114, 182, 0.18)", color: "#F472B6" },
};

export const MapImportModal: React.FC = () => {
  const open = useDocumentStore((s) => s.mapImportModalOpen);
  const pendingFile = useDocumentStore((s) => s.pendingImportFile);
  const pendingRef = useDocumentStore((s) => s.pendingImportRef);
  const vaultAssets = useVaultStore((s) => s.assets);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dragDepthRef = useRef(0);
  const fallbackIntentRef = useRef<"auto" | "vectorize" | "reference">("auto");

  const [dragActive, setDragActive] = useState(false);
  const [hubError, setHubError] = useState<string | null>(null);
  const [busyMessage, setBusyMessage] = useState<string | null>(null);
  const [pendingImageChoice, setPendingImageChoice] =
    useState<PendingImageIntent | null>(null);
  const [autosaveInfo, setAutosaveInfo] =
    useState<LocalAutosaveSummary | null>(null);

  const isImageImport =
    Boolean(pendingRef) ||
    Boolean(pendingFile && IMAGE_FILE_RE.test(pendingFile.fileName));
  const isHubLanding = !pendingFile && !pendingRef && !pendingImageChoice;

  // Refresh local autosave info & reset transient hub UI whenever modal opens/closes
  useEffect(() => {
    if (open) {
      setAutosaveInfo(getLocalAutosaveSummary());
      setHubError(null);
      setBusyMessage(null);
      setDragActive(false);
      dragDepthRef.current = 0;
    } else {
      setPendingImageChoice(null);
      setDragActive(false);
      dragDepthRef.current = 0;
    }
  }, [open]);

  // Revoke object URL cleanly when pending image intent changes or modal unmounts
  useEffect(() => {
    const url = pendingImageChoice?.previewUrl;
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [pendingImageChoice?.previewUrl]);

  const [decoding, setDecoding] = useState(false);
  const [decodeError, setDecodeError] = useState<string | null>(null);
  const [decoded, setDecoded] = useState<DecodedDraftMap | null>(null);
  const [imageImporting, setImageImporting] = useState(false);
  const imageBuilderRef = useRef<(() => Promise<{ doc: DcMapDocument; summary: ExternalImportSummary }>) | null>(null);
  const [imageReady, setImageReady] = useState(false);

  const handleImageBuildReady = useCallback(
    (builder: (() => Promise<{ doc: DcMapDocument; summary: ExternalImportSummary }>) | null) => {
      imageBuilderRef.current = builder;
      setImageReady(Boolean(builder));
    },
    [],
  );

  // Import configuration
  const [policy, setPolicy] = useState<AssetSwapPolicy>("prefer_installed");
  const [spreadVariants, setSpreadVariants] = useState(true);
  const [importSymbols, setImportSymbols] = useState(true);
  const [importLabels, setImportLabels] = useState(true);
  const [importPaths, setImportPaths] = useState(true);
  const [importGroundPaint, setImportGroundPaint] = useState(true);
  const [importWalls, setImportWalls] = useState(true);
  const [importLights, setImportLights] = useState(true);
  const [importTerrain, setImportTerrain] = useState(true);
  const [overrides, setOverrides] = useState<Record<string, string>>({});

  // UI filters & inline asset swap picker
  const [rowSearch, setRowSearch] = useState("");
  const [visibleRows, setVisibleRows] = useState(50);
  const [editingRef, setEditingRef] = useState<AssetSwapEntry | null>(null);
  const [pickerSearch, setPickerSearch] = useState("");

  // Decode pending draft map file asynchronously when it changes (skip for raw image vectorization)
  useEffect(() => {
    if (!open || !pendingFile || IMAGE_FILE_RE.test(pendingFile.fileName)) {
      setDecoded(null);
      setDecodeError(null);
      setDecoding(false);
      return;
    }
    let cancelled = false;
    setDecoding(true);
    setDecodeError(null);
    setDecoded(null);
    setOverrides({});
    setEditingRef(null);
    setRowSearch("");
    setVisibleRows(50);

    // Yield one frame so the modal & spinner paint immediately before heavy FastLZ decode
    const timer = window.setTimeout(async () => {
      try {
        const res = await decodeDraftMapBytes(pendingFile.fileName, pendingFile.bytes);
        if (cancelled) return;
        if (res.kind === "dcmap") {
          const ok = useDocumentStore
            .getState()
            .loadDocumentJson(JSON.stringify(res.data));
          if (ok) {
            useDocumentStore.getState().closeExternalMapImport();
            return;
          }
        }
        setDecoded(res);
      } catch (err) {
        if (!cancelled) {
          setDecodeError((err as Error).message || "Failed to decode map file.");
        }
      } finally {
        if (!cancelled) setDecoding(false);
      }
    }, 24);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, pendingFile]);

  // Build live converted document & swap summary whenever decoded data or swap policy changes
  const conversion = useMemo<{
    doc: DcMapDocument;
    summary: ExternalImportSummary;
  } | null>(() => {
    if (!decoded || !pendingFile) return null;
    if (decoded.kind === "wonderdraft") {
      return importWonderdraftMapData(decoded.data, vaultAssets, {
        fileName: pendingFile.fileName,
        policy,
        spreadVariants,
        importSymbols,
        importLabels,
        importPaths,
        importGroundPaint,
        overrides,
      });
    }
    if (decoded.kind === "dungeondraft") {
      return importDungeondraftMapData(decoded.data, vaultAssets, {
        fileName: pendingFile.fileName,
        policy,
        importObjects: importSymbols,
        importWalls,
        importLights,
        importTerrain,
        overrides,
      });
    }
    return null;
  }, [
    decoded,
    pendingFile,
    vaultAssets,
    policy,
    spreadVariants,
    importSymbols,
    importLabels,
    importPaths,
    importGroundPaint,
    importWalls,
    importLights,
    importTerrain,
    overrides,
  ]);

  const filteredSwapRows = useMemo(() => {
    if (!conversion) return [];
    const q = rowSearch.trim().toLowerCase();
    if (!q) return conversion.summary.swapEntries;
    return conversion.summary.swapEntries.filter(
      (r) =>
        r.sourceLabel.toLowerCase().includes(q) ||
        r.sourceRef.toLowerCase().includes(q) ||
        r.targetDisplayName.toLowerCase().includes(q),
    );
  }, [conversion, rowSearch]);

  const pickerCandidates = useMemo<VaultAsset[]>(() => {
    if (!editingRef) return [];
    const basePool =
      policy === "cc0_only"
        ? vaultAssets.filter((a) => a.sourceKind === "dcpack")
        : vaultAssets;
    const catPool = basePool.filter((a) => {
      if (editingRef.isRoof) {
        return a.category === "terrain" && a.id.toLowerCase().includes("roof_");
      }
      if (a.category !== editingRef.expectedCategory) return false;
      if (
        editingRef.expectedCategory === "symbol" &&
        editingRef.expectedWorldGroup &&
        !pickerSearch.trim()
      ) {
        return a.worldGroup === editingRef.expectedWorldGroup;
      }
      return true;
    });
    const effective = catPool.length > 0 ? catPool : basePool;
    const q = pickerSearch.trim().toLowerCase();
    if (!q) return effective.slice(0, 48);
    return effective
      .filter(
        (a) =>
          a.displayName.toLowerCase().includes(q) ||
          a.tags.some((t) => t.toLowerCase().includes(q)) ||
          a.id.toLowerCase().includes(q),
      )
      .slice(0, 48);
  }, [editingRef, policy, vaultAssets, pickerSearch]);

  const handleClose = () => {
    setPendingImageChoice(null);
    setHubError(null);
    setBusyMessage(null);
    useDocumentStore.getState().closeExternalMapImport();
  };

  const handleReturnToHub = () => {
    setPendingImageChoice(null);
    setHubError(null);
    setDecodeError(null);
    setDecoded(null);
    useDocumentStore.getState().openExternalMapImportEmpty();
  };

  const loadFileAsReferenceOverlay = useCallback(async (file: File) => {
    const st = useDocumentStore.getState();
    const curDoc = st.getActiveDoc();
    setBusyMessage(`Loading reference image "${file.name}"…`);
    setHubError(null);
    try {
      const { overlay } = await importReferenceImageFile(
        file,
        curDoc.canvas.widthCells,
        curDoc.canvas.heightCells,
      );
      st.setReferenceOverlay(overlay, true);
      st.toggleReferencePanel(true);
      if (!st.dmViewMode) st.setDmViewMode(true);
      setPendingImageChoice(null);
      st.closeExternalMapImport();
      st.pushToast(
        `Loaded reference "${file.name}" (${overlay.naturalWidth.toLocaleString()}×${overlay.naturalHeight.toLocaleString()} px)`,
        "success",
      );
    } catch (err) {
      setHubError(
        err instanceof Error ? err.message : "Could not decode reference image.",
      );
    } finally {
      setBusyMessage(null);
    }
  }, []);

  const mountAssetPackZip = useCallback(async (file: File) => {
    setBusyMessage(`Mounting asset pack "${file.name}"…`);
    setHubError(null);
    try {
      const res = await useVaultStore.getState().importWonderdraftPack(file);
      const st = useDocumentStore.getState();
      if (res.count > 0) {
        st.closeExternalMapImport();
        st.pushToast(
          `Mounted Wonderdraft pack "${res.name}" (${res.count} symbols)!`,
          "success",
        );
      } else {
        setHubError(`No PNG/WebP symbols found inside "${file.name}".`);
      }
    } catch (err) {
      setHubError(
        `Failed importing asset pack "${file.name}": ${
          err instanceof Error ? err.message : String(err)
        }`,
      );
    } finally {
      setBusyMessage(null);
    }
  }, []);

  const openImageIntentChooser = useCallback((file: File, bytes: Uint8Array) => {
    setHubError(null);
    const previewUrl = URL.createObjectURL(file);
    setPendingImageChoice({ file, bytes, previewUrl });
  }, []);

  const routeIncomingFile = useCallback(
    async (
      file: File,
      forcedIntent: "auto" | "vectorize" | "reference" = "auto",
    ) => {
      setHubError(null);
      const kind = classifyImportFile(file.name);
      if (kind === "unsupported") {
        setHubError(buildUnsupportedFileToast(file.name));
        return;
      }
      if (kind === "asset_zip") {
        await mountAssetPackZip(file);
        return;
      }
      if (kind === "image") {
        if (forcedIntent === "reference") {
          await loadFileAsReferenceOverlay(file);
          return;
        }
        const bytes = new Uint8Array(await file.arrayBuffer());
        if (forcedIntent === "vectorize") {
          setPendingImageChoice(null);
          useDocumentStore.getState().openExternalMapImport(file.name, bytes);
          return;
        }
        openImageIntentChooser(file, bytes);
        return;
      }
      const bytes = new Uint8Array(await file.arrayBuffer());
      if (kind === "wonderdraft" || kind === "dungeondraft") {
        setPendingImageChoice(null);
        useDocumentStore.getState().openExternalMapImport(file.name, bytes);
        return;
      }
      // .dcmap or .json
      const text = new TextDecoder("utf-8").decode(bytes);
      const st = useDocumentStore.getState();
      const ok = st.loadDocumentJson(text);
      if (ok) {
        setPendingImageChoice(null);
        st.closeExternalMapImport();
        st.pushToast(
          `Opened ${file.name} · Press Ctrl+S to bind disk Auto-Save`,
          "success",
        );
      } else {
        setPendingImageChoice(null);
        st.openExternalMapImport(file.name, bytes);
      }
    },
    [loadFileAsReferenceOverlay, mountAssetPackZip, openImageIntentChooser],
  );

  const handleBrowseForCard = useCallback(
    async (
      preset: OpenFileFilterPreset,
      forcedIntent: "auto" | "vectorize" | "reference" = "auto",
    ) => {
      setHubError(null);
      const res = await useDocumentStore.getState().openDocumentFromPicker(preset, {
        onPickedZip: mountAssetPackZip,
        onPickedImage: async (file, bytes) => {
          if (forcedIntent === "reference") {
            await loadFileAsReferenceOverlay(file);
          } else if (forcedIntent === "vectorize") {
            setPendingImageChoice(null);
            useDocumentStore.getState().openExternalMapImport(file.name, bytes);
          } else {
            openImageIntentChooser(file, bytes);
          }
        },
      });
      if (res === "unsupported") {
        const input = fileInputRef.current;
        if (input) {
          fallbackIntentRef.current = forcedIntent;
          input.accept = ACCEPT_BY_FILTER_PRESET[preset];
          input.click();
        }
      }
    },
    [loadFileAsReferenceOverlay, mountAssetPackZip, openImageIntentChooser],
  );

  const handlePickAnotherFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const intent = fallbackIntentRef.current;
    fallbackIntentRef.current = "auto";
    e.target.value = "";
    await routeIncomingFile(file, intent);
  };

  const handleHubDragEnter = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current += 1;
    setDragActive(true);
  };

  const handleHubDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.dataTransfer) e.dataTransfer.dropEffect = "copy";
  };

  const handleHubDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) {
      setDragActive(false);
    }
  };

  const handleHubDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current = 0;
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    await routeIncomingFile(file, "auto");
  };

  const handleRestoreAutosave = () => {
    const st = useDocumentStore.getState();
    const ok = st.restoreAutosavedSession({ force: true });
    if (ok) {
      st.closeExternalMapImport();
      st.pushToast("Restored last local workspace autosave", "success");
    } else {
      setHubError("No valid local autosave snapshot found.");
    }
  };

  const handleConfirmImport = async () => {
    if (isImageImport) {
      if (!imageBuilderRef.current || imageImporting) return;
      setImageImporting(true);
      try {
        const res = await imageBuilderRef.current();
        useDocumentStore.getState().importExternalMapDocument(res.doc, res.summary);
        useVaultStore.getState().setActiveCategory("symbol");
      } catch (err) {
        setDecodeError((err as Error).message || "Failed to vectorize image map.");
      } finally {
        setImageImporting(false);
      }
      return;
    }
    if (!conversion) return;
    useDocumentStore
      .getState()
      .importExternalMapDocument(conversion.doc, conversion.summary);
    if (conversion.doc.mode === "world") {
      useVaultStore.getState().setActiveCategory("symbol");
    }
  };

  const isWorld = decoded?.kind === "wonderdraft" || isImageImport;
  const summary = conversion?.summary ?? null;

  const modalTitle = isHubLanding
    ? "Open Project or Import External Map"
    : pendingImageChoice
      ? "Choose How to Import Image"
      : isImageImport
        ? "Vectorize Raw Image Map (JPG / PNG / WebP) → World Atlas"
        : "Import Wonderdraft or Dungeondraft Map";

  const modalIcon = isHubLanding ? (
    <FolderOpen size={17} style={{ color: "var(--accent-gold)" }} />
  ) : pendingImageChoice || isImageImport ? (
    <ImageIcon size={17} style={{ color: "#38BDF8" }} />
  ) : isWorld ? (
    <Globe size={17} style={{ color: "var(--accent-gold)" }} />
  ) : (
    <Swords size={17} style={{ color: "var(--accent-gold)" }} />
  );

  return (
    <ModalDialog
      open={open}
      onClose={handleClose}
      title={modalTitle}
      icon={modalIcon}
      maxWidthPx={
        isHubLanding ? 860 : pendingImageChoice ? 760 : isImageImport ? 1060 : 980
      }
      footer={
        <>
          <input
            ref={fileInputRef}
            data-testid="map-import-file-input"
            type="file"
            accept={ACCEPT_BY_FILTER_PRESET.all}
            style={{ display: "none" }}
            onChange={(e) => void handlePickAnotherFile(e)}
          />

          {isHubLanding ? (
            <>
              {autosaveInfo && (
                <button
                  type="button"
                  className="dc-btn dc-btn-ghost"
                  onClick={handleRestoreAutosave}
                  title={`Restore ${autosaveInfo.docCount} map${autosaveInfo.docCount === 1 ? "" : "s"} saved at ${new Date(autosaveInfo.savedAt).toLocaleTimeString()}`}
                >
                  <RotateCcw size={13} aria-hidden="true" />
                  <span>
                    Restore Local Autosave ({autosaveInfo.docCount} map
                    {autosaveInfo.docCount === 1 ? "" : "s"} ·{" "}
                    {new Date(autosaveInfo.savedAt).toLocaleTimeString([], {
                      hour: "numeric",
                      minute: "2-digit",
                    })}
                    )
                  </span>
                </button>
              )}
              <div style={{ flex: 1 }} />
              <button type="button" className="dc-btn" onClick={handleClose}>
                Close
              </button>
            </>
          ) : pendingImageChoice ? (
            <>
              <button
                type="button"
                className="dc-btn dc-btn-ghost"
                onClick={handleReturnToHub}
              >
                <ArrowLeft size={13} aria-hidden="true" />
                <span>Back to Formats</span>
              </button>
              <div style={{ flex: 1 }} />
              <button type="button" className="dc-btn" onClick={handleClose}>
                Cancel
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className="dc-btn dc-btn-ghost"
                onClick={handleReturnToHub}
              >
                <ArrowLeft size={13} aria-hidden="true" />
                <span>All Formats</span>
              </button>
              <button
                type="button"
                className="dc-btn dc-btn-ghost"
                onClick={() => void handleBrowseForCard("all", "auto")}
              >
                <FileUp size={13} aria-hidden="true" />
                <span>Choose Another File…</span>
              </button>
              <div style={{ flex: 1 }} />
              <button type="button" className="dc-btn" onClick={handleClose}>
                Cancel
              </button>
              <button
                type="button"
                data-testid="map-import-confirm-btn"
                className="dc-btn dc-btn-gold"
                disabled={
                  isImageImport
                    ? !imageReady || imageImporting
                    : !conversion || decoding
                }
                onClick={() => void handleConfirmImport()}
              >
                {imageImporting ? (
                  <Loader2
                    size={14}
                    aria-hidden="true"
                    style={{ animation: "spin 1s linear infinite" }}
                  />
                ) : (
                  <CheckCircle2 size={14} aria-hidden="true" />
                )}
                <span>
                  {isImageImport
                    ? imageImporting
                      ? "Vectorizing Full-Res Atlas…"
                      : "Import Image as World Atlas into New Tab"
                    : isWorld
                      ? "Import World Atlas into New Tab"
                      : "Import Battlemap into New Tab"}
                </span>
              </button>
            </>
          )}
        </>
      }
    >
      {/* State A: Unified Open & Import Studio Landing Hub */}
      {isHubLanding && (
        <div className="dc-import-hub">
          {/* Hero Drag-and-Drop Zone */}
          <div
            data-testid="map-import-dropzone"
            className={`dc-import-dropzone ${dragActive ? "drag-active" : ""}`}
            onDragEnter={handleHubDragEnter}
            onDragOver={handleHubDragOver}
            onDragLeave={handleHubDragLeave}
            onDrop={(e) => void handleHubDrop(e)}
          >
            {busyMessage ? (
              <>
                <Loader2
                  size={30}
                  aria-hidden="true"
                  style={{
                    color: "var(--accent-gold)",
                    animation: "spin 1s linear infinite",
                  }}
                />
                <h2 className="dc-import-drop-heading">{busyMessage}</h2>
              </>
            ) : (
              <>
                <FileUp
                  size={30}
                  aria-hidden="true"
                  style={{ color: "var(--accent-gold)" }}
                />
                <h2 className="dc-import-drop-heading">
                  {dragActive
                    ? "Release to Open or Import"
                    : "Drop any map, image, or asset pack here"}
                </h2>
                <p className="dc-import-drop-sub">
                  Automatically detects projects, Wonderdraft &amp; Dungeondraft
                  saves, map images, and community symbol packs.
                </p>
                <ul role="list" className="dc-import-ext-list">
                  {SUPPORTED_IMPORT_EXTENSIONS.map((ext) => (
                    <li key={ext} className="dc-import-ext-pill">
                      {ext}
                    </li>
                  ))}
                </ul>
                <div className="dc-import-drop-actions">
                  <button
                    type="button"
                    className="dc-btn dc-btn-gold"
                    onClick={() => void handleBrowseForCard("all", "auto")}
                  >
                    <FolderOpen size={14} aria-hidden="true" />
                    <span>Browse Any Supported File…</span>
                  </button>
                  <span style={{ fontSize: 11, color: "var(--text-muted)" }}>
                    Tip: <kbd>Ctrl+Shift+O</kbd> or right-click Open for direct
                    OS picker
                  </span>
                </div>
              </>
            )}
          </div>

          {hubError && (
            <div
              role="alert"
              style={{
                padding: "10px 14px",
                borderRadius: 9,
                border: "1px solid rgba(239, 68, 68, 0.45)",
                background: "rgba(239, 68, 68, 0.1)",
                color: "#FCA5A5",
                fontSize: 12,
              }}
            >
              {hubError}
            </div>
          )}

          {/* Primary Map Formats */}
          <div>
            <h3 className="dc-import-section-heading">
              Open or Import by Format
            </h3>
            <ul role="list" className="dc-import-card-grid">
              <li>
                <button
                  type="button"
                  className="dc-import-format-card"
                  onClick={() => void handleBrowseForCard("dcmap", "auto")}
                >
                  <span className="dc-import-card-icon gold" aria-hidden="true">
                    <FolderOpen size={17} />
                  </span>
                  <span className="dc-import-card-copy">
                    <span className="dc-import-card-top">
                      <span className="dc-import-card-title">
                        Dice Chaos Project
                      </span>
                      <span className="dc-import-card-badge">
                        .dcmap · Auto-Save
                      </span>
                    </span>
                    <span className="dc-import-card-desc">
                      Open a saved Battlemap or World Atlas project with live
                      disk Auto-Save bound automatically.
                    </span>
                  </span>
                </button>
              </li>

              <li>
                <button
                  type="button"
                  className="dc-import-format-card"
                  onClick={() => void handleBrowseForCard("wonderdraft", "auto")}
                >
                  <span className="dc-import-card-icon cyan" aria-hidden="true">
                    <Globe size={17} />
                  </span>
                  <span className="dc-import-card-copy">
                    <span className="dc-import-card-top">
                      <span className="dc-import-card-title">
                        Wonderdraft World Map
                      </span>
                      <span className="dc-import-card-badge">
                        .wonderdraft_map
                      </span>
                    </span>
                    <span className="dc-import-card-desc">
                      Decode Godot saves into editable coastlines, rivers,
                      trails &amp; labels with smart CC0 symbol swaps.
                    </span>
                  </span>
                </button>
              </li>

              <li>
                <button
                  type="button"
                  className="dc-import-format-card"
                  onClick={() =>
                    void handleBrowseForCard("dungeondraft", "auto")
                  }
                >
                  <span
                    className="dc-import-card-icon amber"
                    aria-hidden="true"
                  >
                    <Swords size={17} />
                  </span>
                  <span className="dc-import-card-copy">
                    <span className="dc-import-card-top">
                      <span className="dc-import-card-title">
                        Dungeondraft Battlemap
                      </span>
                      <span className="dc-import-card-badge">
                        .dungeondraft_map
                      </span>
                    </span>
                    <span className="dc-import-card-desc">
                      Convert multi-floor walls, doors, lights, terrain &amp;
                      objects cleanly into our CC0 Asset Vault.
                    </span>
                  </span>
                </button>
              </li>

              <li>
                <button
                  type="button"
                  className="dc-import-format-card"
                  onClick={() =>
                    void handleBrowseForCard("image", "vectorize")
                  }
                >
                  <span
                    className="dc-import-card-icon emerald"
                    aria-hidden="true"
                  >
                    <Sparkles size={17} />
                  </span>
                  <span className="dc-import-card-copy">
                    <span className="dc-import-card-top">
                      <span className="dc-import-card-title">
                        Vectorize Image → World Atlas
                      </span>
                      <span className="dc-import-card-badge">
                        JPG · PNG · WebP
                      </span>
                    </span>
                    <span className="dc-import-card-desc">
                      Auto-trace coastlines, islands, lakes &amp; tapered rivers
                      from any raster overland fantasy map.
                    </span>
                  </span>
                </button>
              </li>
            </ul>
          </div>

          {/* Secondary Utility Sources */}
          <div>
            <h3 className="dc-import-section-heading">
              Overlays &amp; Community Asset Packs
            </h3>
            <ul role="list" className="dc-import-utility-grid">
              <li>
                <button
                  type="button"
                  className="dc-import-utility-card"
                  onClick={() =>
                    void handleBrowseForCard("image", "reference")
                  }
                >
                  <span
                    className="dc-import-card-icon violet"
                    aria-hidden="true"
                  >
                    <Layers size={16} />
                  </span>
                  <span className="dc-import-card-copy">
                    <span className="dc-import-card-top">
                      <span className="dc-import-card-title">
                        Reference Trace Overlay
                      </span>
                      <span className="dc-import-card-badge">
                        Active Map
                      </span>
                    </span>
                    <span className="dc-import-card-desc">
                      Overlay a sketch, scan, or blueprint onto your current tab
                      with opacity, tint &amp; 2-point alignment.
                    </span>
                  </span>
                </button>
              </li>

              <li>
                <button
                  type="button"
                  className="dc-import-utility-card"
                  onClick={() => void handleBrowseForCard("asset_zip", "auto")}
                >
                  <span className="dc-import-card-icon gold" aria-hidden="true">
                    <PackagePlus size={16} />
                  </span>
                  <span className="dc-import-card-copy">
                    <span className="dc-import-card-top">
                      <span className="dc-import-card-title">
                        Wonderdraft Asset Pack
                      </span>
                      <span className="dc-import-card-badge">.zip Pack</span>
                    </span>
                    <span className="dc-import-card-desc">
                      Mount community symbol &amp; prop archives directly into
                      your local Asset Vault without leaving the studio.
                    </span>
                  </span>
                </button>
              </li>
            </ul>
          </div>
        </div>
      )}

      {/* State B: 2-Card Image Intent Chooser (Generic Hub Image Drop/Pick) */}
      {pendingImageChoice && (
        <div className="dc-import-hub" data-testid="map-import-image-intent">
          <div className="dc-import-intent-preview">
            <img
              className="dc-import-intent-thumb"
              src={pendingImageChoice.previewUrl}
              alt={`Preview of ${pendingImageChoice.file.name}`}
              onLoad={(e) => {
                const img = e.currentTarget;
                if (
                  img.naturalWidth > 0 &&
                  (pendingImageChoice.width !== img.naturalWidth ||
                    pendingImageChoice.height !== img.naturalHeight)
                ) {
                  setPendingImageChoice((prev) =>
                    prev
                      ? {
                          ...prev,
                          width: img.naturalWidth,
                          height: img.naturalHeight,
                        }
                      : prev,
                  );
                }
              }}
            />
            <div className="dc-import-card-copy">
              <div
                style={{
                  fontSize: 13.5,
                  fontWeight: 700,
                  color: "var(--text-primary)",
                  overflowWrap: "anywhere",
                }}
              >
                {pendingImageChoice.file.name}
              </div>
              <div
                style={{
                  fontFamily: "var(--font-mono)",
                  fontSize: 11,
                  color: "var(--text-secondary)",
                }}
              >
                {pendingImageChoice.width && pendingImageChoice.height
                  ? `${pendingImageChoice.width.toLocaleString()} × ${pendingImageChoice.height.toLocaleString()} px · `
                  : ""}
                {formatByteSize(pendingImageChoice.file.size)}
              </div>
            </div>
          </div>

          {hubError && (
            <div
              role="alert"
              style={{
                padding: "10px 14px",
                borderRadius: 9,
                border: "1px solid rgba(239, 68, 68, 0.45)",
                background: "rgba(239, 68, 68, 0.1)",
                color: "#FCA5A5",
                fontSize: 12,
              }}
            >
              {hubError}
            </div>
          )}

          <div>
            <h2 className="dc-import-drop-heading" style={{ marginBottom: 10 }}>
              How would you like to import this image?
            </h2>
            <ul role="list" className="dc-import-intent-grid">
              <li>
                <button
                  type="button"
                  data-testid="intent-vectorize-world"
                  className="dc-import-intent-card"
                  disabled={Boolean(busyMessage)}
                  onClick={() => {
                    const { file, bytes } = pendingImageChoice;
                    setPendingImageChoice(null);
                    useDocumentStore
                      .getState()
                      .openExternalMapImport(file.name, bytes);
                  }}
                >
                  <span
                    className="dc-import-card-icon emerald"
                    aria-hidden="true"
                  >
                    <Sparkles size={18} />
                  </span>
                  <span className="dc-import-card-copy">
                    <span className="dc-import-card-top">
                      <span className="dc-import-card-title">
                        Vectorize into World Atlas
                      </span>
                      <span className="dc-import-card-badge">New Tab</span>
                    </span>
                    <span className="dc-import-card-desc">
                      Best for overland fantasy maps — auto-detects coastlines,
                      islands, lakes &amp; rivers into an editable World Atlas.
                    </span>
                  </span>
                </button>
              </li>

              <li>
                <button
                  type="button"
                  data-testid="intent-reference-overlay"
                  className="dc-import-intent-card"
                  disabled={Boolean(busyMessage)}
                  onClick={() =>
                    void loadFileAsReferenceOverlay(pendingImageChoice.file)
                  }
                >
                  <span
                    className="dc-import-card-icon violet"
                    aria-hidden="true"
                  >
                    <Layers size={18} />
                  </span>
                  <span className="dc-import-card-copy">
                    <span className="dc-import-card-top">
                      <span className="dc-import-card-title">
                        Load as Reference Trace Overlay
                      </span>
                      <span className="dc-import-card-badge">Active Tab</span>
                    </span>
                    <span className="dc-import-card-desc">
                      Best for dungeon sketches or hand-drawn maps — overlays
                      directly onto your active tab with opacity, tint &amp;
                      2-point alignment.
                    </span>
                  </span>
                </button>
              </li>
            </ul>
          </div>
        </div>
      )}

      {/* Raw Image Vectorization Studio (.jpg / .png / .webp / Reference Overlay) */}
      {isImageImport && (
        <ImageMapImportStudio
          fileName={pendingRef?.fileName ?? pendingFile?.fileName ?? "Imported Map.jpg"}
          bytes={pendingFile?.bytes}
          refId={pendingRef?.refId}
          onBuildReady={handleImageBuildReady}
        />
      )}

      {/* Decoding Spinner */}
      {pendingFile && decoding && (
        <div style={{ padding: "48px 24px", textAlign: "center" }}>
          <Loader2
            size={30}
            style={{ color: "var(--accent-gold)", animation: "spin 1s linear infinite" }}
          />
          <div style={{ fontSize: 14, fontWeight: 600, marginTop: 12 }}>
            Decompressing & Parsing {pendingFile.fileName}…
          </div>
          <div style={{ fontSize: 11.5, color: "var(--text-muted)", marginTop: 4 }}>
            Reading Godot GCPF blocks, heightmaps, painted ground layers, labels, paths & symbols locally.
          </div>
        </div>
      )}

      {/* Error State */}
      {decodeError && (
        <div
          style={{
            padding: 16,
            borderRadius: 10,
            border: "1px solid rgba(239, 68, 68, 0.45)",
            background: "rgba(239, 68, 68, 0.1)",
            color: "#FCA5A5",
            fontSize: 12.5,
          }}
        >
          <strong>Could not import {pendingFile?.fileName}:</strong> {decodeError}
        </div>
      )}

      {/* Ready Summary + Policy + Interactive Bulk Asset-Swap Table */}
      {summary && !decoding && (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {/* Top Metrics Banner */}
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 10,
              padding: "10px 14px",
              borderRadius: 10,
              background: "rgba(229, 169, 60, 0.08)",
              border: "1px solid rgba(229, 169, 60, 0.25)",
            }}
          >
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span
                  className="dc-badge"
                  style={{
                    background: "rgba(229, 169, 60, 0.2)",
                    color: "var(--accent-gold)",
                    fontWeight: 700,
                  }}
                >
                  {summary.sourceFormat === "wonderdraft"
                    ? "WONDERDRAFT WORLD ATLAS"
                    : "DUNGEONDRAFT BATTLEMAP"}
                </span>
                <strong style={{ fontSize: 13.5 }}>{summary.sourceFileName}</strong>
              </div>
              <div style={{ fontSize: 11, color: "var(--text-secondary)", marginTop: 3 }}>
                Source {summary.originalWidthPx}×{summary.originalHeightPx} px → Dice Chaos{" "}
                {summary.targetWidthCells}×{summary.targetHeightCells} cells
                {summary.sourceFormat === "dungeondraft" &&
                  ` · ${summary.levelCount} Floor${summary.levelCount === 1 ? "" : "s"}`}
              </div>
            </div>

            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {summary.sourceFormat === "wonderdraft" ? (
                <>
                  <span className="dc-badge">{summary.counts.symbolsOrObjects} Symbols</span>
                  <span className="dc-badge">{summary.counts.labels} Labels</span>
                  <span className="dc-badge">{summary.counts.trailsOrPaths} Trails</span>
                  {summary.counts.rivers > 0 && (
                    <span className="dc-badge" style={{ color: "#22D3EE" }}>
                      {summary.counts.rivers} Auto-Vectorized Rivers
                    </span>
                  )}
                  {(summary.counts.lakes ?? 0) > 0 && (
                    <span className="dc-badge" style={{ color: "#38BDF8" }}>
                      {summary.counts.lakes} Pure Lakes
                    </span>
                  )}
                  {summary.counts.hasHeightmap && (
                    <span className="dc-badge" style={{ color: "#34D399" }}>
                      Coastline & Freshwater Mask
                    </span>
                  )}
                  {summary.counts.hasGroundPaint && (
                    <span className="dc-badge" style={{ color: "#38BDF8" }}>
                      Painted Ground Biomes
                    </span>
                  )}
                </>
              ) : (
                <>
                  <span className="dc-badge">{summary.counts.walls} Walls</span>
                  <span className="dc-badge">{summary.counts.portals} Portals</span>
                  <span className="dc-badge">{summary.counts.symbolsOrObjects} Props</span>
                  <span className="dc-badge">{summary.counts.trailsOrPaths} Paths</span>
                  <span className="dc-badge">{summary.counts.lights} Lights</span>
                  {summary.counts.waterRegions > 0 && (
                    <span className="dc-badge">{summary.counts.waterRegions} Water</span>
                  )}
                  {summary.counts.roofs > 0 && (
                    <span className="dc-badge">{summary.counts.roofs} Roofs</span>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Swap Policy & Element Toggles */}
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 10,
              padding: "10px 12px",
              borderRadius: 9,
              background: "rgba(255,255,255,0.03)",
              border: "1px solid var(--border-subtle)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
              <span style={{ fontSize: 11, fontWeight: 600, color: "var(--text-secondary)" }}>
                Asset Resolution:
              </span>
              <button
                type="button"
                className={`dc-chip ${policy === "prefer_installed" ? "active" : ""}`}
                onClick={() => setPolicy("prefer_installed")}
              >
                <Layers size={11} />
                <span>Installed Packs → CC0 Fallback</span>
              </button>
              <button
                type="button"
                className={`dc-chip ${policy === "cc0_only" ? "active" : ""}`}
                onClick={() => setPolicy("cc0_only")}
              >
                <Sparkles size={11} />
                <span>100% Clean-Room CC0 Swap</span>
              </button>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap", fontSize: 11.5 }}>
              {isWorld ? (
                <>
                  <label style={{ display: "inline-flex", alignItems: "center", gap: 5, cursor: "pointer" }}>
                    <input
                      type="checkbox"
                      checked={spreadVariants}
                      onChange={(e) => setSpreadVariants(e.target.checked)}
                    />
                    <span>Spread Forest/Mountain Variants</span>
                  </label>
                  <label style={{ display: "inline-flex", alignItems: "center", gap: 5, cursor: "pointer" }}>
                    <input
                      type="checkbox"
                      checked={importGroundPaint}
                      onChange={(e) => setImportGroundPaint(e.target.checked)}
                    />
                    <span>Ground Paint</span>
                  </label>
                  <label style={{ display: "inline-flex", alignItems: "center", gap: 5, cursor: "pointer" }}>
                    <input
                      type="checkbox"
                      checked={importLabels}
                      onChange={(e) => setImportLabels(e.target.checked)}
                    />
                    <span>Labels</span>
                  </label>
                  <label style={{ display: "inline-flex", alignItems: "center", gap: 5, cursor: "pointer" }}>
                    <input
                      type="checkbox"
                      checked={importPaths}
                      onChange={(e) => setImportPaths(e.target.checked)}
                    />
                    <span>Roads</span>
                  </label>
                  <label style={{ display: "inline-flex", alignItems: "center", gap: 5, cursor: "pointer" }}>
                    <input
                      type="checkbox"
                      checked={importSymbols}
                      onChange={(e) => setImportSymbols(e.target.checked)}
                    />
                    <span>Symbols</span>
                  </label>
                </>
              ) : (
                <>
                  <label style={{ display: "inline-flex", alignItems: "center", gap: 5, cursor: "pointer" }}>
                    <input
                      type="checkbox"
                      checked={importTerrain}
                      onChange={(e) => setImportTerrain(e.target.checked)}
                    />
                    <span>Terrain</span>
                  </label>
                  <label style={{ display: "inline-flex", alignItems: "center", gap: 5, cursor: "pointer" }}>
                    <input
                      type="checkbox"
                      checked={importWalls}
                      onChange={(e) => setImportWalls(e.target.checked)}
                    />
                    <span>Walls & Portals</span>
                  </label>
                  <label style={{ display: "inline-flex", alignItems: "center", gap: 5, cursor: "pointer" }}>
                    <input
                      type="checkbox"
                      checked={importSymbols}
                      onChange={(e) => setImportSymbols(e.target.checked)}
                    />
                    <span>Props</span>
                  </label>
                  <label style={{ display: "inline-flex", alignItems: "center", gap: 5, cursor: "pointer" }}>
                    <input
                      type="checkbox"
                      checked={importLights}
                      onChange={(e) => setImportLights(e.target.checked)}
                    />
                    <span>Lights</span>
                  </label>
                </>
              )}
            </div>
          </div>

          {/* Interactive Bulk Asset-Swap Table */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: editingRef ? "1fr 300px" : "1fr",
              gap: 10,
            }}
          >
            <div
              style={{
                border: "1px solid var(--border-subtle)",
                borderRadius: 9,
                overflow: "hidden",
                display: "flex",
                flexDirection: "column",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 8,
                  padding: "8px 10px",
                  background: "rgba(255,255,255,0.03)",
                  borderBottom: "1px solid var(--border-subtle)",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 11.5 }}>
                  <strong>Asset Swap Mapping ({summary.swapEntries.length} unique)</strong>
                  <span style={{ color: "#34D399" }}>Exact: {summary.matchedExactCount}</span>
                  <span style={{ color: "#38BDF8" }}>Smart CC0: {summary.matchedCc0Count}</span>
                  {summary.fallbackCount > 0 && (
                    <span style={{ color: "#F472B6" }}>Fallback: {summary.fallbackCount}</span>
                  )}
                </div>

                <div style={{ position: "relative", width: 210 }}>
                  <Search
                    size={12}
                    style={{
                      position: "absolute",
                      left: 8,
                      top: "50%",
                      transform: "translateY(-50%)",
                      color: "var(--text-muted)",
                    }}
                  />
                  <input
                    type="text"
                    className="dc-input"
                    style={{ paddingLeft: 26, height: 26, fontSize: 11, width: "100%" }}
                    placeholder="Filter original or CC0 asset…"
                    value={rowSearch}
                    onChange={(e) => setRowSearch(e.target.value)}
                  />
                </div>
              </div>

              <div className="dc-scroll" style={{ maxHeight: 330, overflowY: "auto" }}>
                {filteredSwapRows.slice(0, visibleRows).map((row) => {
                  const badge = CONFIDENCE_BADGE[row.confidence];
                  const isEditing = editingRef?.sourceRef === row.sourceRef;
                  const isCustom = Boolean(overrides[row.sourceRef]);
                  return (
                    <div
                      key={row.sourceRef}
                      style={{
                        display: "grid",
                        gridTemplateColumns: "1fr 18px 1fr auto",
                        alignItems: "center",
                        gap: 8,
                        padding: "6px 10px",
                        borderBottom: "1px solid rgba(255,255,255,0.04)",
                        background: isEditing ? "rgba(229, 169, 60, 0.1)" : "transparent",
                        fontSize: 11.5,
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <div
                          style={{
                            fontWeight: 600,
                            whiteSpace: "nowrap",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                          }}
                          title={row.sourceRef}
                        >
                          {row.sourceLabel}
                        </div>
                        <div style={{ fontSize: 10, color: "var(--text-muted)" }}>
                          {row.count}× on map · {row.expectedWorldGroup ?? row.expectedCategory}
                        </div>
                      </div>

                      <ArrowRight size={13} style={{ color: "var(--text-muted)" }} />

                      <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
                        {row.targetThumbUrl && (
                          <img
                            src={row.targetThumbUrl}
                            alt=""
                            loading="lazy"
                            style={{
                              width: 28,
                              height: 28,
                              objectFit: "contain",
                              borderRadius: 4,
                              background: "rgba(0,0,0,0.28)",
                              flexShrink: 0,
                            }}
                          />
                        )}
                        <div style={{ minWidth: 0 }}>
                          <div
                            style={{
                              whiteSpace: "nowrap",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                            }}
                            title={row.targetDisplayName}
                          >
                            {row.targetDisplayName}
                          </div>
                          <span
                            style={{
                              display: "inline-block",
                              fontSize: 9.5,
                              padding: "0px 5px",
                              borderRadius: 4,
                              background: isCustom ? "rgba(167, 139, 250, 0.22)" : badge.bg,
                              color: isCustom ? "#C4B5FD" : badge.color,
                              fontWeight: 600,
                            }}
                          >
                            {isCustom ? "Custom Swap" : badge.label}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        className={`dc-btn dc-btn-ghost ${isEditing ? "active" : ""}`}
                        style={{ height: 24, padding: "0 8px", fontSize: 10.5 }}
                        onClick={() => {
                          setEditingRef(isEditing ? null : row);
                          setPickerSearch("");
                        }}
                      >
                        <RefreshCw size={11} />
                        <span>Swap</span>
                      </button>
                    </div>
                  );
                })}
                {filteredSwapRows.length > visibleRows && (
                  <div style={{ padding: 8, textAlign: "center" }}>
                    <button
                      type="button"
                      className="dc-btn dc-btn-ghost"
                      style={{ height: 26, fontSize: 11 }}
                      onClick={() => setVisibleRows((v) => v + 60)}
                    >
                      Show more ({filteredSwapRows.length - visibleRows} remaining)
                    </button>
                  </div>
                )}
                {filteredSwapRows.length === 0 && (
                  <div style={{ padding: 24, textAlign: "center", color: "var(--text-muted)", fontSize: 12 }}>
                    No asset mappings match your filter.
                  </div>
                )}
              </div>
            </div>

            {/* Inline Vault Asset Picker for Bulk Swapping Any Row */}
            {editingRef && (
              <div
                style={{
                  border: "1px solid rgba(229, 169, 60, 0.4)",
                  borderRadius: 9,
                  background: "rgba(18, 21, 30, 0.85)",
                  display: "flex",
                  flexDirection: "column",
                  maxHeight: 376,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "7px 10px",
                    borderBottom: "1px solid var(--border-subtle)",
                    fontSize: 11,
                  }}
                >
                  <strong style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    Replace {editingRef.count}× {editingRef.sourceLabel}
                  </strong>
                  <button
                    type="button"
                    className="dc-mini-icon-btn"
                    aria-label="Close asset picker"
                    onClick={() => setEditingRef(null)}
                  >
                    <X size={12} />
                  </button>
                </div>
                <div style={{ padding: "6px 8px", borderBottom: "1px solid var(--border-subtle)" }}>
                  <input
                    type="text"
                    className="dc-input"
                    style={{ width: "100%", height: 26, fontSize: 11 }}
                    placeholder="Search CC0 Vault assets…"
                    value={pickerSearch}
                    onChange={(e) => setPickerSearch(e.target.value)}
                    autoFocus
                  />
                </div>
                <div
                  className="dc-scroll"
                  style={{
                    padding: 8,
                    overflowY: "auto",
                    display: "grid",
                    gridTemplateColumns: "repeat(3, 1fr)",
                    gap: 6,
                  }}
                >
                  {pickerCandidates.map((cand) => {
                    const active = editingRef.targetAssetId === cand.id;
                    return (
                      <button
                        key={cand.id}
                        type="button"
                        title={cand.displayName}
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          alignItems: "center",
                          gap: 3,
                          padding: 5,
                          borderRadius: 6,
                          border: active
                            ? "1px solid var(--accent-gold)"
                            : "1px solid rgba(255,255,255,0.08)",
                          background: active
                            ? "rgba(229, 169, 60, 0.16)"
                            : "rgba(255,255,255,0.03)",
                          color: "var(--text-primary)",
                          cursor: "pointer",
                        }}
                        onClick={() => {
                          setOverrides((prev) => ({
                            ...prev,
                            [editingRef.sourceRef]: cand.id,
                          }));
                          setEditingRef((cur) =>
                            cur
                              ? {
                                  ...cur,
                                  targetAssetId: cand.id,
                                  targetDisplayName: cand.displayName,
                                  targetThumbUrl: cand.thumbUrl,
                                }
                              : null,
                          );
                        }}
                      >
                        <img
                          src={cand.thumbUrl}
                          alt=""
                          loading="lazy"
                          style={{ width: 42, height: 42, objectFit: "contain" }}
                        />
                        <span
                          style={{
                            fontSize: 9.5,
                            width: "100%",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                            textAlign: "center",
                          }}
                        >
                          {cand.displayName}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </ModalDialog>
  );
};
