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
      setError(err instanceof Error ? err.message : "Gagal memuat profil.");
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
      setNotice("Profil dan preferensi kamu sudah disimpan.");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan profil.");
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
      setNotice("Kata sandi sudah diganti. Sesi di perangkat lain otomatis keluar.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengganti kata sandi.");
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

  if (loading) return <LoadingPanel label="Lagi muat pengaturan akun kamu..." />;

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Pengaturan Akun</h1>
        <p className="text-sm mt-1" style={{ color: "var(--text-secondary)" }}>
          Atur profil buat Kalkulator Dana Darurat, tanggal gajian, Mode Privasi default, dan kata sandi kamu.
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
            <h2 className="text-lg font-bold mb-4">Profil &amp; Preferensi Finansial</h2>
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div>
                <label htmlFor="st-email" className="block text-sm font-semibold mb-1">
                  Email akun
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
                    Nama tampilan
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
                    Tanggal gajian default (1-31)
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
                    Status tanggungan (Dana Darurat)
                  </label>
                  <FintechSelect
                    id="st-dep"
                    ariaLabel="Status tanggungan"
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
                      badge: `Saran ${p.recommendedMonths}x`,
                    }))}
                  />
                </div>
                <div>
                  <label htmlFor="st-ef-m" className="field-label">
                    Target Dana Darurat (bulan)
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
                onClick={() => setPrivacyModeDefault((v) => !v)}
                className="cursor-pointer flex items-center justify-between gap-3 rounded-[13px] px-3.5 py-2.5"
                style={{
                  backgroundColor: "var(--bg-input)",
                  border: "1px solid var(--border-input)",
                  boxShadow: "var(--shadow-input)",
                }}
              >
                <div>
                  <p className="text-[13.5px] font-semibold">Mode Privasi otomatis</p>
                  <p className="text-xs mt-0.5" style={{ color: "var(--text-secondary)" }}>
                    Sembunyikan angka saldo setiap kali kamu buka Finrest
                  </p>
                </div>
                <div onClick={(e) => e.stopPropagation()}>
                  <FintechSwitch
                    checked={privacyModeDefault}
                    onChange={setPrivacyModeDefault}
                    ariaLabel="Aktifkan Mode Privasi default"
                  />
                </div>
              </div>

              <div
                onClick={toggleTheme}
                className="cursor-pointer flex items-center justify-between gap-3 rounded-[13px] px-3.5 py-2.5"
                style={{
                  backgroundColor: "var(--bg-input)",
                  border: "1px solid var(--border-input)",
                  boxShadow: "var(--shadow-input)",
                }}
              >
                <div>
                  <p className="text-[13.5px] font-semibold">Tema Gelap</p>
                  <p className="text-xs mt-0.5" style={{ color: "var(--text-secondary)" }}>
                    Tampilan ramah mata dengan aksen emerald gelap
                  </p>
                </div>
                <div onClick={(e) => e.stopPropagation()}>
                  <FintechSwitch
                    checked={theme === "dark"}
                    onChange={() => toggleTheme()}
                    ariaLabel="Aktifkan Tema Gelap"
                  />
                </div>
              </div>

              <button type="submit" disabled={savingProfile} className="btn-primary rounded-full px-6">
                {savingProfile ? "Menyimpan..." : "Simpan Profil"}
              </button>
            </form>
          </section>

          <GsapRevealSection>
            <section className="surface-card rounded-[24px] p-5 sm:p-7 space-y-4">
              <h2 className="text-lg font-bold">Ganti Kata Sandi</h2>
            <form onSubmit={handleChangePassword} className="space-y-3.5">
              <div>
                <label htmlFor="pw-cur" className="field-label">
                  Kata sandi saat ini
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
                  Kata sandi baru (minimal 8 karakter)
                </label>
                <PasswordInput
                  id="pw-new"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  placeholder="Minimal 8 karakter"
                  value={newPassword}
                  onChange={setNewPassword}
                />
              </div>
              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button type="submit" disabled={savingPw} className="btn-primary rounded-full px-6">
                  {savingPw ? "Memproses..." : "Perbarui Kata Sandi"}
                </button>
                <HoldButton
                  size="md"
                  holdTime={1000}
                  backgroundColor="var(--status-danger-bg)"
                  fillColor="var(--expense-solid)"
                  textColor="var(--status-danger)"
                  fillTextColor="#ffffff"
                  doneLabel="Mengeluarkan..."
                  onHold={() => void handleLogoutAll()}
                  onTap={() =>
                    setNotice("Tahan tombol selama 1 detik untuk keluar dari semua perangkat.")
                  }
                  ariaLabel="Tahan untuk keluar dari semua perangkat"
                >
                  Tahan: Keluar Semua Perangkat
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
