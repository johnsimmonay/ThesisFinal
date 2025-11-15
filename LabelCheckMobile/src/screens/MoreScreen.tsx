import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
  Image,
  Modal,
  ActivityIndicator,
  FlatList,
  Platform,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { theme } from '../styles/theme';
import { authAPI } from '../services/api';
import RNFS from 'react-native-fs';

const MoreScreen: React.FC = () => {
  const { user, logout } = useAuth();
  const { lang, setLang, t } = useLanguage();
  const navigation = useNavigation();
  const [showSettings, setShowSettings] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [showSchoolSelection, setShowSchoolSelection] = useState(false);
  const [schools, setSchools] = useState<any[]>([]);
  const [selectedSchools, setSelectedSchools] = useState<Set<string>>(new Set());
  const [exporting, setExporting] = useState(false);
  const [loadingSchools, setLoadingSchools] = useState(false);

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

  // Load schools for superadmin
  useEffect(() => {
    if (user?.role === 'superadmin' && showSchoolSelection) {
      loadSchools();
    }
  }, [user?.role, showSchoolSelection]);

  const loadSchools = async () => {
    setLoadingSchools(true);
    try {
      const schoolsList = await authAPI.getSchools();
      setSchools(schoolsList);
      // Pre-select all schools
      const allSchoolNames = new Set<string>(schoolsList.map((s: any) => s.school).filter((name: any): name is string => Boolean(name)));
      setSelectedSchools(allSchoolNames);
    } catch (error) {
      console.error('Error loading schools:', error);
      Alert.alert('Error', 'Failed to load schools');
    } finally {
      setLoadingSchools(false);
    }
  };

  const toggleSchoolSelection = (schoolName: string) => {
    const newSelection = new Set(selectedSchools);
    if (newSelection.has(schoolName)) {
      newSelection.delete(schoolName);
    } else {
      newSelection.add(schoolName);
    }
    setSelectedSchools(newSelection);
  };

  const handleExport = async () => {
    if (user?.role === 'superadmin') {
      // Show school selection modal
      setShowSchoolSelection(true);
      setShowExportModal(false);
    } else if (user?.role === 'admin') {
      // Direct export for admin
      await performExport();
    }
  };

  // Base64 encoding function for React Native
  const arrayBufferToBase64 = (buffer: ArrayBuffer): string => {
    const bytes = new Uint8Array(buffer);
    let binary = '';
    for (let i = 0; i < bytes.byteLength; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    // Simple base64 encoding
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
    let result = '';
    let i = 0;
    while (i < binary.length) {
      const a = binary.charCodeAt(i++);
      const b = i < binary.length ? binary.charCodeAt(i++) : 0;
      const c = i < binary.length ? binary.charCodeAt(i++) : 0;
      const bitmap = (a << 16) | (b << 8) | c;
      result += chars.charAt((bitmap >> 18) & 63);
      result += chars.charAt((bitmap >> 12) & 63);
      result += i - 2 < binary.length ? chars.charAt((bitmap >> 6) & 63) : '=';
      result += i - 1 < binary.length ? chars.charAt(bitmap & 63) : '=';
    }
    return result;
  };

  const performExport = async (schoolNames: string[] | null = null) => {
    setExporting(true);
    try {
      // Call export API - handle type compatibility
      const arrayBuffer = await authAPI.exportHistory(schoolNames as any);
      
      // Convert ArrayBuffer to base64
      const base64Data = arrayBufferToBase64(arrayBuffer);

      // Generate filename
      const dateStr = new Date().toISOString().split('T')[0];
      const filename = user?.role === 'superadmin'
        ? `ScanHistory_${dateStr}.xlsx`
        : `ScanHistory_${user?.school || 'Unknown'}_${dateStr}.xlsx`;

      // Determine save location based on platform
      // Android: Save to Downloads folder for easy access
      // iOS: Save to Documents folder
      let saveDirectory: string;
      let locationMessage: string;
      
      if (Platform.OS === 'android') {
        // Use DownloadDirectoryPath if available, otherwise use external storage
        try {
          saveDirectory = RNFS.DownloadDirectoryPath || '/storage/emulated/0/Download';
          locationMessage = 'Downloads folder';
        } catch (e) {
          // Fallback to DocumentDirectoryPath if Downloads is not accessible
          saveDirectory = RNFS.DocumentDirectoryPath;
          locationMessage = 'Documents folder';
        }
      } else {
        // iOS: Use Documents directory
        saveDirectory = RNFS.DocumentDirectoryPath;
        locationMessage = 'Documents folder';
      }

      // Ensure directory exists
      const dirExists = await RNFS.exists(saveDirectory);
      if (!dirExists) {
        await RNFS.mkdir(saveDirectory);
      }

      // Save file
      const filePath = `${saveDirectory}/${filename}`;
      await RNFS.writeFile(filePath, base64Data, 'base64');

      // Verify file exists
      const fileExists = await RNFS.exists(filePath);
      if (!fileExists) {
        throw new Error('File was not created successfully');
      }

      // Show success message with file location
      Alert.alert(
        'Export Successful',
        `File saved successfully to ${locationMessage}.\n\nFilename: ${filename}`,
        [{ text: 'OK', onPress: () => {
          setShowExportModal(false);
          setShowSchoolSelection(false);
        }}]
      );
    } catch (error: any) {
      console.error('Export error:', error);
      Alert.alert('Error', error.message || 'Failed to export data');
    } finally {
      setExporting(false);
    }
  };

  const handleConfirmExport = () => {
    if (selectedSchools.size === 0) {
      Alert.alert('Error', 'Please select at least one school');
      return;
    }
    performExport(Array.from(selectedSchools));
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
          <Text style={styles.actionTitle}>
            {user?.role === 'anonymous' ? 'Language' : 'Settings'}
          </Text>
          <Text style={styles.actionDescription}>{t('appPreferences')}</Text>
          </View>
          <Text style={styles.actionArrow}>›</Text>
        </TouchableOpacity>

        {(user?.role === 'superadmin' || user?.role === 'admin') && (
          <TouchableOpacity style={styles.actionCard} onPress={handleExport}>
            <View style={styles.actionIcon}>
              <Text style={styles.actionIconText}>📊</Text>
            </View>
            <View style={styles.actionContent}>
              <Text style={styles.actionTitle}>Export History</Text>
              <Text style={styles.actionDescription}>
                {user?.role === 'superadmin' 
                  ? 'Export scan history for selected schools' 
                  : 'Export your school\'s scan history'}
              </Text>
            </View>
            <Text style={styles.actionArrow}>›</Text>
          </TouchableOpacity>
        )}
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
              <Text style={styles.modalTitle}>
                {user?.role === 'anonymous' ? 'Language' : 'Settings'}
              </Text>
              <TouchableOpacity style={styles.modalClose} onPress={() => setShowSettings(false)}>
                <Text style={styles.modalCloseText}>✕</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.modalSection}>
              {user?.role !== 'anonymous' && (
                <Text style={styles.sectionTitle}>{t('language')}</Text>
              )}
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

            {/* Change Password (Admin and Superadmin only) */}
            {(user?.role === 'admin' || user?.role === 'superadmin') && (
              <View style={styles.modalSection}>
                <Text style={styles.sectionTitle}>Change Password</Text>
                <TouchableOpacity
                  style={styles.settingItem}
                  onPress={() => {
                    Alert.alert(
                      'Change Password',
                      'Please contact your system administrator to change your password.',
                      [{ text: 'OK' }]
                    );
                  }}
                >
                  <Text style={styles.settingItemText}>Change Password</Text>
                  <Text style={styles.settingItemArrow}>›</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
      </Modal>

      {/* School Selection Modal (Superadmin only) */}
      <Modal
        visible={showSchoolSelection}
        animationType="slide"
        transparent={true}
        onRequestClose={() => {
          setShowSchoolSelection(false);
          setShowExportModal(false);
        }}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, styles.largeModalContent]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Schools to Export</Text>
              <TouchableOpacity 
                style={styles.modalClose} 
                onPress={() => {
                  setShowSchoolSelection(false);
                  setShowExportModal(false);
                }}
              >
                <Text style={styles.modalCloseText}>✕</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.modalSection}>
              {loadingSchools ? (
                <ActivityIndicator size="large" color={theme.colors.primary} />
              ) : (
                <>
                  <View style={styles.schoolSelectionHeader}>
                    <TouchableOpacity
                      style={styles.selectAllButton}
                      onPress={() => {
                        if (selectedSchools.size === schools.length) {
                          setSelectedSchools(new Set());
                        } else {
                          const allSchoolNames = new Set(schools.map((s: any) => s.school).filter(Boolean));
                          setSelectedSchools(allSchoolNames);
                        }
                      }}
                    >
                      <Text style={styles.selectAllText}>
                        {selectedSchools.size === schools.length ? 'Deselect All' : 'Select All'}
                      </Text>
                    </TouchableOpacity>
                    <Text style={styles.selectedCount}>
                      {selectedSchools.size} of {schools.length} selected
                    </Text>
                  </View>

                  <FlatList
                    data={schools}
                    keyExtractor={(item: any) => item.id?.toString() || item.school}
                    renderItem={({ item }: { item: any }) => {
                      const isSelected = selectedSchools.has(item.school);
                      return (
                        <TouchableOpacity
                          style={[styles.schoolItem, isSelected && styles.schoolItemSelected]}
                          onPress={() => toggleSchoolSelection(item.school)}
                        >
                          <View style={[styles.checkbox, isSelected && styles.checkboxSelected]}>
                            {isSelected && <Text style={styles.checkmark}>✓</Text>}
                          </View>
                          <View style={styles.schoolItemContent}>
                            <Text style={styles.schoolItemName}>{item.school}</Text>
                            {item.location && (
                              <Text style={styles.schoolItemLocation}>{item.location}</Text>
                            )}
                          </View>
                        </TouchableOpacity>
                      );
                    }}
                    style={styles.schoolList}
                  />

                  <View style={styles.modalButtons}>
                    <TouchableOpacity
                      style={[styles.exportButton, exporting && styles.exportButtonDisabled]}
                      onPress={handleConfirmExport}
                      disabled={exporting || selectedSchools.size === 0}
                    >
                      {exporting ? (
                        <ActivityIndicator size="small" color={theme.colors.white} />
                      ) : (
                        <Text style={styles.exportButtonText}>
                          Export ({selectedSchools.size})
                        </Text>
                      )}
                    </TouchableOpacity>
                  </View>
                </>
              )}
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
  largeModalContent: {
    maxHeight: '80%',
  },
  schoolSelectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: theme.spacing[4],
  },
  selectAllButton: {
    paddingVertical: theme.spacing[2],
    paddingHorizontal: theme.spacing[4],
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.primary,
  },
  selectAllText: {
    color: theme.colors.white,
    fontWeight: theme.typography.semibold,
    fontSize: theme.typography.sm,
  },
  selectedCount: {
    fontSize: theme.typography.sm,
    color: theme.colors.textSecondary,
    fontWeight: theme.typography.medium,
  },
  schoolList: {
    maxHeight: 300,
    marginBottom: theme.spacing[4],
  },
  schoolItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: theme.spacing[3],
    marginBottom: theme.spacing[2],
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.gray100,
  },
  schoolItemSelected: {
    backgroundColor: theme.colors.primaryLight,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 4,
    borderWidth: 2,
    borderColor: theme.colors.borderLight,
    marginRight: theme.spacing[3],
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkboxSelected: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
  },
  checkmark: {
    color: theme.colors.white,
    fontSize: 16,
    fontWeight: theme.typography.bold,
  },
  schoolItemContent: {
    flex: 1,
  },
  schoolItemName: {
    fontSize: theme.typography.base,
    fontWeight: theme.typography.semibold,
    color: theme.colors.textPrimary,
    marginBottom: theme.spacing[1],
  },
  schoolItemLocation: {
    fontSize: theme.typography.sm,
    color: theme.colors.textSecondary,
  },
  modalButtons: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: theme.spacing[4],
  },
  exportButton: {
    backgroundColor: theme.colors.primary,
    paddingVertical: theme.spacing[3],
    paddingHorizontal: theme.spacing[6],
    borderRadius: theme.borderRadius.md,
    minWidth: 120,
    alignItems: 'center',
  },
  exportButtonDisabled: {
    opacity: 0.6,
  },
  exportButtonText: {
    color: theme.colors.white,
    fontWeight: theme.typography.semibold,
    fontSize: theme.typography.base,
  },
  settingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: theme.spacing[3],
    paddingHorizontal: theme.spacing[4],
    backgroundColor: theme.colors.gray50,
    borderRadius: theme.borderRadius.md,
    marginTop: theme.spacing[2],
  },
  settingItemText: {
    fontSize: theme.typography.base,
    color: theme.colors.textPrimary,
    fontWeight: theme.typography.medium,
  },
  settingItemArrow: {
    fontSize: theme.typography.xl,
    color: theme.colors.textSecondary,
    fontWeight: theme.typography.bold,
  },
});

export default MoreScreen; 