import React, { useMemo } from "react";
import {
  AlertTriangle,
  ArrowUpCircle,
  CheckCircle2,
  Download,
  ExternalLink,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  WifiOff,
} from "lucide-react";
import { formatReleaseTag } from "@/engine/appVersion";
import {
  formatBytes,
  getInstallKindLabel,
  openReleasePage,
  parseReleaseNotesBlocks,
  type ReleaseNotesInline,
} from "@/engine/updaterEngine";
import { useDocumentStore } from "@/store/documentStore";
import { useUpdaterStore } from "@/store/updaterStore";
import { ModalDialog } from "@/ui/common/ModalDialog";

function renderInlines(inlines: ReleaseNotesInline[], keyPrefix: string): React.ReactNode {
  return inlines.map((tok, idx) => {
    const key = `${keyPrefix}-${idx}`;
    if (tok.type === "bold") {
      return (
        <strong key={key} style={{ color: "var(--text-primary)", fontWeight: 700 }}>
          {tok.text}
        </strong>
      );
    }
    if (tok.type === "code") {
      return (
        <code
          key={key}
          style={{
            padding: "1px 5px",
            borderRadius: 4,
            background: "rgba(15, 23, 42, 0.72)",
            border: "1px solid var(--border-subtle)",
            fontSize: "0.9em",
            color: "#93C5FD",
          }}
        >
          {tok.text}
        </code>
      );
    }
    if (tok.type === "link") {
      return (
        <button
          key={key}
          type="button"
          onClick={() => void openReleasePage(tok.href)}
          style={{
            background: "none",
            border: "none",
            padding: 0,
            color: "var(--accent-gold)",
            textDecoration: "underline",
            cursor: "pointer",
            font: "inherit",
          }}
        >
          {tok.label}
        </button>
      );
    }
    return <React.Fragment key={key}>{tok.text}</React.Fragment>;
  });
}

