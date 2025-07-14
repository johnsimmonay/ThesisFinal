// LabelCheckMobile/ScanScreen.tsx
import React, { useState } from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
  Alert,
  ScrollView,
  Modal,
  TextInput,
  Dimensions,
  PermissionsAndroid,
  Platform,
} from 'react-native';
import { launchCamera, launchImageLibrary, Asset } from 'react-native-image-picker';
import { scanAPI } from './src/services/api';
import { useAuth } from './src/contexts/AuthContext';
import { storage } from './src/services/api';
import { theme, getComplianceColor, getComplianceEmoji } from './src/styles/theme';
import ReportModal from './src/components/ReportModal';

const { width } = Dimensions.get('window');

const fieldLabels: Record<string, string> = {
  totalCarb: 'Total Carbohydrate (g)',
  sodium: 'Sodium (mg)',
  satFat: 'Saturated Fat (g)',
  transFat: 'Trans Fat (g)',
};

export default function ScanScreen() {
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [result, setResult] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [showManualModal, setShowManualModal] = useState(false);
  const [manualValues, setManualValues] = useState<any>({});
  const [missingFields, setMissingFields] = useState<string[]>([]);
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [productName, setProductName] = useState('');
  const { user } = useAuth();

  const selectPhoto = () => {
    launchImageLibrary({ mediaType: 'photo' }, (resp) => {
      const asset: Asset | undefined = resp.assets?.[0];
      if (asset?.uri) {
        setPhotoUri(asset.uri);
        setResult(null);
      }
    });
  };

  const requestCameraPermission = async () => {
    if (Platform.OS === 'android') {
      try {
        const granted = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.CAMERA,
          {
            title: 'Camera Permission',
            message: 'LabelCheck needs access to your camera to take photos of nutrition labels.',
            buttonNeutral: 'Ask Me Later',
            buttonNegative: 'Cancel',
            buttonPositive: 'OK',
          }
        );
        return granted === PermissionsAndroid.RESULTS.GRANTED;
      } catch (err) {
        Alert.alert('Permission Error', 'Failed to request camera permission.');
        return false;
      }
    }
    // iOS permissions are handled by the library
    return true;
  };

  const takePhoto = async () => {
    const hasPermission = await requestCameraPermission();
    if (!hasPermission) {
      Alert.alert('Camera Permission Denied', 'Please enable camera access in your device settings to take a photo.');
      return;
    }
    launchCamera({ mediaType: 'photo' }, (resp) => {
      if (resp.didCancel) {
        // User cancelled
        return;
      }
      if (resp.errorCode) {
        Alert.alert('Camera Error', resp.errorMessage || 'Failed to open camera.');
        return;
      }
      const asset: Asset | undefined = resp.assets?.[0];
      if (asset?.uri) {
        setPhotoUri(asset.uri);
        setResult(null);
      } else {
        Alert.alert('Camera Error', 'No image was captured.');
      }
    });
  };

  const uploadAndScan = async () => {
    if (!photoUri) return;
    setLoading(true);

    try {
      const data = await scanAPI.scanImage(photoUri);
      setResult(data);
      // If warning and missingFields, show modal
      if (data.warning && data.missingFields) {
        setMissingFields(data.missingFields);
        setShowManualModal(true);
        // Pre-fill manualValues with current result
        const initialManual: any = {};
        data.missingFields.forEach((field: string) => {
          initialManual[field] = '';
        });
        setManualValues(initialManual);
      }
    } catch (error: any) {
      const errorData = error.response?.data;
      console.error('Scan error:', error);
      // Handle specific nutrition label detection errors
      if (errorData?.error === 'No nutrition facts detected') {
        Alert.alert(
          '🔍 No Nutrition Label Found',
          errorData.message,
          [
            {
              text: 'Tips',
              onPress: () => Alert.alert(
                '📸 Photo Tips',
                '• Ensure the nutrition facts panel is fully visible\n• Use good lighting\n• Hold the camera steady\n• Make sure text is clear and readable\n• Avoid shadows or glare'
              )
            },
            { text: 'Try Again', style: 'default' }
          ]
        );
      } else if (errorData?.error === 'Nutrition label unclear') {
        Alert.alert(
          '📷 Image Quality Issue',
          errorData.message,
          [
            {
              text: 'Photo Tips',
              onPress: () => Alert.alert(
                '✨ Better Photo Tips',
                '• Move closer to the nutrition label\n• Ensure good lighting (avoid shadows)\n• Keep the camera steady\n• Clean the camera lens\n• Make sure the label is not wrinkled or damaged'
              )
            },
            { text: 'Retry', style: 'default' }
          ]
        );
      } else {
        // Generic error handling
        Alert.alert(
          'Scan Failed',
          errorData?.message || error.response?.data?.error || 'Failed to scan the image. Please try again.'
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const getNutrientStatus = (value: number | null, category: string) => {
    if (value === null) return 'Not detected';
    return `${value} — ${getComplianceEmoji(category)}`;
  };

  // Handler for manual input change
  const handleManualChange = (field: string, value: string) => {
    setManualValues((prev: any) => ({ ...prev, [field]: value }));
  };

  // Handler for manual input submit
  const handleManualSubmit = () => {
    // Update result with manual values (convert to number)
    const updatedResult = { ...result };
    missingFields.forEach((field) => {
      const val = manualValues[field];
      updatedResult[field] = val !== '' ? parseFloat(val) : null;
    });
    // Remove warning and missingFields
    delete updatedResult.warning;
    delete updatedResult.missingFields;
    setResult(updatedResult);
    setShowManualModal(false);
  };

  // Save result handler
  const handleSaveResult = async () => {
    if (!result) return;
    if (!productName.trim()) {
      Alert.alert('Product name required', 'Please enter the name of the packaged food.');
      return;
    }
    try {
      if (user && user.role !== 'anonymous') {
        // Only update the most recent history entry with the food name
        let patchSuccess = false;
        try {
          const history = await scanAPI.getHistory();
          if (history && history.length > 0) {
            await scanAPI.updateFoodName(history[0].id, productName.trim());
            patchSuccess = true;
          }
        } catch (err) {
          console.error('Error in scanAPI.updateFoodName:', err);
          Alert.alert('Error', 'Failed to update product name in history.');
        }
        if (patchSuccess) {
          Alert.alert('Success', 'Scan result saved to history.');
        }
      } else {
        // Save to guest history in AsyncStorage
        try {
          const prev = await storage.getGuestHistory();
          const newEntry = {
            ...result,
            foodName: productName.trim(),
            timestamp: new Date().toISOString(),
          };
          await storage.saveGuestHistory([newEntry, ...(prev || [])]);
          Alert.alert('Success', 'Scan result saved to history.');
        } catch (err) {
          console.error('Error saving guest history:', err);
          Alert.alert('Error', 'Failed to save result.');
        }
      }
      setShowSaveModal(false);
      setProductName('');
    } catch (error) {
      console.error('Save error:', error);
      Alert.alert('Error', 'Failed to save result.');
    }
  };

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Scan Nutrition Label</Text>
        <Text style={styles.subtitle}>Analyze food compliance instantly</Text>
      </View>

      {/* Photo Section */}
      <View style={styles.photoSection}>
        {photoUri ? (
          <View style={styles.imageContainer}>
            <Image source={{ uri: photoUri }} style={styles.image} />
            <TouchableOpacity style={styles.retakeButton} onPress={() => setPhotoUri(null)}>
              <Text style={styles.retakeButtonText}>🔄 Retake</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.uploadArea}>
            <Text style={styles.uploadIcon}>📷</Text>
            <Text style={styles.uploadTitle}>Take or Select Photo</Text>
            <Text style={styles.uploadSubtitle}>
              {user?.role === 'anonymous' 
                ? 'Take a photo of the nutrition facts panel (camera only)'
                : 'Capture a clear image of the nutrition facts panel'
              }
            </Text>
            
            <View style={styles.uploadButtons}>
              <TouchableOpacity style={styles.uploadButton} onPress={takePhoto}>
                <Text style={styles.uploadButtonText}>📸 Camera</Text>
              </TouchableOpacity>
              {user?.role !== 'anonymous' && (
                <TouchableOpacity style={styles.uploadButton} onPress={selectPhoto}>
                  <Text style={styles.uploadButtonText}>📁 Gallery</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        )}
      </View>

      {/* Scan Button */}
      {photoUri && (
        <View style={styles.scanSection}>
          <TouchableOpacity
            style={[styles.scanButton, loading && styles.disabledButton]}
            onPress={uploadAndScan}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color={theme.colors.white} />
            ) : (
              <Text style={styles.scanButtonText}>🔍 Analyze Nutrition Label</Text>
            )}
          </TouchableOpacity>
        </View>
      )}

      {/* Results Section */}
      {result && (
        <View style={styles.resultsSection}>
          <Text style={styles.resultsTitle}>Analysis Results</Text>
          
          {/* Overall Compliance */}
          <View style={styles.complianceCard}>
            <View style={styles.complianceHeader}>
              <Text style={styles.complianceTitle}>Overall Compliance</Text>
              <View style={[
                styles.complianceBadge,
                { backgroundColor: getComplianceColor(result.category) }
              ]}>
                <Text style={styles.complianceBadgeText}>
                  {getComplianceEmoji(result.category)} {result.category}
                </Text>
              </View>
            </View>
          </View>

          {/* Nutrient Details */}
          <View style={styles.nutrientsCard}>
            <Text style={styles.nutrientsTitle}>Nutritional Values</Text>
            
            {Object.entries(fieldLabels).map(([key, label]) => (
              <View key={key} style={styles.nutrientRow}>
                <Text style={styles.nutrientLabel}>{label}</Text>
                <Text style={styles.nutrientValue}>
                  {getNutrientStatus(result[key], result.detail?.[key] || 'UNKNOWN')}
                </Text>
              </View>
            ))}
          </View>

          {/* Warning for RED category */}
          {result.category === 'RED' && (
            <View style={styles.warningCard}>
              <Text style={styles.warningIcon}>⚠️</Text>
              <Text style={styles.warningTitle}>RED Category Product</Text>
              <Text style={styles.warningText}>
                This product does not meet DepEd nutritional guidelines and should not be sold in school canteens.
              </Text>
              
              {user?.role === 'anonymous' && (
                <TouchableOpacity 
                  style={styles.reportButton} 
                  onPress={() => setShowReportModal(true)}
                >
                  <Text style={styles.reportButtonText}>🚨 Report This Product</Text>
                </TouchableOpacity>
              )}
            </View>
          )}

          {/* Save Button */}
          <TouchableOpacity style={styles.saveButton} onPress={() => setShowSaveModal(true)}>
            <Text style={styles.saveButtonText}>💾 Save to History</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Manual Input Modal */}
      <Modal
        visible={showManualModal}
        animationType="slide"
        transparent={true}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Complete Missing Data</Text>
            <Text style={styles.modalSubtitle}>
              Some nutritional values couldn't be detected. Please enter them manually:
            </Text>
            
            {missingFields.map((field) => (
              <View key={field} style={styles.inputContainer}>
                <Text style={styles.inputLabel}>{fieldLabels[field]}</Text>
                <TextInput
                  style={styles.input}
                  value={manualValues[field] || ''}
                  onChangeText={(value) => handleManualChange(field, value)}
                  placeholder="Enter value"
                  keyboardType="numeric"
                />
              </View>
            ))}
            
            <View style={styles.modalButtons}>
              <TouchableOpacity style={styles.cancelButton} onPress={() => setShowManualModal(false)}>
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.submitButton} onPress={handleManualSubmit}>
                <Text style={styles.submitButtonText}>Submit</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Save Modal */}
      <Modal
        visible={showSaveModal}
        animationType="slide"
        transparent={true}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Save Scan Result</Text>
            <Text style={styles.modalSubtitle}>
              Enter the name of the food product to save it to your history:
            </Text>
            
            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>Product Name</Text>
              <TextInput
                style={styles.input}
                value={productName}
                onChangeText={setProductName}
                placeholder="e.g., Chips Ahoy Cookies"
              />
            </View>
            
            <View style={styles.modalButtons}>
              <TouchableOpacity style={styles.cancelButton} onPress={() => setShowSaveModal(false)}>
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.submitButton} onPress={handleSaveResult}>
                <Text style={styles.submitButtonText}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Report Modal */}
      <ReportModal
        visible={showReportModal}
        onClose={() => setShowReportModal(false)}
        scanResult={result}
        productImage={photoUri || ''}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  header: {
    paddingHorizontal: theme.spacing[6],
    paddingTop: theme.spacing[16],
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
  photoSection: {
    paddingHorizontal: theme.spacing[6],
    paddingVertical: theme.spacing[6],
  },
  imageContainer: {
    alignItems: 'center',
  },
  image: {
    width: width - 48,
    height: 300,
    borderRadius: theme.borderRadius.lg,
    marginBottom: theme.spacing[4],
  } as any,
  retakeButton: {
    backgroundColor: theme.colors.gray100,
    paddingHorizontal: theme.spacing[4],
    paddingVertical: theme.spacing[3],
    borderRadius: theme.borderRadius.md,
  },
  retakeButtonText: {
    fontSize: theme.typography.sm,
    fontWeight: theme.typography.medium,
    color: theme.colors.textSecondary,
  },
  uploadArea: {
    backgroundColor: theme.colors.white,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing[8],
    alignItems: 'center',
    ...theme.shadows.base,
  },
  uploadIcon: {
    fontSize: 48,
    marginBottom: theme.spacing[4],
  },
  uploadTitle: {
    fontSize: theme.typography.xl,
    fontWeight: theme.typography.semibold,
    color: theme.colors.textPrimary,
    marginBottom: theme.spacing[2],
  },
  uploadSubtitle: {
    fontSize: theme.typography.base,
    color: theme.colors.textSecondary,
    textAlign: 'center',
    marginBottom: theme.spacing[6],
  },
  uploadButtons: {
    flexDirection: 'row',
    gap: theme.spacing[4],
  },
  uploadButton: {
    backgroundColor: theme.colors.primary,
    paddingHorizontal: theme.spacing[6],
    paddingVertical: theme.spacing[4],
    borderRadius: theme.borderRadius.md,
    ...theme.shadows.sm,
  },
  uploadButtonText: {
    color: theme.colors.white,
    fontSize: theme.typography.base,
    fontWeight: theme.typography.semibold,
  },
  scanSection: {
    paddingHorizontal: theme.spacing[6],
    paddingBottom: theme.spacing[6],
  },
  scanButton: {
    backgroundColor: theme.colors.primary,
    paddingVertical: theme.spacing[5],
    borderRadius: theme.borderRadius.lg,
    alignItems: 'center',
    ...theme.shadows.base,
  },
  scanButtonText: {
    color: theme.colors.white,
    fontSize: theme.typography.lg,
    fontWeight: theme.typography.semibold,
  },
  disabledButton: {
    opacity: 0.6,
  },
  resultsSection: {
    paddingHorizontal: theme.spacing[6],
    paddingBottom: theme.spacing[8],
  },
  resultsTitle: {
    fontSize: theme.typography.xl,
    fontWeight: theme.typography.bold,
    color: theme.colors.textPrimary,
    marginBottom: theme.spacing[4],
  },
  complianceCard: {
    backgroundColor: theme.colors.white,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing[5],
    marginBottom: theme.spacing[4],
    ...theme.shadows.base,
  },
  complianceHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  complianceTitle: {
    fontSize: theme.typography.lg,
    fontWeight: theme.typography.semibold,
    color: theme.colors.textPrimary,
  },
  complianceBadge: {
    paddingHorizontal: theme.spacing[4],
    paddingVertical: theme.spacing[2],
    borderRadius: theme.borderRadius.full,
  },
  complianceBadgeText: {
    color: theme.colors.white,
    fontSize: theme.typography.sm,
    fontWeight: theme.typography.semibold,
  },
  nutrientsCard: {
    backgroundColor: theme.colors.white,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing[5],
    marginBottom: theme.spacing[4],
    ...theme.shadows.base,
  },
  nutrientsTitle: {
    fontSize: theme.typography.lg,
    fontWeight: theme.typography.semibold,
    color: theme.colors.textPrimary,
    marginBottom: theme.spacing[4],
  },
  nutrientRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: theme.spacing[2],
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.borderLight,
  },
  nutrientLabel: {
    fontSize: theme.typography.base,
    color: theme.colors.textSecondary,
    flex: 1,
  },
  nutrientValue: {
    fontSize: theme.typography.base,
    fontWeight: theme.typography.medium,
    color: theme.colors.textPrimary,
  },
  saveButton: {
    backgroundColor: theme.colors.success,
    paddingVertical: theme.spacing[4],
    borderRadius: theme.borderRadius.lg,
    alignItems: 'center',
    ...theme.shadows.base,
  },
  saveButtonText: {
    color: theme.colors.white,
    fontSize: theme.typography.base,
    fontWeight: theme.typography.semibold,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: theme.colors.white,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing[6],
    marginHorizontal: theme.spacing[4],
    width: width - 32,
    ...theme.shadows.xl,
  },
  modalTitle: {
    fontSize: theme.typography.xl,
    fontWeight: theme.typography.bold,
    color: theme.colors.textPrimary,
    marginBottom: theme.spacing[2],
  },
  modalSubtitle: {
    fontSize: theme.typography.base,
    color: theme.colors.textSecondary,
    marginBottom: theme.spacing[5],
    lineHeight: theme.typography.base * 1.5,
  },
  inputContainer: {
    marginBottom: theme.spacing[4],
  },
  inputLabel: {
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
  modalButtons: {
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
  submitButton: {
    flex: 1,
    backgroundColor: theme.colors.primary,
    paddingVertical: theme.spacing[3],
    borderRadius: theme.borderRadius.md,
    alignItems: 'center',
  },
  submitButtonText: {
    color: theme.colors.white,
    fontSize: theme.typography.base,
    fontWeight: theme.typography.medium,
  },
  warningCard: {
    backgroundColor: theme.colors.error + '10',
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing[5],
    marginBottom: theme.spacing[4],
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
    marginBottom: theme.spacing[4],
  },
  reportButton: {
    backgroundColor: theme.colors.error,
    paddingVertical: theme.spacing[3],
    paddingHorizontal: theme.spacing[6],
    borderRadius: theme.borderRadius.md,
    ...theme.shadows.base,
  },
  reportButtonText: {
    color: theme.colors.white,
    fontSize: theme.typography.base,
    fontWeight: theme.typography.semibold,
  },
});
