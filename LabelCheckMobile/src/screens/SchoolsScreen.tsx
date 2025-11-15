import React, { useEffect, useState } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  FlatList, 
  ActivityIndicator, 
  TouchableOpacity, 
  Alert,
  ScrollView 
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { authAPI } from '../services/api';
import SchoolManagementModal from '../components/SchoolManagementModal';
import theme from '../styles/theme';

interface SchoolData {
  id: number;
  username: string;
  school: string;
  location: string;
  isActive: boolean;
  createdAt: string;
  scanCount: number;
  lastScanDate: string | null;
  complianceStats: {
    green: number;
    yellow: number;
    red: number;
    noData: number;
  };
  recentScans: Array<{
    id: number;
    foodName: string | null;
    timestamp: string;
    category: string;
    scanResult: any;
  }>;
}

const SchoolsScreen: React.FC = () => {
  const navigation = useNavigation();
  const [schools, setSchools] = useState<SchoolData[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSchool, setSelectedSchool] = useState<string | null>(null);
  const [showManagementModal, setShowManagementModal] = useState(false);
  const [managementMode, setManagementMode] = useState<'add' | 'edit'>('add');
  const [selectedSchoolForEdit, setSelectedSchoolForEdit] = useState<SchoolData | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    fetchSchoolsWithHistory();
  }, []);

  const fetchSchoolsWithHistory = async () => {
    setLoading(true);
    try {
      // Get basic school list
      const schoolList = await authAPI.getSchools();
      
      // Get detailed history for each school
      const schoolsWithHistory = await Promise.all(
        schoolList.map(async (school: any) => {
          try {
            const history = await authAPI.getHistoryBySchool(school.school);
            
            // Calculate compliance statistics
            const complianceStats = {
              green: 0,
              yellow: 0,
              red: 0,
              noData: 0
            };

            history.forEach((scan: any) => {
              // Handle both data structures: backend (nested scanResult) and guest (flat)
              const scanData = scan.scanResult || scan;
              const category = scanData.category;
              if (category === 'GREEN') complianceStats.green++;
              else if (category === 'YELLOW') complianceStats.yellow++;
              else if (category === 'RED') complianceStats.red++;
              else complianceStats.noData++;
            });

            return {
              id: school.id,
              username: school.username,
              school: school.school,
              location: school.location || 'No location',
              isActive: school.isActive,
              createdAt: school.createdAt,
              scanCount: history.length,
              lastScanDate: history.length > 0 ? history[0].timestamp : null,
              complianceStats,
              recentScans: history.slice(0, 5) // Show last 5 scans
            };
          } catch (error) {
            console.error(`Error fetching history for ${school.school}:`, error);
            return {
              id: school.id,
              username: school.username,
              school: school.school,
              location: school.location || 'No location',
              isActive: school.isActive,
              createdAt: school.createdAt,
              scanCount: 0,
              lastScanDate: null,
              complianceStats: { green: 0, yellow: 0, red: 0, noData: 0 },
              recentScans: []
            };
          }
        })
      );

      setSchools(schoolsWithHistory);
    } catch (err) {
      console.error('Error fetching schools:', err);
      Alert.alert('Error', 'Failed to load school data');
      setSchools([]);
    } finally {
      setLoading(false);
    }
  };

  const handleAddSchool = () => {
    setManagementMode('add');
    setSelectedSchoolForEdit(null);
    setShowManagementModal(true);
  };

  const handleEditSchool = (school: SchoolData) => {
    setManagementMode('edit');
    setSelectedSchoolForEdit(school);
    setShowManagementModal(true);
  };

  const handleManagementSuccess = () => {
    fetchSchoolsWithHistory();
  };

  const handleDeleteSchool = async (school: SchoolData) => {
    Alert.alert(
      'Confirm Delete',
      `Are you sure you want to delete "${school.school}"? This action cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setDeleting(true);
            try {
              await authAPI.deleteSchool(school.id);
              Alert.alert('Success', 'School deleted successfully.');
              fetchSchoolsWithHistory();
            } catch (error: any) {
              console.error('Delete error:', error);
              Alert.alert(
                'Error',
                error.response?.data?.error || 'Failed to delete school. Please try again.'
              );
            } finally {
              setDeleting(false);
            }
          }
        }
      ]
    );
  };

  const getComplianceColor = (category: string) => {
    switch (category) {
      case 'GREEN': return '#4CAF50';
      case 'YELLOW': return '#FF9800';
      case 'RED': return '#F44336';
      default: return '#9E9E9E';
    }
  };

  const getComplianceEmoji = (category: string) => {
    switch (category) {
      case 'GREEN': return '✅';
      case 'YELLOW': return '⚠️';
      case 'RED': return '❌';
      default: return '❓';
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString() + ' ' + date.toLocaleTimeString([], { 
      hour: '2-digit', 
      minute: '2-digit' 
    });
  };

  const handleCardPress = (item: SchoolData) => {
    navigation.navigate('SchoolDetails' as never, {
      schoolId: item.id,
      schoolName: item.school
    } as never);
  };

  // Calculate active status based on last scan (45 days rule)
  const calculateIsActive = (lastScanDate: string | null, isActive: boolean): boolean => {
    if (!lastScanDate) return false;
    const lastScan = new Date(lastScanDate);
    const now = new Date();
    const daysDiff = (now.getTime() - lastScan.getTime()) / (1000 * 60 * 60 * 24);
    return daysDiff <= 45 && isActive;
  };

  const renderSchoolCard = ({ item }: { item: SchoolData }) => {
    const actualIsActive = calculateIsActive(item.lastScanDate, item.isActive);
    
    return (
      <View style={styles.schoolCard}>
        <TouchableOpacity 
          onPress={() => handleCardPress(item)}
          activeOpacity={0.7}
        >
          <View style={styles.schoolHeader}>
            <View style={styles.schoolInfo}>
              <Text style={styles.schoolName}>{item.school}</Text>
              <Text style={styles.schoolLocation}>{item.location}</Text>
              <View style={styles.schoolMeta}>
                <Text style={styles.username}>Username: {item.username}</Text>
                <Text style={[styles.status, { color: actualIsActive ? '#4CAF50' : '#F44336' }]}>
                  {actualIsActive ? '● Active' : '○ Inactive'}
                </Text>
              </View>
            </View>
            <View style={styles.schoolActions}>
              <View style={styles.schoolStats}>
                <Text style={styles.scanCount}>{item.scanCount} scans</Text>
                {item.lastScanDate && (
                  <Text style={styles.lastScan}>Last: {formatDate(item.lastScanDate)}</Text>
                )}
              </View>
            </View>
          </View>

          {/* Compliance Statistics */}
          <View style={styles.complianceStats}>
            <View style={styles.statItem}>
              <View style={[styles.statDot, { backgroundColor: '#4CAF50' }]} />
              <Text style={styles.statText}>{item.complianceStats.green} Green</Text>
            </View>
            <View style={styles.statItem}>
              <View style={[styles.statDot, { backgroundColor: '#FF9800' }]} />
              <Text style={styles.statText}>{item.complianceStats.yellow} Yellow</Text>
            </View>
            <View style={styles.statItem}>
              <View style={[styles.statDot, { backgroundColor: '#F44336' }]} />
              <Text style={styles.statText}>{item.complianceStats.red} Red</Text>
            </View>
          </View>
        </TouchableOpacity>

        {/* Action Buttons */}
        <View style={styles.actionButtons}>
          <TouchableOpacity
            style={styles.editButton}
            onPress={() => handleEditSchool(item)}
            disabled={deleting}
          >
            <Ionicons name="create-outline" size={20} color="#007AFF" />
            <Text style={styles.editButtonText}>Edit</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.deleteButton}
            onPress={() => handleDeleteSchool(item)}
            disabled={deleting}
          >
            <Ionicons name="trash-outline" size={20} color="#F44336" />
            <Text style={styles.deleteButtonText}>Delete</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="large" color="#007AFF" />
        <Text style={styles.loadingText}>Loading school data...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Schools Overview</Text>
        <View style={styles.headerButtons}>
          <TouchableOpacity style={styles.addButton} onPress={handleAddSchool}>
            <Ionicons name="add-outline" size={24} color="#fff" />
          </TouchableOpacity>
        </View>
      </View>
      
      {schools.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyTitle}>No Schools Found</Text>
          <Text style={styles.emptyText}>No schools are currently registered in the system.</Text>
          <TouchableOpacity style={styles.addFirstSchoolButton} onPress={handleAddSchool}>
            <Text style={styles.addFirstSchoolButtonText}>➕ Add First School</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={schools}
          keyExtractor={(item) => item.school}
          renderItem={renderSchoolCard}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* School Management Modal */}
      <SchoolManagementModal
        visible={showManagementModal}
        onClose={() => setShowManagementModal(false)}
        mode={managementMode}
        school={selectedSchoolForEdit}
        onSuccess={handleManagementSuccess}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    paddingTop: theme.spacing[1],
    borderBottomColor: '#e0e0e0',
  },
  headerButtons: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  addButton: {
    backgroundColor: '#007AFF',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 6,
    justifyContent: 'center',
    alignItems: 'center',
  },
  addButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  addFirstSchoolButton: {
    backgroundColor: '#007AFF',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
    marginTop: 16,
  },
  addFirstSchoolButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
  },
  list: {
    padding: 16,
  },
  schoolCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  actionButtons: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
  },
  editButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 6,
    backgroundColor: '#E3F2FD',
    marginRight: 12,
  },
  editButtonText: {
    color: '#007AFF',
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 6,
  },
  deleteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 6,
    backgroundColor: '#FFEBEE',
  },
  deleteButtonText: {
    color: '#F44336',
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 6,
  },
  schoolHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  schoolInfo: {
    flex: 1,
  },
  schoolMeta: {
    marginTop: 4,
  },
  username: {
    fontSize: 12,
    color: '#666',
    marginBottom: 2,
  },
  status: {
    fontSize: 12,
    fontWeight: '500',
  },
  schoolActions: {
    alignItems: 'flex-end',
  },
  schoolName: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  schoolLocation: {
    fontSize: 14,
    color: '#666',
  },
  schoolStats: {
    alignItems: 'flex-end',
  },
  scanCount: {
    fontSize: 16,
    fontWeight: '600',
    color: '#007AFF',
  },
  lastScan: {
    fontSize: 12,
    color: '#666',
    marginTop: 2,
  },
  complianceStats: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 6,
  },
  statText: {
    fontSize: 12,
    color: '#666',
  },
  recentScans: {
    marginTop: 12,
  },
  recentScansTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  scanItem: {
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
    padding: 12,
    marginBottom: 8,
  },
  scanHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  foodName: {
    fontSize: 14,
    fontWeight: '500',
    color: '#333',
    flex: 1,
  },
  complianceBadge: {
    fontSize: 12,
    fontWeight: '600',
  },
  scanDate: {
    fontSize: 12,
    color: '#666',
    marginBottom: 4,
  },
  nutritionInfo: {
    marginTop: 4,
  },
  nutritionText: {
    fontSize: 11,
    color: '#666',
  },
  noScans: {
    fontSize: 14,
    color: '#666',
    fontStyle: 'italic',
    textAlign: 'center',
    padding: 16,
  },
});

export default SchoolsScreen; 