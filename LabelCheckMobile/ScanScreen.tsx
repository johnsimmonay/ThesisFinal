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
import { useLanguage } from './src/contexts/LanguageContext';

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
  const [productCategory, setProductCategory] = useState<string>('');
  const { user } = useAuth();
  const { t } = useLanguage();

  // Track if a backend history entry was created for this scan (implicit via /scan)
  // We infer and clean up on cancel by deleting the most recent history item without a name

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
            message: t('cameraRationale'),
            buttonNeutral: t('askMeLater'),
            buttonNegative: 'Cancel',
            buttonPositive: 'OK',
          }
        );
        return granted === PermissionsAndroid.RESULTS.GRANTED;
      } catch (err) {
        Alert.alert('Permission Error', t('failedRequestCamera'));
        return false;
      }
    }
    // iOS permissions are handled by the library
    return true;
  };

  const takePhoto = async () => {
    const hasPermission = await requestCameraPermission();
    if (!hasPermission) {
      Alert.alert(t('cameraDeniedTitle'), t('cameraDeniedMsg'));
      return;
    }
    launchCamera({ mediaType: 'photo' }, (resp) => {
      if (resp.didCancel) {
        // User cancelled
        return;
      }
      if (resp.errorCode) {
        Alert.alert('Camera Error', resp.errorMessage || t('failedOpenCamera'));
        return;
      }
      const asset: Asset | undefined = resp.assets?.[0];
      if (asset?.uri) {
        setPhotoUri(asset.uri);
        setResult(null);
      } else {
        Alert.alert('Camera Error', t('noImageCaptured'));
      }
    });
  };

  const uploadAndScan = async () => {
    if (!photoUri) return;
    setLoading(true);

    try {
      const data = await scanAPI.scanImage(photoUri);
      setResult(data);
      // Ensure no history persists until user explicitly saves (Option A)
      if (user && user.role !== 'anonymous') {
        // Authenticated: cleanup any auto-saved unnamed backend entry
        try {
          const history = await scanAPI.getHistory();
          if (history && history.length > 0) {
            const latest = history[0];
            if (!latest.foodName) {
              await scanAPI.deleteHistoryBulk([latest.id]);
            }
          }
        } catch (cleanupErr) {
          console.warn('Post-scan cleanup of auto-saved history failed:', cleanupErr);
        }
      } else {
        // Guest: ensure there are no unnamed local entries lingering
        try {
          const guestHistory = await storage.getGuestHistory();
          if (guestHistory && guestHistory.length > 0) {
            const latestGuest = guestHistory[0];
            if (!latestGuest.foodName) {
              const updated = guestHistory.slice(1);
              await storage.saveGuestHistory(updated);
            }
          }
        } catch (cleanupErr) {
          console.warn('Post-scan guest history cleanup failed:', cleanupErr);
        }
      }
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
          `🔍 ${t('noNutritionLabelFound')}`,
          errorData.message,
          [
            {
              text: 'Tips',
              onPress: () => Alert.alert(
                '📸 Photo Tips',
                t('ensurePanelVisible')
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
                `✨ ${t('betterPhotoTips')}`,
                `• ${t('betterPhotoTipsList')}`
              )
            },
            { text: 'Retry', style: 'default' }
          ]
        );
      } else {
        // Generic error handling
        Alert.alert(
          'Scan Failed',
          errorData?.message || error.response?.data?.error || t('failedToScan')
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const getNutrientStatus = (value: number | null, category: string) => {
    if (value === null) return t('notDetected');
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
      Alert.alert(t('productNameRequired'), t('pleaseEnterFoodName'));
      return;
    }
    if (!productCategory) {
      Alert.alert('Category Required', 'Please select a product category (Food or Beverage)');
      return;
    }
    try {
      if (user && user.role !== 'anonymous') {
        // Explicitly save result now with provided name and category
        try {
          await scanAPI.saveResult(result, productName.trim(), productCategory);
          Alert.alert('Success', 'Scan result saved to history.');
        } catch (err) {
          console.error('Error in scanAPI.saveResult:', err);
          Alert.alert('Error', t('failedToSave'));
          return;
        }
      } else {
        // Save to guest history in AsyncStorage
        try {
          const prev = await storage.getGuestHistory();
          const newEntry = {
            ...result,
            foodName: productName.trim(),
            productCategory: productCategory,
            timestamp: new Date().toISOString(),
          };
          await storage.saveGuestHistory([newEntry, ...(prev || [])]);
          Alert.alert('Success', t('savedToHistory'));
        } catch (err) {
          console.error('Error saving guest history:', err);
          Alert.alert('Error', t('errorSavingGuestHistory'));
        }
      }
      setShowSaveModal(false);
      setProductName('');
      setProductCategory('');
      // Clear the scan screen after successful save
      setPhotoUri(null);
      setResult(null);
      setManualValues({});
      setMissingFields([]);
    } catch (error) {
      console.error('Save error:', error);
      Alert.alert('Error', t('failedToSave'));
    }
  };

  // Cancel save handler: simply close modal, do not alter history (Option A)
  const handleCancelSave = async () => {
    try {
      setShowSaveModal(false);
      setProductName('');
      setProductCategory('');
    } catch (e) {
      // no-op
    }
  };

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>{t('scanNutritionLabel')}</Text>
        <Text style={styles.subtitle}>{t('analyzeFoodCompliance')}</Text>
      </View>

      {/* Photo Section */}
      <View style={styles.photoSection}>
        {photoUri ? (
          <View style={styles.imageContainer}>
            <Image source={{ uri: photoUri }} style={styles.image} />
            <TouchableOpacity style={styles.retakeButton} onPress={() => setPhotoUri(null)}>
              <Text style={styles.retakeButtonText}>🔄 {t('retake')}</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.uploadArea}>
            <Text style={styles.uploadIcon}>📷</Text>
            <Text style={styles.uploadTitle}>
              {user?.role === 'anonymous' ? t('takeAPhoto') : t('takeOrSelectPhoto')}
            </Text>
            <Text style={styles.uploadSubtitle}>
              {user?.role === 'anonymous' 
                ? t('guestCaptureMsg')
                : t('captureClearImage')
              }
            </Text>
            
            <View style={styles.uploadButtons}>
              <TouchableOpacity style={[
                styles.uploadButton, 
                user?.role === 'anonymous' ? { alignSelf: 'center', minWidth: 200 } : { flex: 1 }
              ]} onPress={takePhoto}>
                <Text style={styles.uploadButtonText}>📸 {t('camera')}</Text>
              </TouchableOpacity>
              {user?.role !== 'anonymous' && (
                <TouchableOpacity style={[styles.uploadButton, { flex: 1 }]} onPress={selectPhoto}>
                  <Text style={styles.uploadButtonText}>📁 {t('gallery')}</Text>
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
              <Text style={styles.scanButtonText}>🔍 {t('analyzeNutritionLabel')}</Text>
            )}
          </TouchableOpacity>
        </View>
      )}

      {/* Results Section */}
      {result && (
        <View style={styles.resultsSection}>
          <Text style={styles.resultsTitle}>{t('analysisResults')}</Text>
          
          {/* Overall Compliance */}
          <View style={styles.complianceCard}>
            <View style={styles.complianceHeader}>
              <Text style={styles.complianceTitle}>{t('overallCompliance')}</Text>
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
            <Text style={styles.nutrientsTitle}>{t('nutritionalValues')}</Text>
            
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
              <Text style={styles.warningTitle}>{t('redCategoryProduct')}</Text>
              <Text style={styles.warningText}>
                {t('redCategoryMsg')}
              </Text>
              
              {user?.role === 'anonymous' && (
                <TouchableOpacity 
                  style={styles.reportButton} 
                  onPress={() => setShowReportModal(true)}
                >
                  <Text style={styles.reportButtonText}>🚨 {t('reportThisProduct')}</Text>
                </TouchableOpacity>
              )}
            </View>
          )}

          {/* Save Button */}
          <TouchableOpacity style={styles.saveButton} onPress={() => setShowSaveModal(true)}>
            <Text style={styles.saveButtonText}>💾 {t('saveToHistory')}</Text>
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
            <Text style={styles.modalTitle}>{t('completeMissingData')}</Text>
            <Text style={styles.modalSubtitle}>
              {t('enterManuallyPrompt')}:
            </Text>
            <Text style={styles.modalNote}>
              {t('missingFieldZeroNote') || 'Set the nutrient value to 0 if it is not listed on the label.'}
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
                <Text style={styles.cancelButtonText}>{t('cancel')}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.submitButton} onPress={handleManualSubmit}>
                <Text style={styles.submitButtonText}>{t('submit')}</Text>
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
            <Text style={styles.modalTitle}>{t('saveScanResult')}</Text>
            <Text style={styles.modalSubtitle}>
              {t('enterFoodNameToSave')}:
            </Text>
            
            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>{t('productName')}</Text>
              <TextInput
                style={styles.input}
                value={productName}
                onChangeText={setProductName}
                placeholder="e.g., Chips Ahoy Cookies"
              />
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>Product Category *</Text>
              <View style={styles.categoryContainer}>
                {['Food', 'Beverage'].map((cat) => (
                  <TouchableOpacity
                    key={cat}
                    style={[
                      styles.categoryOption,
                      productCategory === cat && styles.categoryOptionSelected
                    ]}
                    onPress={() => setProductCategory(cat)}
                  >
                    <Text style={[
                      styles.categoryOptionText,
                      productCategory === cat && styles.categoryOptionTextSelected
                    ]}>
                      {cat}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
            
            <View style={styles.modalButtons}>
              <TouchableOpacity style={styles.cancelButton} onPress={handleCancelSave}>
                <Text style={styles.cancelButtonText}>{t('cancel')}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.submitButton} onPress={handleSaveResult}>
                <Text style={styles.submitButtonText}>{t('save')}</Text>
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
    textAlign: 'center',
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
    paddingHorizontal: theme.spacing[4],
    borderRadius: theme.borderRadius.lg,
    alignItems: 'center',
    ...theme.shadows.base,
    width: '100%',
    alignSelf: 'stretch',
    justifyContent: 'center',
  },
  saveButtonText: {
    color: theme.colors.white,
    fontSize: theme.typography.base,
    fontWeight: theme.typography.semibold,
    textAlign: 'center',
    width: '100%',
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
  modalNote: {
    fontSize: theme.typography.sm,
    color: theme.colors.textSecondary,
    marginBottom: theme.spacing[4],
    fontStyle: 'italic',
    lineHeight: theme.typography.base * 1.4,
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
  categoryContainer: {
    flexDirection: 'row',
    gap: theme.spacing[2],
    marginTop: theme.spacing[2],
  },
  categoryOption: {
    flex: 1,
    paddingVertical: theme.spacing[3],
    paddingHorizontal: theme.spacing[3],
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.gray100,
    borderWidth: 2,
    borderColor: theme.colors.border,
    alignItems: 'center',
  },
  categoryOptionSelected: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
  },
  categoryOptionText: {
    fontSize: theme.typography.sm,
    fontWeight: theme.typography.medium,
    color: theme.colors.textSecondary,
  },
  categoryOptionTextSelected: {
    color: theme.colors.white,
    fontWeight: theme.typography.semibold,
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
