import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
  Image,
  Modal,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { theme } from '../styles/theme';

const MoreScreen: React.FC = () => {
  const { user, logout } = useAuth();
  const { lang, setLang, t } = useLanguage();
  const navigation = useNavigation();
  const [showSettings, setShowSettings] = React.useState(false);

  const handleLogout = () => {
    Alert.alert(
      'Logout',
      'Are you sure you want to logout?',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Logout', style: 'destructive', onPress: logout },
      ]
    );
  };

  const navigateToSettings = () => {
    setShowSettings(true);
  };

  const showHowItWorks = () => {
    Alert.alert(
      t('howItWorks'),
      t('howItWorksSteps'),
      [{ text: t('gotIt'), style: 'default' }]
    );
  };

  const getRoleDisplayName = (role: string) => {
    switch (role) {
      case 'superadmin':
        return 'Super Administrator';
      case 'admin':
        return 'School Administrator';
      case 'anonymous':
        return 'Guest User';
      default:
        return role;
    }
  };

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>{t('more')}</Text>
        <Text style={styles.subtitle}>Settings & Information</Text>
      </View>

      {/* User Profile Card */}
      <View style={styles.profileCard}>
        <View style={styles.avatarContainer}>
          <Text style={styles.avatarText}>
            {user?.username?.charAt(0).toUpperCase() || 'U'}
          </Text>
        </View>
        <View style={styles.userInfo}>
          <Text style={styles.userName}>{user?.username}</Text>
          <Text style={styles.userRole}>{getRoleDisplayName(user?.role || '')}</Text>
          {user?.school && (
            <Text style={styles.userSchool}>{user.school}</Text>
          )}
        </View>
      </View>

      {/* Quick Actions */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Quick Actions</Text>
        
        <TouchableOpacity style={styles.actionCard} onPress={showHowItWorks}>
          <View style={styles.actionIcon}>
            <Text style={styles.actionIconText}>❓</Text>
          </View>
          <View style={styles.actionContent}>
          <Text style={styles.actionTitle}>{t('howItWorks')}</Text>
          <Text style={styles.actionDescription}>{t('learnHowToUse')}</Text>
          </View>
          <Text style={styles.actionArrow}>›</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.actionCard} onPress={navigateToSettings}>
          <View style={styles.actionIcon}>
            <Text style={styles.actionIconText}>⚙️</Text>
          </View>
          <View style={styles.actionContent}>
          <Text style={styles.actionTitle}>Settings</Text>
          <Text style={styles.actionDescription}>{t('appPreferences')}</Text>
          </View>
          <Text style={styles.actionArrow}>›</Text>
        </TouchableOpacity>
      </View>

      {/* Settings Modal */}
      <Modal
        visible={showSettings}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowSettings(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Settings</Text>
              <TouchableOpacity style={styles.modalClose} onPress={() => setShowSettings(false)}>
                <Text style={styles.modalCloseText}>✕</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.modalSection}>
              <Text style={styles.sectionTitle}>{t('language')}</Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <TouchableOpacity
                  style={[styles.langPill, lang === 'en' && styles.langPillActive]}
                  onPress={() => setLang('en')}
                >
                  <Text style={[styles.langPillText, lang === 'en' && styles.langPillTextActive]}>
                    {t('english')}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.langPill, lang === 'tl' && styles.langPillActive]}
                  onPress={() => setLang('tl')}
                >
                  <Text style={[styles.langPillText, lang === 'tl' && styles.langPillTextActive]}>
                    {t('tagalog')}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>
      </Modal>

      {/* Account Actions */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Account</Text>
        
        <TouchableOpacity style={[styles.actionCard, styles.logoutCard]} onPress={handleLogout}>
          <View style={styles.actionIcon}>
            <Text style={styles.actionIconText}>🚪</Text>
          </View>
          <View style={styles.actionContent}>
            <Text style={styles.actionTitle}>Logout</Text>
            <Text style={styles.actionDescription}>{t('signOutDescription')}</Text>
          </View>
          <Text style={styles.actionArrow}>›</Text>
        </TouchableOpacity>
      </View>

      {/* App Information */}
      <View style={styles.infoCard}>
        <View style={styles.appIcon}>
          <Image source={require('../../assets/mobile_app.png')} style={{ width: 50, height: 50, resizeMode: 'contain' }} />
        </View>
        <Text style={styles.appTitle}>LabelCheck</Text>
        <Text style={styles.appDescription}>
          {t('appTagline')}
        </Text>
        <View style={styles.appMeta}>
          <Text style={styles.appVersion}>Version 1.0.0</Text>
          <Text style={styles.appBuild}>Build 2024.1</Text>
        </View>
      </View>

      {/* Footer */}
      <View style={styles.footer}>
        <Text style={styles.footerText}>
          {t('madeWithLove')}
        </Text>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  header: {
    paddingHorizontal: theme.spacing[6],
    paddingTop: theme.spacing[2],
    paddingBottom: theme.spacing[6],
    backgroundColor: theme.colors.white,
  },
  title: {
    fontSize: theme.typography['2xl'],
    fontWeight: theme.typography.bold,
    color: theme.colors.textPrimary,
    marginBottom: theme.spacing[2],
  },
  subtitle: {
    fontSize: theme.typography.base,
    color: theme.colors.textSecondary,
  },
  profileCard: {
    backgroundColor: theme.colors.white,
    marginHorizontal: theme.spacing[6],
    marginTop: theme.spacing[6],
    marginBottom: theme.spacing[6],
    padding: theme.spacing[5],
    borderRadius: theme.borderRadius.lg,
    flexDirection: 'row',
    alignItems: 'center',
    ...theme.shadows.base,
  },
  avatarContainer: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: theme.colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: theme.spacing[4],
  },
  avatarText: {
    fontSize: 24,
    fontWeight: theme.typography.bold,
    color: theme.colors.white,
  },
  userInfo: {
    flex: 1,
  },
  userName: {
    fontSize: theme.typography.lg,
    fontWeight: theme.typography.semibold,
    color: theme.colors.textPrimary,
    marginBottom: theme.spacing[1],
  },
  userRole: {
    fontSize: theme.typography.sm,
    color: theme.colors.primary,
    fontWeight: theme.typography.medium,
    marginBottom: theme.spacing[1],
  },
  userSchool: {
    fontSize: theme.typography.sm,
    color: theme.colors.textSecondary,
  },
  section: {
    marginHorizontal: theme.spacing[6],
    marginBottom: theme.spacing[6],
  },
  sectionTitle: {
    fontSize: theme.typography.lg,
    fontWeight: theme.typography.semibold,
    color: theme.colors.textPrimary,
    marginBottom: theme.spacing[4],
  },
  actionCard: {
    backgroundColor: theme.colors.white,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing[4],
    marginBottom: theme.spacing[3],
    flexDirection: 'row',
    alignItems: 'center',
    ...theme.shadows.sm,
  },
  logoutCard: {
    borderLeftWidth: 4,
    borderLeftColor: theme.colors.error,
  },
  actionIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: theme.colors.gray100,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: theme.spacing[4],
  },
  actionIconText: {
    fontSize: 20,
  },
  actionContent: {
    flex: 1,
  },
  actionTitle: {
    fontSize: theme.typography.base,
    fontWeight: theme.typography.semibold,
    color: theme.colors.textPrimary,
    marginBottom: theme.spacing[1],
  },
  actionDescription: {
    fontSize: theme.typography.sm,
    color: theme.colors.textSecondary,
  },
  actionArrow: {
    fontSize: theme.typography.xl,
    color: theme.colors.textSecondary,
    fontWeight: theme.typography.bold,
  },
  infoCard: {
    backgroundColor: theme.colors.white,
    marginHorizontal: theme.spacing[6],
    marginBottom: theme.spacing[6],
    padding: theme.spacing[6],
    borderRadius: theme.borderRadius.lg,
    alignItems: 'center',
    ...theme.shadows.base,
  },
  appIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: theme.colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: theme.spacing[4],
  },
  appIconText: {
    fontSize: 40,
  },
  appTitle: {
    fontSize: theme.typography.xl,
    fontWeight: theme.typography.bold,
    color: theme.colors.textPrimary,
    marginBottom: theme.spacing[2],
  },
  appDescription: {
    fontSize: theme.typography.base,
    color: theme.colors.textSecondary,
    textAlign: 'center',
    lineHeight: theme.typography.base * 1.5,
    marginBottom: theme.spacing[4],
  },
  appMeta: {
    flexDirection: 'row',
    gap: theme.spacing[4],
  },
  appVersion: {
    fontSize: theme.typography.sm,
    color: theme.colors.textSecondary,
    fontWeight: theme.typography.medium,
  },
  appBuild: {
    fontSize: theme.typography.sm,
    color: theme.colors.textSecondary,
    fontWeight: theme.typography.medium,
  },
  footer: {
    paddingHorizontal: theme.spacing[6],
    paddingVertical: theme.spacing[8],
    alignItems: 'center',
  },
  footerText: {
    fontSize: theme.typography.sm,
    color: theme.colors.textTertiary,
    textAlign: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: theme.colors.white,
    borderRadius: theme.borderRadius.lg,
    width: '90%',
    ...theme.shadows.base,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: theme.spacing[5],
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.borderLight,
  },
  modalTitle: {
    fontSize: theme.typography.lg,
    fontWeight: theme.typography.bold,
    color: theme.colors.textPrimary,
  },
  modalClose: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: theme.colors.gray100,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalCloseText: {
    fontSize: theme.typography.lg,
    color: theme.colors.textSecondary,
    fontWeight: theme.typography.bold,
  },
  modalSection: {
    padding: theme.spacing[5],
  },
  langPill: {
    paddingHorizontal: theme.spacing[4],
    paddingVertical: theme.spacing[2],
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.colors.gray100,
  },
  langPillActive: {
    backgroundColor: theme.colors.primary,
  },
  langPillText: {
    color: theme.colors.textSecondary,
    fontWeight: theme.typography.semibold,
  },
  langPillTextActive: {
    color: theme.colors.white,
  },
});

export default MoreScreen; 