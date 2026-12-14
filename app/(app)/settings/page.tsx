"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { apiRequest } from "@/src/lib/api/client";
import { processAvatarImageFile } from "@/src/lib/format/avatar";
import {
  EMERGENCY_FUND_PROFILES,
  type DependentStatus,
} from "@/src/lib/finance/savings-planner";
import type { AuthUser } from "@/src/modules/auth/service";
import { useAppPreferences } from "@/src/components/providers/AppProviders";
import { usePwaInstall } from "@/src/components/pwa/PwaProvider";
import { GsapRevealSection } from "@/src/components/motion/GsapPrimitives";
import { HoldButton } from "@/src/components/reactbits";
import { ErrorPanel, LoadingPanel } from "@/src/components/ui/Primitives";
import { FintechSelect, FintechSwitch, PasswordInput } from "@/src/components/ui/FormControls";
import { UserAvatar } from "@/src/components/ui/UserAvatar";

export default function SettingsPage() {
  const router = useRouter();
  const { theme, toggleTheme, setPrivacyMode } = useAppPreferences();
  const { isStandalone, canPromptInstall, isIos, promptInstall } = usePwaInstall();
  const [installingPwa, setInstallingPwa] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [displayName, setDisplayName] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const [paydayDate, setPaydayDate] = useState("25");
  const [dependentStatus, setDependentStatus] = useState<DependentStatus>("single_no_dependents");
  const [emergencyMonthsTarget, setEmergencyMonthsTarget] = useState("6");
  const [privacyModeDefault, setPrivacyModeDefault] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [savingPw, setSavingPw] = useState(false);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ user: AuthUser }>("/api/auth/me");
      setUser(res.user);
      setDisplayName(res.user.displayName);
      setAvatarUrl(res.user.avatarUrl ?? null);
      setPaydayDate(String(res.user.paydayDate));
      setDependentStatus(res.user.dependentStatus);
      setEmergencyMonthsTarget(String(res.user.emergencyMonthsTarget));
      setPrivacyModeDefault(res.user.privacyModeDefault);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load your profile.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  function broadcastUserUpdate(updated: AuthUser) {
    window.dispatchEvent(new CustomEvent<AuthUser>("finrest:user-updated", { detail: updated }));
  }

  async function saveAvatarToServer(nextAvatar: string | null) {
    setError(null);
    setNotice(null);
    setUploadingAvatar(true);
    try {
      const res = await apiRequest<{ user: AuthUser }>("/api/auth/me", {
        method: "PATCH",
        body: JSON.stringify({
          displayName: displayName.trim() || user?.displayName || "User",
          paydayDate: Math.min(31, Math.max(1, Number(paydayDate) || 25)),
          dependentStatus,
          emergencyMonthsTarget: Math.min(24, Math.max(1, Number(emergencyMonthsTarget) || 6)),
          privacyModeDefault,
          avatarUrl: nextAvatar,
        }),
      });
      setUser(res.user);
      setAvatarUrl(res.user.avatarUrl ?? null);
      broadcastUserUpdate(res.user);
      setNotice(nextAvatar ? "Profile photo updated." : "Profile photo removed.");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update profile photo.");
    } finally {
      setUploadingAvatar(false);
    }
  }

  async function handleAvatarFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError(null);
    setUploadingAvatar(true);
    try {
      const processed = await processAvatarImageFile(file);
      await saveAvatarToServer(processed);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not process this photo.");
      setUploadingAvatar(false);
    }
  }

  async function handleSaveProfile(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setSavingProfile(true);
    try {
      const res = await apiRequest<{ user: AuthUser }>("/api/auth/me", {
        method: "PATCH",
        body: JSON.stringify({
          displayName,
          paydayDate: Math.min(31, Math.max(1, Number(paydayDate) || 25)),
          dependentStatus,
          emergencyMonthsTarget: Math.min(24, Math.max(1, Number(emergencyMonthsTarget) || 6)),
          privacyModeDefault,
          avatarUrl,
        }),
      });
      setUser(res.user);
      setAvatarUrl(res.user.avatarUrl ?? null);
      setPrivacyMode(res.user.privacyModeDefault);
      broadcastUserUpdate(res.user);
      setNotice("Profile and preferences saved.");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save profile changes.");
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleChangePassword(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setSavingPw(true);
    try {
      await apiRequest("/api/auth/password", {
        method: "POST",
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentPassword("");
      setNewPassword("");
      setNotice("Password updated. Other device sessions have been signed out.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update password.");
    } finally {
      setSavingPw(false);
    }
  }

  async function handleInstallApp() {
    setInstallingPwa(true);
    setError(null);
    try {
      const outcome = await promptInstall();
      if (outcome === "accepted") {
        setNotice("Finrest is being added to your device.");
      }
    } finally {
      setInstallingPwa(false);
    }
  }

  async function handleLogoutAll() {
    await apiRequest("/api/auth/logout", {
      method: "POST",
      body: JSON.stringify({ allDevices: true }),
    });
    router.push("/login");
    router.refresh();
  }

  if (loading) return <LoadingPanel label="Loading account settings..." />;

  return (
    <div className="space-y-5 max-w-2xl">
      <div>
        <h1 className="text-2xl font-extrabold tracking-[-0.025em]">Account Settings</h1>
        <p className="text-xs sm:text-sm mt-0.5" style={{ color: "var(--text-secondary)" }}>
          Manage your profile, emergency fund targets, display preferences, and password.
        </p>
      </div>

      {notice && (
        <div
          role="status"
          className="rounded-[14px] p-3.5 text-sm font-medium"
          style={{ backgroundColor: "var(--status-success-bg)", color: "var(--status-success)" }}
        >
          {notice}
        </div>
      )}
      {error && <ErrorPanel message={error} onRetry={loadProfile} />}

      {user && (
        <>
          <form onSubmit={handleSaveProfile} className="neo-list-group">
            {/* Profile Photo Upload Header */}
            <div
              className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              style={{ borderBottom: "1px solid var(--border-subtle)" }}
            >
              <div className="flex items-center gap-4 min-w-0">
                <UserAvatar
                  displayName={displayName || user.displayName}
                  avatarUrl={avatarUrl}
                  size="xl"
                />
                <div className="min-w-0">
                  <h2 className="text-[15px] font-bold tracking-tight">Profile Photo</h2>
                  <p className="text-xs mt-0.5 leading-relaxed" style={{ color: "var(--text-secondary)" }}>
                    PNG, JPG, or WebP. Automatically center-cropped to a sharp square.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <input
                  ref={avatarInputRef}
                  id="st-avatar-file"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleAvatarFileChange}
                  className="sr-only"
                />
                <button
                  type="button"
                  disabled={uploadingAvatar}
                  onClick={() => avatarInputRef.current?.click()}
                  className="btn-secondary min-h-[38px] px-3.5 text-xs"
                >
                  {uploadingAvatar ? "Uploading..." : avatarUrl ? "Change Photo" : "Upload Photo"}
                </button>
                {avatarUrl && (
                  <button
                    type="button"
                    disabled={uploadingAvatar}
                    onClick={() => void saveAvatarToServer(null)}
                    className="btn-ghost min-h-[38px] px-3 text-xs"
                    style={{ color: "var(--status-danger)" }}
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>

            <div className="p-5 sm:p-6 space-y-4">
              <h2 className="text-[15px] font-bold tracking-tight">Profile &amp; Financial Targets</h2>

              <div>
                <label htmlFor="st-email" className="field-label">
                  Account email
                </label>
                <input
                  id="st-email"
                  type="email"
                  value={user.email}
                  disabled
                  className="control-input"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="st-name" className="field-label">
                    Display name
                  </label>
                  <input
                    id="st-name"
                    required
                    minLength={2}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="control-input"
                  />
                </div>
                <div>
                  <label htmlFor="st-payday" className="field-label">
                    Default payday (1 to 31)
                  </label>
                  <input
                    id="st-payday"
                    type="number"
                    min={1}
                    max={31}
                    value={paydayDate}
                    onChange={(e) => setPaydayDate(e.target.value)}
                    className="control-input tabular-nums-idr"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="st-dep" className="field-label">
                    Household profile (Emergency Fund)
                  </label>
                  <FintechSelect
                    id="st-dep"
                    ariaLabel="Household profile"
                    value={dependentStatus}
                    onChange={(v) => {
                      const next = v as DependentStatus;
                      setDependentStatus(next);
                      setEmergencyMonthsTarget(String(EMERGENCY_FUND_PROFILES[next].recommendedMonths));
                    }}
                    searchable={false}
                    options={Object.values(EMERGENCY_FUND_PROFILES).map((p) => ({
                      value: p.status,
                      label: p.label,
                      badge: `${p.recommendedMonths} mo`,
                    }))}
                  />
                </div>
                <div>
                  <label htmlFor="st-ef-m" className="field-label">
                    Emergency fund target (months)
                  </label>
                  <input
                    id="st-ef-m"
                    type="number"
                    min={1}
                    max={24}
                    value={emergencyMonthsTarget}
                    onChange={(e) => setEmergencyMonthsTarget(e.target.value)}
                    className="control-input tabular-nums-idr"
                  />
                </div>
              </div>
            </div>

            {/* Grouped Preference Rows (iOS/Linear-style hairline divider rows) */}
            <div className="soft-divide" style={{ borderTop: "1px solid var(--border-subtle)" }}>
              <div className="px-5 sm:px-6 py-4 flex items-center justify-between gap-4">
                <label htmlFor="st-privacy-switch" className="cursor-pointer">
                  <p className="text-sm font-semibold">Start with Privacy Mode on</p>
                  <p className="text-xs mt-0.5" style={{ color: "var(--text-secondary)" }}>
                    Hide account balances automatically whenever you open Finrest
                  </p>
                </label>
                <FintechSwitch
                  id="st-privacy-switch"
                  checked={privacyModeDefault}
                  onChange={setPrivacyModeDefault}
                  ariaLabel="Enable Privacy Mode by default"
                />
              </div>

              <div className="px-5 sm:px-6 py-4 flex items-center justify-between gap-4">
                <label htmlFor="st-theme-switch" className="cursor-pointer">
                  <p className="text-sm font-semibold">Dark Mode</p>
                  <p className="text-xs mt-0.5" style={{ color: "var(--text-secondary)" }}>
                    Deep ocean blue palette for low-light viewing
                  </p>
                </label>
                <FintechSwitch
                  id="st-theme-switch"
                  checked={theme === "dark"}
                  onChange={() => toggleTheme()}
                  ariaLabel="Toggle dark mode"
                />
              </div>

              <div className="px-5 sm:px-6 py-4 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-sm font-semibold">Install Finrest App</p>
                  <p className="text-xs mt-0.5" style={{ color: "var(--text-secondary)" }}>
                    {isStandalone
                      ? "Installed and running in standalone app mode"
                      : canPromptInstall
                        ? "Add Finrest to your home screen or desktop for instant access"
                        : isIos
                          ? "Tap Share in Safari, then choose Add to Home Screen"
                          : "Use your browser menu to Install App or Add to Home Screen"}
                  </p>
                </div>
                {isStandalone ? (
                  <span
                    className="shrink-0 rounded-full px-3 py-1 text-xs font-semibold"
                    style={{
                      backgroundColor: "var(--accent-soft)",
                      color: "var(--accent-primary)",
                    }}
                  >
                    Installed
                  </span>
                ) : canPromptInstall ? (
                  <button
                    type="button"
                    disabled={installingPwa}
                    onClick={() => void handleInstallApp()}
                    className="btn-secondary min-h-[38px] px-3.5 text-xs shrink-0"
                  >
                    {installingPwa ? "Opening..." : "Install App"}
                  </button>
                ) : (
                  <span
                    className="shrink-0 rounded-full px-3 py-1 text-xs font-semibold"
                    style={{
                      backgroundColor: "var(--bg-subtle)",
                      color: "var(--text-secondary)",
                    }}
                  >
                    {isIos ? "Safari Menu" : "PWA Ready"}
                  </span>
                )}
              </div>
            </div>

            <div
              className="px-5 sm:px-6 py-4 flex justify-end"
              style={{
                backgroundColor: "var(--bg-subtle)",
                borderTop: "1px solid var(--border-subtle)",
              }}
            >
              <button type="submit" disabled={savingProfile} className="btn-primary px-5">
                {savingProfile ? "Saving..." : "Save Profile"}
              </button>
            </div>
          </form>

          <GsapRevealSection>
            <form onSubmit={handleChangePassword} className="neo-list-group">
              <div className="p-5 sm:p-6 space-y-4">
                <h2 className="text-[15px] font-bold tracking-tight">Security &amp; Password</h2>
                <div>
                  <label htmlFor="pw-cur" className="field-label">
                    Current password
                  </label>
                  <PasswordInput
                    id="pw-cur"
                    autoComplete="current-password"
                    required
                    value={currentPassword}
                    onChange={setCurrentPassword}
                  />
                </div>
                <div>
                  <label htmlFor="pw-new" className="field-label">
                    New password (at least 8 characters)
                  </label>
                  <PasswordInput
                    id="pw-new"
                    autoComplete="new-password"
                    required
                    minLength={8}
                    placeholder="At least 8 characters"
                    value={newPassword}
                    onChange={setNewPassword}
                  />
                </div>
              </div>

              <div
                className="px-5 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-2.5"
                style={{
                  backgroundColor: "var(--bg-subtle)",
                  borderTop: "1px solid var(--border-subtle)",
                }}
              >
                <HoldButton
                  size="md"
                  holdTime={1000}
                  backgroundColor="var(--status-danger-bg)"
                  fillColor="var(--expense-solid)"
                  textColor="var(--status-danger)"
                  fillTextColor="#ffffff"
                  doneLabel="Signing out..."
                  onHold={() => void handleLogoutAll()}
                  onTap={() =>
                    setNotice("Hold the button for 1 second to sign out on all devices.")
                  }
                  ariaLabel="Hold to sign out of all devices"
                >
                  Hold: Sign Out Everywhere
                </HoldButton>
                <button type="submit" disabled={savingPw} className="btn-primary px-5">
                  {savingPw ? "Updating..." : "Update Password"}
                </button>
              </div>
            </form>
          </GsapRevealSection>
        </>
      )}
    </div>
  );
}
