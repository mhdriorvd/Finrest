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
