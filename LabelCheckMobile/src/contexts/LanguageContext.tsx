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


