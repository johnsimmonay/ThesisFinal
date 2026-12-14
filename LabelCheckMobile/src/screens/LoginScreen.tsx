import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Image,
  Pressable,
} from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { Alert } from '../utils/alert';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';

// The hosted web demo shows one-tap sign-in for each role. These are public demo
// accounts (set at build time), not real credentials.
// Read as literal process.env.X expressions so webpack's DefinePlugin can replace them.
const readEnv = (read: () => string | undefined) => {
  try {
    return read() || '';
  } catch {
    return '';
  }
};
const DEMO_MODE = readEnv(() => process.env.DEMO_MODE) === 'true';
const DEMO_PASSWORD = readEnv(() => process.env.DEMO_PASSWORD);
const DEMO_ACCOUNTS = [
  { username: 'demo_admin', labelKey: 'demoSchoolAdmin', icon: 'school-outline' },
  { username: 'demo_superadmin', labelKey: 'demoSuperadmin', icon: 'shield-checkmark-outline' },
];


const LoginScreen: React.FC = () => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [isAnonymousLoggingIn, setIsAnonymousLoggingIn] = useState(false);
  
  const { login, anonymousLogin } = useAuth();
  const { t } = useLanguage();
  const busy = isLoggingIn || isAnonymousLoggingIn;

  const handleLogin = async () => {
    if (!username.trim() || !password) {
      Alert.alert(t('signInFailed'), t('enterUsernamePassword'));
      return;
    }
    await signIn(username.trim(), password);
  };

  // Passwords are sent exactly as typed (spaces can be part of a password).
  const signIn = async (name: string, pass: string) => {
    try {
      setIsLoggingIn(true);
      await login(name, pass);
    } catch (error: any) {
      const message = !error.response ? t('connectionErrorMsg') : t('invalidCredentials');
      Alert.alert(t('signInFailed'), message);
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleAnonymousLogin = async () => {
    try {
      setIsAnonymousLoggingIn(true);
      await anonymousLogin();
    } catch (error: any) {
      Alert.alert(t('signInFailed'), !error.response ? t('connectionErrorMsg') : t('guestSignInFailed'));
    } finally {
      setIsAnonymousLoggingIn(false);
    }
  };

  const handleForgotPassword = () => {
    Alert.alert(t('forgotPassword'), t('forgotPasswordMsg'));
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <View style={styles.content}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.logoContainer}>
            <Image source={require('../../assets/mobile_app.png')} style={{ width: 60, height: 60, resizeMode: 'contain' }} />
          </View>
          <Text style={styles.title}>LabelCheck</Text>
          <Text style={styles.subtitle}>{t('appTagline')}</Text>
        </View>

        {/* Login Form */}
        <View style={styles.form}>
          <Text style={styles.formTitle} accessibilityRole="header">{t('signIn')}</Text>
          <View style={styles.inputContainer}>
            <Text style={styles.label}>{t('username')}</Text>
            <TextInput
              style={styles.input}
              value={username}
              onChangeText={setUsername}
              placeholder={t('enterUsername')}
              placeholderTextColor="#9ca3af"
              autoCapitalize="none"
              autoCorrect={false}
              editable={!isLoggingIn && !isAnonymousLoggingIn}

            />
          </View>
          <View style={styles.inputContainer}>
            <Text style={styles.label}>{t('password')}</Text>
            <TextInput
              style={styles.input}
              value={password}
              onChangeText={setPassword}
              placeholder={t('enterPassword')}
              placeholderTextColor="#9ca3af"
              secureTextEntry
              editable={!isLoggingIn && !isAnonymousLoggingIn}

            />
          </View>
          <TouchableOpacity
            style={styles.forgotPassword}
            onPress={handleForgotPassword}
            disabled={isLoggingIn || isAnonymousLoggingIn}
          >
            <Text style={styles.forgotPasswordText}>{t('forgotPassword')}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.loginButton, isLoggingIn && styles.disabledButton]}
            onPress={handleLogin}
            disabled={isLoggingIn || isAnonymousLoggingIn}
            activeOpacity={0.8}
          >
            {isLoggingIn ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.loginButtonText}>{t('signIn')}</Text>
            )}
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.anonymousButton, isAnonymousLoggingIn && styles.disabledButton]}
            onPress={handleAnonymousLogin}
            disabled={isLoggingIn || isAnonymousLoggingIn}
            activeOpacity={0.8}
          >
            {isAnonymousLoggingIn ? (
              <ActivityIndicator color="#6366f1" />
            ) : (
              <Text style={styles.anonymousButtonText}>{t('continueAsGuest')}</Text>
            )}
          </TouchableOpacity>
        </View>
        <View style={styles.footer}>
          <Text style={styles.footerText}>{t('guestCanDo')}</Text>
        </View>

        {DEMO_MODE && DEMO_PASSWORD ? (
          <View style={styles.demoBox}>
            <Text style={styles.demoTitle}>{t('demoTitle')}</Text>
            <View style={styles.demoRow}>
              {DEMO_ACCOUNTS.map((account) => (
                <Pressable
                  key={account.username}
                  style={({ pressed }) => [styles.demoButton, busy && styles.disabledButton, pressed && { opacity: 0.8 }]}
                  onPress={() => signIn(account.username, DEMO_PASSWORD)}
                  disabled={busy}
                  accessibilityRole="button"
                >
                  <Ionicons name={account.icon} size={18} color="#4f46e5" />
                  <Text style={styles.demoButtonText}>{t(account.labelKey)}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        ) : null}
      </View>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  content: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 24,
    paddingBottom: 16,
    justifyContent: 'center',
  },
  header: {
    alignItems: 'center',
    marginBottom: 16,
  },
  logoContainer: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#6366f1',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
    shadowColor: '#6366f1',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
  },
  title: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#22223b',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    color: '#6366f1',
    marginBottom: 12,
  },
  form: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  formTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#22223b',
    marginBottom: 16,
    textAlign: 'center',
  },
  inputContainer: {
    marginBottom: 12,
  },
  label: {
    fontSize: 12,
    color: '#6366f1',
    marginBottom: 2,
  },
  input: {
    height: 44,
    borderColor: '#e5e7eb',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 14,
    fontSize: 16,
    backgroundColor: '#f3f4f6',
    color: '#22223b',
  },
  forgotPassword: {
    alignSelf: 'flex-end',
    marginBottom: 12,
  },
  forgotPasswordText: {
    fontSize: 12,
    color: '#6366f1',
  },
  loginButton: {
    backgroundColor: '#6366f1',
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
    marginBottom: 12,
  },
  loginButtonText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
  },
  anonymousButton: {
    backgroundColor: '#e0e7ff',
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
  },
  anonymousButtonText: {
    color: '#6366f1',
    fontSize: 15,
    fontWeight: '600',
  },
  disabledButton: {
    opacity: 0.6,
  },
  demoBox: {
    marginTop: 16,
    padding: 16,
    borderRadius: 12,
    backgroundColor: '#eef2ff',
    borderWidth: 1,
    borderColor: '#c7d2fe',
  },
  demoTitle: { fontSize: 14, color: '#312e81', textAlign: 'center', marginBottom: 12, lineHeight: 20 },
  demoRow: { flexDirection: 'row', gap: 12 },
  demoButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 44,
    borderRadius: 10,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#c7d2fe',
  },
  demoButtonText: { color: '#4f46e5', fontWeight: '600', fontSize: 14 },
  footer: {
    alignItems: 'center',
    marginTop: 20,
  },
  footerText: {
    fontSize: 12,
    color: '#9ca3af',
  },
});

export default LoginScreen; 