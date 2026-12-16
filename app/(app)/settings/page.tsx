"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { apiRequest } from "@/src/lib/api/client";
import { processAvatarImageFile } from "@/src/lib/format/avatar";
import {
  SUPPORTED_CURRENCIES,
  SUPPORTED_LANGUAGES,
  type SupportedCurrency,
  type SupportedLanguage,
} from "@/src/lib/format/currency";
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
  const {
    theme,
    toggleTheme,
    setPrivacyMode,
    language,
    setLanguage,
    currency,
    setCurrency,
  } = useAppPreferences();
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

  const isId = language === "id";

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
      setError(err instanceof Error ? err.message : "Could not load app settings.");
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
      setNotice(
        nextAvatar
          ? isId
            ? "Foto profil berhasil diperbarui."
            : "Profile photo updated."
          : isId
            ? "Foto profil dihapus."
            : "Profile photo removed."
      );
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
      setNotice(isId ? "Pengaturan profil disimpan." : "Profile settings saved.");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save profile changes.");
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleToggleDefaultPrivacy(next: boolean) {
    setPrivacyModeDefault(next);
    setPrivacyMode(next);
    if (!user) return;
    try {
      const res = await apiRequest<{ user: AuthUser }>("/api/auth/me", {
        method: "PATCH",
        body: JSON.stringify({
          displayName: displayName.trim() || user.displayName,
          paydayDate: Math.min(31, Math.max(1, Number(paydayDate) || 25)),
          dependentStatus,
          emergencyMonthsTarget: Math.min(24, Math.max(1, Number(emergencyMonthsTarget) || 6)),
          privacyModeDefault: next,
          avatarUrl,
        }),
      });
      setUser(res.user);
      broadcastUserUpdate(res.user);
    } catch {
      // Keep local preference active even if network save fails.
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
      setNotice(
        isId
          ? "Kata sandi diperbarui. Sesi perangkat lain telah keluar."
          : "Password updated. Other device sessions have been signed out."
      );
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
        setNotice(
          isId
            ? "Finrest sedang ditambahkan ke perangkat Anda."
            : "Finrest is being added to your device."
        );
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

  if (loading) return <LoadingPanel label="Loading app settings..." />;

  return (
    <div className="space-y-5 max-w-2xl">
      <div>
        <h1 className="text-[length:var(--type-title)] font-bold leading-[1.2] tracking-[-0.025em]">
          {isId ? "Pengaturan Aplikasi" : "App Settings"}
        </h1>
        <p className="hidden sm:block text-sm font-normal leading-[1.5] mt-0.5" style={{ color: "var(--text-secondary)" }}>
          {isId
            ? "Atur kategori cashflow, bahasa, mata uang, profil, dan keamanan akun."
            : "Manage cashflow categories, language, currency, profile, and account security."}
        </p>
      </div>

      {notice && (
        <div
          role="status"
          className="rounded-[14px] p-3.5 text-sm font-bold leading-[1.5]"
          style={{ backgroundColor: "var(--status-success-bg)", color: "var(--status-success)" }}
        >
          {notice}
        </div>
      )}
      {error && <ErrorPanel message={error} onRetry={loadProfile} />}

      {user && (
        <>
          {/* Section 1: Application Preferences (Cashflow Categories, Language, Currency, Display) */}
          <section className="neo-list-group">
            <div
              className="px-5 sm:px-6 py-4"
              style={{ borderBottom: "1px solid var(--border-subtle)" }}
            >
              <h2 className="text-xl font-bold leading-[1.2] tracking-[-0.015em]">
                {isId ? "Preferensi Aplikasi" : "Application Preferences"}
              </h2>
            </div>

            <div className="soft-divide">
              {/* Manage Cashflow Categories */}
              <div className="px-5 sm:px-6 py-4 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-sm font-bold leading-[1.5]">
                    {isId ? "Kelola Kategori Cashflow" : "Manage Cashflow Categories"}
                  </p>
                  <p className="text-sm font-normal leading-[1.5] mt-0.5" style={{ color: "var(--text-secondary)" }}>
                    {isId
                      ? "Atur grup, sub-kategori, favorit ★, ikon, dan kategori custom"
                      : "Organize groups, subcategories, favorites ★, icons, and custom categories"}
                  </p>
                </div>
                <Link
                  href="/categories"
                  className="btn-secondary min-h-[44px] sm:min-h-[38px] px-3.5 text-sm shrink-0"
                >
                  {isId ? "Kelola" : "Manage"}
                </Link>
              </div>

              {/* Language & Currency Selectors */}
              <div className="px-5 sm:px-6 py-4 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="st-language" className="field-label">
                    {isId ? "Bahasa" : "Language"}
                  </label>
                  <FintechSelect
                    id="st-language"
                    ariaLabel="App language"
                    value={language}
                    onChange={(v) => {
                      const next = v as SupportedLanguage;
                      setLanguage(next);
                      setNotice(
                        next === "id"
                          ? "Bahasa diubah ke Bahasa Indonesia."
                          : "Language switched to English (US)."
                      );
                    }}
                    searchable={false}
                    options={SUPPORTED_LANGUAGES.map((lang) => ({
                      value: lang.code,
                      label: lang.nativeLabel,
                      badge: lang.code.toUpperCase(),
                    }))}
                  />
                </div>
                <div>
                  <label htmlFor="st-currency" className="field-label">
                    {isId ? "Mata Uang" : "Currency"}
                  </label>
                  <FintechSelect
                    id="st-currency"
                    ariaLabel="Display currency"
                    value={currency}
                    onChange={(v) => {
                      const next = v as SupportedCurrency;
                      setCurrency(next);
                      setNotice(
                        isId
                          ? `Format mata uang diubah ke ${next}.`
                          : `Display currency updated to ${next}.`
                      );
                    }}
                    searchable={false}
                    options={SUPPORTED_CURRENCIES.map((cur) => ({
                      value: cur.code,
                      label: `${cur.code} (${cur.symbol})`,
                      description: cur.name,
                    }))}
                  />
                </div>
              </div>

              {/* Privacy Mode Default */}
              <div className="px-5 sm:px-6 py-4 flex items-center justify-between gap-4">
                <label htmlFor="st-privacy-switch" className="cursor-pointer">
                  <p className="text-sm font-bold leading-[1.5]">
                    {isId ? "Mulai dengan Mode Privasi aktif" : "Start with Privacy Mode on"}
                  </p>
                  <p className="text-sm font-normal leading-[1.5] mt-0.5" style={{ color: "var(--text-secondary)" }}>
                    {isId
                      ? "Sembunyikan nominal saldo secara otomatis saat membuka Finrest"
                      : "Hide account balances automatically whenever you open Finrest"}
                  </p>
                </label>
                <FintechSwitch
                  id="st-privacy-switch"
                  checked={privacyModeDefault}
                  onChange={(next) => void handleToggleDefaultPrivacy(next)}
                  ariaLabel="Enable Privacy Mode by default"
                />
              </div>

              {/* Dark Mode */}
              <div className="px-5 sm:px-6 py-4 flex items-center justify-between gap-4">
                <label htmlFor="st-theme-switch" className="cursor-pointer">
                  <p className="text-sm font-bold leading-[1.5]">
                    {isId ? "Mode Gelap" : "Dark Mode"}
                  </p>
                  <p className="text-sm font-normal leading-[1.5] mt-0.5" style={{ color: "var(--text-secondary)" }}>
                    {isId
                      ? "Palet ocean blue gelap untuk kenyamanan di pencahayaan redup"
                      : "Deep ocean blue palette for low-light viewing"}
                  </p>
                </label>
                <FintechSwitch
                  id="st-theme-switch"
                  checked={theme === "dark"}
                  onChange={() => toggleTheme()}
                  ariaLabel="Toggle dark mode"
                />
              </div>

              {/* PWA Install */}
              <div className="px-5 sm:px-6 py-4 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-sm font-bold leading-[1.5]">
                    {isId ? "Pasang Aplikasi Finrest" : "Install Finrest App"}
                  </p>
                  <p className="text-sm font-normal leading-[1.5] mt-0.5" style={{ color: "var(--text-secondary)" }}>
                    {isStandalone
                      ? isId
                        ? "Terpasang dan berjalan dalam mode aplikasi standalone"
                        : "Installed and running in standalone app mode"
                      : canPromptInstall
                        ? isId
                          ? "Tambahkan Finrest ke layar utama atau desktop untuk akses cepat"
                          : "Add Finrest to your home screen or desktop for instant access"
                        : isIos
                          ? "Tap Share in Safari, then choose Add to Home Screen"
                          : isId
                            ? "Gunakan menu browser untuk Install App atau Add to Home Screen"
                            : "Use your browser menu to Install App or Add to Home Screen"}
                  </p>
                </div>
                {isStandalone ? (
                  <span
                    className="shrink-0 rounded-full px-3 py-1 text-sm font-bold leading-[1.5]"
                    style={{
                      backgroundColor: "var(--brand-tint)",
                      color: "var(--brand-text-on-tint)",
                    }}
                  >
                    {isId ? "Terpasang" : "Installed"}
                  </span>
                ) : canPromptInstall ? (
                  <button
                    type="button"
                    disabled={installingPwa}
                    onClick={() => void handleInstallApp()}
                    className="btn-secondary min-h-[44px] sm:min-h-[38px] px-3.5 text-sm shrink-0"
                  >
                    {installingPwa
                      ? isId
                        ? "Membuka..."
                        : "Opening..."
                      : isId
                        ? "Pasang App"
                        : "Install App"}
                  </button>
                ) : (
                  <span
                    className="shrink-0 rounded-full px-3 py-1 text-sm font-bold leading-[1.5]"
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
          </section>

          {/* Section 2: Profile Settings */}
          <form onSubmit={handleSaveProfile} className="neo-list-group">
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
                  <h2 className="text-xl font-bold leading-[1.2] tracking-[-0.015em]">
                    {isId ? "Pengaturan Profil" : "Profile Settings"}
                  </h2>
                  <p className="text-sm font-normal leading-[1.5] mt-0.5" style={{ color: "var(--text-secondary)" }}>
                    {isId
                      ? "PNG, JPG, atau WebP. Otomatis dipotong presisi menjadi kotak."
                      : "PNG, JPG, or WebP. Automatically center-cropped to a sharp square."}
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
                  className="btn-secondary min-h-[44px] sm:min-h-[38px] px-3.5 text-sm"
                >
                  {uploadingAvatar
                    ? isId
                      ? "Mengunggah..."
                      : "Uploading..."
                    : avatarUrl
                      ? isId
                        ? "Ganti Foto"
                        : "Change Photo"
                      : isId
                        ? "Unggah Foto"
                        : "Upload Photo"}
                </button>
                {avatarUrl && (
                  <button
                    type="button"
                    disabled={uploadingAvatar}
                    onClick={() => void saveAvatarToServer(null)}
                    className="btn-ghost min-h-[44px] sm:min-h-[38px] px-3 text-sm"
                    style={{ color: "var(--status-danger)" }}
                  >
                    {isId ? "Hapus" : "Remove"}
                  </button>
                )}
              </div>
            </div>

            <div className="p-5 sm:p-6 space-y-4">
              <div>
                <label htmlFor="st-email" className="field-label">
                  {isId ? "Email akun" : "Account email"}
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
                    {isId ? "Nama tampilan" : "Display name"}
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
                    {isId ? "Tanggal gajian default (1–31)" : "Default payday (1 to 31)"}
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
                    {isId ? "Profil rumah tangga (Dana Darurat)" : "Household profile (Emergency Fund)"}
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
                    {isId ? "Target dana darurat (bulan)" : "Emergency fund target (months)"}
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

            <div
              className="px-5 sm:px-6 py-4 flex justify-end"
              style={{
                backgroundColor: "var(--bg-subtle)",
                borderTop: "1px solid var(--border-subtle)",
              }}
            >
              <button type="submit" disabled={savingProfile} className="btn-primary px-5">
                {savingProfile
                  ? isId
                    ? "Menyimpan..."
                    : "Saving..."
                  : isId
                    ? "Simpan Profil"
                    : "Save Profile"}
              </button>
            </div>
          </form>

          {/* Section 3: Security & Password */}
          <GsapRevealSection>
            <form onSubmit={handleChangePassword} className="neo-list-group">
              <div className="p-5 sm:p-6 space-y-4">
                <h2 className="text-xl font-bold leading-[1.2] tracking-[-0.015em]">
                  {isId ? "Keamanan & Kata Sandi" : "Security & Password"}
                </h2>
                <div>
                  <label htmlFor="pw-cur" className="field-label">
                    {isId ? "Kata sandi saat ini" : "Current password"}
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
                    {isId ? "Kata sandi baru (minimal 8 karakter)" : "New password (at least 8 characters)"}
                  </label>
                  <PasswordInput
                    id="pw-new"
                    autoComplete="new-password"
                    required
                    minLength={8}
                    placeholder={isId ? "Minimal 8 karakter" : "At least 8 characters"}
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
                  doneLabel={isId ? "Keluar..." : "Signing out..."}
                  onHold={() => void handleLogoutAll()}
                  onTap={() =>
                    setNotice(
                      isId
                        ? "Tahan tombol selama 1 detik untuk keluar dari semua perangkat."
                        : "Hold the button for 1 second to sign out on all devices."
                    )
                  }
                  ariaLabel="Hold to sign out of all devices"
                >
                  {isId ? "Tahan: Keluar Semua Perangkat" : "Hold: Sign Out Everywhere"}
                </HoldButton>
                <button type="submit" disabled={savingPw} className="btn-primary px-5">
                  {savingPw
                    ? isId
                      ? "Memperbarui..."
                      : "Updating..."
                    : isId
                      ? "Perbarui Kata Sandi"
                      : "Update Password"}
                </button>
              </div>
            </form>
          </GsapRevealSection>
        </>
      )}
    </div>
  );
}
