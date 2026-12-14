/// <reference lib="dom" />
// Web: hand the exported .xlsx to the browser as a download.
export async function saveExportFile(
  data: ArrayBuffer,
  filename: string,
): Promise<string> {
  const blob = new Blob([new Uint8Array(data)], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  return 'your browser downloads';
}
