/// <reference lib="dom" />
// Browser geolocation with the same getCurrentPosition signature the native library uses.
const Geolocation = {
  getCurrentPosition(
    success: (position: GeolocationPosition) => void,
    error: (err: { code: number; message: string }) => void,
    options?: {
      enableHighAccuracy?: boolean;
      timeout?: number;
      maximumAge?: number;
    },
  ) {
    if (!navigator.geolocation) {
      error({ code: 2, message: 'Location is not available in this browser' });
      return;
    }
    navigator.geolocation.getCurrentPosition(success, error, {
      enableHighAccuracy: options?.enableHighAccuracy,
      timeout: options?.timeout,
      maximumAge: options?.maximumAge,
    });
  },
};
export default Geolocation;
