import { useCallback, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { authAPI } from '../../services/api';

export interface SchoolData {
  school: string;
  coordinates: { latitude: number; longitude: number } | null;
  compliance: 'GREEN' | 'YELLOW' | 'RED' | 'NoData';
  lastScanDate: string | null;
}

export type MapLoadState = 'loading' | 'ready' | 'error';

// Default region: San Pablo City, Laguna (where the pilot schools are).
export const DEFAULT_CENTER = { latitude: 14.0648, longitude: 121.3254 };

/**
 * Loads schools for the map. Never substitutes sample data: if the request fails the
 * screen shows an error with Retry, so users never see invented compliance results.
 */
export function useMapSchools() {
  const [schools, setSchools] = useState<SchoolData[]>([]);
  const [state, setState] = useState<MapLoadState>('loading');

  const load = useCallback(async () => {
    setState('loading');
    try {
      const data: SchoolData[] = await authAPI.getMapSchools();
      setSchools((data || []).filter(s => s.coordinates));
      setState('ready');
    } catch (error) {
      console.error('Error loading map data:', error);
      setState('error');
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  return { schools, state, reload: load };
}

export const formatScanDate = (
  dateString: string | null,
  noScansText: string,
) => {
  if (!dateString) return noScansText;
  const date = new Date(dateString);
  return `${date.toLocaleDateString()} ${date.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  })}`;
};
