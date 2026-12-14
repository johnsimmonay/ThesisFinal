// LabelCheckMobile/ScanScreen.tsx
import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  ActivityIndicator,
  Pressable,
  ScrollView,
  Modal,
  TextInput,
  Platform,
} from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { scanAPI, storage } from './src/services/api';
import { useAuth } from './src/contexts/AuthContext';
import {
  theme,
  getComplianceColor,
  getComplianceIcon,
  getComplianceLabelKey,
} from './src/styles/theme';
import ReportModal from './src/components/ReportModal';
import { useLanguage } from './src/contexts/LanguageContext';
import {
  takePhoto as pickCamera,
  pickFromGallery,
  PickResult,
} from './src/services/imagePicker';
import { SAMPLE_LABELS } from './src/services/samples';

type NutrientKey = 'totalCarb' | 'sodium' | 'satFat' | 'transFat';
const NUTRIENTS: NutrientKey[] = ['totalCarb', 'sodium', 'satFat', 'transFat'];
const NUTRIENT_NAME_KEY: Record<NutrientKey, string> = {
  totalCarb: 'nutrientTotalCarb',
  sodium: 'nutrientSodium',
  satFat: 'nutrientSatFat',
  transFat: 'nutrientTransFat',
};
const UNITS: Record<NutrientKey, string> = {
  totalCarb: 'g',
  sodium: 'mg',
  satFat: 'g',
  transFat: 'g',
};

type Thresholds = Record<
  NutrientKey,
  { unit: string; greenMax: number; yellowMax: number }
>;
type ScanError = { title: string; message: string; tips: string[] };

// Progress messages shown while the scan request runs (H1: visibility of system status).
const SCAN_STAGES: { afterMs: number; key: string }[] = [
  { afterMs: 0, key: 'stageUploading' },
  { afterMs: 1500, key: 'stageReading' },
  { afterMs: 5000, key: 'stageChecking' },
  { afterMs: 15000, key: 'stageSlowServer' },
];

