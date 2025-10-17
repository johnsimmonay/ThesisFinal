import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

type LanguageCode = 'en' | 'tl';

type Dictionary = Record<string, string>;

const en: Dictionary = {
  home: 'Home',
  history: 'History',
  schools: 'Schools',
  reports: 'Reports',
  scan: 'Scan',
  map: 'Map',
  more: 'More',
  loading: 'Loading... ',
  guestReports: 'Guest Reports',
  guestReportsSubtitle: 'Reports from guest users about non-compliant products',
  filterByStatus: 'Filter by Status',
  noReportsTitle: 'No Reports Found',
  noReportsAll: 'No reports have been submitted yet.',
  noReportsFiltered: 'No {status} reports found.',
  reportStatistics: 'Report Statistics',
  totalReports: 'Total Reports',
  pending: 'Pending',
  reviewed: 'Reviewed',
  resolved: 'Resolved',
  dismissed: 'Dismissed',
  reportDetails: 'Report Details',
  productInformation: 'Product Information',
  reporterInformation: 'Reporter Information',
  productImage: 'Product Image',
  nutritionalValues: 'Nutritional Values',
  statusActions: 'Status Actions',
  product: 'Product',
  category: 'Category',
  school: 'School',
  name: 'Name',
  phone: 'Phone',
  reported: 'Reported',
  carbs: 'Carbs',
  sodium: 'Sodium',
  satFat: 'Sat Fat',
  transFat: 'Trans Fat',
  markReviewed: 'Mark as Reviewed',
  markResolved: 'Mark as Resolved',
  dismissReport: 'Dismiss Report',
  success: 'Success',
  statusUpdated: 'Report status updated successfully',
  error: 'Error',
  statusUpdateFailed: 'Failed to update report status',
  language: 'Language',
  english: 'English',
  tagalog: 'Tagalog',
  // HomeScreen keys
  errorOpenDoc: 'Cannot open the document. Please check your internet connection and try again.',
  fullAccessMsg: 'Welcome! You have full system access to manage all schools.',
  adminAccessMsg: 'Welcome to {school}! You can scan packaged foods and view history for your school.',
  guestAccessMsg: 'Welcome! You have limited access to scanning features as a guest user.',
  quickActions: 'Quick Actions',
  analyzeNutrition: 'Analyze nutrition facts',
  viewPastScans: 'View past scans',
  schoolLocations: 'School locations',
  manageSchools: 'Manage schools',
  learnGuidelines: 'Learn & Guidelines',
  readFullDoc: 'Read Full Document',
  foodCategories: 'Food Categories',
  alwaysAvailable: 'Always Available',
  alwaysAvailableDesc: 'Foods that meet all nutritional standards and can be sold anytime',
  sometimesAvailable: 'Sometimes Available',
  sometimesAvailableDesc: 'Foods that can be sold occasionally with restrictions',
  notAllowed: 'Not Allowed',
  notAllowedDesc: 'Foods that do not meet nutritional standards and are prohibited',
  exampleFoods: 'Example Foods',
  freshFruits: 'Fresh Fruits',
  howToReport: 'How to Report',
  guestHelpReport: 'As a guest user, you can help improve food safety by reporting non-compliant products.',
  guestReportsReviewed: 'Your reports will be reviewed by administrators and contribute to food safety monitoring.',
  // History
  deleteSelectedItems: 'Delete Selected Items',
  deleteConfirm: 'Are you sure you want to delete {count} item{plural}? This action cannot be undone.',
  deletedSuccess: 'Selected items have been deleted.',
  deleteError: 'Error deleting items',
  deleteFailed: 'Failed to delete selected items. Please try again.',
  noScanHistory: 'No Scan History',
  historyEmpty: 'Your scan history will appear here once you start scanning food labels.',
  // Map
  noScansYet: 'No scans yet',
  // More
  howItWorks: 'How it works',
  howItWorksSteps: '1. Take a photo of a food label\n2. Our AI analyzes the nutrition facts\n3. Get instant compliance results\n4. View detailed breakdown by nutrient',
  gotIt: 'Got it!',
  learnHowToUse: 'Learn how to use the app',
  appPreferences: 'App preferences and options',
  signOutDescription: 'Sign out of your account',
  appTagline: 'Smart food label compliance scanner designed to help schools and administrators ensure that food products meet DepEd nutritional guidelines.',
  madeWithLove: 'Made with ❤️ for better food safety',
  // Scan
  cameraRationale: 'LabelCheck needs access to your camera to take photos of nutrition labels',
  askMeLater: 'Ask Me Later',
  failedRequestCamera: 'Failed to request camera permission',
  cameraDeniedTitle: 'Camera Permission Denied',
  cameraDeniedMsg: 'Please enable camera access in your device settings to take a photo',
  failedOpenCamera: 'Failed to open camera',
  noImageCaptured: 'No image was captured',
  noNutritionFacts: 'No nutrition facts detected',
  noNutritionLabelFound: 'No Nutrition Label Found',
  ensurePanelVisible: 'Ensure the nutrition facts panel is fully visible\n• Use good lighting\n• Hold the camera steady\n• Make sure text is clear and readable\n• Avoid shadows or glare',
  nutritionUnclear: 'Nutrition label unclear',
  betterPhotoTips: 'Better Photo Tips',
  betterPhotoTipsList: 'Move closer to the nutrition label\n• Ensure good lighting (avoid shadows)\n• Keep the camera steady\n• Clean the camera lens\n• Make sure the label is not wrinkled or damaged',
  failedToScan: 'Failed to scan the image. Please try again',
  notDetected: 'Not detected',
  productNameRequired: 'Product name required',
  pleaseEnterFoodName: 'Please enter the name of the packaged food',
  failedUpdateHistory: 'Failed to update product name in history',
  savedToHistory: 'Scan result saved to history',
  errorSavingGuestHistory: 'Error saving guest history',
  failedToSave: 'Failed to save result',
  analyzeNutritionLabel: 'Analyze Nutrition Label',
  analysisResults: 'Analysis Results',
  overallCompliance: 'Overall Compliance',
  nutritionalValues: 'Nutritional Values',
  redCategoryProduct: 'RED Category Product',
  redCategoryMsg: 'This product does not meet DepEd nutritional guidelines and should not be sold in school canteens',
  reportThisProduct: 'Report This Product',
  saveToHistory: 'Save to History',
  completeMissingData: 'Complete Missing Data',
  enterManuallyPrompt: "Some nutritional values couldn't be detected. Please enter them manually",
  saveScanResult: 'Save Scan Result',
  enterFoodNameToSave: 'Enter the name of the food product to save it to your history',
  productName: 'Product Name',
  cancel: 'Cancel',
  submit: 'Submit',
  save: 'Save',
  scanNutritionLabel: 'Scan Nutrition Label',
  analyzeFoodCompliance: 'Analyze food compliance instantly',
  takeOrSelectPhoto: 'Take or Select Photo',
  guestCaptureMsg: 'Take a photo of the nutrition facts panel (camera only)',
  captureClearImage: 'Capture a clear image of the nutrition facts panel',
  retake: 'Retake',
  camera: 'Camera',
  gallery: 'Gallery',
};

