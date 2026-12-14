// Web map: Leaflet + OpenStreetMap tiles (no API key needed).
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { MapContainer, TileLayer, CircleMarker, Popup } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { useLanguage } from '../contexts/LanguageContext';
import { getComplianceLabelKey } from '../styles/theme';
import {
  DEFAULT_CENTER,
  formatScanDate,
  useMapSchools,
} from './map/useMapSchools';
import { MapLegend, MapStatus, RefreshFab, markerColor } from './map/MapParts';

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
      <MapContainer
        center={[DEFAULT_CENTER.latitude, DEFAULT_CENTER.longitude]}
        zoom={13}
        style={{ height: '100%', width: '100%' }}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {schools.map(school => (
          <CircleMarker
            key={school.school}
            center={[
              school.coordinates!.latitude,
              school.coordinates!.longitude,
            ]}
            radius={12}
            pathOptions={{
              color: '#ffffff',
              weight: 3,
              fillColor: markerColor(school.compliance),
              fillOpacity: 1,
            }}
          >
            <Popup>
              <strong>{school.school}</strong>
              <br />
              <span
                style={{
                  color: markerColor(school.compliance),
                  fontWeight: 600,
                }}
              >
                {t(getComplianceLabelKey(school.compliance))}
              </span>
              <br />
              <span style={{ color: '#64748b' }}>
                {t('lastScan')}:{' '}
                {formatScanDate(school.lastScanDate, t('noScansYet'))}
              </span>
            </Popup>
          </CircleMarker>
        ))}
      </MapContainer>
      <MapLegend />
      <RefreshFab onPress={reload} />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, position: 'relative' },
});

export default MapScreen;
