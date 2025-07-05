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
import MapView, { Marker, Callout } from 'react-native-maps';
import { authAPI } from '../services/api';
import { useAuth } from '../contexts/AuthContext';

interface SchoolData {
  school: string;
  coordinates: { latitude: number; longitude: number } | null;
  compliance: 'GREEN' | 'YELLOW' | 'RED' | 'NoData';
  lastScanDate: string | null;
}

const MapScreen: React.FC = () => {
  const [schools, setSchools] = useState<SchoolData[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSchool, setSelectedSchool] = useState<SchoolData | null>(null);
  const { user } = useAuth();

  // Default region (centered on Philippines)
  const defaultRegion = {
    latitude: 14.5995,
    longitude: 120.9842,
    latitudeDelta: 0.5,
    longitudeDelta: 0.5,
  };

  useEffect(() => {
    loadMapData();
  }, []);

  const loadMapData = async () => {
    try {
      setLoading(true);
      
      // Try to load from API first
      try {
        const data = await authAPI.getMapSchools();
        setSchools(data);
        return;
      } catch (apiError) {
        console.log('API not available, using sample data');
      }

      // Fallback to sample data if API fails
      const sampleSchools: SchoolData[] = [
        {
          school: 'Lincoln High School',
          coordinates: { latitude: 40.7128, longitude: -74.0060 }, // New York City
          compliance: 'GREEN',
          lastScanDate: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(), // 2 hours ago
        },
        {
          school: 'Washington Elementary',
          coordinates: { latitude: 34.0522, longitude: -118.2437 }, // Los Angeles
          compliance: 'YELLOW',
          lastScanDate: new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString(), // 6 hours ago
        },
        {
          school: 'Franklin Middle School',
          coordinates: { latitude: 41.8781, longitude: -87.6298 }, // Chicago
          compliance: 'RED',
          lastScanDate: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(), // 1 day ago
        },
        {
          school: 'Jefferson Academy',
          coordinates: { latitude: 29.7604, longitude: -95.3698 }, // Houston
          compliance: 'GREEN',
          lastScanDate: new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString(), // 12 hours ago
        },
        {
          school: 'Roosevelt Elementary',
          coordinates: { latitude: 33.7490, longitude: -84.3880 }, // Atlanta
          compliance: 'NoData',
          lastScanDate: null,
        },
      ];

      setSchools(sampleSchools);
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
    if (!dateString) return 'No scans yet';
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
        style={styles.map}
        initialRegion={defaultRegion}
        showsUserLocation={true}
        showsMyLocationButton={true}
      >
        {schoolsWithCoordinates.map((school, index) => (
          <Marker
            key={index}
            coordinate={school.coordinates!}
            title={school.school}
            description={`Compliance: ${getComplianceText(school.compliance)}`}
            pinColor={getPinColor(school.compliance)}
            onPress={() => setSelectedSchool(school)}
          >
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
});

export default MapScreen; 