function formatDateLabel(raw?: string | null): string | null {
  if (!raw) return null;
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export const UpdateModal: React.FC = () => {
  const open = useUpdaterStore((s) => s.modalOpen);
  const env = useUpdaterStore((s) => s.env);
  const status = useUpdaterStore((s) => s.status);
  const availableUpdate = useUpdaterStore((s) => s.availableUpdate);
  const downloadedBytes = useUpdaterStore((s) => s.downloadedBytes);
  const totalBytes = useUpdaterStore((s) => s.totalBytes);
  const lastCheckedAt = useUpdaterStore((s) => s.lastCheckedAt);
  const errorKind = useUpdaterStore((s) => s.errorKind);
  const errorMessage = useUpdaterStore((s) => s.errorMessage);
  const channel = useDocumentStore(
    (s) => s.preferences.updateChannel ?? env.defaultChannel,
  );

  const st = useUpdaterStore.getState();

  const noteBlocks = useMemo(
    () => (availableUpdate?.notes ? parseReleaseNotesBlocks(availableUpdate.notes) : []),
    [availableUpdate?.notes],
  );

  const downloadPercent =
    totalBytes && totalBytes > 0
      ? Math.min(100, Math.round((downloadedBytes / totalBytes) * 100))
      : null;

  const isBusy = status === "checking" || status === "downloading" || status === "installing";
  const pubDateLabel = formatDateLabel(availableUpdate?.pubDate);

  return (
    <ModalDialog
      open={open}
      onClose={() => {
        if (status !== "installing") st.setModalOpen(false);
      }}
      title="Software Updates — GitHub Releases"
      icon={<ArrowUpCircle size={17} style={{ color: "var(--accent-gold)" }} />}
      maxWidthPx={640}
      footer={
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            width: "100%",
            gap: 10,
            flexWrap: "wrap",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            {availableUpdate && !isBusy && status !== "ready_to_install" && (
              <button
                type="button"
                className="dc-btn dc-btn-ghost"
                onClick={() => st.skipAvailableVersion()}
              >
                Skip {formatReleaseTag(availableUpdate.version)}
              </button>
            )}
            <button
              type="button"
              className="dc-btn dc-btn-ghost"
              onClick={() => void st.openCurrentReleaseOnGitHub()}
              title="Open dicechaos/DiceChaosCompass Releases on GitHub"
            >
              <ExternalLink size={13} aria-hidden="true" />
              <span>GitHub Releases</span>
            </button>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            {!availableUpdate && (
              <button
                type="button"
                className="dc-btn"
                disabled={isBusy}
                onClick={() => void st.checkNow({ silent: false })}
              >
                <RefreshCw
                  size={13}
                  aria-hidden="true"
                  style={status === "checking" ? { animation: "spin 1s linear infinite" } : undefined}
                />
                <span>{status === "checking" ? "Checking…" : "Check Again"}</span>
              </button>
            )}

            <button
              type="button"
              className="dc-btn"
              disabled={status === "installing"}
              onClick={() => st.setModalOpen(false)}
            >
              {availableUpdate ? "Remind Me Later" : "Close"}
            </button>

            {availableUpdate && status === "available" && availableUpdate.canSelfUpdate && (
              <button
                type="button"
                className="dc-btn dc-btn-gold"
                onClick={() => void st.downloadUpdate()}
              >
                <Download size={14} aria-hidden="true" />
                <span>Download Update</span>
              </button>
            )}

            {availableUpdate && status === "available" && !availableUpdate.canSelfUpdate && (
              <button
                type="button"
                className="dc-btn dc-btn-gold"
                onClick={() => void st.openCurrentReleaseOnGitHub()}
              >
                <ExternalLink size={14} aria-hidden="true" />
                <span>Download on GitHub</span>
              </button>
            )}

            {availableUpdate && status === "ready_to_install" && (
              <button
                type="button"
                className="dc-btn dc-btn-gold"
                onClick={() => void st.requestInstallAndRestart()}
              >
                <RotateCcw size={14} aria-hidden="true" />
                <span>Install &amp; Restart</span>
              </button>
            )}

            {availableUpdate && status === "error" && availableUpdate.canSelfUpdate && (
              <button
                type="button"
                className="dc-btn dc-btn-gold"
                onClick={() => void st.downloadUpdate()}
              >
                <RefreshCw size={14} aria-hidden="true" />
                <span>Retry Download</span>
              </button>
            )}
          </div>
        </div>
      }
    >
      {/* Top Status & Version Card */}
      <div
        style={{
          padding: 14,
          borderRadius: 10,
          background: "var(--bg-panel)",
          border: availableUpdate
            ? "1px solid rgba(229, 169, 60, 0.42)"
            : "1px solid var(--border-subtle)",
          marginBottom: 14,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
            flexWrap: "wrap",
          }}
        >
          <div>
            <div
              style={{
                fontSize: 13,
                fontWeight: 700,
                color: "var(--text-primary)",
                display: "flex",
                alignItems: "center",
                gap: 8,
              }}
            >
              {availableUpdate ? (
                <>
                  <ArrowUpCircle size={16} style={{ color: "var(--accent-gold)" }} />
                  <span>
                    {formatReleaseTag(availableUpdate.currentVersion)} →{" "}
                    <span style={{ color: "var(--accent-gold)" }}>
                      {formatReleaseTag(availableUpdate.version)}
                    </span>
                  </span>
                </>
              ) : status === "checking" ? (
                <>
                  <RefreshCw size={15} style={{ color: "#60A5FA" }} />
                  <span>Checking GitHub for updates…</span>
                </>
              ) : status === "error" ? (
                <>
                  {errorKind === "offline" ? (
                    <WifiOff size={15} style={{ color: "#F59E0B" }} />
                  ) : (
                    <AlertTriangle size={15} style={{ color: "#F59E0B" }} />
                  )}
                  <span>
                    {errorKind === "offline"
                      ? "Offline — Could Not Reach GitHub"
                      : errorKind === "signature"
                        ? "Update Signature Verification Failed"
                        : "Update Check Notice"}
                  </span>
                </>
              ) : (
                <>
                  <CheckCircle2 size={16} style={{ color: "var(--accent-emerald)" }} />
                  <span>
                    Dice Chaos Compass {formatReleaseTag(env.currentVersion)} is up to date
                  </span>
                </>
              )}
            </div>
            <div style={{ fontSize: 11.5, color: "var(--text-muted)", marginTop: 4 }}>
              {getInstallKindLabel(env.installKind)}
              {pubDateLabel ? ` · Released ${pubDateLabel}` : ""}
              {lastCheckedAt
                ? ` · Checked ${new Date(lastCheckedAt).toLocaleTimeString()}`
                : ""}
            </div>
          </div>

          <span
            style={{
              fontSize: 10.5,
              fontWeight: 700,
              textTransform: "uppercase",
              letterSpacing: "0.05em",
              padding: "3px 8px",
              borderRadius: 999,
              background:
                channel === "beta"
                  ? "rgba(139, 92, 246, 0.18)"
                  : "rgba(16, 185, 129, 0.18)",
              color: channel === "beta" ? "#C4B5FD" : "#6EE7B7",
              border:
                channel === "beta"
                  ? "1px solid rgba(139, 92, 246, 0.4)"
                  : "1px solid rgba(16, 185, 129, 0.4)",
            }}
          >
            {channel === "beta" ? "Public Beta Channel" : "Stable Channel"}
          </span>
        </div>

        {/* Download Progress Bar */}
        {status === "downloading" && (
          <div style={{ marginTop: 12 }}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                fontSize: 11.5,
                color: "var(--text-secondary)",
                marginBottom: 6,
              }}
            >
              <span>Downloading &amp; verifying signed package…</span>
              <span>
                {formatBytes(downloadedBytes)}
                {totalBytes ? ` / ${formatBytes(totalBytes)}` : ""}
                {downloadPercent !== null ? ` (${downloadPercent}%)` : ""}
              </span>
            </div>
            <div
              style={{
                height: 8,
                borderRadius: 999,
                background: "rgba(15, 23, 42, 0.85)",
                overflow: "hidden",
                border: "1px solid var(--border-subtle)",
              }}
            >
              <div
                style={{
                  height: "100%",
                  width: `${downloadPercent ?? 18}%`,
                  background: "linear-gradient(90deg, #D97706, #FBBF24)",
                  transition: "width 140ms ease",
                }}
              />
            </div>
          </div>
        )}

        {/* Verified & Ready to Install */}
        {status === "ready_to_install" && (
          <div
            style={{
              marginTop: 12,
              padding: "9px 11px",
              borderRadius: 8,
              background: "rgba(16, 185, 129, 0.14)",
              border: "1px solid rgba(16, 185, 129, 0.38)",
              display: "flex",
              alignItems: "center",
              gap: 8,
              fontSize: 12,
              color: "#A7F3D0",
            }}
          >
            <ShieldCheck size={16} style={{ flexShrink: 0, color: "#34D399" }} />
            <span>
              Ed25519 signature verified ({formatBytes(downloadedBytes)}). Click{" "}
              <strong>Install &amp; Restart</strong> when ready — any unsaved maps will be prompted
              to save first.
            </span>
          </div>
        )}

        {status === "installing" && (
          <div
            style={{
              marginTop: 12,
              padding: "9px 11px",
              borderRadius: 8,
              background: "rgba(229, 169, 60, 0.14)",
              border: "1px solid rgba(229, 169, 60, 0.35)",
              fontSize: 12,
              color: "#FDE68A",
            }}
          >
            Applying signed update and relaunching Dice Chaos Compass…
          </div>
        )}

        {/* Portable / Manual Download Guidance */}
        {availableUpdate && !availableUpdate.canSelfUpdate && (
          <div
            style={{
              marginTop: 12,
              padding: "9px 11px",
              borderRadius: 8,
              background: "rgba(59, 130, 246, 0.12)",
              border: "1px solid rgba(59, 130, 246, 0.32)",
              fontSize: 12,
              color: "#BFDBFE",
            }}
          >
            {env.installKind === "windows_portable"
              ? "You are running the Windows Portable ZIP build. Download the new portable archive from GitHub Releases so your portable folder stays self-contained."
              : env.installKind === "linux_package"
                ? "System package (.deb) installations are updated by downloading the latest .deb package from GitHub Releases."
                : "In-app self-updating is active in installed desktop builds (Windows NSIS, macOS .app, Linux AppImage). Download the desktop release directly from GitHub."}
          </div>
        )}

        {/* Error Box */}
        {status === "error" && errorMessage && (
          <div
            style={{
              marginTop: 12,
              padding: "9px 11px",
              borderRadius: 8,
              background: "rgba(245, 158, 11, 0.12)",
              border: "1px solid rgba(245, 158, 11, 0.35)",
              fontSize: 12,
              color: "#FDE68A",
            }}
          >
            {errorMessage}
          </div>
        )}
      </div>

      {/* Release Notes Section */}
      {availableUpdate && (
        <div
          style={{
            padding: 14,
            borderRadius: 10,
            background: "rgba(10, 12, 18, 0.55)",
            border: "1px solid var(--border-subtle)",
            maxHeight: 300,
            overflowY: "auto",
          }}
          className="dc-scroll"
        >
          <div
            style={{
              fontSize: 11,
              fontWeight: 700,
              color: "var(--accent-gold)",
              letterSpacing: "0.05em",
              marginBottom: 8,
            }}
          >
            WHAT&apos;S NEW IN {formatReleaseTag(availableUpdate.version).toUpperCase()}
          </div>
          {noteBlocks.length === 0 ? (
            <p style={{ fontSize: 12.5, color: "var(--text-secondary)", margin: 0 }}>
              View full release notes and SHA-256 checksums on GitHub Releases.
            </p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 12.5, lineHeight: 1.5, color: "var(--text-secondary)" }}>
              {noteBlocks.map((block, idx) => {
                if (block.type === "hr") {
                  return (
                    <hr
                      key={`hr-${idx}`}
                      style={{ border: "none", borderTop: "1px solid var(--border-subtle)", margin: "4px 0" }}
                    />
                  );
                }
                if (block.type === "heading") {
                  return (
                    <div
                      key={`h-${idx}`}
                      style={{
                        fontSize: block.level === 1 ? 14 : block.level === 2 ? 13 : 12.5,
                        fontWeight: 700,
                        color: "var(--text-primary)",
                        marginTop: idx === 0 ? 0 : 6,
                      }}
                    >
                      {renderInlines(block.inlines, `h-${idx}`)}
                    </div>
                  );
                }
                if (block.type === "bullet") {
                  return (
                    <div key={`b-${idx}`} style={{ display: "flex", gap: 8, paddingLeft: 4 }}>
                      <span style={{ color: "var(--accent-gold)", flexShrink: 0 }}>•</span>
                      <span>{renderInlines(block.inlines, `b-${idx}`)}</span>
                    </div>
                  );
                }
                return (
                  <p key={`p-${idx}`} style={{ margin: 0 }}>
                    {renderInlines(block.inlines, `p-${idx}`)}
                  </p>
                );
              })}
            </div>
          )}
        </div>
      )}
    </ModalDialog>
  );
};
