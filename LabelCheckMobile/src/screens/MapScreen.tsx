import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Dimensions,
  TouchableOpacity,
} from 'react-native';
import MapView, { Marker, Callout, MarkerAnimated } from 'react-native-maps';
import { authAPI } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { useFocusEffect } from '@react-navigation/native';
import { useLanguage } from '../contexts/LanguageContext';

interface SchoolData {
  school: string;
  coordinates: { latitude: number; longitude: number } | null;
  compliance: 'GREEN' | 'YELLOW' | 'RED' | 'NoData';
  lastScanDate: string | null;
}

const MapScreen: React.FC = () => {
  // Default region (centered on Philippines)
  const defaultRegion = {
    latitude: 14.0648,
    longitude: 121.3254,
    latitudeDelta: 0.13,
    longitudeDelta: 0.13,
  };

  const [schools, setSchools] = useState<SchoolData[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSchool, setSelectedSchool] = useState<SchoolData | null>(null);
  const { user } = useAuth();
  const { t } = useLanguage();
  const [mapRegion, setMapRegion] = useState(defaultRegion);

  // Calculate region to fit all schools with coordinates
  const calculateRegionFromSchools = (schoolsData: SchoolData[]) => {
    const schoolsWithCoords = schoolsData.filter(s => s.coordinates);
    
    if (schoolsWithCoords.length === 0) {
      return defaultRegion;
    }

    if (schoolsWithCoords.length === 1) {
      const coord = schoolsWithCoords[0].coordinates!;
      return {
        latitude: coord.latitude,
        longitude: coord.longitude,
        latitudeDelta: 0.1,
        longitudeDelta: 0.1,
      };
    }

    // Calculate bounds for multiple schools
    const latitudes = schoolsWithCoords.map(s => s.coordinates!.latitude);
    const longitudes = schoolsWithCoords.map(s => s.coordinates!.longitude);
    
    const minLat = Math.min(...latitudes);
    const maxLat = Math.max(...latitudes);
    const minLng = Math.min(...longitudes);
    const maxLng = Math.max(...longitudes);

    const centerLat = (minLat + maxLat) / 2;
    const centerLng = (minLng + maxLng) / 2;
    
    // Add padding (20% on each side)
    const latDelta = Math.max((maxLat - minLat) * 1.4, 0.05);
    const lngDelta = Math.max((maxLng - minLng) * 1.4, 0.05);

    return {
      latitude: centerLat,
      longitude: centerLng,
      latitudeDelta: latDelta,
      longitudeDelta: lngDelta,
    };
  };

  // Force reload data when screen is focused
  useFocusEffect(
    React.useCallback(() => {
      console.log('MapScreen focused - reloading data');
      loadMapData();
    }, [])
  );

  useEffect(() => {
    loadMapData();
  }, []);

  const loadMapData = async () => {
    try {
      setLoading(true);
      console.log('Loading map data...');
      
      // Try to load from API first
      try {
        const data = await authAPI.getMapSchools();
        console.log('API data loaded:', (data || []).length, 'schools');
        console.log('Schools data:', JSON.stringify(data, null, 2));
        
        const validData = (data || []).filter((school: SchoolData) => {
          if (!school.coordinates) {
            console.log(`School ${school.school} has no coordinates`);
            return false;
          }
          const { latitude, longitude } = school.coordinates;
          if (isNaN(latitude) || isNaN(longitude)) {
            console.log(`School ${school.school} has invalid coordinates:`, school.coordinates);
            return false;
          }
          return true;
        });
        
        console.log('Valid schools with coordinates:', validData.length);
        setSchools(validData);
        
        // Calculate and set region based on schools
        const newRegion = calculateRegionFromSchools(validData);
        console.log('Setting map region to:', newRegion);
        setMapRegion(newRegion);
        return;
      } catch (apiError) {
        const errorMessage = apiError instanceof Error ? apiError.message : String(apiError);
        console.log('API error while loading map data:', errorMessage);
      }

      // If API call fails entirely (network/server), show an informative empty state instead of sample data
      const sampleSchools: SchoolData[] = [
        {
          school: 'Manila Science High School',
          coordinates: { latitude: 14.5995, longitude: 120.9842 }, // Manila
          compliance: 'GREEN',
          lastScanDate: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(), // 2 hours ago
        },
        {
          school: 'Cebu City National Science High School',
          coordinates: { latitude: 10.3157, longitude: 123.8854 }, // Cebu
          compliance: 'YELLOW',
          lastScanDate: new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString(), // 6 hours ago
        },
        {
          school: 'Davao City National High School',
          coordinates: { latitude: 7.1907, longitude: 125.4553 }, // Davao
          compliance: 'RED',
          lastScanDate: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(), // 1 day ago
        },
        {
          school: 'Baguio City National High School',
          coordinates: { latitude: 16.4023, longitude: 120.5960 }, // Baguio
          compliance: 'GREEN',
          lastScanDate: new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString(), // 12 hours ago
        },
        {
          school: 'Iloilo National High School',
          coordinates: { latitude: 10.7202, longitude: 122.5621 }, // Iloilo
          compliance: 'NoData',
          lastScanDate: null,
        },
      ];

      // Note: We will no longer auto-fallback to sample data by default to avoid masking misconfiguration.
      // Uncomment below to enable sample fallback.
      // setSchools(sampleSchools);
      setSchools([]);
      setMapRegion(defaultRegion);
    } catch (error: any) {
      console.error('Error loading map data:', error);
      Alert.alert(
        'Error',
        'Failed to load school data. Please try again.',
        [{ text: 'OK' }]
      );
    } finally {
      setLoading(false);
    }
  };

  const getPinColor = (compliance: string) => {
    switch (compliance) {
      case 'GREEN':
        return '#4CAF50'; // Green
      case 'YELLOW':
        return '#FF9800'; // Orange
      case 'RED':
        return '#F44336'; // Red
      default:
        return '#9E9E9E'; // Gray for NoData
    }
  };

  const getComplianceEmoji = (compliance: string) => {
    switch (compliance) {
      case 'GREEN':
        return '✅';
      case 'YELLOW':
        return '⚠️';
      case 'RED':
        return '❌';
      default:
        return '❓';
    }
  };

  const formatDate = (dateString: string | null) => {
    if (!dateString) return t('noScansYet');
    const date = new Date(dateString);
    return date.toLocaleDateString() + ' ' + date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const getComplianceText = (compliance: string) => {
    switch (compliance) {
      case 'GREEN':
        return 'Healthy';
      case 'YELLOW':
        return 'Moderate';
      case 'RED':
        return 'Unhealthy';
      default:
        return 'No Data';
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
        <Text style={styles.loadingText}>Loading school data...</Text>
      </View>
    );
  }

  // Filter out schools without coordinates
  const schoolsWithCoordinates = schools.filter(school => school.coordinates);

  if (schoolsWithCoordinates.length === 0) {
    return (
      <View style={styles.noDataContainer}>
        <Text style={styles.noDataTitle}>No Schools Found</Text>
        <Text style={styles.noDataText}>
          No schools with location data are available.
        </Text>
        <TouchableOpacity style={styles.refreshButton} onPress={loadMapData}>
          <Text style={styles.refreshButtonText}>Refresh</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <MapView
        key={`map-${schoolsWithCoordinates.length}`}
        style={styles.map}
        initialRegion={mapRegion}
        showsUserLocation={true}
        showsMyLocationButton={true}
      >
        {schoolsWithCoordinates.map((school, index) => (
          <Marker
            key={`${school.school}-${school.lastScanDate ?? index}`}
            coordinate={school.coordinates!}
            title={school.school}
            description={`Compliance: ${getComplianceText(school.compliance)}`}
            onPress={() => setSelectedSchool(school)}
          >
            <View style={[styles.customMarker, { backgroundColor: getPinColor(school.compliance) }]}>
              <Text style={styles.markerText}>{getComplianceEmoji(school.compliance)}</Text>
            </View>
            <Callout
              tooltip
              onPress={() => setSelectedSchool(school)}
            >
              <View style={styles.calloutContainer}>
                <Text style={styles.calloutTitle}>{school.school}</Text>
                <View style={styles.complianceRow}>
                  <Text style={styles.complianceEmoji}>
                    {getComplianceEmoji(school.compliance)}
                  </Text>
                  <Text style={[
                    styles.complianceText,
                    { color: getPinColor(school.compliance) }
                  ]}>
                    {getComplianceText(school.compliance)}
                  </Text>
                </View>
                <Text style={styles.lastScanText}>
                  Last scan: {formatDate(school.lastScanDate)}
                </Text>
              </View>
            </Callout>
          </Marker>
        ))}
      </MapView>

      {/* Legend */}
      <View style={styles.legendContainer}>
        <Text style={styles.legendTitle}>Compliance Status</Text>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: '#4CAF50' }]} />
          <Text style={styles.legendText}>✅ Healthy (GREEN)</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: '#FF9800' }]} />
          <Text style={styles.legendText}>⚠️ Moderate (YELLOW)</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: '#F44336' }]} />
          <Text style={styles.legendText}>❌ Unhealthy (RED)</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: '#9E9E9E' }]} />
          <Text style={styles.legendText}>❓ No Data</Text>
        </View>
      </View>

      {/* Refresh Button */}
      <TouchableOpacity style={styles.floatingRefreshButton} onPress={loadMapData}>
        <Text style={styles.floatingRefreshButtonText}>🔄</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  map: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#666',
  },
  noDataContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
    padding: 20,
  },
  noDataTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 16,
    color: '#333',
  },
  noDataText: {
    fontSize: 16,
    textAlign: 'center',
    color: '#666',
    marginBottom: 24,
  },
  refreshButton: {
    backgroundColor: '#007AFF',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  refreshButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  calloutContainer: {
    backgroundColor: 'white',
    borderRadius: 8,
    padding: 12,
    minWidth: 200,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
  },
  calloutTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 8,
    color: '#333',
  },
  complianceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  complianceEmoji: {
    fontSize: 18,
    marginRight: 8,
  },
  complianceText: {
    fontSize: 14,
    fontWeight: '600',
  },
  lastScanText: {
    fontSize: 12,
    color: '#666',
  },
  legendContainer: {
    position: 'absolute',
    top: 20,
    right: 20,
    backgroundColor: 'white',
    borderRadius: 8,
    padding: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
    minWidth: 150,
  },
  legendTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    marginBottom: 8,
    color: '#333',
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  legendDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginRight: 8,
  },
  legendText: {
    fontSize: 12,
    color: '#333',
  },
  floatingRefreshButton: {
    position: 'absolute',
    bottom: 20,
    right: 20,
    backgroundColor: '#007AFF',
    width: 50,
    height: 50,
    borderRadius: 25,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
  },
  floatingRefreshButtonText: {
    fontSize: 20,
    color: 'white',
  },
  customMarker: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: 'white',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
  },
  markerText: {
    fontSize: 16,
    color: 'white',
    fontWeight: 'bold',
  },
});

export default MapScreen; 