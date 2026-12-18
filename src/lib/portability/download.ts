import type { BackupPayload } from "@/src/modules/portability/backup-schema";

/** Saves a file on the device, under Downloads or wherever the browser asks for. */
export function downloadFile(file: Blob, name: string): void {
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  // Safari still reads from the address after the click, so it goes a minute later.
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** A backup as the file Back Up saves. */
export function backupFile(data: BackupPayload): Blob {
  return new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
}

/** Where this device keeps the day of the last backup, shown in Exports & Backup. */
export function lastBackupKey(userId: string): string {
  return `finrest_last_backup_${userId}`;
}
