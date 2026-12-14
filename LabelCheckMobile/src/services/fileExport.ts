// Native: write the exported .xlsx to Downloads (Android) or Documents (iOS).
// fileExport.web.ts downloads it through the browser instead.
import { Platform } from 'react-native';
import RNFS from 'react-native-fs';

const arrayBufferToBase64 = (buffer: ArrayBuffer): string => {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  // Simple base64 encoding
  const chars =
    'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let result = '';
  let i = 0;
  while (i < binary.length) {
    const a = binary.charCodeAt(i++);
    const b = i < binary.length ? binary.charCodeAt(i++) : 0;
    const c = i < binary.length ? binary.charCodeAt(i++) : 0;
    const bitmap = (a << 16) | (b << 8) | c;
    result += chars.charAt((bitmap >> 18) & 63);
    result += chars.charAt((bitmap >> 12) & 63);
    result += i - 2 < binary.length ? chars.charAt((bitmap >> 6) & 63) : '=';
    result += i - 1 < binary.length ? chars.charAt(bitmap & 63) : '=';
  }
  return result;
};

/** Saves the file and returns a human-readable description of where it went. */
export async function saveExportFile(
  data: ArrayBuffer,
  filename: string,
): Promise<string> {
  let saveDirectory = RNFS.DocumentDirectoryPath;
  let locationMessage = 'Documents folder';
  if (Platform.OS === 'android' && RNFS.DownloadDirectoryPath) {
    saveDirectory = RNFS.DownloadDirectoryPath;
    locationMessage = 'Downloads folder';
  }
  if (!(await RNFS.exists(saveDirectory))) {
    await RNFS.mkdir(saveDirectory);
  }
  const filePath = `${saveDirectory}/${filename}`;
  await RNFS.writeFile(filePath, arrayBufferToBase64(data), 'base64');
  if (!(await RNFS.exists(filePath))) {
    throw new Error('File was not created successfully');
  }
  return locationMessage;
}