const tl: Dictionary = {
  home: 'Bahay',
  history: 'Kasaysayan',
  schools: 'Mga Paaralan',
  reports: 'Mga Ulat',
  scan: 'Scan',
  map: 'Mapa',
  more: 'Iba Pa',
  loading: 'Naglo-load...',
  guestReports: 'Mga Ulat ng Bisita',
  guestReportsSubtitle: 'Mga ulat ng bisita tungkol sa hindi sumusunod na produkto',
  filterByStatus: 'Salain ayon sa Katayuan',
  noReportsTitle: 'Walang Nakitang Ulat',
  noReportsAll: 'Wala pang naisusumiteng ulat.',
  noReportsFiltered: 'Walang {status} na ulat.',
  reportStatistics: 'Estadistika ng Ulat',
  totalReports: 'Kabuuang Ulat',
  pending: 'Nakahintay',
  reviewed: 'Nasuri',
  resolved: 'Nalutas',
  dismissed: 'Tinanggihan',
  reportDetails: 'Detalye ng Ulat',
  productInformation: 'Impormasyon ng Produkto',
  reporterInformation: 'Impormasyon ng Nag-ulat',
  productImage: 'Larawan ng Produkto',
  nutritionalValues: 'Halagang Nutrisyon',
  statusActions: 'Mga Gawaing Katayuan',
  product: 'Produkto',
  category: 'Kategorya',
  school: 'Paaralan',
  name: 'Pangalan',
  phone: 'Telepono',
  reported: 'Inireport',
  carbs: 'Carbs',
  sodium: 'Sodium',
  satFat: 'Sat Fat',
  transFat: 'Trans Fat',
  markReviewed: 'Markahan Bilang Nasuri',
  markResolved: 'Markahan Bilang Nalutas',
  dismissReport: 'Tanggihan ang Ulat',
  success: 'Tagumpay',
  statusUpdated: 'Matagumpay na na-update ang katayuan ng ulat',
  error: 'Error',
  statusUpdateFailed: 'Nabigong i-update ang katayuan ng ulat',
  language: 'Wika',
  english: 'Ingles',
  tagalog: 'Tagalog',
  // HomeScreen keys (Tagalog)
  errorOpenDoc: 'Hindi mabuksan ang dokumento. Pakisuri ang iyong internet at subukang muli.',
  fullAccessMsg: 'Maligayang pagdating! Mayroon kang buong access upang pamahalaan ang lahat ng paaralan.',
  adminAccessMsg: 'Maligayang pagdating sa {school}! Maaari kang mag-scan ng naka-pack na pagkain at tingnan ang kasaysayan para sa iyong paaralan.',
  guestAccessMsg: 'Maligayang pagdating! Limitado ang iyong access sa pag-scan bilang bisita.',
  quickActions: 'Mabilisang Gawain',
  analyzeNutrition: 'Suriin ang impormasyon sa nutrisyon',
  viewPastScans: 'Tingnan ang mga nakaraang scan',
  schoolLocations: 'Lokasyon ng paaralan',
  manageSchools: 'Pamahalaan ang mga paaralan',
  learnGuidelines: 'Mga Patnubay',
  readFullDoc: 'Basahin ang Buong Dokumento',
  foodCategories: 'Mga Kategorya ng Pagkain',
  alwaysAvailable: 'Laging Available',
  alwaysAvailableDesc: 'Mga pagkaing pumapasa sa pamantayang pang-nutrisyon at maaaring ibenta anumang oras',
  sometimesAvailable: 'Minsan Available',
  sometimesAvailableDesc: 'Mga pagkaing maaaring ibenta paminsan-minsan na may mga limitasyon',
  notAllowed: 'Hindi Pinapayagan',
  notAllowedDesc: 'Mga pagkaing hindi pumapasa sa pamantayan at ipinagbabawal',
  exampleFoods: 'Mga Halimbawang Pagkain',
  freshFruits: 'Sariwang Prutas',
  howToReport: 'Paano Mag-ulat',
  guestHelpReport: 'Bilang bisita, makakatulong ka sa kaligtasan ng pagkain sa pag-ulat ng mga hindi sumusunod na produkto.',
  guestReportsReviewed: 'Susuriin ng mga administrador ang iyong mga ulat at makakatulong ito sa pagmamanman ng kaligtasan ng pagkain.',
  // History
  deleteSelectedItems: 'Burahin ang mga Napiling Item',
  deleteConfirm: 'Sigurado ka bang buburahin ang {count} item{plural}? Hindi na ito maibabalik.',
  deletedSuccess: 'Nabura na ang mga napiling item.',
  deleteError: 'Error sa pagbura',
  deleteFailed: 'Nabigong burahin ang mga napiling item. Pakisubukang muli.',
  noScanHistory: 'Walang Kasaysayan ng Scan',
  historyEmpty: 'Lalabas dito ang iyong kasaysayan ng scan kapag nagsimula kang mag-scan ng mga food label.',
  // Map
  noScansYet: 'Wala pang scan',
  // More
  howItWorks: 'Paano ito gumagana',
  howItWorksSteps: '1. Kunan ng litrato ang food label\n2. Susuriin ng aming AI ang impormasyon sa nutrisyon\n3. Makakuha ng agarang resulta ng pagsunod\n4. Tingnan ang detalyadong breakdown kada nutrient',
  gotIt: 'Naintindihan!',
  learnHowToUse: 'Alamin kung paano gamitin ang app',
  appPreferences: 'Mga setting at pagpipilian ng app',
  signOutDescription: 'Mag-sign out sa iyong account',
  appTagline: 'Smart food label compliance scanner na tumutulong sa mga paaralan at administrador na tiyaking sumusunod ang mga produkto sa gabay ng DepEd.',
  madeWithLove: 'Gawa nang may ❤️ para sa mas ligtas na pagkain',
  // Scan
  cameraRationale: 'Kailangan ng LabelCheck ng access sa iyong kamera para makakuha ng larawan ng nutrition labels',
  askMeLater: 'Itanong Muli Mamaya',
  failedRequestCamera: 'Nabigong humiling ng camera permission',
  cameraDeniedTitle: 'Tinanggihan ang Camera Permission',
  cameraDeniedMsg: 'Pakibuksan ang camera access sa settings ng iyong device para makakuha ng larawan',
  failedOpenCamera: 'Nabigong buksan ang kamera',
  noImageCaptured: 'Walang larawang nakuha',
  noNutritionFacts: 'Walang natukoy na nutrition facts',
  noNutritionLabelFound: 'Walang Natagpuang Nutrition Label',
  ensurePanelVisible: 'Tiyaking kita nang buo ang nutrition facts panel\n• Gumamit ng magandang ilaw\n• Huwag pagalawin ang kamera\n• Tiyaking malinaw at nababasa ang teksto\n• Iwasan ang anino o glare',
  nutritionUnclear: 'Malabo ang nutrition label',
  betterPhotoTips: 'Mas Mahusay na Mga Tip sa Larawan',
  betterPhotoTipsList: 'Lumapit sa nutrition label\n• Tiyaking may magandang ilaw (iwasan ang anino)\n• Panatilihing steady ang kamera\n• Linisin ang lente ng kamera\n• Tiyaking hindi lukot o sira ang label',
  failedToScan: 'Nabigong i-scan ang larawan. Pakisubukang muli',
  notDetected: 'Hindi natukoy',
  productNameRequired: 'Kailangan ang pangalan ng produkto',
  pleaseEnterFoodName: 'Pakilagay ang pangalan ng naka-pack na pagkain',
  failedUpdateHistory: 'Nabigong i-update ang pangalan ng produkto sa history',
  savedToHistory: 'Naisave ang resulta ng scan sa history',
  errorSavingGuestHistory: 'Error sa pag-save ng guest history',
  failedToSave: 'Nabigong i-save ang resulta',
  analyzeNutritionLabel: 'Suriin ang Nutrition Label',
  analysisResults: 'Mga Resulta ng Pagsusuri',
  overallCompliance: 'Kabuuang Pagsunod',
  nutritionalValues: 'Halagang Nutrisyon',
  redCategoryProduct: 'RED Category na Produkto',
  redCategoryMsg: 'Ang produktong ito ay hindi sumusunod sa gabay ng DepEd at hindi dapat ibenta sa mga kantina ng paaralan',
  reportThisProduct: 'I-report ang Produktong Ito',
  saveToHistory: 'I-save sa History',
  completeMissingData: 'Kumpletuhin ang Nawawalang Datos',
  enterManuallyPrompt: 'May ilang halagang nutrisyon na hindi natukoy. Pakilagay nang mano-mano',
  saveScanResult: 'I-save ang Resulta ng Scan',
  enterFoodNameToSave: 'Ilagay ang pangalan ng produkto para mai-save sa iyong history',
  productName: 'Pangalan ng Produkto',
  cancel: 'Kanselahin',
  submit: 'Isumite',
  save: 'I-save',
  scanNutritionLabel: 'Suriin ang Nutrition Label',
  analyzeFoodCompliance: 'Suriin agad ang pagsunod ng pagkain',
  takeOrSelectPhoto: 'Kumuha o Pumili ng Larawan',
  guestCaptureMsg: 'Kunan ng larawan ang nutrition facts panel (camera lang)',
  captureClearImage: 'Kuhanan ng malinaw na larawan ang nutrition facts panel',
  retake: 'Kuhanan Muli',
  camera: 'Kamera',
  gallery: 'Gallery',
};

