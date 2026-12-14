import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { useLanguage } from '../../contexts/LanguageContext';
import {
  complianceColors,
  getComplianceIcon,
  getComplianceLabelKey,
  theme,
} from '../../styles/theme';
import { MapLoadState } from './useMapSchools';

const LEGEND: string[] = ['GREEN', 'YELLOW', 'RED', 'UNKNOWN'];

export const markerColor = (compliance: string) =>
  complianceColors[compliance as keyof typeof complianceColors] ??
  complianceColors.UNKNOWN;

export function MapLegend() {
  const { t } = useLanguage();
  return (
    <View style={styles.legend} accessibilityRole="summary">
      <Text style={styles.legendTitle}>{t('worstResultPerSchool')}</Text>
      {LEGEND.map(key => (
        <View key={key} style={styles.legendItem}>
          <Ionicons
            name={getComplianceIcon(key)}
            size={14}
            color={markerColor(key)}
          />
          <Text style={styles.legendText}>{t(getComplianceLabelKey(key))}</Text>
        </View>
      ))}
    </View>
  );
}

/** Loading, error and empty states shared by the native and web maps. */
export function MapStatus({
  state,
  isEmpty,
  onRetry,
}: {
  state: MapLoadState;
  isEmpty: boolean;
  onRetry: () => void;
}) {
  const { t } = useLanguage();
  if (state === 'loading') {
    return (
      <View style={styles.center} accessibilityLiveRegion="polite">
        <ActivityIndicator size="large" color={theme.colors.primary} />
        <Text style={styles.statusText}>{t('loadingSchools')}</Text>
      </View>
    );
  }
  const isError = state === 'error';
  if (!isError && !isEmpty) return null;
  return (
    <View style={styles.center}>
      <Ionicons
        name={isError ? 'cloud-offline-outline' : 'map-outline'}
        size={48}
        color={theme.colors.gray400}
      />
      <Text style={styles.statusTitle}>
        {isError ? t('mapErrorTitle') : t('mapEmptyTitle')}
      </Text>
      <Text style={styles.statusText}>
        {isError ? t('mapErrorMsg') : t('mapEmptyMsg')}
      </Text>
      <Pressable
        style={({ pressed }) => [styles.retryButton, pressed && styles.pressed]}
        onPress={onRetry}
        accessibilityRole="button"
      >
        <Ionicons name="refresh" size={18} color={theme.colors.white} />
        <Text style={styles.retryText}>
          {isError ? t('tryAgain') : t('refresh')}
        </Text>
      </Pressable>
    </View>
  );
}

export function RefreshFab({ onPress }: { onPress: () => void }) {
  const { t } = useLanguage();
  return (
    <Pressable
      style={({ pressed }) => [styles.fab, pressed && styles.pressed]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={t('refresh')}
    >
      <Ionicons name="refresh" size={22} color={theme.colors.primary} />
    </Pressable>
  );
}

export const mapStyles = StyleSheet.create({
  calloutTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: theme.colors.textPrimary,
    marginBottom: 6,
  },
  calloutRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  calloutStatus: { fontSize: 14, fontWeight: '600' },
  calloutMeta: { fontSize: 12, color: theme.colors.textSecondary },
});

const styles = StyleSheet.create({
  pressed: { opacity: 0.8 },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 12,
    backgroundColor: theme.colors.background,
  },
  statusTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: theme.colors.textPrimary,
    textAlign: 'center',
  },
  statusText: {
    fontSize: 15,
    color: theme.colors.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
  },
  retryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: theme.colors.primary,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 12,
    minHeight: 48,
    marginTop: 8,
  },
  retryText: { color: theme.colors.white, fontSize: 16, fontWeight: '600' },
  legend: {
    position: 'absolute',
    top: 16,
    left: 16,
    backgroundColor: 'rgba(255,255,255,0.96)',
    borderRadius: 12,
    padding: 12,
    gap: 4,
    ...theme.shadows.base,
    zIndex: 1000,
  },
  legendTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: theme.colors.textPrimary,
    marginBottom: 4,
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendText: { fontSize: 12, color: theme.colors.textPrimary },
  fab: {
    position: 'absolute',
    bottom: 24,
    right: 16,
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: theme.colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    ...theme.shadows.lg,
    zIndex: 1000,
  },
});
