import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
  Image,
  Dimensions,
  Linking,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useAuth } from '../contexts/AuthContext';
import theme from '../styles/theme';

const { width } = Dimensions.get('window');

const HomeScreen: React.FC = () => {
  const { user, logout } = useAuth();
  const navigation = useNavigation();
  const [activeTab, setActiveTab] = useState('deped');

  const navigateToScan = () => {
    navigation.navigate('Scan' as never);
  };

  const navigateToHistory = () => {
    navigation.navigate('History' as never);
  };

  const navigateToReports = () => {
    navigation.navigate('Reports' as never);
  };

  const navigateToMap = () => {
    navigation.navigate('Map' as never);
  };

  const navigateToMore = () => {
    navigation.navigate('More' as never);
  };

  const openDepEdGuidelines = async () => {
    const url = 'https://www.deped.gov.ph/wp-content/uploads/2017/03/DO_s2017_013.pdf';
    try {
      await Linking.openURL(url);
    } catch (error) {
      console.error('Error opening URL:', error);
      Alert.alert(
        'Error', 
        'Cannot open the document. Please check your internet connection and try again.'
      );
    }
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

  const getWelcomeMessage = () => {
    if (user?.role === 'superadmin') {
      return 'Welcome! You have full system access to manage all schools.';
    } else if (user?.role === 'admin') {
      return `Welcome to ${user.school}! You can scan packaged foods and view history for your school.`;
    } else {
      return 'Welcome! You have limited access to scanning features as a guest user.';
    }
  };

  const renderQuickActions = () => (
    <View style={styles.quickActionsContainer}>
      <Text style={styles.sectionTitle}>Quick Actions</Text>
      
      <View style={styles.actionGrid}>
        <TouchableOpacity style={styles.actionCard} onPress={navigateToScan}>
          <View style={styles.actionIcon}>
            <Text style={styles.actionIconText}>📷</Text>
          </View>
          <Text style={styles.actionTitle}>Scan Label</Text>
          <Text style={styles.actionDescription}>Analyze nutrition facts</Text>
        </TouchableOpacity>

        {user?.role === 'superadmin' ? (
          <TouchableOpacity style={styles.actionCard} onPress={navigateToReports}>
            <View style={styles.actionIcon}>
              <Text style={styles.actionIconText}>📋</Text>
            </View>
            <Text style={styles.actionTitle}>Reports</Text>
            <Text style={styles.actionDescription}>Guest reports</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity style={styles.actionCard} onPress={navigateToHistory}>
            <View style={styles.actionIcon}>
              <Text style={styles.actionIconText}>📜</Text>
            </View>
            <Text style={styles.actionTitle}>History</Text>
            <Text style={styles.actionDescription}>View past scans</Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity style={styles.actionCard} onPress={navigateToMap}>
          <View style={styles.actionIcon}>
            <Text style={styles.actionIconText}>🗺️</Text>
          </View>
          <Text style={styles.actionTitle}>Map</Text>
          <Text style={styles.actionDescription}>School locations</Text>
        </TouchableOpacity>

        {user?.role === 'superadmin' && (
          <TouchableOpacity style={styles.actionCard} onPress={() => navigation.navigate('Schools' as never)}>
            <View style={styles.actionIcon}>
              <Text style={styles.actionIconText}>🏫</Text>
            </View>
            <Text style={styles.actionTitle}>Schools</Text>
            <Text style={styles.actionDescription}>Manage schools</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );

  const renderLearnSection = () => (
    <View style={styles.learnCard}>
      <Text style={[styles.sectionTitle, { marginLeft: theme.spacing[4], marginTop: theme.spacing[2] }]}>Learn & Guidelines</Text>
      
      {/* Tab Navigation */}
      <View style={styles.tabContainer}>
        <TouchableOpacity 
          style={[styles.tab, activeTab === 'deped' && styles.activeTab]}
          onPress={() => setActiveTab('deped')}
        >
          <Text style={[styles.tabText, activeTab === 'deped' && styles.activeTabText]}>
            DepEd Order
          </Text>
        </TouchableOpacity>
        <TouchableOpacity 
          style={[styles.tab, activeTab === 'categories' && styles.activeTab]}
          onPress={() => setActiveTab('categories')}
        >
          <Text style={[styles.tabText, activeTab === 'categories' && styles.activeTabText]}>
            Categories
          </Text>
        </TouchableOpacity>
        <TouchableOpacity 
          style={[styles.tab, activeTab === 'examples' && styles.activeTab]}
          onPress={() => setActiveTab('examples')}
        >
          <Text style={[styles.tabText, activeTab === 'examples' && styles.activeTabText]}>
            Examples
          </Text>
        </TouchableOpacity>
      </View>

      {/* Tab Content */}
      <View style={styles.tabContent}>
        {activeTab === 'deped' && (
          <View>
            <Text style={styles.tabContentTitle}>DepEd Order No. 13 s. 2017</Text>
            <Text style={styles.tabContentText}>
              Guidelines on Healthy Food and Beverage Choices in Schools and in DepEd Offices
            </Text>
            <TouchableOpacity style={styles.linkButton} onPress={openDepEdGuidelines}>
              <Text style={styles.linkButtonText}>📄 Read Full Document</Text>
            </TouchableOpacity>
          </View>
        )}

        {activeTab === 'categories' && (
          <View>
            <Text style={styles.tabContentTitle}>Food Categories</Text>
            
            <View style={styles.categoryItem}>
              <View style={[styles.categoryIndicator, { backgroundColor: '#10b981' }]} />
              <View style={styles.categoryContent}>
                <Text style={styles.categoryTitle}>GREEN - Always Available</Text>
                <Text style={styles.categoryDescription}>
                  Foods that meet all nutritional standards and can be sold anytime
                </Text>
              </View>
            </View>

            <View style={styles.categoryItem}>
              <View style={[styles.categoryIndicator, { backgroundColor: '#f59e0b' }]} />
              <View style={styles.categoryContent}>
                <Text style={styles.categoryTitle}>YELLOW - Sometimes Available</Text>
                <Text style={styles.categoryDescription}>
                  Foods that can be sold occasionally with restrictions
                </Text>
              </View>
            </View>

            <View style={styles.categoryItem}>
              <View style={[styles.categoryIndicator, { backgroundColor: '#ef4444' }]} />
              <View style={styles.categoryContent}>
                <Text style={styles.categoryTitle}>RED - Not Allowed</Text>
                <Text style={styles.categoryDescription}>
                  Foods that do not meet nutritional standards and are prohibited
                </Text>
              </View>
            </View>
          </View>
        )}

        {activeTab === 'examples' && (
          <View>
            <Text style={styles.tabContentTitle}>Example Foods</Text>
            
            <View style={styles.exampleItem}>
              <View style={[styles.exampleImage, { backgroundColor: '#10b981' }]}>
                <Text style={styles.exampleImageText}>🥗</Text>
              </View>
              <View style={styles.exampleContent}>
                <Text style={styles.exampleTitle}>Fresh Fruits</Text>
                <Text style={styles.exampleDescription}>GREEN - Always available</Text>
              </View>
            </View>

            <View style={styles.exampleItem}>
              <View style={[styles.exampleImage, { backgroundColor: '#f59e0b' }]}>
                <Text style={styles.exampleImageText}>🍪</Text>
              </View>
              <View style={styles.exampleContent}>
                <Text style={styles.exampleTitle}>Low-fat Cookies</Text>
                <Text style={styles.exampleDescription}>YELLOW - Sometimes available</Text>
              </View>
            </View>

            <View style={styles.exampleItem}>
              <View style={[styles.exampleImage, { backgroundColor: '#ef4444' }]}>
                <Text style={styles.exampleImageText}>🍫</Text>
              </View>
              <View style={styles.exampleContent}>
                <Text style={styles.exampleTitle}>Chocolate Candies</Text>
                <Text style={styles.exampleDescription}>RED - Not allowed</Text>
              </View>
            </View>
          </View>
        )}
      </View>
    </View>
  );

  const renderAnonymousContent = () => (
    <View style={styles.anonymousCard}>
      <Text style={styles.sectionTitle}>How to Report</Text>
      <Text style={styles.anonymousText}>
        As a guest user, you can help improve food safety by reporting non-compliant products.
      </Text>
      
      <TouchableOpacity style={styles.wizardButton} onPress={navigateToScan}>
        <Text style={styles.wizardButtonText}>📷 Start Report Wizard</Text>
      </TouchableOpacity>
      
      <Text style={styles.anonymousNote}>
        Your reports will be reviewed by administrators and contribute to food safety monitoring.
      </Text>
    </View>
  );

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.welcomeSection}>
          <Text style={styles.welcomeTitle}>Welcome back!</Text>
          <Text style={styles.welcomeSubtitle}>{getRoleDisplayName(user?.role || '')}</Text>
          {user?.school && (
            <Text style={styles.schoolName}>{user.school}</Text>
          )}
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
  welcomeMessage: {
    fontSize: 16,
    color: '#64748b',
    lineHeight: 24,
    textAlign: 'center',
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