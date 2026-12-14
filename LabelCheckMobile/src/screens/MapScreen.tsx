import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import MapView, { Callout, Marker } from 'react-native-maps';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useLanguage } from '../contexts/LanguageContext';
import {
  getComplianceIcon,
  getComplianceLabelKey,
  theme,
} from '../styles/theme';
import {
  DEFAULT_CENTER,
  formatScanDate,
  useMapSchools,
} from './map/useMapSchools';
import {
  MapLegend,
  MapStatus,
  RefreshFab,
  mapStyles,
  markerColor,
} from './map/MapParts';

const MapScreen: React.FC = () => {
  const { t } = useLanguage();
  const { schools, state, reload } = useMapSchools();

  if (state !== 'ready' || schools.length === 0) {
    return (
      <MapStatus
        state={state}
        isEmpty={schools.length === 0}
        onRetry={reload}
      />
    );
  }

  return (
    <View style={styles.container}>
      <MapView
        style={styles.map}
        initialRegion={{
          ...DEFAULT_CENTER,
          latitudeDelta: 0.13,
          longitudeDelta: 0.13,
        }}
        showsUserLocation
        showsMyLocationButton
      >
        {schools.map(school => (
          <Marker
            key={school.school}
            coordinate={school.coordinates!}
            accessibilityLabel={`${school.school}: ${t(
              getComplianceLabelKey(school.compliance),
            )}`}
          >
            <View
              style={[
                styles.marker,
                { backgroundColor: markerColor(school.compliance) },
              ]}
            >
              <Ionicons
                name={getComplianceIcon(school.compliance)}
                size={18}
                color={theme.colors.white}
              />
            </View>
            <Callout tooltip>
              <View style={styles.callout}>
                <Text style={mapStyles.calloutTitle}>{school.school}</Text>
                <View style={mapStyles.calloutRow}>
                  <Ionicons
                    name={getComplianceIcon(school.compliance)}
                    size={16}
                    color={markerColor(school.compliance)}
                  />
                  <Text
                    style={[
                      mapStyles.calloutStatus,
                      { color: markerColor(school.compliance) },
                    ]}
                  >
                    {t(getComplianceLabelKey(school.compliance))}
                  </Text>
                </View>
                <Text style={mapStyles.calloutMeta}>
                  {t('lastScan')}:{' '}
                  {formatScanDate(school.lastScanDate, t('noScansYet'))}
                </Text>
              </View>
            </Callout>
          </Marker>
        ))}
      </MapView>
      <MapLegend />
      <RefreshFab onPress={reload} />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  map: { flex: 1 },
  marker: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: theme.colors.white,
    ...theme.shadows.base,
  },
  callout: {
    backgroundColor: theme.colors.white,
    borderRadius: 12,
    padding: 12,
    minWidth: 220,
    ...theme.shadows.lg,
  },
});

export default MapScreen;
