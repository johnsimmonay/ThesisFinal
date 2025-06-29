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
} from 'react-native';
import { launchCamera, launchImageLibrary, Asset } from 'react-native-image-picker';
import { scanAPI } from './src/services/api';
import { useAuth } from './src/contexts/AuthContext';

export default function ScanScreen() {
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [result, setResult] = useState<any>(null);
  const [loading, setLoading] = useState(false);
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
    } catch (error: any) {
      Alert.alert(
        'Scan Failed',
        error.response?.data?.error || 'Failed to scan the image. Please try again.'
      );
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

  return (
    <ScrollView style={styles.container}>
      <View style={styles.content}>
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
});
