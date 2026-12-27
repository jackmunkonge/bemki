/** Saves a file the server built, from the browser. */
export function saveFile({ filename, data, encoding }: { filename: string; data: string; encoding: 'text' | 'base64' }) {
  const blob =
    encoding === 'base64'
      ? new Blob([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))], { type: 'application/octet-stream' })
      : // A BOM so spreadsheet apps read the accents right; Anki ignores it.
        new Blob(['\ufeff', data], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}
