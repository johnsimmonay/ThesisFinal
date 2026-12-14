import Geolocation from './geolocation';
import {
  PermissionsAndroid,
  Platform,
} from 'react-native';
import { scanAPI } from './api';

interface Location {
  latitude: number;
  longitude: number;
}

interface School {
  school: string;
  location: string;
}

export class LocationService {
  private static readonly MAX_DISTANCE_METERS = 500; // 500 meters radius

  /**
   * Request location permissions with better error handling
   */
  static async requestLocationPermission(): Promise<boolean> {
    console.log('Requesting location permission...');
    
    if (Platform.OS === 'ios' || Platform.OS === 'web') {
      // iOS permissions are handled by the library
      console.log('iOS platform - permissions handled by library');
      return true;
    }

    try {
      const granted = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
        {
          title: 'Location Permission',
          message: 'This app needs access to your location to verify you are near a registered school.',
          buttonNeutral: 'Ask Me Later',
          buttonNegative: 'Cancel',
          buttonPositive: 'OK',
        }
      );
      
      const hasPermission = granted === PermissionsAndroid.RESULTS.GRANTED;
      console.log('Android location permission result:', granted, 'Has permission:', hasPermission);
      return hasPermission;
    } catch (err) {
      console.error('Error requesting location permission:', err);
      return false;
    }
  }

  /**
   * Get current location with better error handling and timeouts
   */
  static async getCurrentLocation(): Promise<Location> {
    console.log('Getting current location...');
    
    return new Promise((resolve, reject) => {
      const timeoutId = setTimeout(() => {
        console.error('Location request timed out');
        reject(new Error('Location request timed out'));
      }, 20000); // 20 second timeout

      Geolocation.getCurrentPosition(
        (position) => {
          clearTimeout(timeoutId);
          console.log('Location obtained successfully:', {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            accuracy: position.coords.accuracy
          });
          resolve({
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          });
        },
        (error) => {
          clearTimeout(timeoutId);
          console.error('Error getting location:', error);
          let errorMessage = 'Failed to get location';
          
          switch (error.code) {
            case 1:
              errorMessage = 'Location permission denied';
              break;
            case 2:
              errorMessage = 'Location unavailable';
              break;
            case 3:
              errorMessage = 'Location request timed out';
              break;
            default:
              errorMessage = error.message || 'Unknown location error';
          }
          
          reject(new Error(errorMessage));
        },
        {
          enableHighAccuracy: true,
          timeout: 15000,
          maximumAge: 10000,
          distanceFilter: 10, // Only update if moved 10 meters
        }
      );
    });
  }

  /**
   * Calculate distance between two points using Haversine formula
   */
  static calculateDistance(
    lat1: number,
    lon1: number,
    lat2: number,
    lon2: number
  ): number {
    const R = 6371e3; // Earth's radius in meters
    const φ1 = (lat1 * Math.PI) / 180;
    const φ2 = (lat2 * Math.PI) / 180;
    const Δφ = ((lat2 - lat1) * Math.PI) / 180;
    const Δλ = ((lon2 - lon1) * Math.PI) / 180;

    const a =
      Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
      Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return R * c; // Distance in meters
  }

  /**
   * Parse school location string to coordinates
   */
  static parseSchoolLocation(locationString: string): Location | null {
    try {
      const [lat, lng] = locationString.split(',').map(coord => parseFloat(coord.trim()));
      if (!isNaN(lat) && !isNaN(lng)) {
        return { latitude: lat, longitude: lng };
      }
    } catch (error) {
      console.error('Error parsing school location:', error);
    }
    return null;
  }

  /**
   * Find the nearest school within the maximum distance
   */
  static findNearestSchool(
    userLocation: Location,
    schools: School[]
  ): { school: School; distance: number } | null {
    let nearestSchool: School | null = null;
    let minDistance = Infinity;

    for (const school of schools) {
      const schoolLocation = this.parseSchoolLocation(school.location);
      if (schoolLocation) {
        const distance = this.calculateDistance(
          userLocation.latitude,
          userLocation.longitude,
          schoolLocation.latitude,
          schoolLocation.longitude
        );

        if (distance <= this.MAX_DISTANCE_METERS && distance < minDistance) {
          minDistance = distance;
          nearestSchool = school;
        }
      }
    }

    return nearestSchool ? { school: nearestSchool, distance: minDistance } : null;
  }

  /**
   * Validate user location and find nearest school with better error handling
   */
  static async validateLocationForReporting(): Promise<{
    isValid: boolean;
    nearestSchool?: School;
    distance?: number;
    error?: string;
  }> {
    console.log('Starting location validation for reporting...');
    
    try {
      // Step 1: Request location permission
      console.log('Step 1: Requesting location permission...');
      const hasPermission = await this.requestLocationPermission();
      if (!hasPermission) {
        console.log('Location permission denied');
        return {
          isValid: false,
          error: 'Location permission is required to submit reports. Please enable location access in your device settings.',
        };
      }

      // Step 2: Get current location
      console.log('Step 2: Getting current location...');
      const userLocation = await this.getCurrentLocation();
      console.log('User location obtained:', userLocation);

      // Step 3: Validate location with backend
      console.log('Step 3: Validating location with backend...');
      const validationResult = await scanAPI.validateLocation(userLocation.latitude, userLocation.longitude);
      console.log('Backend validation result:', validationResult);

      if (!validationResult.isValid) {
        console.log('Backend validation failed:', validationResult.error);
        return {
          isValid: false,
          error: validationResult.error || 'Location validation failed.',
        };
      }

      console.log('Location validation successful');
      return {
        isValid: true,
        nearestSchool: validationResult.nearestSchool,
        distance: validationResult.distance,
      };
    } catch (error: any) {
      console.error('Location validation error:', error);
      
      // Provide specific error messages based on the error type
      let errorMessage = 'Unable to determine your location. Please check your GPS settings and try again.';
      
      if (error.message) {
        if (error.message.includes('permission')) {
          errorMessage = 'Location permission denied. Please enable location access in your device settings.';
        } else if (error.message.includes('timeout')) {
          errorMessage = 'Location request timed out. Please check your GPS signal and try again.';
        } else if (error.message.includes('unavailable')) {
          errorMessage = 'Location service unavailable. Please check your GPS settings.';
        } else if (error.message.includes('network')) {
          errorMessage = 'Network error. Please check your internet connection and try again.';
        }
      }
      
      return {
        isValid: false,
        error: errorMessage,
      };
    }
  }
} 