export default function ScanScreen() {
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [result, setResult] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [stageKey, setStageKey] = useState(SCAN_STAGES[0].key);
  const [scanError, setScanError] = useState<ScanError | null>(null);
  const [showManualModal, setShowManualModal] = useState(false);
  const [manualValues, setManualValues] = useState<Record<string, string>>({});
  const [missingFields, setMissingFields] = useState<NutrientKey[]>([]);
  const [reclassifying, setReclassifying] = useState(false);
  const [manualError, setManualError] = useState<string | null>(null);
  const [editingAll, setEditingAll] = useState(false);
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [productName, setProductName] = useState('');
  const [productCategory, setProductCategory] = useState<'Food' | 'Beverage'>(
    'Food',
  );
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { user } = useAuth();
  const { t } = useLanguage();
  const isGuest = user?.role === 'anonymous';

  useEffect(
    () => () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    },
    [],
  );

  const showToast = (message: string) => {
    setToast(message);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3000);
  };

  const resetScan = () => {
    setPhotoUri(null);
    setResult(null);
    setScanError(null);
    setMissingFields([]);
    setManualValues({});
  };

  const selectPhoto = (uri: string) => {
    resetScan();
    setPhotoUri(uri);
  };

  const handlePick = async (picker: () => Promise<PickResult>) => {
    const picked = await picker();
    if (picked.status === 'picked') {
      selectPhoto(picked.uri);
    } else if (picked.status === 'denied') {
      setScanError({
        title: t('cameraDeniedTitle'),
        message: t('cameraDeniedMsg'),
        tips: [],
      });
    } else if (picked.status === 'error') {
      setScanError({
        title: t('cameraErrorTitle'),
        message: picked.message,
        tips: [],
      });
    }
  };

  // Opens the value dialog: either just the missing nutrients, or all of them (prefilled)
  // so users can correct an OCR misread (H3: user control).
  const openManualEntry = (fields: NutrientKey[], prefill = false) => {
    const initial: Record<string, string> = {};
    fields.forEach(field => {
      const current = result?.[field];
      initial[field] =
        prefill && current !== null && current !== undefined
          ? String(current)
          : '';
    });
    setEditingAll(prefill);
    setMissingFields(fields);
    setManualValues(initial);
    setManualError(null);
    setShowManualModal(true);
  };

  const uploadAndScan = async () => {
    if (!photoUri) return;
    setLoading(true);
    setScanError(null);
    setStageKey(SCAN_STAGES[0].key);
    const timers = SCAN_STAGES.slice(1).map(stage =>
      setTimeout(() => setStageKey(stage.key), stage.afterMs),
    );

    try {
      const data = await scanAPI.scanImage(photoUri);
      setResult(data);
      // Nothing is kept in history until the user explicitly saves it.
      if (user && !isGuest) {
        try {
          const history = await scanAPI.getHistory();
          const latest = history?.[0];
          if (latest && !latest.foodName) {
            await scanAPI.deleteHistoryBulk([latest.id]);
          }
        } catch (cleanupErr) {
          console.warn(
            'Post-scan cleanup of auto-saved history failed:',
            cleanupErr,
          );
        }
      }
      if (data.warning && data.missingFields?.length) {
        openManualEntry(data.missingFields);
      }
    } catch (error: any) {
      const errorData = error.response?.data;
      console.error('Scan error:', error);
      if (errorData?.error === 'No nutrition facts detected') {
        setScanError({
          title: t('noNutritionLabelFound'),
          message: t('noLabelFoundMsg'),
          tips: [t('tipWholePanel'), t('tipLighting'), t('tipFlat')],
        });
      } else if (errorData?.error === 'Nutrition label unclear') {
        setScanError({
          title: t('labelUnclearTitle'),
          message: t('labelUnclearMsg'),
          tips: [t('tipFocus'), t('tipLighting'), t('tipGlare')],
        });
      } else if (!error.response) {
        setScanError({
          title: t('connectionErrorTitle'),
          message: t('connectionErrorMsg'),
          tips: [],
        });
      } else {
        setScanError({
          title: t('scanFailedTitle'),
          message: t('failedToScan'),
          tips: [],
        });
      }
    } finally {
      timers.forEach(clearTimeout);
      setLoading(false);
    }
  };

  // Manual entry → re-classify on the server so the verdict reflects the corrected values.
  const handleManualSubmit = async () => {
    const values: Record<string, number | null> = {};
    for (const key of NUTRIENTS) {
      const typed = manualValues[key];
      if (
        missingFields.includes(key) &&
        typed !== undefined &&
        typed.trim() !== ''
      ) {
        const num = Number(typed.replace(',', '.'));
        if (!Number.isFinite(num) || num < 0) {
          setManualError(
            t('invalidNumber', { field: t(NUTRIENT_NAME_KEY[key]) }),
          );
          return;
        }
        values[key] = num;
      } else {
        values[key] = result?.[key] ?? null;
      }
    }
    setReclassifying(true);
    setManualError(null);
    try {
      const classified = await scanAPI.classify(values);
      setResult((prev: any) => {
        const next = { ...prev, ...classified };
        delete next.warning;
        delete next.missingFields;
        return next;
      });
      setShowManualModal(false);
    } catch (err) {
      console.error('Re-classification failed:', err);
      setManualError(t('reclassifyFailed'));
    } finally {
      setReclassifying(false);
    }
  };

  const handleSaveResult = async () => {
    if (!result || !productName.trim()) return;
    setSaving(true);
    setSaveError(null);
    try {
      if (user && !isGuest) {
        await scanAPI.saveResult(result, productName.trim(), productCategory);
      } else {
        const prev = await storage.getGuestHistory();
        const newEntry = {
          ...result,
          foodName: productName.trim(),
          productCategory,
          timestamp: new Date().toISOString(),
        };
        await storage.saveGuestHistory([newEntry, ...(prev || [])]);
      }
      setShowSaveModal(false);
      setProductName('');
      setProductCategory('Food');
      // Keep the result on screen; confirm without interrupting (modeless feedback).
      setResult((prev: any) => ({ ...prev, saved: true }));
      showToast(t('savedToHistory'));
    } catch (error) {
      console.error('Save error:', error);
      setSaveError(t('failedToSave'));
    } finally {
      setSaving(false);
    }
  };

  const formatValue = (key: NutrientKey) => {
    const value = result?.[key];
    return value === null || value === undefined
      ? t('notDetected')
      : `${value} ${UNITS[key]}`;
  };

  const limitText = (key: NutrientKey, thresholds?: Thresholds) => {
    const limits = thresholds?.[key];
    if (!limits) return null;
    if (key === 'transFat') return t('limitTransFat');
    return t('limitRange', {
      green: limits.greenMax,
      yellow: limits.yellowMax,
      unit: limits.unit,
    });
  };

  // One sentence explaining the verdict, e.g. "Sodium 240 mg is above the 200 mg limit."
  const verdictReason = () => {
    if (!result) return '';
    const category = result.category;
    const thresholds: Thresholds | undefined = result.thresholds;
    if (category === 'GREEN') return t('reasonGreen');
    if (category === 'UNKNOWN') return t('reasonUnknown');
    const culprits = NUTRIENTS.filter(key => result.detail?.[key] === category);
    if (!culprits.length || !thresholds) return '';
    return culprits
      .map(key => {
        const limit =
          category === 'RED'
            ? thresholds[key].yellowMax
            : thresholds[key].greenMax;
        return t('reasonOverLimit', {
          nutrient: t(NUTRIENT_NAME_KEY[key]),
          value: `${result[key]} ${UNITS[key]}`,
          limit: `${limit} ${UNITS[key]}`,
        });
      })
      .join(' ');
  };

  const unknownFields: NutrientKey[] = result
    ? NUTRIENTS.filter(key => result[key] === null || result[key] === undefined)
    : [];

  const renderVerdict = () => {
    const reason = verdictReason();
    const label = t(getComplianceLabelKey(result.category));
    return (
      <View
        style={[
          styles.verdictBanner,
          { backgroundColor: getComplianceColor(result.category) },
        ]}
        accessible
        accessibilityRole="summary"
        accessibilityLabel={`${label}. ${reason}`}
      >
        <View style={styles.verdictRow}>
          <Ionicons
            name={getComplianceIcon(result.category)}
            size={36}
            color={theme.colors.white}
          />
          <View style={styles.verdictTextBox}>
            <Text style={styles.verdictLabel}>{label}</Text>
            <Text style={styles.verdictScope}>{t('verdictScope')}</Text>
          </View>
        </View>
        {reason ? <Text style={styles.verdictReason}>{reason}</Text> : null}
      </View>
    );
  };

  const renderNutrientRow = (key: NutrientKey) => {
    const status: string = result.detail?.[key] || 'UNKNOWN';
    const limits = limitText(key, result.thresholds);
    return (
      <View key={key} style={styles.nutrientRow}>
        <View style={styles.nutrientInfo}>
          <Text style={styles.nutrientLabel}>{t(NUTRIENT_NAME_KEY[key])}</Text>
          {limits ? <Text style={styles.nutrientLimit}>{limits}</Text> : null}
        </View>
        <View style={styles.nutrientRight}>
          <Text style={styles.nutrientValue}>{formatValue(key)}</Text>
          <View
            style={[
              styles.statusPill,
              { backgroundColor: getComplianceColor(status) },
            ]}
          >
            <Ionicons
              name={getComplianceIcon(status)}
              size={12}
              color={theme.colors.white}
            />
            <Text style={styles.statusPillText}>
              {t(getComplianceLabelKey(status))}
            </Text>
          </View>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.root}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Text style={styles.title} accessibilityRole="header">
            {t('scanNutritionLabel')}
          </Text>
          <Text style={styles.subtitle}>{t('analyzeFoodCompliance')}</Text>
        </View>

        {/* Photo */}
        <View style={styles.photoSection}>
          {photoUri ? (
            <View>
              <View>
                <Image
                  source={{ uri: photoUri }}
                  style={styles.image}
                  resizeMode="contain"
                  accessibilityLabel={t('selectedPhoto')}
                />
                {loading ? (
                  <View
                    style={styles.imageOverlay}
                    accessibilityLiveRegion="polite"
                  >
                    <ActivityIndicator
                      color={theme.colors.white}
                      size="large"
                    />
                    <Text style={styles.overlayText}>{t(stageKey)}</Text>
                  </View>
                ) : null}
              </View>
              <View style={styles.photoActions}>
                <Pressable
                  style={({ pressed }) => [
                    styles.secondaryButton,
                    loading && styles.disabledButton,
                    pressed && styles.pressed,
                  ]}
                  onPress={resetScan}
                  disabled={loading}
                  accessibilityRole="button"
                  accessibilityState={{ disabled: loading }}
                >
                  <Ionicons
                    name="refresh"
                    size={18}
                    color={theme.colors.textSecondary}
                  />
                  <Text style={styles.secondaryButtonText}>{t('retake')}</Text>
                </Pressable>
                {!result ? (
                  <Pressable
                    style={({ pressed }) => [
                      styles.primaryButton,
                      styles.flex1,
                      loading && styles.disabledButton,
                      pressed && styles.pressed,
                    ]}
                    onPress={uploadAndScan}
                    disabled={loading}
                    accessibilityRole="button"
                    accessibilityState={{ disabled: loading, busy: loading }}
                  >
                    <Ionicons
                      name="scan"
                      size={20}
                      color={theme.colors.white}
                    />
                    <Text style={styles.primaryButtonText}>
                      {loading ? t('analyzing') : t('analyzeNutritionLabel')}
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
          ) : (
            <View style={styles.uploadArea}>
              <Ionicons
                name="camera-outline"
                size={48}
                color={theme.colors.primary}
              />
              <Text style={styles.uploadTitle}>{t('takeOrSelectPhoto')}</Text>
              <Text style={styles.uploadSubtitle}>
                {t('captureClearImage')}
              </Text>
              <View style={styles.uploadButtons}>
                <Pressable
                  style={({ pressed }) => [
                    styles.primaryButton,
                    styles.flex1,
                    pressed && styles.pressed,
                  ]}
                  onPress={() => handlePick(pickCamera)}
                  accessibilityRole="button"
                >
                  <Ionicons
                    name="camera"
                    size={20}
                    color={theme.colors.white}
                  />
                  <Text style={styles.primaryButtonText}>{t('camera')}</Text>
                </Pressable>
                <Pressable
                  style={({ pressed }) => [
                    styles.primaryButton,
                    styles.flex1,
                    pressed && styles.pressed,
                  ]}
                  onPress={() => handlePick(pickFromGallery)}
                  accessibilityRole="button"
                >
                  <Ionicons
                    name="images"
                    size={20}
                    color={theme.colors.white}
                  />
                  <Text style={styles.primaryButtonText}>
                    {Platform.OS === 'web' ? t('uploadImage') : t('gallery')}
                  </Text>
                </Pressable>
              </View>
              {SAMPLE_LABELS.length > 0 ? (
                <View style={styles.samples}>
                  <Text style={styles.samplesTitle}>{t('trySampleTitle')}</Text>
                  <View style={styles.samplesRow}>
                    {SAMPLE_LABELS.map((sample, index) => (
                      <Pressable
                        key={sample.key}
                        style={({ pressed }) => [
                          styles.sampleCard,
                          pressed && styles.pressed,
                        ]}
                        onPress={() => selectPhoto(sample.uri)}
                        accessibilityRole="button"
                        accessibilityLabel={t('sampleLabel', { n: index + 1 })}
                      >
                        <Image
                          source={{ uri: sample.uri }}
                          style={styles.sampleImage}
                          resizeMode="contain"
                        />
                        <Text style={styles.sampleText}>
                          {t('sampleLabel', { n: index + 1 })}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              ) : null}
            </View>
          )}
        </View>

        {/* Inline scan error (H9: explain + offer a way forward) */}
        {scanError ? (
          <View style={styles.errorCard} accessibilityRole="alert">
            <View style={styles.errorHeader}>
              <Ionicons
                name="alert-circle"
                size={22}
                color={theme.colors.error}
              />
              <Text style={styles.errorTitle}>{scanError.title}</Text>
            </View>
            <Text style={styles.errorText}>{scanError.message}</Text>
            {scanError.tips.map(tip => (
              <Text key={tip} style={styles.errorTip}>{`• ${tip}`}</Text>
            ))}
            <View style={styles.errorActions}>
              {photoUri ? (
                <Pressable
                  style={({ pressed }) => [
                    styles.primaryButton,
                    styles.flex1,
                    pressed && styles.pressed,
                  ]}
                  onPress={uploadAndScan}
                  accessibilityRole="button"
                >
                  <Text style={styles.primaryButtonText}>{t('tryAgain')}</Text>
                </Pressable>
              ) : null}
              <Pressable
                style={({ pressed }) => [
                  styles.secondaryButton,
                  styles.flex1,
                  pressed && styles.pressed,
                ]}
                onPress={resetScan}
                accessibilityRole="button"
              >
                <Text style={styles.secondaryButtonText}>
                  {t('retakePhoto')}
                </Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        {/* Results */}
        {result ? (
          <View style={styles.resultsSection}>
            {renderVerdict()}

            {unknownFields.length > 0 ? (
              <Pressable
                style={({ pressed }) => [
                  styles.incompleteCard,
                  pressed && styles.pressed,
                ]}
                onPress={() => openManualEntry(unknownFields)}
                accessibilityRole="button"
              >
                <Ionicons
                  name="create-outline"
                  size={20}
                  color={theme.colors.warningDark}
                />
                <Text style={styles.incompleteText}>
                  {t('incompleteResult', { count: unknownFields.length })}
                </Text>
                <Ionicons
                  name="chevron-forward"
                  size={18}
                  color={theme.colors.warningDark}
                />
              </Pressable>
            ) : null}

            <View style={styles.card}>
              <Text style={styles.cardTitle}>{t('nutritionalValues')}</Text>
              {NUTRIENTS.map(renderNutrientRow)}
              <Pressable
                style={({ pressed }) => [
                  styles.editValuesLink,
                  pressed && styles.pressed,
                ]}
                onPress={() => openManualEntry(NUTRIENTS, true)}
                accessibilityRole="button"
              >
                <Ionicons
                  name="create-outline"
                  size={16}
                  color={theme.colors.primaryDark}
                />
                <Text style={styles.editValuesText}>{t('editValuesLink')}</Text>
              </Pressable>
            </View>

            {isGuest ? (
              <View
                style={[
                  styles.reportCard,
                  result.category === 'RED' && styles.reportCardRed,
                ]}
              >
                <Text style={styles.reportText}>
                  {result.category === 'RED'
                    ? t('redCategoryMsg')
                    : t('reportPrompt')}
                </Text>
                <Pressable
                  style={({ pressed }) => [
                    result.category === 'RED'
                      ? styles.reportButton
                      : styles.secondaryButton,
                    pressed && styles.pressed,
                  ]}
                  onPress={() => setShowReportModal(true)}
                  accessibilityRole="button"
                >
                  <Ionicons
                    name="flag"
                    size={18}
                    color={
                      result.category === 'RED'
                        ? theme.colors.white
                        : theme.colors.textSecondary
                    }
                  />
                  <Text
                    style={
                      result.category === 'RED'
                        ? styles.primaryButtonText
                        : styles.secondaryButtonText
                    }
                  >
                    {t('reportThisProduct')}
                  </Text>
                </Pressable>
              </View>
            ) : null}

            <View style={styles.resultActions}>
              <Pressable
                style={({ pressed }) => [
                  styles.saveButton,
                  styles.flex1,
                  result.saved && styles.disabledButton,
                  pressed && styles.pressed,
                ]}
                onPress={() => {
                  setSaveError(null);
                  setShowSaveModal(true);
                }}
                disabled={!!result.saved}
                accessibilityRole="button"
                accessibilityState={{ disabled: !!result.saved }}
              >
                <Ionicons
                  name={result.saved ? 'checkmark-circle' : 'bookmark'}
                  size={18}
                  color={theme.colors.white}
                />
                <Text style={styles.primaryButtonText}>
                  {result.saved ? t('saved') : t('saveToHistory')}
                </Text>
              </Pressable>
              <Pressable
                style={({ pressed }) => [
                  styles.secondaryButton,
                  styles.flex1,
                  pressed && styles.pressed,
                ]}
                onPress={resetScan}
                accessibilityRole="button"
              >
                <Ionicons
                  name="camera-outline"
                  size={18}
                  color={theme.colors.textSecondary}
                />
                <Text style={styles.secondaryButtonText}>
                  {t('scanAnother')}
                </Text>
              </Pressable>
            </View>
          </View>
        ) : null}
      </ScrollView>

      {toast ? (
        <View
          style={styles.toast}
          accessibilityLiveRegion="polite"
          accessibilityRole="alert"
        >
          <Ionicons
            name="checkmark-circle"
            size={18}
            color={theme.colors.white}
          />
          <Text style={styles.toastText}>{toast}</Text>
        </View>
      ) : null}

      {/* Manual Input Modal */}
      <Modal
        visible={showManualModal}
        animationType="slide"
        transparent
        onRequestClose={() => setShowManualModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle} accessibilityRole="header">
              {editingAll ? t('editValuesTitle') : t('completeMissingData')}
            </Text>
            <Text style={styles.modalSubtitle}>
              {editingAll ? t('editValuesPrompt') : t('enterManuallyPrompt')}
            </Text>
            <Text style={styles.modalNote}>{t('missingFieldZeroNote')}</Text>

            {missingFields.map(field => (
              <View key={field} style={styles.inputContainer}>
                <Text style={styles.inputLabel}>{`${t(
                  NUTRIENT_NAME_KEY[field],
                )} (${UNITS[field]})`}</Text>
                <TextInput
                  style={styles.input}
                  value={manualValues[field] || ''}
                  onChangeText={value =>
                    setManualValues(prev => ({ ...prev, [field]: value }))
                  }
                  placeholder={t('enterValue')}
                  keyboardType="decimal-pad"
                  accessibilityLabel={t(NUTRIENT_NAME_KEY[field])}
                />
              </View>
            ))}
            {manualError ? (
              <Text style={styles.fieldError}>{manualError}</Text>
            ) : null}

            <View style={styles.modalButtons}>
              <Pressable
                style={({ pressed }) => [
                  styles.cancelButton,
                  pressed && styles.pressed,
                ]}
                onPress={() => setShowManualModal(false)}
                disabled={reclassifying}
                accessibilityRole="button"
              >
                <Text style={styles.cancelButtonText}>
                  {editingAll ? t('cancel') : t('skip')}
                </Text>
              </Pressable>
              <Pressable
                style={({ pressed }) => [
                  styles.submitButton,
                  reclassifying && styles.disabledButton,
                  pressed && styles.pressed,
                ]}
                onPress={handleManualSubmit}
                disabled={reclassifying}
                accessibilityRole="button"
                accessibilityState={{ busy: reclassifying }}
              >
                {reclassifying ? (
                  <ActivityIndicator color={theme.colors.white} />
                ) : (
                  <Text style={styles.submitButtonText}>
                    {t('updateResult')}
                  </Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Save Modal */}
      <Modal
        visible={showSaveModal}
        animationType="slide"
        transparent
        onRequestClose={() => setShowSaveModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle} accessibilityRole="header">
              {t('saveScanResult')}
            </Text>

            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>{t('productName')}</Text>
              <TextInput
                style={styles.input}
                value={productName}
                onChangeText={setProductName}
                placeholder={t('productNamePlaceholder')}
                accessibilityLabel={t('productName')}
                autoFocus
              />
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>{t('productCategory')}</Text>
              <View
                style={styles.categoryContainer}
                accessibilityRole="radiogroup"
              >
                {(['Food', 'Beverage'] as const).map(cat => (
                  <Pressable
                    key={cat}
                    style={[
                      styles.categoryOption,
                      productCategory === cat && styles.categoryOptionSelected,
                    ]}
                    onPress={() => setProductCategory(cat)}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: productCategory === cat }}
                  >
                    <Text
                      style={[
                        styles.categoryOptionText,
                        productCategory === cat &&
                          styles.categoryOptionTextSelected,
                      ]}
                    >
                      {cat === 'Food' ? t('food') : t('beverage')}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
            {saveError ? (
              <Text style={styles.fieldError}>{saveError}</Text>
            ) : null}

            <View style={styles.modalButtons}>
              <Pressable
                style={({ pressed }) => [
                  styles.cancelButton,
                  pressed && styles.pressed,
                ]}
                onPress={() => setShowSaveModal(false)}
                disabled={saving}
                accessibilityRole="button"
              >
                <Text style={styles.cancelButtonText}>{t('cancel')}</Text>
              </Pressable>
              <Pressable
                style={({ pressed }) => [
                  styles.submitButton,
                  (!productName.trim() || saving) && styles.disabledButton,
                  pressed && styles.pressed,
                ]}
                onPress={handleSaveResult}
                disabled={!productName.trim() || saving}
                accessibilityRole="button"
                accessibilityState={{
                  disabled: !productName.trim() || saving,
                  busy: saving,
                }}
              >
                {saving ? (
                  <ActivityIndicator color={theme.colors.white} />
                ) : (
                  <Text style={styles.submitButtonText}>{t('save')}</Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <ReportModal
        visible={showReportModal}
        onClose={() => setShowReportModal(false)}
        scanResult={result}
        productImage={photoUri || ''}
      />
    </View>
  );
}

const buttonBase = {
  flexDirection: 'row' as const,
  alignItems: 'center' as const,
  justifyContent: 'center' as const,
  gap: theme.spacing[2],
  paddingVertical: theme.spacing[3] + 2,
  paddingHorizontal: theme.spacing[4],
  borderRadius: theme.borderRadius.md,
  minHeight: 48,
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.colors.background },
  container: { flex: 1 },
  content: { paddingBottom: theme.spacing[10] },
  flex1: { flex: 1 },
  pressed: { opacity: 0.8 },
  disabledButton: { opacity: 0.5 },
  header: {
    paddingHorizontal: theme.spacing[6],
    paddingTop: theme.spacing[4],
    paddingBottom: theme.spacing[5],
    backgroundColor: theme.colors.white,
  },
  title: {
    fontSize: theme.typography['2xl'],
    fontWeight: theme.typography.bold,
    color: theme.colors.textPrimary,
    marginBottom: theme.spacing[1],
  },
  subtitle: {
    fontSize: theme.typography.base,
    color: theme.colors.textSecondary,
  },
  photoSection: {
    paddingHorizontal: theme.spacing[5],
    paddingTop: theme.spacing[5],
  },
  image: {
    width: '100%',
    height: 300,
    borderRadius: theme.borderRadius.lg,
    backgroundColor: theme.colors.gray100,
  },
  imageOverlay: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: theme.borderRadius.lg,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: theme.spacing[6],
    gap: theme.spacing[3],
  },
  overlayText: {
    color: theme.colors.white,
    fontSize: theme.typography.base,
    fontWeight: theme.typography.semibold,
    textAlign: 'center',
  },
  photoActions: {
    flexDirection: 'row',
    gap: theme.spacing[3],
    marginTop: theme.spacing[4],
  },
  primaryButton: { ...buttonBase, backgroundColor: theme.colors.primary },
  primaryButtonText: {
    color: theme.colors.white,
    fontSize: theme.typography.base,
    fontWeight: theme.typography.semibold,
  },
  secondaryButton: {
    ...buttonBase,
    backgroundColor: theme.colors.white,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  secondaryButtonText: {
    color: theme.colors.textSecondary,
    fontSize: theme.typography.base,
    fontWeight: theme.typography.medium,
  },
  uploadArea: {
    backgroundColor: theme.colors.white,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing[6],
    alignItems: 'center',
    ...theme.shadows.base,
  },
  uploadTitle: {
    fontSize: theme.typography.xl,
    fontWeight: theme.typography.semibold,
    color: theme.colors.textPrimary,
    marginTop: theme.spacing[3],
    marginBottom: theme.spacing[2],
    textAlign: 'center',
  },
  uploadSubtitle: {
    fontSize: theme.typography.base,
    color: theme.colors.textSecondary,
    textAlign: 'center',
    marginBottom: theme.spacing[5],
  },
  uploadButtons: {
    flexDirection: 'row',
    gap: theme.spacing[3],
    alignSelf: 'stretch',
  },
  samples: {
    alignSelf: 'stretch',
    marginTop: theme.spacing[6],
    paddingTop: theme.spacing[5],
    borderTopWidth: 1,
    borderTopColor: theme.colors.borderLight,
  },
  samplesTitle: {
    fontSize: theme.typography.sm,
    color: theme.colors.textSecondary,
    textAlign: 'center',
    marginBottom: theme.spacing[3],
  },
  samplesRow: { flexDirection: 'row', gap: theme.spacing[3] },
  sampleCard: {
    flex: 1,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing[2],
    backgroundColor: theme.colors.gray50,
  },
  sampleImage: {
    width: '100%',
    height: 72,
    borderRadius: theme.borderRadius.sm,
    backgroundColor: theme.colors.white,
  },
  sampleText: {
    fontSize: theme.typography.xs,
    color: theme.colors.textPrimary,
    fontWeight: theme.typography.medium,
    marginTop: theme.spacing[1],
  },
  errorCard: {
    marginHorizontal: theme.spacing[5],
    marginTop: theme.spacing[4],
    backgroundColor: '#fef2f2',
    borderRadius: theme.borderRadius.lg,
    borderWidth: 1,
    borderColor: '#fecaca',
    padding: theme.spacing[4],
  },
  errorHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing[2],
    marginBottom: theme.spacing[2],
  },
  errorTitle: {
    fontSize: theme.typography.lg,
    fontWeight: theme.typography.semibold,
    color: theme.colors.errorDark,
    flex: 1,
  },
  errorText: {
    fontSize: theme.typography.base,
    color: theme.colors.textPrimary,
    lineHeight: 22,
    marginBottom: theme.spacing[2],
  },
  errorTip: {
    fontSize: theme.typography.sm,
    color: theme.colors.textSecondary,
    lineHeight: 20,
  },
  errorActions: {
    flexDirection: 'row',
    gap: theme.spacing[3],
    marginTop: theme.spacing[4],
  },
  resultsSection: {
    paddingHorizontal: theme.spacing[5],
    paddingTop: theme.spacing[5],
    gap: theme.spacing[4],
  },
  verdictBanner: {
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing[5],
    ...theme.shadows.base,
  },
  verdictRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing[3],
  },
  verdictTextBox: { flex: 1 },
  verdictLabel: {
    color: theme.colors.white,
    fontSize: theme.typography['2xl'],
    fontWeight: theme.typography.bold,
  },
  verdictScope: {
    color: 'rgba(255,255,255,0.9)',
    fontSize: theme.typography.sm,
    marginTop: 2,
  },
  verdictReason: {
    color: theme.colors.white,
    fontSize: theme.typography.base,
    lineHeight: 22,
    marginTop: theme.spacing[3],
  },
  incompleteCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing[2],
    backgroundColor: '#fffbeb',
    borderWidth: 1,
    borderColor: '#fde68a',
    borderRadius: theme.borderRadius.md,
    padding: theme.spacing[3],
  },
  incompleteText: {
    flex: 1,
    color: theme.colors.textPrimary,
    fontSize: theme.typography.sm,
    lineHeight: 20,
  },
  card: {
    backgroundColor: theme.colors.white,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing[5],
    ...theme.shadows.base,
  },
  cardTitle: {
    fontSize: theme.typography.lg,
    fontWeight: theme.typography.semibold,
    color: theme.colors.textPrimary,
    marginBottom: theme.spacing[2],
  },
  nutrientRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: theme.spacing[3],
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.borderLight,
    gap: theme.spacing[3],
  },
  nutrientInfo: { flex: 1 },
  editValuesLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    marginTop: theme.spacing[3],
    paddingVertical: theme.spacing[2],
    minHeight: 44,
  },
  editValuesText: {
    color: theme.colors.primaryDark,
    fontSize: theme.typography.sm,
    fontWeight: theme.typography.semibold,
  },
  nutrientLabel: {
    fontSize: theme.typography.base,
    color: theme.colors.textPrimary,
    fontWeight: theme.typography.medium,
  },
  nutrientLimit: {
    fontSize: theme.typography.xs,
    color: theme.colors.textSecondary,
    marginTop: 2,
  },
  nutrientRight: { alignItems: 'flex-end', gap: 4 },
  nutrientValue: {
    fontSize: theme.typography.base,
    fontWeight: theme.typography.semibold,
    color: theme.colors.textPrimary,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: theme.borderRadius.full,
  },
  statusPillText: {
    color: theme.colors.white,
    fontSize: theme.typography.xs,
    fontWeight: theme.typography.semibold,
  },
  reportCard: {
    backgroundColor: theme.colors.white,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing[4],
    borderWidth: 1,
    borderColor: theme.colors.border,
    gap: theme.spacing[3],
  },
  reportCardRed: { backgroundColor: '#fef2f2', borderColor: '#fecaca' },
  reportText: {
    fontSize: theme.typography.sm,
    color: theme.colors.textPrimary,
    lineHeight: 20,
  },
  reportButton: { ...buttonBase, backgroundColor: theme.colors.error },
  resultActions: { flexDirection: 'row', gap: theme.spacing[3] },
  saveButton: { ...buttonBase, backgroundColor: theme.colors.successDark },
  toast: {
    position: 'absolute',
    left: theme.spacing[5],
    right: theme.spacing[5],
    bottom: theme.spacing[5],
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing[2],
    backgroundColor: theme.colors.gray800,
    borderRadius: theme.borderRadius.md,
    paddingVertical: theme.spacing[3],
    paddingHorizontal: theme.spacing[4],
    ...theme.shadows.lg,
  },
  toastText: {
    color: theme.colors.white,
    fontSize: theme.typography.sm,
    fontWeight: theme.typography.medium,
    flex: 1,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: theme.spacing[4],
  },
  modalContent: {
    backgroundColor: theme.colors.white,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing[6],
    width: '100%',
    maxWidth: 480,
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
    marginBottom: theme.spacing[3],
    lineHeight: 24,
  },
  modalNote: {
    fontSize: theme.typography.sm,
    color: theme.colors.textSecondary,
    marginBottom: theme.spacing[4],
    lineHeight: 20,
  },
  inputContainer: { marginBottom: theme.spacing[4] },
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
  fieldError: {
    color: theme.colors.errorDark,
    fontSize: theme.typography.sm,
    marginBottom: theme.spacing[2],
  },
  categoryContainer: { flexDirection: 'row', gap: theme.spacing[2] },
  categoryOption: {
    flex: 1,
    paddingVertical: theme.spacing[3],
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
    marginTop: theme.spacing[2],
  },
  cancelButton: {
    ...buttonBase,
    flex: 1,
    backgroundColor: theme.colors.gray100,
  },
  cancelButtonText: {
    color: theme.colors.textSecondary,
    fontSize: theme.typography.base,
    fontWeight: theme.typography.medium,
  },
  submitButton: {
    ...buttonBase,
    flex: 1,
    backgroundColor: theme.colors.primary,
  },
  submitButtonText: {
    color: theme.colors.white,
    fontSize: theme.typography.base,
    fontWeight: theme.typography.semibold,
  },
});
