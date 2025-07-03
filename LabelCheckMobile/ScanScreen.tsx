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
} from 'react-native';
import { launchCamera, launchImageLibrary, Asset } from 'react-native-image-picker';
import { scanAPI } from './src/services/api';
import { useAuth } from './src/contexts/AuthContext';
import { storage } from './src/services/api';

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

  const takePhoto = () => {
    launchCamera({ mediaType: 'photo' }, (resp) => {
      const asset: Asset | undefined = resp.assets?.[0];
      if (asset?.uri) {
        setPhotoUri(asset.uri);
        setResult(null);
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

  const getCategoryColor = (category: string) => {
    switch (category) {
      case 'GREEN':
        return '#4caf50';
      case 'YELLOW':
        return '#ff9800';
      case 'RED':
        return '#f44336';
      default:
        return '#9e9e9e';
    }
  };

  const getNutrientStatus = (value: number | null, category: string) => {
    if (value === null) return 'Not detected';
    return `${value} — ${category === 'GREEN' ? '✅' : category === 'YELLOW' ? '⚠️' : '❌'}`;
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
      setResult(null);
      setPhotoUri(null);
      setProductName('');
    } catch (err) {
      console.error('Unexpected error in handleSaveResult:', err);
      Alert.alert('Error', 'Failed to save result.');
    }
  };

  return (
    <ScrollView style={styles.container}>
      <View style={styles.content}>
        {/* Manual Input Modal */}
        <Modal
          visible={showManualModal}
          transparent
          animationType="slide"
          onRequestClose={() => setShowManualModal(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <Text style={styles.modalTitle}>Missing Fields Detected</Text>
              <Text style={styles.modalSubtitle}>
                The following fields were not detected. Please enter them manually:
              </Text>
              {missingFields.map((field) => (
                <View key={field} style={styles.inputRow}>
                  <Text style={styles.inputLabel}>{fieldLabels[field] || field}:</Text>
                  <TextInput
                    style={styles.inputBox}
                    keyboardType="numeric"
                    value={manualValues[field]}
                    onChangeText={(val) => handleManualChange(field, val)}
                    placeholder="Enter value"
                  />
                </View>
              ))}
              <View style={styles.modalButtonRow}>
                <TouchableOpacity style={styles.modalButton} onPress={handleManualSubmit}>
                  <Text style={styles.modalButtonText}>Submit</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.modalButton, styles.cancelButton]} onPress={() => setShowManualModal(false)}>
                  <Text style={styles.modalButtonText}>Cancel</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        {/* Save Result Modal */}
        <Modal
          visible={showSaveModal}
          transparent
          animationType="slide"
          onRequestClose={() => setShowSaveModal(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <Text style={styles.modalTitle}>Save Scan Result</Text>
              <Text style={styles.modalSubtitle}>Enter the name of the packaged food:</Text>
              <TextInput
                style={{
                  fontSize: 22,
                  height: 56,
                  color: '#222',
                  marginBottom: 12,
                  borderWidth: 2,
                  borderColor: '#007AFF',
                  borderRadius: 10,
                  paddingHorizontal: 18,
                  backgroundColor: '#fff',
                  width: '100%',
                }}
                value={productName}
                onChangeText={setProductName}
                placeholder="e.g. Choco Flakes"
                placeholderTextColor="#888"
                autoFocus
                autoCorrect={false}
                autoCapitalize="words"
                clearButtonMode="while-editing"
                selectionColor="#007AFF"
              />
              <View style={styles.modalButtonRow}>
                <TouchableOpacity style={styles.modalButton} onPress={handleSaveResult}>
                  <Text style={styles.modalButtonText}>Save</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.modalButton, styles.cancelButton]} onPress={() => setShowSaveModal(false)}>
                  <Text style={styles.modalButtonText}>Cancel</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>Scan Food Label</Text>
          <Text style={styles.subtitle}>
            {user?.role === 'anonymous' 
              ? 'Guest scanning mode' 
              : `Scanning for ${user?.school || 'your organization'}`
            }
          </Text>
        </View>

        {/* Photo Tips */}
        <View style={styles.tipsSection}>
          <Text style={styles.tipsTitle}>📋 Scanning Tips</Text>
          <Text style={styles.tipsText}>
            • Focus on the Nutrition Facts panel{'\n'}
            • Ensure good lighting and no shadows{'\n'}
            • Keep the camera steady and close enough to read text{'\n'}
            • Make sure the entire nutrition label is visible
          </Text>
        </View>

        {/* Photo Actions */}
        <View style={styles.photoSection}>
          <View style={styles.buttonRow}>
            <TouchableOpacity style={styles.photoButton} onPress={takePhoto}>
              <Text style={styles.photoButtonText}>📷 Take Photo</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.photoButton} onPress={selectPhoto}>
              <Text style={styles.photoButtonText}>🖼️ Select Photo</Text>
            </TouchableOpacity>
          </View>

          {photoUri && (
            <View style={styles.imageContainer}>
              <Image source={{ uri: photoUri }} style={styles.image} />
              <TouchableOpacity
                style={[styles.scanButton, loading && styles.disabledButton]}
                onPress={uploadAndScan}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.scanButtonText}>🔍 Scan Label</Text>
                )}
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Results */}
        {result && (
          <View style={styles.resultSection}>
            <Text style={styles.resultTitle}>Scan Results</Text>
            
            {/* Overall Category */}
            <View style={[styles.categoryCard, { borderColor: getCategoryColor(result.category) }]}>
              <Text style={styles.categoryLabel}>Overall Category</Text>
              <Text style={[styles.categoryText, { color: getCategoryColor(result.category) }]}>
                {result.category}
              </Text>
            </View>

            {/* Nutrient Details */}
            <View style={styles.nutrientsCard}>
              <Text style={styles.nutrientsTitle}>Nutrient Analysis</Text>
              
              <View style={styles.nutrientRow}>
                <Text style={styles.nutrientLabel}>Total Carbohydrate:</Text>
                <Text style={styles.nutrientValue}>
                  {getNutrientStatus(result.totalCarb, result.detail.totalCarb)}
                </Text>
              </View>

              <View style={styles.nutrientRow}>
                <Text style={styles.nutrientLabel}>Sodium:</Text>
                <Text style={styles.nutrientValue}>
                  {getNutrientStatus(result.sodium, result.detail.sodium)}
                </Text>
              </View>

              <View style={styles.nutrientRow}>
                <Text style={styles.nutrientLabel}>Saturated Fat:</Text>
                <Text style={styles.nutrientValue}>
                  {getNutrientStatus(result.satFat, result.detail.satFat)}
                </Text>
              </View>

              <View style={styles.nutrientRow}>
                <Text style={styles.nutrientLabel}>Trans Fat:</Text>
                <Text style={styles.nutrientValue}>
                  {getNutrientStatus(result.transFat, result.detail.transFat)}
                </Text>
              </View>
            </View>

            {/* Compliance Summary */}
            <View style={styles.complianceCard}>
              <Text style={styles.complianceTitle}>Compliance Summary</Text>
              <Text style={styles.complianceText}>
                {Object.values(result.compliance).filter(Boolean).length} out of 4 nutrients meet guidelines
              </Text>
            </View>

            {/* Save Result Button */}
            <TouchableOpacity style={styles.saveButton} onPress={() => setShowSaveModal(true)}>
              <Text style={styles.saveButtonText}>💾 Save Result</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  content: {
    padding: 20,
  },
  header: {
    alignItems: 'center',
    marginBottom: 24,
    marginTop: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1a1a1a',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
  },
  tipsSection: {
    backgroundColor: '#e8f4fd',
    borderRadius: 8,
    padding: 16,
    marginBottom: 16,
    borderLeftWidth: 4,
    borderLeftColor: '#007AFF',
  },
  tipsTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#007AFF',
    marginBottom: 8,
  },
  tipsText: {
    fontSize: 14,
    color: '#333',
    lineHeight: 20,
  },
  photoSection: {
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
  buttonRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  photoButton: {
    flex: 1,
    backgroundColor: '#007AFF',
    borderRadius: 8,
    padding: 16,
    marginHorizontal: 4,
    alignItems: 'center',
  },
  photoButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  imageContainer: {
    alignItems: 'center',
  },
  image: {
    width: '100%',
    height: 200,
    borderRadius: 8,
    marginBottom: 16,
  },
  scanButton: {
    backgroundColor: '#28a745',
    borderRadius: 8,
    paddingVertical: 16,
    paddingHorizontal: 32,
    alignItems: 'center',
  },
  scanButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  disabledButton: {
    opacity: 0.6,
  },
  resultSection: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  resultTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#1a1a1a',
    marginBottom: 16,
  },
  categoryCard: {
    borderWidth: 2,
    borderRadius: 8,
    padding: 16,
    marginBottom: 16,
    alignItems: 'center',
  },
  categoryLabel: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
  },
  categoryText: {
    fontSize: 24,
    fontWeight: 'bold',
  },
  nutrientsCard: {
    marginBottom: 16,
  },
  nutrientsTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1a1a1a',
    marginBottom: 12,
  },
  nutrientRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  nutrientLabel: {
    fontSize: 14,
    color: '#333',
    fontWeight: '500',
  },
  nutrientValue: {
    fontSize: 14,
    color: '#666',
  },
  complianceCard: {
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
    padding: 16,
  },
  complianceTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1a1a1a',
    marginBottom: 8,
  },
  complianceText: {
    fontSize: 14,
    color: '#666',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 24,
    width: '85%',
    alignItems: 'stretch',
    elevation: 6,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 8,
    color: '#007AFF',
    textAlign: 'center',
  },
  modalSubtitle: {
    fontSize: 14,
    color: '#333',
    marginBottom: 16,
    textAlign: 'center',
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  inputLabel: {
    flex: 1,
    fontSize: 15,
    color: '#333',
  },
  inputBox: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 6,
    padding: 8,
    fontSize: 15,
    backgroundColor: '#f8f9fa',
    marginLeft: 8,
  },
  modalButtonRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 18,
  },
  modalButton: {
    flex: 1,
    backgroundColor: '#007AFF',
    borderRadius: 8,
    padding: 12,
    alignItems: 'center',
    marginHorizontal: 4,
  },
  cancelButton: {
    backgroundColor: '#aaa',
  },
  modalButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  saveButton: {
    backgroundColor: '#007AFF',
    borderRadius: 8,
    padding: 14,
    alignItems: 'center',
    marginTop: 18,
  },
  saveButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  productNameInput: {
    fontSize: 20,
    height: 56,
    color: '#222',
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#007AFF',
    borderRadius: 8,
    paddingHorizontal: 16,
    backgroundColor: '#fff',
  },
});
