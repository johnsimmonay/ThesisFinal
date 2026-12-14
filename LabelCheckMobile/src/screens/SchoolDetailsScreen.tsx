import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import { Alert } from '../utils/alert';
import { useNavigation, useRoute, RouteProp, CommonActions } from '@react-navigation/native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { authAPI } from '../services/api';
import theme from '../styles/theme';

interface SchoolData {
  id: number;
  username: string;
  school: string;
  location: string;
  schoolHead?: string;
  teacherInCharge?: string;
  isActive: boolean;
  createdAt: string;
  scanCount: number;
  lastScanDate: string | null;
}

type SchoolDetailsRouteParams = {
  schoolId: number;
  schoolName: string;
};

const SchoolDetailsScreen: React.FC = () => {
  const navigation = useNavigation();
  const route = useRoute<RouteProp<{ params: SchoolDetailsRouteParams }, 'params'>>();
  const { schoolId, schoolName } = route.params || {};

  const [school, setSchool] = useState<SchoolData | null>(null);
  const [loading, setLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  // Form fields
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [schoolNameField, setSchoolNameField] = useState('');
  const [location, setLocation] = useState('');
  const [schoolHead, setSchoolHead] = useState('');
  const [teacherInCharge, setTeacherInCharge] = useState('');
  const [isActive, setIsActive] = useState(true);

  useEffect(() => {
    fetchSchoolDetails();
  }, [schoolId]);

  const fetchSchoolDetails = async () => {
    setLoading(true);
    try {
      const schoolData = await authAPI.getSchoolDetails(schoolId);
      setSchool(schoolData);
      // Populate form fields
      setUsername(schoolData.username || '');
      setPassword(''); // Don't fetch actual password, it's hashed
      setSchoolNameField(schoolData.school || '');
      setLocation(schoolData.location || '');
      setSchoolHead(schoolData.schoolHead || '');
      setTeacherInCharge(schoolData.teacherInCharge || '');
      setIsActive(schoolData.isActive !== undefined ? schoolData.isActive : true);
    } catch (error) {
      console.error('Error fetching school details:', error);
      Alert.alert('Error', 'Failed to load school details');
    } finally {
      setLoading(false);
    }
  };

  const calculateIsActive = (lastScanDate: string | null): boolean => {
    if (!lastScanDate) return false;
    const lastScan = new Date(lastScanDate);
    const now = new Date();
    const daysDiff = (now.getTime() - lastScan.getTime()) / (1000 * 60 * 60 * 24);
    return daysDiff <= 45;
  };

  const handleSave = async () => {
    if (!school) return;

    setSaving(true);
    try {
      const updateData: any = {
        username: username.trim(),
        school: schoolNameField.trim(),
        location: location.trim(),
        schoolHead: schoolHead.trim(),
        teacherInCharge: teacherInCharge.trim(),
        isActive: isActive,
      };
      
      // Only include password if it was changed (not empty)
      if (password.trim()) {
        updateData.password = password.trim();
      }
      
      await authAPI.updateSchool(school.id, updateData);
      Alert.alert('Success', 'School details updated successfully');
      setIsEditing(false);
      setPassword(''); // Clear password field after save
      setShowPassword(false);
      fetchSchoolDetails();
    } catch (error) {
      console.error('Error updating school:', error);
      Alert.alert('Error', 'Failed to update school details');
    } finally {
      setSaving(false);
    }
  };

  const handleShowScanHistory = () => {
    // Navigate to History screen (which is the "Scan" tab for superadmin)
    // Use getParent to navigate to the tab navigator
    const parent = navigation.getParent();
    if (parent) {
      (parent as any).navigate('Scan', { 
        preSelectedSchool: school?.school 
      });
    } else {
      // Fallback: use navigation directly
      (navigation as any).navigate('Scan', { 
        preSelectedSchool: school?.school 
      });
    }
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
        <Text style={styles.loadingText}>Loading school details...</Text>
      </View>
    );
  }

  if (!school) {
    return (
      <View style={styles.container}>
        <Text style={styles.errorText}>School not found</Text>
        <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
          <Text style={styles.backButtonText}>Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // Calculate active status based on last scan
  const actualIsActive = calculateIsActive(school.lastScanDate) && school.isActive;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
          <Text style={styles.backButtonText}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>School Details</Text>
        {!isEditing ? (
          <TouchableOpacity
            style={styles.editIconButton}
            onPress={() => setIsEditing(true)}
          >
            <Text style={styles.editIconText}>✏️</Text>
          </TouchableOpacity>
        ) : (
          <View style={styles.editIconButton} />
        )}
      </View>

      <ScrollView style={styles.content} contentContainerStyle={styles.contentContainer}>
        <View style={styles.section}>
          <Text style={styles.label}>School Name</Text>
          {isEditing ? (
            <TextInput
              style={styles.input}
              value={schoolNameField}
              onChangeText={setSchoolNameField}
              placeholder="Enter school name"
            />
          ) : (
            <Text style={styles.value}>{school.school || 'N/A'}</Text>
          )}
        </View>

        <View style={styles.section}>
          <Text style={styles.label}>Username</Text>
          {isEditing ? (
            <TextInput
              style={styles.input}
              value={username}
              onChangeText={setUsername}
              placeholder="Enter username"
            />
          ) : (
            <Text style={styles.value}>{school.username || 'N/A'}</Text>
          )}
        </View>

        <View style={styles.section}>
          <Text style={styles.label}>Password</Text>
          {isEditing ? (
            <View style={styles.passwordContainer}>
              <TextInput
                style={styles.passwordInput}
                value={password}
                onChangeText={setPassword}
                placeholder="Leave blank to keep current password"
                placeholderTextColor={theme.colors.textTertiary}
                secureTextEntry={!showPassword}
                autoCapitalize="none"
              />
              <TouchableOpacity
                style={styles.passwordToggle}
                onPress={() => setShowPassword(!showPassword)}
              >
                <Ionicons
                  name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                  size={20}
                  color={theme.colors.textSecondary}
                />
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.passwordDisplayContainer}>
              <Text style={styles.passwordDisplay}>••••••••</Text>
            </View>
          )}
        </View>

        <View style={styles.section}>
          <Text style={styles.label}>Location</Text>
          {isEditing ? (
            <TextInput
              style={styles.input}
              value={location}
              onChangeText={setLocation}
              placeholder="Enter location"
            />
          ) : (
            <Text style={styles.value}>{school.location || 'N/A'}</Text>
          )}
        </View>

        <View style={styles.section}>
          <Text style={styles.label}>School Head / Principal</Text>
          {isEditing ? (
            <TextInput
              style={styles.input}
              value={schoolHead}
              onChangeText={setSchoolHead}
              placeholder="Enter school head name"
            />
          ) : (
            <Text style={styles.value}>{school.schoolHead || 'N/A'}</Text>
          )}
        </View>

        <View style={styles.section}>
          <Text style={styles.label}>Teacher-in-Charge of Canteen</Text>
          {isEditing ? (
            <TextInput
              style={styles.input}
              value={teacherInCharge}
              onChangeText={setTeacherInCharge}
              placeholder="Enter teacher-in-charge name"
            />
          ) : (
            <Text style={styles.value}>{school.teacherInCharge || 'N/A'}</Text>
          )}
        </View>

        <View style={styles.section}>
          <Text style={styles.label}>Status</Text>
          <View style={styles.statusContainer}>
            <View style={[styles.statusDot, { backgroundColor: actualIsActive ? '#4CAF50' : '#F44336' }]} />
            <Text style={[styles.statusText, { color: actualIsActive ? '#4CAF50' : '#F44336' }]}>
              {actualIsActive ? 'Active' : 'Inactive'}
            </Text>
            {!actualIsActive && school.lastScanDate && (
              <Text style={styles.statusNote}>
                (Last scan was more than 45 days ago)
              </Text>
            )}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.label}>Total Scans</Text>
          <Text style={styles.value}>{school.scanCount || 0}</Text>
        </View>

        {school.lastScanDate && (
          <View style={styles.section}>
            <Text style={styles.label}>Last Scan</Text>
            <Text style={styles.value}>
              {new Date(school.lastScanDate).toLocaleString()}
            </Text>
          </View>
        )}

        <View style={styles.section}>
          <Text style={styles.label}>Created At</Text>
          <Text style={styles.value}>
            {new Date(school.createdAt).toLocaleDateString()}
          </Text>
        </View>

        {isEditing && (
          <View style={styles.editActions}>
            <TouchableOpacity
              style={styles.cancelButton}
              onPress={() => {
                setIsEditing(false);
                // Reset form fields
                if (school) {
                  setUsername(school.username || '');
                  setPassword('');
                  setShowPassword(false);
                  setSchoolNameField(school.school || '');
                  setLocation(school.location || '');
                  setSchoolHead(school.schoolHead || '');
                  setTeacherInCharge(school.teacherInCharge || '');
                  setIsActive(school.isActive);
                }
              }}
            >
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.saveButton, saving && styles.saveButtonDisabled]}
              onPress={handleSave}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator size="small" color={theme.colors.white} />
              ) : (
                <Text style={styles.saveButtonText}>Save</Text>
              )}
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>

      {!isEditing && (
        <View style={styles.footer}>
          <TouchableOpacity
            style={styles.showHistoryButton}
            onPress={handleShowScanHistory}
          >
            <Text style={styles.showHistoryButtonText}>Show Scan History</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: theme.spacing[6],
    paddingTop: theme.spacing[2],
    paddingBottom: theme.spacing[4],
    backgroundColor: theme.colors.white,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.borderLight,
  },
  backButton: {
    paddingVertical: theme.spacing[2],
    paddingHorizontal: theme.spacing[2],
  },
  backButtonText: {
    fontSize: theme.typography.base,
    color: theme.colors.primary,
    fontWeight: theme.typography.medium,
  },
  headerTitle: {
    fontSize: theme.typography['2xl'],
    fontWeight: theme.typography.bold,
    color: theme.colors.textPrimary,
    flex: 1,
    textAlign: 'center',
  },
  editIconButton: {
    padding: theme.spacing[2],
    width: 40,
    alignItems: 'center',
  },
  editIconText: {
    fontSize: 20,
  },
  content: {
    flex: 1,
  },
  contentContainer: {
    padding: theme.spacing[6],
  },
  section: {
    marginBottom: theme.spacing[6],
  },
  label: {
    fontSize: theme.typography.sm,
    fontWeight: theme.typography.medium,
    color: theme.colors.textSecondary,
    marginBottom: theme.spacing[2],
  },
  value: {
    fontSize: theme.typography.base,
    color: theme.colors.textPrimary,
    paddingVertical: theme.spacing[2],
  },
  input: {
    backgroundColor: theme.colors.gray50,
    borderRadius: theme.borderRadius.md,
    paddingHorizontal: theme.spacing[4],
    paddingVertical: theme.spacing[3],
    fontSize: theme.typography.base,
    color: theme.colors.textPrimary,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  passwordContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.gray50,
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  passwordInput: {
    flex: 1,
    paddingHorizontal: theme.spacing[4],
    paddingVertical: theme.spacing[3],
    fontSize: theme.typography.base,
    color: theme.colors.textPrimary,
  },
  passwordToggle: {
    paddingHorizontal: theme.spacing[3],
    paddingVertical: theme.spacing[3],
    justifyContent: 'center',
    alignItems: 'center',
  },
  passwordDisplayContainer: {
    paddingVertical: theme.spacing[2],
  },
  passwordDisplay: {
    fontSize: theme.typography.base,
    color: theme.colors.textPrimary,
    letterSpacing: 2,
    fontFamily: 'monospace',
  },
  statusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: theme.spacing[2],
  },
  statusDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginRight: theme.spacing[2],
  },
  statusText: {
    fontSize: theme.typography.base,
    fontWeight: theme.typography.semibold,
    marginRight: theme.spacing[2],
  },
  statusNote: {
    fontSize: theme.typography.sm,
    color: theme.colors.textSecondary,
    fontStyle: 'italic',
  },
  editActions: {
    flexDirection: 'row',
    gap: theme.spacing[3],
    marginTop: theme.spacing[4],
  },
  cancelButton: {
    flex: 1,
    backgroundColor: theme.colors.gray100,
    paddingVertical: theme.spacing[3],
    borderRadius: theme.borderRadius.md,
    alignItems: 'center',
  },
  cancelButtonText: {
    color: theme.colors.textSecondary,
    fontSize: theme.typography.base,
    fontWeight: theme.typography.medium,
  },
  saveButton: {
    flex: 1,
    backgroundColor: theme.colors.primary,
    paddingVertical: theme.spacing[3],
    borderRadius: theme.borderRadius.md,
    alignItems: 'center',
  },
  saveButtonDisabled: {
    opacity: 0.6,
  },
  saveButtonText: {
    color: theme.colors.white,
    fontSize: theme.typography.base,
    fontWeight: theme.typography.medium,
  },
  footer: {
    padding: theme.spacing[6],
    backgroundColor: theme.colors.white,
    borderTopWidth: 1,
    borderTopColor: theme.colors.borderLight,
  },
  showHistoryButton: {
    backgroundColor: theme.colors.primary,
    paddingVertical: theme.spacing[4],
    borderRadius: theme.borderRadius.md,
    alignItems: 'center',
  },
  showHistoryButtonText: {
    color: theme.colors.white,
    fontSize: theme.typography.base,
    fontWeight: theme.typography.semibold,
  },
  loadingText: {
    marginTop: theme.spacing[4],
    fontSize: theme.typography.base,
    color: theme.colors.textSecondary,
    textAlign: 'center',
  },
  errorText: {
    fontSize: theme.typography.base,
    color: theme.colors.error || '#ef4444',
    textAlign: 'center',
    marginBottom: theme.spacing[4],
  },
});

export default SchoolDetailsScreen;

