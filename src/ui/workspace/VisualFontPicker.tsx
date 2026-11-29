import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronDown,
  Monitor,
  Search,
  Star,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import {
  deleteCustomFont,
  extractPrimaryFontFamily,
  findFontByStackOrFamily,
  FONT_CATEGORY_META,
  getAllFonts,
  getFontLibraryVersion,
  importCustomFontFiles,
  loadFavoriteFontIds,
  loadSystemLocalFonts,
  subscribeFontLibrary,
  supportsSystemFontPicker,
  toggleFavoriteFontId,
  type CartographyFontCategory,
  type FontCatalogEntry,
} from "@/engine/fontLibraryEngine";
import { useDocumentStore } from "@/store/documentStore";

export interface VisualFontPickerProps {
  value: string;
  onChange: (nextStack: string) => void;
  allowThemeDefault?: boolean;
  themeDefaultStack?: string;
  sampleText?: string;
  ariaLabel?: string;
  compact?: boolean;
}

type PickerTab =
  | "all"
  | "originals"
  | "favorites"
  | CartographyFontCategory
  | "imported"
  | "system";

export const VisualFontPicker: React.FC<VisualFontPickerProps> = ({
  value,
  onChange,
  allowThemeDefault = true,
  themeDefaultStack = "'Cinzel', Georgia, serif",
  sampleText = "Tro'fraderra",
  ariaLabel = "Select Font Family",
  compact = false,
}) => {
  const [open, setOpen] = useState(false);
  const [openUpward, setOpenUpward] = useState(false);
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<PickerTab>("all");
  const [dragOver, setDragOver] = useState(false);
  const [loadingOsFonts, setLoadingOsFonts] = useState(false);
  const [libVer, setLibVer] = useState(() => getFontLibraryVersion());

  const rootRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return subscribeFontLibrary(() => setLibVer(getFontLibraryVersion()));
  }, []);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
      }
    };
    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    const id = window.setTimeout(() => searchRef.current?.focus(), 20);
    return () => {
      window.clearTimeout(id);
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const allFonts = useMemo(() => {
    void libVer;
    return getAllFonts();
  }, [libVer]);

  const favoriteIds = useMemo(() => {
    void libVer;
    return new Set(loadFavoriteFontIds());
  }, [libVer]);

  const importedCount = useMemo(
    () => allFonts.filter((f) => f.source === "imported").length,
    [allFonts],
  );
  const systemCount = useMemo(
    () => allFonts.filter((f) => f.source === "system").length,
    [allFonts],
  );

  const matchedCurrent = useMemo(() => {
    if (!value) return undefined;
    return findFontByStackOrFamily(value);
  }, [value, allFonts]);

  const resolvedThemeEntry = useMemo(
    () => findFontByStackOrFamily(themeDefaultStack),
    [themeDefaultStack, allFonts],
  );

  const activeDisplayLabel = !value && allowThemeDefault
    ? `Theme Default (${resolvedThemeEntry?.label || extractPrimaryFontFamily(themeDefaultStack) || "Serif"})`
    : matchedCurrent?.label || extractPrimaryFontFamily(value) || "Classic Serif";

  const activePreviewStack = !value && allowThemeDefault
    ? themeDefaultStack || "'Cinzel', Georgia, serif"
    : matchedCurrent?.stack || value || "'Cinzel', Georgia, serif";

  const previewSample = useMemo(() => {
    const firstLine = (sampleText || "").trim().split("\n")[0]?.trim() || "";
    if (!firstLine) return "Tro'fraderra";
    return firstLine.length > 26 ? `${firstLine.slice(0, 25)}…` : firstLine;
  }, [sampleText]);

  const filteredFonts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allFonts.filter((f) => {
      if (tab === "originals" && !f.isOriginal) return false;
      if (tab === "favorites" && !favoriteIds.has(f.id)) return false;
      if (tab === "imported" && f.source !== "imported") return false;
      if (tab === "system" && f.source !== "system") return false;
      if (
        tab !== "all" &&
        tab !== "originals" &&
        tab !== "favorites" &&
        tab !== "imported" &&
        tab !== "system" &&
        f.category !== tab
      ) {
        return false;
      }
      if (!q) return true;
      return (
        f.label.toLowerCase().includes(q) ||
        f.family.toLowerCase().includes(q) ||
        (f.tagline?.toLowerCase().includes(q) ?? false) ||
        f.category.toLowerCase().includes(q) ||
        (f.isOriginal && ("dcc original".includes(q) || "bespoke".includes(q)))
      );
    });
  }, [allFonts, tab, query, favoriteIds]);

  const toggleOpen = () => {
    if (!open && rootRef.current) {
      const rect = rootRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      setOpenUpward(spaceBelow < 420 && rect.top > spaceBelow);
    }
    setOpen((prev) => !prev);
  };

  const handleImportFiles = async (files: FileList | File[] | null) => {
    if (!files || files.length === 0) return;
    const st = useDocumentStore.getState();
    const res = await importCustomFontFiles(files);
    if (res.imported.length > 0) {
      const first = res.imported[0];
      onChange(first.stack);
      setTab("imported");
      st.pushToast(
        res.imported.length === 1
          ? `Imported font "${first.label}" — saved to your studio library`
          : `Imported ${res.imported.length} fonts (active: "${first.label}")`,
        "success",
      );
    }
    if (res.failed.length > 0) {
      const firstErr = res.failed[0];
      st.pushToast(
        `Could not import ${firstErr.fileName}: ${firstErr.reason}`,
        "warning",
      );
    }
  };

  const handleLoadSystemFonts = async () => {
    setLoadingOsFonts(true);
    try {
      const loaded = await loadSystemLocalFonts();
      const st = useDocumentStore.getState();
      if (loaded.length > 0) {
        setTab("system");
        st.pushToast(`Loaded ${loaded.length} local OS fonts`, "success");
      } else {
        st.pushToast("OS font access was cancelled or returned no extra fonts", "info");
      }
    } finally {
      setLoadingOsFonts(false);
    }
  };

  const handleDeleteImported = async (e: React.MouseEvent, font: FontCatalogEntry) => {
    e.stopPropagation();
    const ok = await deleteCustomFont(font.id);
    if (ok) {
      if (matchedCurrent?.id === font.id) {
        onChange(allowThemeDefault ? "" : "'Cinzel', Georgia, serif");
      }
      useDocumentStore.getState().pushToast(`Removed custom font "${font.label}"`, "info");
    }
  };

  const isSelectedEntry = (entry: FontCatalogEntry): boolean => {
    if (!value) return false;
    return matchedCurrent?.id === entry.id || value === entry.stack;
  };

  return (
    <div ref={rootRef} style={{ position: "relative", flex: 1, minWidth: 0 }}>
      <input
        ref={fileInputRef}
        type="file"
        accept=".ttf,.otf,.woff,.woff2,font/ttf,font/otf,font/woff,font/woff2"
        multiple
        style={{ display: "none" }}
        onChange={(e) => {
          void handleImportFiles(e.target.files);
          e.target.value = "";
        }}
      />

      {/* Trigger Row */}
      <div style={{ display: "flex", gap: 4, alignItems: "center" }}>
        <button
          type="button"
          aria-label={ariaLabel}
          aria-expanded={open}
          onClick={toggleOpen}
          className="dc-input"
          style={{
            flex: 1,
            minWidth: 0,
            height: compact ? 26 : 30,
            padding: "0 8px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 6,
            cursor: "pointer",
            textAlign: "left",
            background: open ? "rgba(229, 169, 60, 0.14)" : "rgba(18, 22, 32, 0.85)",
            borderColor: open ? "rgba(229, 169, 60, 0.65)" : "var(--border-subtle)",
          }}
        >
          <span
            style={{
              fontFamily: activePreviewStack,
              fontSize: compact ? 12.5 : 13.5,
              color: "var(--text-primary)",
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
              flex: 1,
            }}
          >
            {activeDisplayLabel}
          </span>
          {matchedCurrent?.source === "imported" && (
            <span
              style={{
                fontSize: 9,
                fontWeight: 700,
                padding: "1px 4px",
                borderRadius: 4,
                background: "rgba(52, 211, 153, 0.2)",
                color: "#6EE7B7",
                flexShrink: 0,
              }}
            >
              CUSTOM
            </span>
          )}
          {(matchedCurrent?.isOriginal || (!value && allowThemeDefault && resolvedThemeEntry?.isOriginal)) && (
            <span
              style={{
                fontSize: 8.5,
                fontWeight: 800,
                letterSpacing: "0.04em",
                padding: "1px 5px",
                borderRadius: 4,
                background: "linear-gradient(135deg, rgba(229, 169, 60, 0.28), rgba(180, 118, 28, 0.26))",
                border: "1px solid rgba(245, 198, 94, 0.55)",
                color: "#FDE68A",
                flexShrink: 0,
              }}
            >
              DCC ORIGINAL
            </span>
          )}
          <ChevronDown
            size={13}
            style={{
              flexShrink: 0,
              opacity: 0.75,
              transform: open ? "rotate(180deg)" : "none",
              transition: "transform 120ms ease",
            }}
          />
        </button>

        <button
          type="button"
          className="dc-mini-icon-btn"
          title="Import custom font (.ttf, .otf, .woff, .woff2)"
          aria-label="Import custom font"
          style={{
            height: compact ? 26 : 30,
            width: compact ? 26 : 30,
            flexShrink: 0,
            borderColor: "rgba(229, 169, 60, 0.35)",
            color: "var(--accent-gold)",
          }}
          onClick={() => fileInputRef.current?.click()}
        >
          <Upload size={12} />
        </button>
      </div>

      {/* Visual Font Browser Popover */}
      {open && (
        <div
          role="dialog"
          aria-label="Visual Cartography Font Picker"
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            if (e.dataTransfer.files?.length) {
              void handleImportFiles(e.dataTransfer.files);
            }
          }}
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            ...(openUpward ? { bottom: "calc(100% + 5px)" } : { top: "calc(100% + 5px)" }),
            zIndex: 60,
            borderRadius: 10,
            background: "rgba(14, 17, 25, 0.98)",
            border: dragOver
              ? "1.5px dashed #34D399"
              : "1px solid rgba(229, 169, 60, 0.42)",
            boxShadow: "0 16px 38px rgba(0, 0, 0, 0.65)",
            padding: 8,
            display: "flex",
            flexDirection: "column",
            gap: 7,
          }}
        >
          {/* Search Input */}
          <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
            <Search
              size={12}
              style={{
                position: "absolute",
                left: 8,
                color: "var(--text-muted)",
                pointerEvents: "none",
              }}
            />
            <input
              ref={searchRef}
              type="text"
              className="dc-input"
              aria-label="Search fonts"
              placeholder={`Search ${allFonts.length} fonts…`}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              style={{
                width: "100%",
                height: 26,
                paddingLeft: 25,
                paddingRight: query ? 24 : 8,
                fontSize: 11,
              }}
            />
            {query && (
              <button
                type="button"
                aria-label="Clear font search"
                onClick={() => setQuery("")}
                style={{
                  position: "absolute",
                  right: 5,
                  background: "none",
                  border: "none",
                  color: "var(--text-muted)",
                  cursor: "pointer",
                  padding: 2,
                  display: "flex",
                }}
              >
                <X size={11} />
              </button>
            )}
          </div>

          {/* Category Filter Chips */}
          <div style={{ display: "flex", flexWrap: "wrap", gap: 3 }}>
            {(
              [
                { id: "all" as const, label: "All" },
                { id: "originals" as const, label: "✦ Originals" },
                { id: "favorites" as const, label: "★" },
                ...FONT_CATEGORY_META,
                {
                  id: "imported" as const,
                  label: importedCount > 0 ? `Imported (${importedCount})` : "Imported",
                },
                ...(systemCount > 0
                  ? [{ id: "system" as const, label: `OS (${systemCount})` }]
                  : []),
              ] as Array<{ id: PickerTab; label: string }>
            ).map((c) => {
              const active = tab === c.id;
              const isOrigChip = c.id === "originals";
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setTab(c.id)}
                  style={{
                    height: 20,
                    padding: "0 6px",
                    borderRadius: 5,
                    border: `1px solid ${
                      active
                        ? "rgba(229, 169, 60, 0.85)"
                        : isOrigChip
                          ? "rgba(229, 169, 60, 0.42)"
                          : "var(--border-subtle)"
                    }`,
                    background: active
                      ? "rgba(229, 169, 60, 0.24)"
                      : isOrigChip
                        ? "rgba(229, 169, 60, 0.1)"
                        : "rgba(24, 29, 41, 0.72)",
                    color: active || isOrigChip ? "#FDE68A" : "var(--text-secondary)",
                    fontSize: 9.5,
                    fontWeight: active || isOrigChip ? 700 : 500,
                    cursor: "pointer",
                  }}
                >
                  {c.label}
                </button>
              );
            })}
          </div>

          {/* Font Rows */}
          <div
            style={{
              maxHeight: 230,
              overflowY: "auto",
              display: "flex",
              flexDirection: "column",
              gap: 3,
              paddingRight: 2,
            }}
          >
            {allowThemeDefault && tab === "all" && !query.trim() && (
              <button
                type="button"
                onClick={() => {
                  onChange("");
                  setOpen(false);
                }}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "stretch",
                  gap: 1,
                  padding: "5px 7px",
                  borderRadius: 6,
                  border: `1px solid ${!value ? "rgba(229, 169, 60, 0.85)" : "rgba(255,255,255,0.06)"}`,
                  background: !value ? "rgba(229, 169, 60, 0.16)" : "rgba(22, 26, 36, 0.7)",
                  cursor: "pointer",
                  textAlign: "left",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontSize: 10, fontWeight: 700, color: !value ? "#FDE68A" : "var(--text-secondary)" }}>
                    Theme Default
                  </span>
                  <span style={{ fontSize: 9, color: "var(--text-muted)" }}>
                    Follows Atlas Theme
                  </span>
                </div>
                <span
                  style={{
                    fontFamily: themeDefaultStack,
                    fontSize: 14,
                    color: "var(--text-primary)",
                    lineHeight: 1.25,
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {previewSample}
                </span>
              </button>
            )}

            {filteredFonts.length === 0 ? (
              <div
                style={{
                  padding: "14px 8px",
                  textAlign: "center",
                  fontSize: 10.5,
                  color: "var(--text-muted)",
                }}
              >
                {tab === "imported"
                  ? "No custom fonts imported yet. Drop a .ttf / .otf / .woff2 file below!"
                  : "No fonts match your filter."}
              </div>
            ) : (
              filteredFonts.map((font) => {
                const selected = isSelectedEntry(font);
                const fav = favoriteIds.has(font.id);
                return (
                  <div
                    key={font.id}
                    role="option"
                    aria-selected={selected}
                    tabIndex={0}
                    onClick={() => {
                      onChange(font.stack);
                      setOpen(false);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onChange(font.stack);
                        setOpen(false);
                      }
                    }}
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: 1,
                      padding: "5px 7px",
                      borderRadius: 6,
                      border: `1px solid ${
                        selected
                          ? "rgba(229, 169, 60, 0.85)"
                          : font.isOriginal
                            ? "rgba(229, 169, 60, 0.28)"
                            : "rgba(255,255,255,0.06)"
                      }`,
                      background: selected
                        ? "rgba(229, 169, 60, 0.16)"
                        : font.isOriginal
                          ? "linear-gradient(90deg, rgba(229, 169, 60, 0.08), rgba(22, 26, 36, 0.7))"
                          : "rgba(22, 26, 36, 0.65)",
                      cursor: "pointer",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 6,
                      }}
                    >
                      <div style={{ display: "inline-flex", alignItems: "center", gap: 5, flexShrink: 0, maxWidth: "74%" }}>
                        <span
                          style={{
                            fontSize: 10.5,
                            fontWeight: 700,
                            color: selected ? "#FDE68A" : "var(--text-primary)",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {font.label}
                        </span>
                        {font.isOriginal && (
                          <span
                            style={{
                              fontSize: 7.5,
                              fontWeight: 800,
                              letterSpacing: "0.04em",
                              padding: "0.5px 4px",
                              borderRadius: 3.5,
                              background: "linear-gradient(135deg, rgba(229, 169, 60, 0.28), rgba(180, 118, 28, 0.24))",
                              border: "1px solid rgba(245, 198, 94, 0.52)",
                              color: "#FDE68A",
                              flexShrink: 0,
                              lineHeight: 1.35,
                            }}
                          >
                            DCC ORIGINAL
                          </span>
                        )}
                      </div>
                      <div style={{ display: "inline-flex", alignItems: "center", gap: 3, minWidth: 0, flex: 1, justifyContent: "flex-end" }}>
                        {font.tagline && (
                          <span
                            title={font.tagline}
                            style={{
                              fontSize: 8.5,
                              color: "var(--text-muted)",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                              minWidth: 0,
                            }}
                          >
                            {font.tagline}
                          </span>
                        )}
                        <button
                          type="button"
                          aria-label={fav ? `Unfavorite ${font.label}` : `Favorite ${font.label}`}
                          title={fav ? "Remove favorite" : "Pin to Favorites"}
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleFavoriteFontId(font.id);
                          }}
                          style={{
                            background: "none",
                            border: "none",
                            padding: 2,
                            cursor: "pointer",
                            color: fav ? "#FBBF24" : "var(--text-muted)",
                            display: "inline-flex",
                          }}
                        >
                          <Star size={11} fill={fav ? "#FBBF24" : "none"} />
                        </button>
                        {font.source === "imported" && (
                          <button
                            type="button"
                            aria-label={`Delete custom font ${font.label}`}
                            title="Delete imported font"
                            onClick={(e) => void handleDeleteImported(e, font)}
                            style={{
                              background: "none",
                              border: "none",
                              padding: 2,
                              cursor: "pointer",
                              color: "#F87171",
                              display: "inline-flex",
                            }}
                          >
                            <Trash2 size={11} />
                          </button>
                        )}
                      </div>
                    </div>
                    <span
                      style={{
                        fontFamily: font.stack,
                        fontSize: 15,
                        color: "var(--text-primary)",
                        lineHeight: 1.25,
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {previewSample}
                    </span>
                  </div>
                );
              })
            )}
          </div>

          {/* Import & OS Font Footer */}
          <div
            style={{
              display: "flex",
              gap: 5,
              paddingTop: 4,
              borderTop: "1px solid var(--border-subtle)",
            }}
          >
            <button
              type="button"
              className="dc-btn dc-btn-primary"
              style={{
                flex: 1,
                height: 26,
                fontSize: 10.5,
                justifyContent: "center",
                gap: 5,
              }}
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload size={11} />
              {dragOver ? "Drop Font Files Here" : "Import .ttf / .otf / .woff2"}
            </button>
            {supportsSystemFontPicker() && (
              <button
                type="button"
                className="dc-btn dc-btn-ghost"
                disabled={loadingOsFonts}
                title="Browse fonts installed on your computer"
                style={{
                  height: 26,
                  padding: "0 8px",
                  fontSize: 10,
                  gap: 4,
                }}
                onClick={() => void handleLoadSystemFonts()}
              >
                <Monitor size={11} />
                {loadingOsFonts ? "…" : "OS"}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
