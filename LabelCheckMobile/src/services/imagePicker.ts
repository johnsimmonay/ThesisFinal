// Native photo picking (camera or gallery). imagePicker.web.ts is used on the web.
import { PermissionsAndroid, Platform } from 'react-native';
import {
  launchCamera,
  launchImageLibrary,
  ImagePickerResponse,
} from 'react-native-image-picker';

export type PickResult =
  | { status: 'picked'; uri: string }
  | { status: 'cancelled' }
  | { status: 'denied' }
  | { status: 'error'; message: string };

async function ensureCameraPermission(): Promise<boolean> {
  if (Platform.OS !== 'android') return true; // iOS permissions are handled by the library
  try {
    const granted = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.CAMERA,
    );
    return granted === PermissionsAndroid.RESULTS.GRANTED;
  } catch {
    return false;
  }
}

function toResult(resp: ImagePickerResponse): PickResult {
  if (resp.didCancel) return { status: 'cancelled' };
  if (resp.errorCode)
    return { status: 'error', message: resp.errorMessage || resp.errorCode };
  const uri = resp.assets?.[0]?.uri;
  return uri
    ? { status: 'picked', uri }
    : { status: 'error', message: 'No image was captured.' };
}

export async function takePhoto(): Promise<PickResult> {
  if (!(await ensureCameraPermission())) return { status: 'denied' };
  return toResult(await launchCamera({ mediaType: 'photo' }));
}

export async function pickFromGallery(): Promise<PickResult> {
  return toResult(await launchImageLibrary({ mediaType: 'photo' }));
}
