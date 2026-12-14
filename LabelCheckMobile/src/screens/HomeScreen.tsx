import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Dimensions,
  Linking,
} from 'react-native';
import { Alert } from '../utils/alert';
import { useNavigation } from '@react-navigation/native';
import { useLanguage } from '../contexts/LanguageContext';
import { useAuth } from '../contexts/AuthContext';
import theme, { complianceColors } from '../styles/theme';

const { width } = Dimensions.get('window');

const HomeScreen: React.FC = () => {
  const { user } = useAuth();
  const navigation = useNavigation();
  const [activeTab, setActiveTab] = useState('deped');
  const { t } = useLanguage();

  const navigateToScan = () => {
    navigation.navigate('Scan' as never);
  };

  const navigateToHistory = () => {
    navigation.navigate('History' as never);
  };

  const navigateToAllHistory = () => {
    navigation.navigate('History' as never);
  };

  const navigateToReports = () => {
    navigation.navigate('Reports' as never);
  };

  const navigateToMap = () => {
    navigation.navigate('Map' as never);
  };


  const openDepEdGuidelines = async () => {
    const url = 'https://www.deped.gov.ph/wp-content/uploads/2017/03/DO_s2017_013.pdf';
    try {
      await Linking.openURL(url);
    } catch (error) {
      console.error('Error opening URL:', error);
      Alert.alert('Error', t('errorOpenDoc'));
    }
  };

  const getRoleDisplayName = (role: string) => {
    switch (role) {
      case 'superadmin':
        return t('roleSuperadmin');
      case 'admin':
        return t('roleAdmin');
      case 'anonymous':
        return t('roleGuest');
      default:
        return role;
    }
  };

  const getWelcomeMessage = () => {
    if (user?.role === 'superadmin') {
      return t('fullAccessMsg');
    } else if (user?.role === 'admin') {
      return t('adminAccessMsg', { school: user.school || '' });
    } else {
      return t('guestAccessMsg');
    }
  };

  const renderQuickActions = () => (
    <View style={styles.quickActionsContainer}>
      <Text style={styles.sectionTitle}>{t('quickActions')}</Text>
      
      <View style={styles.actionGrid}>
        <TouchableOpacity style={styles.actionCard} onPress={user?.role === 'superadmin' ? navigateToAllHistory : navigateToScan} accessibilityRole="button">
          <View style={styles.actionIcon}>
            <Text style={styles.actionIconText}>{user?.role === 'superadmin' ? '📜' : '📷'}</Text>
          </View>
          <Text style={styles.actionTitle}>{user?.role === 'superadmin' ? t('history') : t('scanLabel')}</Text>
          <Text style={styles.actionDescription}>{user?.role === 'superadmin' ? t('viewPastScans') : t('analyzeNutrition')}</Text>
        </TouchableOpacity>

        {user?.role === 'superadmin' ? (
          <TouchableOpacity style={styles.actionCard} onPress={navigateToReports} accessibilityRole="button">
            <View style={styles.actionIcon}>
              <Text style={styles.actionIconText}>📋</Text>
            </View>
            <Text style={styles.actionTitle}>{t('reports')}</Text>
            <Text style={styles.actionDescription}>{t('guestReports')}</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity style={styles.actionCard} onPress={navigateToHistory} accessibilityRole="button">
            <View style={styles.actionIcon}>
              <Text style={styles.actionIconText}>📜</Text>
            </View>
            <Text style={styles.actionTitle}>{t('history')}</Text>
            <Text style={styles.actionDescription}>{t('viewPastScans')}</Text>
          </TouchableOpacity>
        )}

        {(user?.role === 'superadmin' || user?.role === 'anonymous') && (
          <TouchableOpacity style={styles.actionCard} onPress={navigateToMap} accessibilityRole="button">
            <View style={styles.actionIcon}>
              <Text style={styles.actionIconText}>🗺️</Text>
            </View>
            <Text style={styles.actionTitle}>{t('map')}</Text>
            <Text style={styles.actionDescription}>{t('schoolLocations')}</Text>
          </TouchableOpacity>
        )}

        {user?.role === 'superadmin' && (
          <TouchableOpacity style={styles.actionCard} onPress={() => navigation.navigate('Schools' as never)} accessibilityRole="button">
            <View style={styles.actionIcon}>
              <Text style={styles.actionIconText}>🏫</Text>
            </View>
            <Text style={styles.actionTitle}>{t('schools')}</Text>
            <Text style={styles.actionDescription}>{t('manageSchools')}</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );

  const renderLearnSection = () => (
    <View style={styles.learnCard}>
      <Text style={[styles.sectionTitle, { marginLeft: theme.spacing[4], marginTop: theme.spacing[2] }]}>{t('learnGuidelines')}</Text>
      
      {/* Tab Navigation */}
      <View style={styles.tabContainer}>
        <TouchableOpacity 
          style={[styles.tab, activeTab === 'deped' && styles.activeTab]}
          onPress={() => setActiveTab('deped')}
        >
          <Text style={[styles.tabText, activeTab === 'deped' && styles.activeTabText]}>
            {t('tabDepEdOrder')}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity 
          style={[styles.tab, activeTab === 'categories' && styles.activeTab]}
          onPress={() => setActiveTab('categories')}
        >
          <Text style={[styles.tabText, activeTab === 'categories' && styles.activeTabText]}>
            {t('tabCategories')}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity 
          style={[styles.tab, activeTab === 'examples' && styles.activeTab]}
          onPress={() => setActiveTab('examples')}
        >
          <Text style={[styles.tabText, activeTab === 'examples' && styles.activeTabText]}>
            {t('tabExamples')}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Tab Content */}
      <View style={styles.tabContent}>
        {activeTab === 'deped' && (
          <View>
            <Text style={styles.tabContentTitle}>DepEd Order No. 13 s. 2017</Text>
            <Text style={styles.tabContentText}>
              {t('depedOrderTitle')}
            </Text>
            <TouchableOpacity style={styles.linkButton} onPress={openDepEdGuidelines}>
              <Text style={styles.linkButtonText}>📄 {t('readFullDoc')}</Text>
            </TouchableOpacity>
          </View>
        )}

        {activeTab === 'categories' && (
          <View>
            <Text style={styles.tabContentTitle}>{t('foodCategories')}</Text>
            
            <View style={styles.categoryItem}>
              <View style={[styles.categoryIndicator, { backgroundColor: complianceColors.GREEN }]} />
              <View style={styles.categoryContent}>
                <Text style={styles.categoryTitle}>GREEN - {t('alwaysAvailable')}</Text>
                <Text style={styles.categoryDescription}>{t('alwaysAvailableDesc')}</Text>
              </View>
            </View>

            <View style={styles.categoryItem}>
              <View style={[styles.categoryIndicator, { backgroundColor: complianceColors.YELLOW }]} />
              <View style={styles.categoryContent}>
                <Text style={styles.categoryTitle}>YELLOW - {t('sometimesAvailable')}</Text>
                <Text style={styles.categoryDescription}>{t('sometimesAvailableDesc')}</Text>
              </View>
            </View>

            <View style={styles.categoryItem}>
              <View style={[styles.categoryIndicator, { backgroundColor: complianceColors.RED }]} />
              <View style={styles.categoryContent}>
                <Text style={styles.categoryTitle}>RED - {t('notAllowed')}</Text>
                <Text style={styles.categoryDescription}>{t('notAllowedDesc')}</Text>
              </View>
            </View>
          </View>
        )}

        {activeTab === 'examples' && (
          <View>
            <Text style={styles.tabContentTitle}>{t('exampleFoods')}</Text>
            
            <View style={styles.exampleItem}>
              <View style={[styles.exampleImage, { backgroundColor: complianceColors.GREEN }]}>
                <Text style={styles.exampleImageText}>🥗</Text>
              </View>
              <View style={styles.exampleContent}>
                <Text style={styles.exampleTitle}>{t('freshFruits')}</Text>
                <Text style={styles.exampleDescription}>GREEN - {t('alwaysAvailable')}</Text>
              </View>
            </View>

            <View style={styles.exampleItem}>
              <View style={[styles.exampleImage, { backgroundColor: complianceColors.YELLOW }]}>
                <Text style={styles.exampleImageText}>🍪</Text>
              </View>
              <View style={styles.exampleContent}>
                <Text style={styles.exampleTitle}>{t('lowFatCookies')}</Text>
                <Text style={styles.exampleDescription}>YELLOW - {t('sometimesAvailable')}</Text>
              </View>
            </View>

            <View style={styles.exampleItem}>
              <View style={[styles.exampleImage, { backgroundColor: complianceColors.RED }]}>
                <Text style={styles.exampleImageText}>🍫</Text>
              </View>
              <View style={styles.exampleContent}>
                <Text style={styles.exampleTitle}>{t('chocolateCandies')}</Text>
                <Text style={styles.exampleDescription}>RED - {t('notAllowed')}</Text>
              </View>
            </View>
          </View>
        )}
      </View>
    </View>
  );

  const renderAnonymousContent = () => (
    <View style={styles.anonymousCard}>
      <Text style={styles.sectionTitle}>{t('howToReport')}</Text>
      <Text style={styles.anonymousText}>
        {t('guestHelpReport')}
      </Text>
      
      <TouchableOpacity style={styles.wizardButton} onPress={navigateToScan} accessibilityRole="button">
        <Text style={styles.wizardButtonText}>📷 {t('scanAProduct')}</Text>
      </TouchableOpacity>
      
      <Text style={styles.anonymousNote}>
        {t('guestReportsReviewed')}
      </Text>
    </View>
  );

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.welcomeSection}>
          <Text style={styles.welcomeTitle}>{user?.role === 'anonymous' ? t('welcome') : t('welcomeBack')}</Text>
          <Text style={styles.welcomeSubtitle}>{getRoleDisplayName(user?.role || '')}</Text>
          {user?.school ? <Text style={styles.schoolName}>{user.school}</Text> : null}
        </View>
        <View style={styles.userAvatar}>
          <Text style={styles.avatarText}>
            {user?.username?.charAt(0).toUpperCase() || 'U'}
          </Text>
        </View>
      </View>

      {/* Welcome Message */}
      <View style={styles.welcomeCard}>
        <Text style={styles.welcomeMessage}>{getWelcomeMessage()}</Text>
      </View>

      {/* Quick Actions */}
      {renderQuickActions()}

      {/* Learn Section */}
      {renderLearnSection()}

      {/* Anonymous Content */}
      {user?.role === 'anonymous' && renderAnonymousContent()}

      {/* Footer */}
      <View style={styles.footer}>
        <Text style={styles.footerText}>
          LabelCheck v1.0 • Smart Food Compliance Scanner
        </Text>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 10,
    paddingBottom: 24,
    backgroundColor: '#ffffff',
  },
  welcomeSection: {
    flex: 1,
  },
  welcomeTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1e293b',
    marginBottom: 4,
  },
  welcomeSubtitle: {
    fontSize: 16,
    color: '#6366f1',
    fontWeight: '600',
    marginBottom: 4,
  },
  schoolName: {
    fontSize: 14,
    color: '#64748b',
  },
  userAvatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#6366f1',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#ffffff',
  },
  welcomeCard: {
    backgroundColor: '#ffffff',
    marginHorizontal: 24,
    marginTop: 16,
    marginBottom: 24,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 16,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  welcomeMessage: {
    fontSize: 16,
    color: '#64748b',
    lineHeight: 22,
    textAlign: 'center',
    marginBottom: 0,
  },
  quickActionsContainer: {
    paddingHorizontal: 24,
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1e293b',
    marginBottom: 16,
  },
  actionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  actionCard: {
    backgroundColor: '#ffffff',
    width: (width - 64) / 2,
    padding: 20,
    borderRadius: 16,
    marginBottom: 16,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  actionIcon: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#f1f5f9',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  actionIconText: {
    fontSize: 24,
  },
  actionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1e293b',
    marginBottom: 4,
    textAlign: 'center',
  },
  actionDescription: {
    fontSize: 12,
    color: '#64748b',
    textAlign: 'center',
  },
  learnCard: {
    backgroundColor: '#ffffff',
    marginHorizontal: 24,
    marginBottom: 24,
    borderRadius: 16,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  tabContainer: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  tab: {
    flex: 1,
    paddingVertical: 16,
    alignItems: 'center',
  },
  activeTab: {
    borderBottomWidth: 2,
    borderBottomColor: '#6366f1',
  },
  tabText: {
    fontSize: 14,
    color: '#64748b',
    fontWeight: '500',
  },
  activeTabText: {
    color: '#6366f1',
    fontWeight: '600',
  },
  tabContent: {
    padding: 20,
  },
  tabContentTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1e293b',
    marginBottom: 12,
  },
  tabContentText: {
    fontSize: 14,
    color: '#64748b',
    lineHeight: 20,
    marginBottom: 16,
  },
  linkButton: {
    backgroundColor: '#6366f1',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 8,
    alignSelf: 'flex-start',
  },
  linkButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '600',
  },
  categoryItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  categoryIndicator: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginRight: 12,
    marginTop: 4,
  },
  categoryContent: {
    flex: 1,
  },
  categoryTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1e293b',
    marginBottom: 4,
  },
  categoryDescription: {
    fontSize: 14,
    color: '#64748b',
    lineHeight: 20,
  },
  exampleItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  exampleImage: {
    width: 50,
    height: 50,
    borderRadius: 25,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  exampleImageText: {
    fontSize: 24,
  },
  exampleContent: {
    flex: 1,
  },
  exampleTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1e293b',
    marginBottom: 4,
  },
  exampleDescription: {
    fontSize: 14,
    color: '#64748b',
  },
  anonymousCard: {
    backgroundColor: '#ffffff',
    marginHorizontal: 24,
    marginBottom: 24,
    padding: 20,
    borderRadius: 16,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  anonymousText: {
    fontSize: 16,
    color: '#64748b',
    lineHeight: 24,
    marginBottom: 20,
  },
  wizardButton: {
    backgroundColor: '#6366f1',
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 16,
    alignSelf: 'center',
    minWidth: 200,
  },
  wizardButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  anonymousNote: {
    fontSize: 14,
    color: '#64748b',
    fontStyle: 'italic',
    textAlign: 'center',
  },
  footer: {
    paddingHorizontal: 24,
    paddingVertical: 32,
    alignItems: 'center',
  },
  footerText: {
    fontSize: 12,
    color: '#94a3b8',
  },
});

export default HomeScreen; 