const dictionaries: Record<LanguageCode, Dictionary> = { en, tl };

type LanguageContextValue = {
  lang: LanguageCode;
  setLang: (code: LanguageCode) => void;
  t: (key: string, vars?: Record<string, string | number>) => string;
};

const LanguageContext = createContext<LanguageContextValue | undefined>(undefined);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<LanguageCode>('en');

  useEffect(() => {
    (async () => {
      try {
        const saved = await AsyncStorage.getItem('appLanguage');
        if (saved === 'en' || saved === 'tl') {
          setLangState(saved);
        }
      } catch {}
    })();
  }, []);

  const setLang = async (code: LanguageCode) => {
    setLangState(code);
    try {
      await AsyncStorage.setItem('appLanguage', code);
    } catch {}
  };

  const t = useMemo(() => {
    return (key: string, vars?: Record<string, string | number>) => {
      const dict = dictionaries[lang] || dictionaries.en;
      let value = dict[key] || key;
      if (vars) {
        Object.keys(vars).forEach((k) => {
          value = value.replace(new RegExp(`\\{${k}\\}`, 'g'), String(vars[k]));
        });
      }
      return value;
    };
  }, [lang]);

  const value = useMemo(() => ({ lang, setLang, t }), [lang, t]);

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used within LanguageProvider');
  return ctx;
};


