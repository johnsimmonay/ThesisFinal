import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { pingServer } from '../services/api';
import { useLanguage } from '../contexts/LanguageContext';
import { theme } from '../styles/theme';

const SHOW_AFTER_MS = 2000;

/**
 * The demo API runs on a free tier that sleeps when idle. If the first request is slow,
 * explain why instead of leaving people staring at a spinner (H1: visibility of status).
 */
export default function ServerWakeBanner() {
  const { t } = useLanguage();
  const [status, setStatus] = useState<'hidden' | 'waking' | 'error'>('hidden');
  const mounted = useRef(true);

  const check = useCallback(async () => {
    const timer = setTimeout(
      () => mounted.current && setStatus('waking'),
      SHOW_AFTER_MS,
    );
    try {
      await pingServer();
      if (mounted.current) setStatus('hidden');
    } catch {
      if (mounted.current) setStatus('error');
    } finally {
      clearTimeout(timer);
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    check();
    return () => {
      mounted.current = false;
    };
  }, [check]);

  if (status === 'hidden') return null;

  const isError = status === 'error';
  return (
    <View
      style={[styles.banner, isError && styles.bannerError]}
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
    >
      {isError ? (
        <Ionicons
          name="cloud-offline-outline"
          size={18}
          color={theme.colors.white}
        />
      ) : (
        <ActivityIndicator size="small" color={theme.colors.white} />
      )}
      <Text style={styles.text}>
        {isError ? t('serverUnreachable') : t('serverWaking')}
      </Text>
      {isError ? (
        <Pressable
          onPress={() => {
            setStatus('waking');
            check();
          }}
          style={({ pressed }) => [styles.retry, pressed && { opacity: 0.8 }]}
          accessibilityRole="button"
        >
          <Text style={styles.retryText}>{t('tryAgain')}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: theme.colors.primaryDark,
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  bannerError: { backgroundColor: theme.colors.errorDark },
  text: { flex: 1, color: theme.colors.white, fontSize: 14, lineHeight: 20 },
  retry: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
  retryText: { color: theme.colors.white, fontWeight: '600' },
});
