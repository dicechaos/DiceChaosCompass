use crate::AppState;
use serde::{Deserialize, Serialize};
use std::path::Path;
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use tauri::ipc::Channel;
use tauri::{AppHandle, State};
use tauri_plugin_updater::{Update, UpdaterExt};
use url::Url;

pub const GITHUB_REPO_OWNER: &str = "dicechaos";
pub const GITHUB_REPO_NAME: &str = "DiceChaosCompass";
pub const GITHUB_REPO_URL: &str = "https://github.com/dicechaos/DiceChaosCompass";
pub const GITHUB_RELEASES_URL: &str = "https://github.com/dicechaos/DiceChaosCompass/releases";

pub const STABLE_ENDPOINT_PRIMARY: &str =
    "https://github.com/dicechaos/DiceChaosCompass/releases/latest/download/latest.json";
pub const STABLE_ENDPOINT_FALLBACK: &str =
    "https://raw.githubusercontent.com/dicechaos/DiceChaosCompass/updater-manifests/latest.json";
pub const BETA_ENDPOINT_PRIMARY: &str =
    "https://raw.githubusercontent.com/dicechaos/DiceChaosCompass/updater-manifests/latest-beta.json";

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum UpdateChannel {
    Stable,
    Beta,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum InstallKind {
    WindowsNsis,
    WindowsPortable,
    MacosApp,
    LinuxAppimage,
    LinuxPackage,
    Other,
}

impl InstallKind {
    pub fn supports_self_update(self) -> bool {
        matches!(
            self,
            Self::WindowsNsis | Self::MacosApp | Self::LinuxAppimage
        )
    }
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdaterEnvInfo {
    pub current_version: String,
    pub platform: String,
    pub install_kind: InstallKind,
    pub supports_self_update: bool,
    pub default_channel: UpdateChannel,
    pub repo_url: String,
    pub releases_url: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AvailableUpdatePayload {
    pub version: String,
    pub current_version: String,
    pub pub_date: Option<String>,
    pub notes: String,
    pub release_url: String,
    pub channel: UpdateChannel,
    pub can_self_update: bool,
}

#[derive(Debug, Clone, Serialize)]
#[serde(tag = "status", rename_all = "snake_case")]
pub enum UpdaterCheckResult {
    UpToDate {
        #[serde(rename = "currentVersion")]
        current_version: String,
        channel: UpdateChannel,
    },
    Available {
        update: AvailableUpdatePayload,
    },
    Error {
        #[serde(rename = "errorKind")]
        error_kind: String,
        message: String,
    },
}

#[derive(Debug, Clone, Serialize)]
#[serde(tag = "event", rename_all = "snake_case")]
pub enum UpdaterProgressEvent {
    Started {
        #[serde(rename = "totalBytes")]
        total_bytes: Option<u64>,
    },
    Progress {
        #[serde(rename = "chunkBytes")]
        chunk_bytes: usize,
        #[serde(rename = "downloadedBytes")]
        downloaded_bytes: u64,
        #[serde(rename = "totalBytes")]
        total_bytes: Option<u64>,
    },
    Finished {
        #[serde(rename = "downloadedBytes")]
        downloaded_bytes: u64,
    },
}

#[derive(Default)]
pub struct PendingUpdateState {
    pub update: Option<Update>,
    pub downloaded_bytes: Option<Vec<u8>>,
}

pub fn default_channel_for_version(version: &str) -> UpdateChannel {
    if version.contains('-') {
        UpdateChannel::Beta
    } else {
        UpdateChannel::Stable
    }
}

pub fn release_url_for_version(version: &str) -> String {
    let trimmed = version.trim().trim_start_matches('v');
    if trimmed.is_empty() {
        GITHUB_RELEASES_URL.to_string()
    } else {
        format!("{GITHUB_REPO_URL}/releases/tag/v{trimmed}")
    }
}

pub fn endpoints_for_channel(channel: UpdateChannel) -> Result<Vec<Url>, String> {
    let raw: &[&str] = match channel {
        UpdateChannel::Stable => &[STABLE_ENDPOINT_PRIMARY, STABLE_ENDPOINT_FALLBACK],
        UpdateChannel::Beta => &[BETA_ENDPOINT_PRIMARY, STABLE_ENDPOINT_PRIMARY],
    };
    raw.iter()
        .map(|s| Url::parse(s).map_err(|e| format!("Invalid updater endpoint {s}: {e}")))
        .collect()
}

pub fn classify_install_kind_for_windows_dir(exe_dir: &Path, is_debug: bool) -> InstallKind {
    if exe_dir.join("portable.flag").exists() {
        return InstallKind::WindowsPortable;
    }
    if !is_debug && !exe_dir.join("uninstall.exe").exists() && exe_dir.join("assets").exists() {
        return InstallKind::WindowsPortable;
    }
    InstallKind::WindowsNsis
}

pub fn detect_install_kind() -> InstallKind {
    #[cfg(target_os = "windows")]
    {
        if let Ok(exe_path) = std::env::current_exe() {
            if let Some(exe_dir) = exe_path.parent() {
                return classify_install_kind_for_windows_dir(exe_dir, cfg!(debug_assertions));
            }
        }
        InstallKind::WindowsNsis
    }
    #[cfg(target_os = "macos")]
    {
        InstallKind::MacosApp
    }
    #[cfg(target_os = "linux")]
    {
        if std::env::var_os("APPIMAGE").is_some() {
            InstallKind::LinuxAppimage
        } else {
            InstallKind::LinuxPackage
        }
    }
    #[cfg(not(any(target_os = "windows", target_os = "macos", target_os = "linux")))]
    {
        InstallKind::Other
    }
}

pub fn classify_updater_error(raw: &str) -> (&'static str, String) {
    let lower = raw.to_ascii_lowercase();
    if lower.contains("404")
        || lower.contains("not found")
        || lower.contains("valid release json")
        || lower.contains("does not have a platform")
    {
        (
            "no_manifest",
            "No signed update manifest is published for this channel yet on GitHub Releases."
                .to_string(),
        )
    } else if lower.contains("dns")
        || lower.contains("timed out")
        || lower.contains("timeout")
        || lower.contains("connect")
        || lower.contains("network")
        || lower.contains("offline")
        || lower.contains("hyper")
        || lower.contains("reqwest")
    {
        (
            "offline",
            "Could not reach GitHub. Dice Chaos Compass works fully offline — try again when connected."
                .to_string(),
        )
    } else if lower.contains("signature")
        || lower.contains("minisign")
        || lower.contains("pubkey")
        || lower.contains("verify")
    {
        (
            "signature",
            "Update signature verification failed. Installation was aborted for your safety."
                .to_string(),
        )
    } else {
        ("unknown", raw.to_string())
    }
}

#[tauri::command]
pub fn updater_get_env(app: AppHandle) -> UpdaterEnvInfo {
    let current_version = app.package_info().version.to_string();
    let install_kind = detect_install_kind();
    UpdaterEnvInfo {
        default_channel: default_channel_for_version(&current_version),
        current_version,
        platform: std::env::consts::OS.to_string(),
        supports_self_update: install_kind.supports_self_update(),
        install_kind,
        repo_url: GITHUB_REPO_URL.to_string(),
        releases_url: GITHUB_RELEASES_URL.to_string(),
    }
}

#[tauri::command]
pub async fn updater_check(
    app: AppHandle,
    state: State<'_, AppState>,
    channel: UpdateChannel,
) -> Result<UpdaterCheckResult, String> {
    let current_version = app.package_info().version.to_string();
    let install_kind = detect_install_kind();
    let endpoints = endpoints_for_channel(channel)?;

    let builder = app
        .updater_builder()
        .endpoints(endpoints)
        .map_err(|e| e.to_string())?;
    let updater = builder.build().map_err(|e| e.to_string())?;

    match updater.check().await {
        Ok(Some(update)) => {
            let payload = AvailableUpdatePayload {
                release_url: release_url_for_version(&update.version),
                version: update.version.clone(),
                current_version: update.current_version.clone(),
                pub_date: update.date.map(|d| d.to_string()),
                notes: update.body.clone().unwrap_or_default(),
                channel,
                can_self_update: install_kind.supports_self_update(),
            };
            let mut slot = state.pending_update.lock();
            slot.update = Some(update);
            slot.downloaded_bytes = None;
            Ok(UpdaterCheckResult::Available { update: payload })
        }
        Ok(None) => {
            let mut slot = state.pending_update.lock();
            slot.update = None;
            slot.downloaded_bytes = None;
            Ok(UpdaterCheckResult::UpToDate {
                current_version,
                channel,
            })
        }
        Err(err) => {
            let (kind, msg) = classify_updater_error(&err.to_string());
            Ok(UpdaterCheckResult::Error {
                error_kind: kind.to_string(),
                message: msg,
            })
        }
    }
}

#[tauri::command]
pub async fn updater_download(
    state: State<'_, AppState>,
    on_event: Channel<UpdaterProgressEvent>,
) -> Result<(), String> {
    // Take the Update out of the mutex so no lock is held across `.await`.
    let update = {
        let mut slot = state.pending_update.lock();
        slot.downloaded_bytes = None;
        slot.update
            .take()
            .ok_or_else(|| "No pending update found. Please check for updates first.".to_string())?
    };

    let started = AtomicBool::new(false);
    let downloaded_total = AtomicU64::new(0);

    let download_result = update
        .download(
            |chunk_length, content_length| {
                if !started.swap(true, Ordering::Relaxed) {
                    let _ = on_event.send(UpdaterProgressEvent::Started {
                        total_bytes: content_length,
                    });
                }
                let prev = downloaded_total.fetch_add(chunk_length as u64, Ordering::Relaxed);
                let total = prev.saturating_add(chunk_length as u64);
                let _ = on_event.send(UpdaterProgressEvent::Progress {
                    chunk_bytes: chunk_length,
                    downloaded_bytes: total,
                    total_bytes: content_length,
                });
            },
            || {
                let _ = on_event.send(UpdaterProgressEvent::Finished {
                    downloaded_bytes: downloaded_total.load(Ordering::Relaxed),
                });
            },
        )
        .await;

    match download_result {
        Ok(bytes) => {
            let mut slot = state.pending_update.lock();
            slot.update = Some(update);
            slot.downloaded_bytes = Some(bytes);
            Ok(())
        }
        Err(err) => {
            // Put the update handle back so the user can retry without re-checking.
            let mut slot = state.pending_update.lock();
            slot.update = Some(update);
            slot.downloaded_bytes = None;
            let (_, friendly) = classify_updater_error(&err.to_string());
            Err(friendly)
        }
    }
}

#[tauri::command]
pub fn updater_install_and_restart(
    app: AppHandle,
    state: State<'_, AppState>,
) -> Result<(), String> {
    let (update, bytes) = {
        let mut slot = state.pending_update.lock();
        let bytes = slot
            .downloaded_bytes
            .take()
            .ok_or_else(|| "Update payload is not downloaded yet.".to_string())?;
        let update = slot
            .update
            .take()
            .ok_or_else(|| "Pending update metadata is missing.".to_string())?;
        (update, bytes)
    };

    update.install(bytes).map_err(|e| e.to_string())?;
    app.request_restart();
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use tempfile::tempdir;

    #[test]
    fn infers_default_channel_from_version() {
        assert_eq!(default_channel_for_version("1.0.0-beta.2"), UpdateChannel::Beta);
        assert_eq!(default_channel_for_version("1.0.0-rc.1"), UpdateChannel::Beta);
        assert_eq!(default_channel_for_version("1.0.0"), UpdateChannel::Stable);
        assert_eq!(default_channel_for_version("2.3.1"), UpdateChannel::Stable);
    }

    #[test]
    fn builds_valid_endpoints_for_both_channels() {
        let stable = endpoints_for_channel(UpdateChannel::Stable).expect("stable endpoints");
        assert_eq!(stable.len(), 2);
        assert_eq!(stable[0].as_str(), STABLE_ENDPOINT_PRIMARY);
        assert_eq!(stable[1].as_str(), STABLE_ENDPOINT_FALLBACK);

        let beta = endpoints_for_channel(UpdateChannel::Beta).expect("beta endpoints");
        assert_eq!(beta.len(), 2);
        assert_eq!(beta[0].as_str(), BETA_ENDPOINT_PRIMARY);
        assert_eq!(beta[1].as_str(), STABLE_ENDPOINT_PRIMARY);
    }

    #[test]
    fn formats_github_release_urls_cleanly() {
        assert_eq!(
            release_url_for_version("1.0.0-beta.3"),
            "https://github.com/dicechaos/DiceChaosCompass/releases/tag/v1.0.0-beta.3"
        );
        assert_eq!(
            release_url_for_version("v1.0.0"),
            "https://github.com/dicechaos/DiceChaosCompass/releases/tag/v1.0.0"
        );
        assert_eq!(release_url_for_version(""), GITHUB_RELEASES_URL);
    }

    #[test]
    fn detects_windows_portable_marker_and_nsis_install() {
        let dir = tempdir().expect("tempdir");
        // Empty dir -> NSIS default
        assert_eq!(
            classify_install_kind_for_windows_dir(dir.path(), false),
            InstallKind::WindowsNsis
        );
        // Portable flag always wins
        std::fs::write(dir.path().join("portable.flag"), b"1").expect("write flag");
        assert_eq!(
            classify_install_kind_for_windows_dir(dir.path(), false),
            InstallKind::WindowsPortable
        );
        assert!(!InstallKind::WindowsPortable.supports_self_update());
        assert!(InstallKind::WindowsNsis.supports_self_update());
    }

    #[test]
    fn classifies_updater_errors_into_friendly_categories() {
        let (k1, _) = classify_updater_error("HTTP status 404 Not Found");
        assert_eq!(k1, "no_manifest");
        let (k2, _) = classify_updater_error("dns error: failed to lookup address");
        assert_eq!(k2, "offline");
        let (k3, _) = classify_updater_error("invalid minisign signature for archive");
        assert_eq!(k3, "signature");
    }
}
