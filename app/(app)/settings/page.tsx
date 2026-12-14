"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { apiRequest } from "@/src/lib/api/client";
import {
  EMERGENCY_FUND_PROFILES,
  type DependentStatus,
} from "@/src/lib/finance/savings-planner";
import type { AuthUser } from "@/src/modules/auth/service";
import { useAppPreferences } from "@/src/components/providers/AppProviders";
import { GsapRevealSection } from "@/src/components/motion/GsapPrimitives";
import { HoldButton } from "@/src/components/reactbits";
import { ErrorPanel, LoadingPanel } from "@/src/components/ui/Primitives";
import { FintechSelect, FintechSwitch, PasswordInput } from "@/src/components/ui/FormControls";

export default function SettingsPage() {
  const router = useRouter();
  const { theme, toggleTheme, setPrivacyMode } = useAppPreferences();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [displayName, setDisplayName] = useState("");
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
        }),
      });
      setUser(res.user);
      setPrivacyMode(res.user.privacyModeDefault);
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
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Account Settings</h1>
        <p className="text-sm mt-1" style={{ color: "var(--text-secondary)" }}>
          Update your emergency fund profile, payday date, default privacy mode, and password.
        </p>
      </div>

      {notice && (
        <div
          role="status"
          className="rounded-2xl p-3.5 text-sm font-medium"
          style={{ backgroundColor: "var(--status-success-bg)", color: "var(--status-success)" }}
        >
          {notice}
        </div>
      )}
      {error && <ErrorPanel message={error} onRetry={loadProfile} />}

      {user && (
        <>
          <section className="surface-card rounded-[24px] p-5 sm:p-7">
            <h2 className="text-lg font-bold mb-4">Profile &amp; Financial Preferences</h2>
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div>
                <label htmlFor="st-email" className="block text-sm font-semibold mb-1">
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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="st-name" className="block text-sm font-semibold mb-1">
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
                  <label htmlFor="st-payday" className="block text-sm font-semibold mb-1">
                    Default payday (1 to 31)
                  </label>
                  <input
                    id="st-payday"
                    type="number"
                    min={1}
                    max={31}
                    value={paydayDate}
                    onChange={(e) => setPaydayDate(e.target.value)}
                    className="control-input"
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

              <div
                className="flex items-center justify-between gap-3 rounded-[13px] px-3.5 py-2.5"
                style={{
                  backgroundColor: "var(--bg-input)",
                  border: "1px solid var(--border-input)",
                  boxShadow: "var(--shadow-input)",
                }}
              >
                <label htmlFor="st-privacy-switch" className="cursor-pointer">
                  <p className="text-[13.5px] font-semibold">Start with Privacy Mode on</p>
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

              <div
                className="flex items-center justify-between gap-3 rounded-[13px] px-3.5 py-2.5"
                style={{
                  backgroundColor: "var(--bg-input)",
                  border: "1px solid var(--border-input)",
                  boxShadow: "var(--shadow-input)",
                }}
              >
                <label htmlFor="st-theme-switch" className="cursor-pointer">
                  <p className="text-[13.5px] font-semibold">Dark Mode</p>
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

              <button type="submit" disabled={savingProfile} className="btn-primary rounded-full px-6">
                {savingProfile ? "Saving..." : "Save Profile"}
              </button>
            </form>
          </section>

          <GsapRevealSection>
            <section className="surface-card rounded-[24px] p-5 sm:p-7 space-y-4">
              <h2 className="text-lg font-bold">Change Password</h2>
            <form onSubmit={handleChangePassword} className="space-y-3.5">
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
              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button type="submit" disabled={savingPw} className="btn-primary rounded-full px-6">
                  {savingPw ? "Updating..." : "Update Password"}
                </button>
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
              </div>
            </form>
            </section>
          </GsapRevealSection>
        </>
      )}
    </div>
  );
}
