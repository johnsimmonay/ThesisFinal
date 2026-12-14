import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  Modal,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  ActivityIndicator,
  Dimensions,
  Switch,
} from 'react-native';
import { Alert } from '../utils/alert';
import { theme } from '../styles/theme';
import { authAPI } from '../services/api';

const { width } = Dimensions.get('window');

interface School {
  id: number;
  username: string;
  school: string;
  location: string | null;
  schoolHead?: string;
  teacherInCharge?: string;
  isActive: boolean;
  createdAt: string;
}

interface SchoolManagementModalProps {
  visible: boolean;
  onClose: () => void;
  mode: 'add' | 'edit';
  school?: School | null;
  onSuccess: () => void;
}

const SchoolManagementModal: React.FC<SchoolManagementModalProps> = ({
  visible,
  onClose,
  mode,
  school,
  onSuccess,
}) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [schoolName, setSchoolName] = useState('');
  const [location, setLocation] = useState('');
  const [schoolHead, setSchoolHead] = useState('');
  const [teacherInCharge, setTeacherInCharge] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [loading, setLoading] = useState(false);

  // Initialize form when school data changes
  useEffect(() => {
    if (school && mode === 'edit') {
      setUsername(school.username);
      setPassword(''); // Don't show existing password
      setSchoolName(school.school);
      setLocation(school.location || '');
      setSchoolHead(school.schoolHead || '');
      setTeacherInCharge(school.teacherInCharge || '');
      setIsActive(school.isActive);
    } else {
      // Reset form for add mode
      setUsername('');
      setPassword('');
      setSchoolName('');
      setLocation('');
      setSchoolHead('');
      setTeacherInCharge('');
      setIsActive(true);
    }
  }, [school, mode]);

  const handleSubmit = async () => {
    // Validation
    if (!username.trim()) {
      Alert.alert('Error', 'Username is required');
      return;
    }

    if (mode === 'add' && !password.trim()) {
      Alert.alert('Error', 'Password is required');
      return;
    }

    if (!schoolName.trim()) {
      Alert.alert('Error', 'School name is required');
      return;
    }

    setLoading(true);

    try {
      const schoolData: any = {
        username: username.trim(),
        school: schoolName.trim(),
        location: location.trim() || null,
        schoolHead: schoolHead.trim() || null,
        teacherInCharge: teacherInCharge.trim() || null,
        isActive,
      };

      if (mode === 'add') {
        schoolData.password = password;
        await authAPI.addSchool(schoolData);
        Alert.alert('Success', 'School added successfully');
      } else {
        if (password.trim()) {
          schoolData.password = password;
        }
        await authAPI.updateSchool(school!.id, schoolData);
        Alert.alert('Success', 'School updated successfully');
      }

      onSuccess();
      onClose();
    } catch (error: any) {
      console.error('Error managing school:', error);
      Alert.alert(
        'Error',
        error.response?.data?.error || 'Failed to manage school. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = () => {
    if (!school) return;

    Alert.alert(
      'Delete School',
      `Are you sure you want to delete "${school.school}"? This action cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setLoading(true);
            try {
              await authAPI.deleteSchool(school.id);
              Alert.alert('Success', 'School deleted successfully');
              onSuccess();
              onClose();
            } catch (error: any) {
              console.error('Error deleting school:', error);
              Alert.alert(
                'Error',
                error.response?.data?.error || 'Failed to delete school. Please try again.'
              );
            } finally {
              setLoading(false);
            }
          },
        },
      ]
    );
  };

  const handleClose = () => {
    if (loading) return;
    onClose();
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={handleClose}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <ScrollView showsVerticalScrollIndicator={false}>
            {/* Header */}
            <View style={styles.header}>
              <Text style={styles.title}>
                {mode === 'add' ? 'Add New School' : 'Edit School'}
              </Text>
              <Text style={styles.subtitle}>
                {mode === 'add' 
                  ? 'Create a new school account with admin access'
                  : 'Update school information and settings'
                }
              </Text>
            </View>

            {/* Form */}
            <View style={styles.form}>
              {/* Username */}
              <View style={styles.inputContainer}>
                <Text style={styles.label}>Username *</Text>
                <TextInput
                  style={styles.input}
                  value={username}
                  onChangeText={setUsername}
                  placeholder="Enter username"
                  placeholderTextColor={theme.colors.textTertiary}
                  autoCapitalize="none"
                  editable={!loading}
                />
              </View>

              {/* Password */}
              <View style={styles.inputContainer}>
                <Text style={styles.label}>
                  Password {mode === 'edit' ? '(leave blank to keep current)' : '*'}
                </Text>
                <TextInput
                  style={styles.input}
                  value={password}
                  onChangeText={setPassword}
                  placeholder={mode === 'add' ? 'Enter password' : 'Enter new password'}
                  placeholderTextColor={theme.colors.textTertiary}
                  secureTextEntry
                  editable={!loading}
                />
              </View>

              {/* School Name */}
              <View style={styles.inputContainer}>
                <Text style={styles.label}>School Name *</Text>
                <TextInput
                  style={styles.input}
                  value={schoolName}
                  onChangeText={setSchoolName}
                  placeholder="Enter school name"
                  placeholderTextColor={theme.colors.textTertiary}
                  editable={!loading}
                />
              </View>

              {/* Location */}
              <View style={styles.inputContainer}>
                <Text style={styles.label}>Location Coordinates</Text>
                <TextInput
                  style={styles.input}
                  value={location}
                  onChangeText={setLocation}
                  placeholder="latitude,longitude (e.g., 14.0976,121.3311)"
                  placeholderTextColor={theme.colors.textTertiary}
                  editable={!loading}
                />
                <Text style={styles.helperText}>
                  Optional: Used for location validation in reports
                </Text>
              </View>

              {/* School Head / Principal */}
              <View style={styles.inputContainer}>
                <Text style={styles.label}>School Head / Principal</Text>
                <TextInput
                  style={styles.input}
                  value={schoolHead}
                  onChangeText={setSchoolHead}
                  placeholder="Enter school head name"
                  placeholderTextColor={theme.colors.textTertiary}
                  editable={!loading}
                />
              </View>

              {/* Teacher-in-Charge of Canteen */}
              <View style={styles.inputContainer}>
                <Text style={styles.label}>Teacher-in-Charge of Canteen</Text>
                <TextInput
                  style={styles.input}
                  value={teacherInCharge}
                  onChangeText={setTeacherInCharge}
                  placeholder="Enter teacher-in-charge name"
                  placeholderTextColor={theme.colors.textTertiary}
                  editable={!loading}
                />
              </View>

              {/* Active Status */}
              <View style={styles.switchContainer}>
                <Text style={styles.label}>Active Status</Text>
                <View style={styles.switchRow}>
                  <Text style={styles.switchLabel}>
                    {isActive ? 'Active' : 'Inactive'}
                  </Text>
                  <Switch
                    value={isActive}
                    onValueChange={setIsActive}
                    trackColor={{ false: theme.colors.gray300, true: theme.colors.primary }}
                    thumbColor={theme.colors.white}
                    disabled={loading}
                  />
                </View>
                <Text style={styles.helperText}>
                  Inactive schools cannot login but retain their data
                </Text>
              </View>

              {/* Action Buttons */}
              <View style={styles.buttonContainer}>
                <TouchableOpacity
                  style={[styles.submitButton, loading && styles.disabledButton]}
                  onPress={handleSubmit}
                  disabled={loading}
                >
                  {loading ? (
                    <ActivityIndicator color={theme.colors.white} />
                  ) : (
                    <Text style={styles.submitButtonText}>
                      {mode === 'add' ? 'Add School' : 'Update School'}
                    </Text>
                  )}
                </TouchableOpacity>

                {mode === 'edit' && (
                  <TouchableOpacity
                    style={[styles.deleteButton, loading && styles.disabledButton]}
                    onPress={handleDelete}
                    disabled={loading}
                  >
                    <Text style={styles.deleteButtonText}>Delete School</Text>
                  </TouchableOpacity>
                )}

                <TouchableOpacity
                  style={styles.cancelButton}
                  onPress={handleClose}
                  disabled={loading}
                >
                  <Text style={styles.cancelButtonText}>Cancel</Text>
                </TouchableOpacity>
              </View>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: theme.colors.white,
    borderRadius: theme.borderRadius.lg,
    marginHorizontal: theme.spacing[4],
    width: width - 32,
    maxHeight: '90%',
    ...theme.shadows.xl,
  },
  header: {
    padding: theme.spacing[6],
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.borderLight,
  },
  title: {
    fontSize: theme.typography.xl,
    fontWeight: theme.typography.bold,
    color: theme.colors.textPrimary,
    marginBottom: theme.spacing[2],
  },
  subtitle: {
    fontSize: theme.typography.base,
    color: theme.colors.textSecondary,
    lineHeight: theme.typography.base * 1.5,
  },
  form: {
    padding: theme.spacing[6],
  },
  inputContainer: {
    marginBottom: theme.spacing[4],
  },
  label: {
    fontSize: theme.typography.sm,
    fontWeight: theme.typography.medium,
    color: theme.colors.textPrimary,
    marginBottom: theme.spacing[2],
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
  helperText: {
    fontSize: theme.typography.xs,
    color: theme.colors.textTertiary,
    marginTop: theme.spacing[1],
  },
  switchContainer: {
    marginBottom: theme.spacing[4],
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: theme.spacing[2],
  },
  switchLabel: {
    fontSize: theme.typography.base,
    color: theme.colors.textPrimary,
  },
  buttonContainer: {
    marginTop: theme.spacing[4],
  },
  submitButton: {
    backgroundColor: theme.colors.primary,
    paddingVertical: theme.spacing[4],
    borderRadius: theme.borderRadius.lg,
    alignItems: 'center',
    marginBottom: theme.spacing[3],
    ...theme.shadows.base,
  },
  submitButtonText: {
    color: theme.colors.white,
    fontSize: theme.typography.base,
    fontWeight: theme.typography.semibold,
  },
  deleteButton: {
    backgroundColor: theme.colors.error,
    paddingVertical: theme.spacing[3],
    borderRadius: theme.borderRadius.lg,
    alignItems: 'center',
    marginBottom: theme.spacing[3],
  },
  deleteButtonText: {
    color: theme.colors.white,
    fontSize: theme.typography.base,
    fontWeight: theme.typography.medium,
  },
  disabledButton: {
    opacity: 0.6,
  },
  cancelButton: {
    backgroundColor: theme.colors.gray100,
    paddingVertical: theme.spacing[3],
    borderRadius: theme.borderRadius.lg,
    alignItems: 'center',
  },
  cancelButtonText: {
    color: theme.colors.textSecondary,
    fontSize: theme.typography.base,
    fontWeight: theme.typography.medium,
  },
});

export default SchoolManagementModal; 