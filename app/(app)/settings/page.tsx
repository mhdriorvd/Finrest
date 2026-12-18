"use client";

import { useRouter } from "next/navigation";
import { useCallback, useRef, useState } from "react";
import { apiRequest } from "@/src/lib/api/client";
import { formatIDR, getTodayISO } from "@/src/lib/format/currency";
import { backupFile, downloadFile, lastBackupKey } from "@/src/lib/portability/download";
import type { BackupPayload } from "@/src/modules/portability/backup-schema";
import { useAppUser } from "@/src/components/layout/AppShell";
import { useAppPreferences } from "@/src/components/providers/AppProviders";
import { usePwaInstall } from "@/src/components/pwa/PwaProvider";
import {
  emergencyFundSummary,
  EmergencyFundSheet,
} from "@/src/components/settings/EmergencyFundSheet";
import { PasswordSheet } from "@/src/components/settings/PasswordSheet";
import { ProfileSheet } from "@/src/components/settings/ProfileSheet";
import { ResetSheet } from "@/src/components/settings/ResetSheet";
import {
  explain,
  SettingsActionRow,
  SettingsCard,
  SettingsLinkRow,
  SettingsRow,
} from "@/src/components/settings/shared";
import { useFeedback } from "@/src/components/ui/Feedback";
import { SwitchRow } from "@/src/components/ui/FormControls";
import { PageHeader } from "@/src/components/ui/Primitives";
import { UserAvatar } from "@/src/components/ui/UserAvatar";

type Sheet = "profile" | "password" | "emergency" | "reset";

export default function SettingsPage() {
  const router = useRouter();
  const user = useAppUser();
  const { amountDisplay, setAmountDisplay } = useAppPreferences();
  const { isStandalone, canPromptInstall, isIos, promptInstall } = usePwaInstall();
  const { notify, confirm } = useFeedback();
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const closeSheet = useCallback(() => setSheet(null), []);

  // One thing at a time: a second tap would reset or sign out twice.
  const [busy, setBusy] = useState<string | null>(null);
  const busyRef = useRef(false);
  async function run(action: string, work: () => Promise<void>) {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(action);
    try {
      await work();
    } catch (error) {
      notify(explain(error), "error");
    } finally {
      busyRef.current = false;
      setBusy(null);
    }
  }

  if (!user) return null;

  const downloadBackup = () =>
    run("backup", async () => {
      const today = getTodayISO();
      const backup = await apiRequest<BackupPayload>("/api/portability/backup");
      downloadFile(backupFile(backup), `Finrest-Backup-${today}.json`);
      try {
        localStorage.setItem(lastBackupKey(user.id), today);
      } catch {}
      notify("Backup downloaded. Keep it private, your account numbers are in it.");
    });

  const reset = () =>
    run("reset", async () => {
      // Taken just before, so Undo can put everything back.
      const before = await apiRequest<BackupPayload>("/api/portability/backup");
      await apiRequest("/api/portability/reset", { method: "POST", body: "{}" });
      setSheet(null);
      notify("All data is reset.", "success", {
        label: "Undo",
        onAction: () =>
          void run("undo", async () => {
            await apiRequest("/api/portability/backup", {
              method: "POST",
              body: JSON.stringify(before),
            });
            notify("Everything is back as it was.");
          }),
      });
    });

  async function signOutEverywhere() {
    const agreed = await confirm({
      title: "Sign out everywhere?",
      message: "Finrest signs out on every device, this one too.",
      confirmLabel: "Sign Out",
    });
    if (!agreed) return;
    await run("signout", async () => {
      await apiRequest("/api/auth/logout", {
        method: "POST",
        body: JSON.stringify({ allDevices: true }),
      });
      router.push("/login");
      router.refresh();
    });
  }

  const install = () =>
    run("install", async () => {
      if ((await promptInstall()) === "accepted") notify("Finrest is being added to your device.");
    });

  return (
    <div className="space-y-5">
      <PageHeader title="App Settings" description="Your display, money and account." />

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
        <div className="space-y-5">
          <SettingsCard id="settings-display" title="Display">
            {/* Each example is in the current format, so the change shows before leaving. */}
            <SwitchRow
              id="settings-show-rp"
              label="Show Rp"
              hint={formatIDR(1_500_000)}
              checked={amountDisplay.showRp}
              onChange={(showRp) => setAmountDisplay({ ...amountDisplay, showRp })}
            />
            <SwitchRow
              id="settings-thousands-k"
              label="Shorten thousands to K"
              hint={formatIDR(64_500)}
              checked={amountDisplay.thousandsK}
              onChange={(thousandsK) => setAmountDisplay({ ...amountDisplay, thousandsK })}
            />
          </SettingsCard>

          <SettingsCard id="settings-money" title="Money">
            <ul>
              <SettingsLinkRow href="/categories" title="Categories" />
              <SettingsRow
                title="Emergency fund"
                detail={emergencyFundSummary(user)}
                onClick={() => setSheet("emergency")}
              />
            </ul>
          </SettingsCard>
        </div>

        <SettingsCard id="settings-account" title="Account">
          <ul>
            <SettingsRow
              title={user.displayName}
              detail={user.email}
              lead={
                <UserAvatar displayName={user.displayName} avatarUrl={user.avatarUrl} size="lg" />
              }
              onClick={() => setSheet("profile")}
            />
            <SettingsRow title="Change password" onClick={() => setSheet("password")} />
            {!isStandalone && canPromptInstall && (
              <SettingsActionRow title="Install Finrest">
                <button
                  type="button"
                  disabled={busy === "install"}
                  onClick={() => void install()}
                  className="btn-secondary shrink-0 px-3.5!"
                >
                  Install
                </button>
              </SettingsActionRow>
            )}
            {!isStandalone && !canPromptInstall && isIos && (
              <SettingsActionRow
                title="Install Finrest"
                detail="In Safari, tap Share, then Add to Home Screen."
              />
            )}
            <SettingsRow
              title="Sign out everywhere"
              danger
              disabled={busy === "signout"}
              onClick={() => void signOutEverywhere()}
            />
            <SettingsRow title="Reset all data" danger onClick={() => setSheet("reset")} />
          </ul>
        </SettingsCard>
      </div>

      <ProfileSheet user={user} open={sheet === "profile"} onClose={closeSheet} />
      <PasswordSheet open={sheet === "password"} onClose={closeSheet} />
      <EmergencyFundSheet user={user} open={sheet === "emergency"} onClose={closeSheet} />
      <ResetSheet
        open={sheet === "reset"}
        busy={busy === "backup" || busy === "reset" ? busy : null}
        onBackUp={() => void downloadBackup()}
        onReset={() => void reset()}
        onClose={closeSheet}
      />
    </div>
  );
}
