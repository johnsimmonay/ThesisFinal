import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
  Image,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useAuth } from '../contexts/AuthContext';

const HomeScreen: React.FC = () => {
  const { user, logout } = useAuth();
  const navigation = useNavigation();
  const [activeTab, setActiveTab] = useState('deped');

  const navigateToScan = () => {
    navigation.navigate('Scan' as never);
  };

  const navigateToHistory = () => {
    // TODO: Navigate to history screen
    console.log('Navigate to history');
  };

  const navigateToMap = () => {
    // TODO: Navigate to map screen
    console.log('Navigate to map');
  };

  const navigateToMore = () => {
    navigation.navigate('More' as never);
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

  const renderLearnSection = () => (
    <View style={styles.learnCard}>
      <Text style={styles.sectionTitle}>Learn</Text>
      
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
            <TouchableOpacity style={styles.linkButton}>
              <Text style={styles.linkButtonText}>📄 Read Full Document</Text>
            </TouchableOpacity>
          </View>
        )}

        {activeTab === 'categories' && (
          <View>
            <Text style={styles.tabContentTitle}>Food Categories</Text>
            
            <View style={styles.categoryItem}>
              <View style={[styles.categoryIndicator, { backgroundColor: '#4CAF50' }]} />
              <View style={styles.categoryContent}>
                <Text style={styles.categoryTitle}>GREEN - Always Available</Text>
                <Text style={styles.categoryDescription}>
                  Foods that meet all nutritional standards and can be sold anytime
                </Text>
              </View>
            </View>

            <View style={styles.categoryItem}>
              <View style={[styles.categoryIndicator, { backgroundColor: '#FFC107' }]} />
              <View style={styles.categoryContent}>
                <Text style={styles.categoryTitle}>YELLOW - Sometimes Available</Text>
                <Text style={styles.categoryDescription}>
                  Foods that can be sold occasionally with restrictions
                </Text>
              </View>
            </View>

            <View style={styles.categoryItem}>
              <View style={[styles.categoryIndicator, { backgroundColor: '#F44336' }]} />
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
              <View style={[styles.exampleImage, { backgroundColor: '#4CAF50' }]}>
                <Text style={styles.exampleImageText}>🥗</Text>
              </View>
              <View style={styles.exampleContent}>
                <Text style={styles.exampleTitle}>Fresh Fruits</Text>
                <Text style={styles.exampleDescription}>GREEN - Always available</Text>
              </View>
            </View>

            <View style={styles.exampleItem}>
              <View style={[styles.exampleImage, { backgroundColor: '#FFC107' }]}>
                <Text style={styles.exampleImageText}>🍪</Text>
              </View>
              <View style={styles.exampleContent}>
                <Text style={styles.exampleTitle}>Low-fat Cookies</Text>
                <Text style={styles.exampleDescription}>YELLOW - Sometimes available</Text>
              </View>
            </View>

            <View style={styles.exampleItem}>
              <View style={[styles.exampleImage, { backgroundColor: '#F44336' }]}>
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

  const renderAdminContent = () => (
    <View style={styles.adminCard}>
      <Text style={styles.sectionTitle}>Quick Actions</Text>
      
      <TouchableOpacity style={styles.quickActionButton} onPress={navigateToScan}>
        <Text style={styles.quickActionText}>📷 Scanner</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.quickActionButton} onPress={navigateToHistory}>
        <Text style={styles.quickActionText}>📊 History</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.quickActionButton} onPress={navigateToMap}>
        <Text style={styles.quickActionText}>🗺️ Map</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>LabelCheck</Text>
        <Text style={styles.subtitle}>Food Label Compliance Scanner</Text>
      </View>

      <ScrollView style={styles.scrollView}>
        <View style={styles.content}>
          {/* User Info Card */}
          <View style={styles.userCard}>
            <View style={styles.userInfo}>
              <Text style={styles.userName}>{user?.username}</Text>
              <Text style={styles.userRole}>{getRoleDisplayName(user?.role || '')}</Text>
              {user?.school && (
                <Text style={styles.userSchool}>{user.school}</Text>
              )}
              {user?.location && (
                <Text style={styles.userLocation}>{user.location}</Text>
              )}
            </View>
            <TouchableOpacity style={styles.moreButton} onPress={navigateToMore}>
              <Text style={styles.moreButtonText}>More</Text>
            </TouchableOpacity>
          </View>

          {/* Welcome Message */}
          <View style={styles.welcomeCard}>
            <Text style={styles.welcomeText}>{getWelcomeMessage()}</Text>
          </View>

          {/* Learn Section - Always visible */}
          {renderLearnSection()}

          {/* Role-based content */}
          {user?.role === 'anonymous' ? renderAnonymousContent() : renderAdminContent()}
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  header: {
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 50,
    paddingBottom: 20,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e9ecef',
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#1a1a1a',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    color: '#666',
  },
  scrollView: {
    flex: 1,
  },
  content: {
    padding: 20,
  },
  userCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    marginBottom: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  userInfo: {
    flex: 1,
  },
  userName: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1a1a1a',
    marginBottom: 4,
  },
  userRole: {
    fontSize: 14,
    color: '#007AFF',
    fontWeight: '500',
    marginBottom: 2,
  },
  userSchool: {
    fontSize: 14,
    color: '#666',
    marginBottom: 2,
  },
  userLocation: {
    fontSize: 12,
    color: '#999',
  },
  welcomeCard: {
    backgroundColor: '#e3f2fd',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    borderLeftWidth: 4,
    borderLeftColor: '#2196f3',
  },
  welcomeText: {
    fontSize: 14,
    color: '#1565c0',
    lineHeight: 20,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#1a1a1a',
    marginBottom: 16,
  },
  learnCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  tabContainer: {
    flexDirection: 'row',
    marginBottom: 20,
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
    padding: 4,
  },
  tab: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 6,
    alignItems: 'center',
  },
  activeTab: {
    backgroundColor: '#fff',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  tabText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#666',
  },
  activeTabText: {
    color: '#007AFF',
    fontWeight: '600',
  },
  tabContent: {
    minHeight: 200,
  },
  tabContentTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1a1a1a',
    marginBottom: 8,
  },
  tabContentText: {
    fontSize: 14,
    color: '#666',
    lineHeight: 20,
    marginBottom: 16,
  },
  linkButton: {
    backgroundColor: '#007AFF',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  linkButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '500',
  },
  categoryItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  categoryIndicator: {
    width: 16,
    height: 16,
    borderRadius: 8,
    marginRight: 12,
  },
  categoryContent: {
    flex: 1,
  },
  categoryTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1a1a1a',
    marginBottom: 2,
  },
  categoryDescription: {
    fontSize: 12,
    color: '#666',
    lineHeight: 16,
  },
  exampleItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  exampleImage: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  exampleImageText: {
    fontSize: 24,
  },
  exampleContent: {
    flex: 1,
  },
  exampleTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1a1a1a',
    marginBottom: 2,
  },
  exampleDescription: {
    fontSize: 12,
    color: '#666',
  },
  anonymousCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  anonymousText: {
    fontSize: 14,
    color: '#666',
    lineHeight: 20,
    marginBottom: 16,
  },
  wizardButton: {
    backgroundColor: '#007AFF',
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderRadius: 8,
    alignItems: 'center',
    marginBottom: 12,
  },
  wizardButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  anonymousNote: {
    fontSize: 12,
    color: '#999',
    fontStyle: 'italic',
    textAlign: 'center',
  },
  adminCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  quickActionButton: {
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#e9ecef',
  },
  quickActionText: {
    fontSize: 16,
    color: '#1a1a1a',
    fontWeight: '500',
  },
  moreButton: {
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
    padding: 12,
    alignItems: 'center',
  },
  moreButtonText: {
    color: '#1a1a1a',
    fontSize: 14,
    fontWeight: '500',
  },
});

export default HomeScreen; 