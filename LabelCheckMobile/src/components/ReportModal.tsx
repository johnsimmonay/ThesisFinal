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
  Alert,
  Dimensions,
} from 'react-native';
import { theme } from '../styles/theme';
import { scanAPI } from '../services/api';

const { width } = Dimensions.get('window');

interface School {
  school: string;
  location: string;
}

interface ReportModalProps {
  visible: boolean;
  onClose: () => void;
  scanResult: any;
  productImage: string;
}

const ReportModal: React.FC<ReportModalProps> = ({
  visible,
  onClose,
  scanResult,
  productImage,
}) => {
  const [reporterName, setReporterName] = useState('');
  const [schoolName, setSchoolName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [productName, setProductName] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [schools, setSchools] = useState<School[]>([]);
  const [filteredSchools, setFilteredSchools] = useState<School[]>([]);
  const [showSchoolDropdown, setShowSchoolDropdown] = useState(false);
  const [loading, setLoading] = useState(false);
  const [searching, setSearching] = useState(false);

  // Load schools on mount
  useEffect(() => {
    loadSchools();
  }, []);

  // Filter schools based on search query
  useEffect(() => {
    if (searchQuery.length >= 2) {
      setSearching(true);
      searchSchools(searchQuery);
    } else {
      setFilteredSchools([]);
      setShowSchoolDropdown(false);
    }
  }, [searchQuery]);

  const loadSchools = async () => {
    try {
      const response = await scanAPI.getSchools();
      setSchools(response);
    } catch (error) {
      console.error('Error loading schools:', error);
    }
  };

  const searchSchools = async (query: string) => {
    try {
      const response = await scanAPI.searchSchools(query);
      setFilteredSchools(response);
      setShowSchoolDropdown(true);
    } catch (error) {
      console.error('Error searching schools:', error);
    } finally {
      setSearching(false);
    }
  };

  const selectSchool = (school: School) => {
    setSchoolName(school.school);
    setSearchQuery(school.school);
    setShowSchoolDropdown(false);
  };

  const validatePhoneNumber = (phone: string) => {
    const phoneRegex = /^(\+63|0)9\d{9}$/;
    return phoneRegex.test(phone);
  };

  const handleSubmit = async () => {
    // Validation
    if (!schoolName.trim()) {
      Alert.alert('Error', 'Please select a school');
      return;
    }

    if (!phoneNumber.trim()) {
      Alert.alert('Error', 'Please enter your phone number');
      return;
    }

    if (!validatePhoneNumber(phoneNumber)) {
      Alert.alert(
        'Invalid Phone Number',
        'Please enter a valid Philippine phone number (e.g., +639123456789 or 09123456789)'
      );
      return;
    }

    if (!productName.trim()) {
      Alert.alert('Error', 'Please enter the product name');
      return;
    }

    setLoading(true);

    try {
      // Create form data for image upload
      const formData = new FormData();
      formData.append('reporterName', reporterName);
      formData.append('schoolName', schoolName);
      formData.append('phoneNumber', phoneNumber);
      formData.append('productName', productName);
      formData.append('scanResult', JSON.stringify(scanResult));
      
      // Add image file
      const imageFile = {
        uri: productImage,
        type: 'image/jpeg',
        name: 'product-image.jpg',
      };
      formData.append('image', imageFile as any);

      await scanAPI.submitReport(formData);

      Alert.alert(
        'Report Submitted',
        'Thank you for your report. Our team will review it and take appropriate action.',
        [
          {
            text: 'OK',
            onPress: () => {
              onClose();
              // Reset form
              setReporterName('');
              setSchoolName('');
              setPhoneNumber('');
              setSearchQuery('');
            },
          },
        ]
      );
    } catch (error: any) {
      console.error('Error submitting report:', error);
      Alert.alert(
        'Submission Failed',
        error.response?.data?.error || 'Failed to submit report. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    if (loading) return; // Prevent closing while submitting
    
    Alert.alert(
      'Cancel Report',
      'Are you sure you want to cancel? Your report will not be submitted.',
      [
        { text: 'Continue Editing', style: 'cancel' },
        { text: 'Cancel Report', style: 'destructive', onPress: onClose },
      ]
    );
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
              <Text style={styles.title}>Report Non-Compliant Product</Text>
              <Text style={styles.subtitle}>
                Help maintain food safety standards by reporting RED category products
              </Text>
            </View>

            {/* Warning Message */}
            <View style={styles.warningCard}>
              <Text style={styles.warningIcon}>⚠️</Text>
              <Text style={styles.warningTitle}>RED Category Product Detected</Text>
              <Text style={styles.warningText}>
                This product does not meet DepEd nutritional guidelines and should not be sold in school canteens.
              </Text>
            </View>

            {/* Form */}
            <View style={styles.form}>
              {/* Reporter Name (Optional) */}
              <View style={styles.inputContainer}>
                <Text style={styles.label}>Your Name (Optional)</Text>
                <TextInput
                  style={styles.input}
                  value={reporterName}
                  onChangeText={setReporterName}
                  placeholder="Enter your name"
                  placeholderTextColor={theme.colors.textTertiary}
                />
              </View>

              {/* School Selection */}
              <View style={styles.inputContainer}>
                <Text style={styles.label}>School Name *</Text>
                <TextInput
                  style={styles.input}
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  placeholder="Search for a school..."
                  placeholderTextColor={theme.colors.textTertiary}
                />
                {searching && (
                  <View style={styles.searchingContainer}>
                    <ActivityIndicator size="small" color={theme.colors.primary} />
                    <Text style={styles.searchingText}>Searching...</Text>
                  </View>
                )}
                
                {/* School Dropdown */}
                {showSchoolDropdown && filteredSchools.length > 0 && (
                  <View style={styles.dropdown}>
                    {filteredSchools.map((school, index) => (
                      <TouchableOpacity
                        key={index}
                        style={styles.dropdownItem}
                        onPress={() => selectSchool(school)}
                      >
                        <Text style={styles.dropdownSchoolName}>{school.school}</Text>
                        <Text style={styles.dropdownLocation}>{school.location}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}
              </View>

              {/* Phone Number */}
              <View style={styles.inputContainer}>
                <Text style={styles.label}>Phone Number *</Text>
                <TextInput
                  style={styles.input}
                  value={phoneNumber}
                  onChangeText={setPhoneNumber}
                  placeholder="+639123456789 or 09123456789"
                  placeholderTextColor={theme.colors.textTertiary}
                  keyboardType="phone-pad"
                />
                <Text style={styles.helperText}>
                  Enter a valid Philippine mobile number
                </Text>
              </View>

              {/* Product Name */}
              <View style={styles.inputContainer}>
                <Text style={styles.label}>Product Name *</Text>
                <TextInput
                  style={styles.input}
                  value={productName}
                  onChangeText={setProductName}
                  placeholder="Enter the name of the product"
                  placeholderTextColor={theme.colors.textTertiary}
                />
              </View>

              {/* Product Image Preview */}
              <View style={styles.imageContainer}>
                <Text style={styles.label}>Product Image</Text>
                <View style={styles.imagePreview}>
                  <Text style={styles.imageText}>📷 Product Image Attached</Text>
                </View>
              </View>

              {/* Submit Button */}
              <TouchableOpacity
                style={[styles.submitButton, loading && styles.disabledButton]}
                onPress={handleSubmit}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color={theme.colors.white} />
                ) : (
                  <Text style={styles.submitButtonText}>Submit Report</Text>
                )}
              </TouchableOpacity>

              {/* Cancel Button */}
              <TouchableOpacity
                style={styles.cancelButton}
                onPress={handleClose}
                disabled={loading}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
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
  warningCard: {
    backgroundColor: theme.colors.error + '10',
    margin: theme.spacing[6],
    padding: theme.spacing[4],
    borderRadius: theme.borderRadius.md,
    borderLeftWidth: 4,
    borderLeftColor: theme.colors.error,
    alignItems: 'center',
  },
  warningIcon: {
    fontSize: 32,
    marginBottom: theme.spacing[2],
  },
  warningTitle: {
    fontSize: theme.typography.lg,
    fontWeight: theme.typography.semibold,
    color: theme.colors.error,
    marginBottom: theme.spacing[2],
    textAlign: 'center',
  },
  warningText: {
    fontSize: theme.typography.base,
    color: theme.colors.textSecondary,
    textAlign: 'center',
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
  searchingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: theme.spacing[2],
  },
  searchingText: {
    fontSize: theme.typography.sm,
    color: theme.colors.textSecondary,
    marginLeft: theme.spacing[2],
  },
  dropdown: {
    backgroundColor: theme.colors.white,
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    marginTop: theme.spacing[2],
    maxHeight: 200,
  },
  dropdownItem: {
    padding: theme.spacing[3],
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.borderLight,
  },
  dropdownSchoolName: {
    fontSize: theme.typography.base,
    fontWeight: theme.typography.medium,
    color: theme.colors.textPrimary,
    marginBottom: theme.spacing[1],
  },
  dropdownLocation: {
    fontSize: theme.typography.sm,
    color: theme.colors.textSecondary,
  },
  imageContainer: {
    marginBottom: theme.spacing[4],
  },
  imagePreview: {
    backgroundColor: theme.colors.gray50,
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing[4],
    alignItems: 'center',
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  imageText: {
    fontSize: theme.typography.base,
    color: theme.colors.textSecondary,
  },
  submitButton: {
    backgroundColor: theme.colors.error,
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

export default ReportModal; 