import React, { useEffect, useState, useRef } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  FlatList, 
  ActivityIndicator, 
  Dimensions, 
  TouchableOpacity, 
  Alert, 
  Modal,
  TextInput,
  ScrollView
} from 'react-native';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { scanAPI, storage, authAPI } from '../services/api';
import { useIsFocused } from '@react-navigation/native';
import { theme, getComplianceColor, getComplianceEmoji } from '../styles/theme';

const { width } = Dimensions.get('window');

interface ScanEntry {
  id?: number;
  foodName?: string;
  productCategory?: string;
  school?: string;
  timestamp: string;
  scanResult: any;
}

type SortOption = 'Newest' | 'Oldest' | 'A-Z' | 'Z-A';
type CategoryFilter = 'All' | 'Biscuit' | 'Snack' | 'Beverage';

const HistoryScreen: React.FC = () => {
  const { user } = useAuth();
  const [history, setHistory] = useState<ScanEntry[]>([]);
  const [filteredHistory, setFilteredHistory] = useState<ScanEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const isFocused = useIsFocused();
  const { t } = useLanguage();
  
  // Filter states
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('All');
  const [sortOption, setSortOption] = useState<SortOption>('Newest');
  const [selectedSchool, setSelectedSchool] = useState<string>('All');
  const [colorFilters, setColorFilters] = useState<Set<string>>(new Set(['GREEN', 'YELLOW', 'RED']));
  const [showAllSchools, setShowAllSchools] = useState(false); // For guest users
  
  // Dropdown states
  const [showCategoryDropdown, setShowCategoryDropdown] = useState(false);
  const [showSortDropdown, setShowSortDropdown] = useState(false);
  const [showSchoolDropdown, setShowSchoolDropdown] = useState(false);
  
  // Modal states
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [selectedItem, setSelectedItem] = useState<ScanEntry | null>(null);
  const [editingName, setEditingName] = useState('');
  const [savingName, setSavingName] = useState(false);
  
  // Schools list
  const [schools, setSchools] = useState<string[]>([]);
  
  // Scroll to top
  const flatListRef = useRef<FlatList>(null);
  const [showScrollTop, setShowScrollTop] = useState(false);

  useEffect(() => {
    const fetchHistory = async () => {
      setLoading(true);
      try {
        if (user && user.role !== 'anonymous') {
          // Fetch from backend
          const response = await scanAPI.getHistory();
          setHistory(response);
          
          // Fetch schools for superadmin
          if (user.role === 'superadmin') {
            try {
              const schoolList = await authAPI.getSchools();
              const schoolNames = ['All', ...schoolList.map((s: any) => s.school)];
              setSchools(schoolNames);
            } catch (err) {
              console.error('Error fetching schools:', err);
            }
          }
        } else {
          // Guest: load from local storage
          const guestHistory = await storage.getGuestHistory();
          setHistory(guestHistory || []);
          
          // For guests, fetch schools when showing all schools
          if (showAllSchools) {
            try {
              const schoolList = await scanAPI.getSchools();
              const schoolNames = ['All', ...schoolList.map((s: any) => s.school)];
              setSchools(schoolNames);
            } catch (err) {
              console.error('Error fetching schools:', err);
            }
          }
        }
      } catch (err) {
        console.error('Error fetching history:', err);
        setHistory([]);
      } finally {
        setLoading(false);
      }
    };
    if (isFocused) fetchHistory();
  }, [user, isFocused, showAllSchools]);

  // Apply filters and sorting
  useEffect(() => {
    let filtered = [...history];

    // Role-based filtering
    if (user?.role === 'admin') {
      // Admin: only their own school
      filtered = filtered.filter(item => item.school === user.school);
    } else if (user?.role === 'anonymous' && !showAllSchools) {
      // Guest: only their own records when not showing all schools
      filtered = filtered.filter(item => !item.school || item.school === '');
    } else if (user?.role === 'anonymous' && showAllSchools) {
      // Guest: all schools when toggled
      // No additional filtering needed
    }
    // Superadmin: all records by default

    // Category filter
    if (categoryFilter !== 'All') {
      filtered = filtered.filter(item => item.productCategory === categoryFilter);
    }

    // School filter (for superadmin and guest when showing all)
    if (selectedSchool !== 'All' && (user?.role === 'superadmin' || (user?.role === 'anonymous' && showAllSchools))) {
      filtered = filtered.filter(item => item.school === selectedSchool);
    }

    // Color filter
    filtered = filtered.filter(item => {
      const scanData = item.scanResult || item;
      const category = scanData.category || 'UNKNOWN';
      return colorFilters.has(category);
    });

    // Sorting
    filtered.sort((a, b) => {
      switch (sortOption) {
        case 'Newest':
          return new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime();
        case 'Oldest':
          return new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime();
        case 'A-Z':
          return (a.foodName || '').localeCompare(b.foodName || '');
        case 'Z-A':
          return (b.foodName || '').localeCompare(a.foodName || '');
        default:
          return 0;
      }
    });

    setFilteredHistory(filtered);
  }, [history, categoryFilter, sortOption, selectedSchool, colorFilters, user, showAllSchools]);

  const formatDate = (timestamp: string) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffInHours = (now.getTime() - date.getTime()) / (1000 * 60 * 60);
    
    if (diffInHours < 24) {
      return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } else if (diffInHours < 48) {
      return 'Yesterday';
    } else {
      return date.toLocaleDateString();
    }
  };

  const toggleColorFilter = (color: string) => {
    const newFilters = new Set(colorFilters);
    if (newFilters.has(color)) {
      newFilters.delete(color);
    } else {
      newFilters.add(color);
    }
    setColorFilters(newFilters);
  };

  const openDetailModal = (item: ScanEntry) => {
    setSelectedItem(item);
    setEditingName(item.foodName || '');
    setShowDetailModal(true);
  };

  const handleSaveName = async () => {
    if (!selectedItem) return;
    const trimmed = editingName.trim();
    if (!trimmed) {
      Alert.alert('Validation', 'Please enter a product name.');
      return;
    }
    setSavingName(true);
    try {
      if (user && user.role !== 'anonymous') {
        if (!selectedItem.id) throw new Error('Missing item id');
        await scanAPI.updateFoodName(selectedItem.id, trimmed);
        const response = await scanAPI.getHistory();
        setHistory(response);
      } else {
        // Guest: update local storage entry
        const key = selectedItem.id?.toString() || selectedItem.timestamp;
        const updated = history.map(h =>
          (h.id?.toString() || h.timestamp) === key ? { ...h, foodName: trimmed } : h
        );
        await storage.saveGuestHistory(updated);
        setHistory(updated);
      }
      setShowDetailModal(false);
      setSelectedItem(null);
      setEditingName('');
    } catch (e) {
      console.error('Error updating food name:', e);
      Alert.alert('Error', 'Failed to update the food name.');
    } finally {
      setSavingName(false);
    }
  };

  const handleScroll = (event: any) => {
    const offsetY = event.nativeEvent.contentOffset.y;
    setShowScrollTop(offsetY > 300);
  };

  const scrollToTop = () => {
    flatListRef.current?.scrollToOffset({ offset: 0, animated: true });
  };

  const renderItem = ({ item }: { item: ScanEntry }) => {
    const scanData = item.scanResult || item;
    const category = scanData.category || 'UNKNOWN';
    const color = getComplianceColor(category);

    return (
      <TouchableOpacity
        style={styles.card}
        onPress={() => openDetailModal(item)}
        activeOpacity={0.7}
      >
        <View style={styles.cardHeader}>
          <View style={styles.cardTitleSection}>
            <Text style={styles.cardTitle} numberOfLines={1}>
              {item.foodName || 'Unknown Product'}
            </Text>
            {item.school && (
              <Text style={styles.cardSchool} numberOfLines={1}>
                {item.school}
              </Text>
            )}
          </View>
          <View style={[styles.statusBadge, { backgroundColor: color }]}>
            <Text style={styles.statusText}>
              {getComplianceEmoji(category)} {category}
            </Text>
          </View>
        </View>
        <View style={styles.cardFooter}>
          <Text style={styles.cardDate}>{formatDate(item.timestamp)}</Text>
          {item.productCategory && (
            <Text style={styles.cardCategory}>{item.productCategory}</Text>
          )}
        </View>
      </TouchableOpacity>
    );
  };

  const renderDropdown = (
    label: string,
    value: string,
    options: string[],
    visible: boolean,
    onToggle: () => void,
    onSelect: (option: string) => void
  ) => {
    return (
      <View style={styles.dropdownContainer}>
        <TouchableOpacity
          style={styles.dropdownButton}
          onPress={onToggle}
          activeOpacity={0.7}
        >
          <Text style={styles.dropdownLabel}>{label}</Text>
          <Text style={styles.dropdownValue}>{value}</Text>
          <Text style={styles.dropdownArrow}>{visible ? '▲' : '▼'}</Text>
        </TouchableOpacity>
        {visible && (
          <View style={styles.dropdownOptions}>
            {options.map((option) => (
              <TouchableOpacity
                key={option}
                style={[
                  styles.dropdownOption,
                  value === option && styles.dropdownOptionSelected
                ]}
                onPress={() => {
                  onSelect(option);
                  onToggle();
                }}
              >
                <Text style={[
                  styles.dropdownOptionText,
                  value === option && styles.dropdownOptionTextSelected
                ]}>
                  {option}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </View>
    );
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
        <Text style={styles.loadingText}>Loading history...</Text>
      </View>
    );
  }

  const categoryOptions: CategoryFilter[] = ['All', 'Biscuit', 'Snack', 'Beverage'];
  const sortOptions: SortOption[] = ['Newest', 'Oldest', 'A-Z', 'Z-A'];

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Scan History</Text>
        {user?.role === 'anonymous' && (
          <TouchableOpacity
            style={[styles.toggleButton, showAllSchools && styles.toggleButtonActive]}
            onPress={() => setShowAllSchools(!showAllSchools)}
          >
            <Text style={[styles.toggleButtonText, showAllSchools && styles.toggleButtonTextActive]}>
              {showAllSchools ? 'Show My History' : 'Show All Schools'}
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Filters Section */}
      <View style={styles.filtersContainer}>
        {/* Row 1: Category and Sort */}
        <View style={styles.filterRow}>
          {renderDropdown(
            'Category',
            categoryFilter,
            categoryOptions,
            showCategoryDropdown,
            () => {
              setShowCategoryDropdown(!showCategoryDropdown);
              setShowSortDropdown(false);
              setShowSchoolDropdown(false);
            },
            (option) => setCategoryFilter(option as CategoryFilter)
          )}
          {renderDropdown(
            'Sort',
            sortOption,
            sortOptions,
            showSortDropdown,
            () => {
              setShowSortDropdown(!showSortDropdown);
              setShowCategoryDropdown(false);
              setShowSchoolDropdown(false);
            },
            (option) => setSortOption(option as SortOption)
          )}
        </View>

        {/* Row 2: School Filter (only for superadmin and guest when showing all) */}
        {(user?.role === 'superadmin' || (user?.role === 'anonymous' && showAllSchools)) && (
          <View style={styles.filterRow}>
            {renderDropdown(
              'School',
              selectedSchool,
              schools.length > 0 ? schools : ['All'],
              showSchoolDropdown,
              () => {
                setShowSchoolDropdown(!showSchoolDropdown);
                setShowCategoryDropdown(false);
                setShowSortDropdown(false);
              },
              (option) => setSelectedSchool(option)
            )}
          </View>
        )}

        {/* Row 3: Color Filter */}
        <View style={styles.colorFilterRow}>
          <Text style={styles.colorFilterLabel}>Filter by Color:</Text>
          <View style={styles.colorFilterOptions}>
            {['GREEN', 'YELLOW', 'RED'].map((color) => {
              const isSelected = colorFilters.has(color);
              const colorValue = getComplianceColor(color);
              return (
                <TouchableOpacity
                  key={color}
                  style={[
                    styles.colorCheckbox,
                    { borderColor: colorValue },
                    isSelected && { backgroundColor: colorValue }
                  ]}
                  onPress={() => toggleColorFilter(color)}
                >
                  <Text style={[
                    styles.colorCheckboxText,
                    isSelected && styles.colorCheckboxTextSelected
                  ]}>
                    {getComplianceEmoji(color)} {color}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </View>

      {/* History List */}
      {filteredHistory.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyIcon}>📜</Text>
          <Text style={styles.emptyTitle}>{t('noScanHistory')}</Text>
          <Text style={styles.emptySubtitle}>
            {t('historyEmpty')}
          </Text>
        </View>
      ) : (
        <>
          <FlatList
            ref={flatListRef}
            data={filteredHistory}
            keyExtractor={(item, idx) => item.id?.toString() || item.timestamp || idx.toString()}
            renderItem={renderItem}
            contentContainerStyle={styles.list}
            showsVerticalScrollIndicator={false}
            onScroll={handleScroll}
            scrollEventThrottle={16}
          />
          {showScrollTop && (
            <TouchableOpacity
              style={styles.scrollTopButton}
              onPress={scrollToTop}
              activeOpacity={0.7}
            >
              <Text style={styles.scrollTopText}>↑</Text>
            </TouchableOpacity>
          )}
        </>
      )}

      {/* Detail Modal */}
      <Modal visible={showDetailModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Product Details</Text>
            
            <View style={styles.modalSection}>
              <Text style={styles.modalLabel}>Product Name</Text>
              <TextInput
                style={styles.modalInput}
                value={editingName}
                onChangeText={setEditingName}
                placeholder="Enter product name"
              />
            </View>

            {selectedItem && (
              <>
                <View style={styles.modalSection}>
                  <Text style={styles.modalLabel}>Category</Text>
                  <Text style={styles.modalValue}>
                    {selectedItem.productCategory || 'N/A'}
                  </Text>
                </View>

                {selectedItem.school && (
                  <View style={styles.modalSection}>
                    <Text style={styles.modalLabel}>School</Text>
                    <Text style={styles.modalValue}>{selectedItem.school}</Text>
                  </View>
                )}

                <View style={styles.modalSection}>
                  <Text style={styles.modalLabel}>Date</Text>
                  <Text style={styles.modalValue}>
                    {new Date(selectedItem.timestamp).toLocaleString()}
                  </Text>
                </View>

                <View style={styles.modalSection}>
                  <Text style={styles.modalLabel}>Status</Text>
                  {(() => {
                    const scanData = selectedItem.scanResult || selectedItem;
                    const category = scanData.category || 'UNKNOWN';
                    const color = getComplianceColor(category);
                    return (
                      <View style={[styles.statusBadge, { backgroundColor: color }]}>
                        <Text style={styles.statusText}>
                          {getComplianceEmoji(category)} {category}
                        </Text>
                      </View>
                    );
                  })()}
                </View>

                <View style={styles.modalSection}>
                  <Text style={styles.modalLabel}>Nutritional Values</Text>
                  <View style={styles.nutritionGrid}>
                    {(() => {
                      const scanData = selectedItem.scanResult || selectedItem;
                      return [
                        { label: 'Total Carbs', value: scanData?.totalCarb, unit: 'g' },
                        { label: 'Sodium', value: scanData?.sodium, unit: 'mg' },
                        { label: 'Sat Fat', value: scanData?.satFat, unit: 'g' },
                        { label: 'Trans Fat', value: scanData?.transFat, unit: 'g' },
                      ].map((nutrient) => (
                        <View key={nutrient.label} style={styles.nutritionItem}>
                          <Text style={styles.nutritionLabel}>{nutrient.label}</Text>
                          <Text style={styles.nutritionValue}>
                            {nutrient.value !== null && nutrient.value !== undefined
                              ? `${nutrient.value}${nutrient.unit}`
                              : 'N/A'}
                          </Text>
                        </View>
                      ));
                    })()}
                  </View>
                </View>
              </>
            )}

            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={styles.cancelButton}
                onPress={() => {
                  setShowDetailModal(false);
                  setSelectedItem(null);
                  setEditingName('');
                }}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.saveButton, savingName && { opacity: 0.6 }]}
                onPress={handleSaveName}
                disabled={savingName}
              >
                {savingName ? (
                  <ActivityIndicator size="small" color={theme.colors.white} />
                ) : (
                  <Text style={styles.saveButtonText}>Save</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: theme.colors.background,
  },
  loadingText: {
    marginTop: theme.spacing[4],
    fontSize: theme.typography.base,
    color: theme.colors.textSecondary,
    fontWeight: theme.typography.medium,
  },
  header: {
    paddingHorizontal: theme.spacing[6],
    paddingTop: theme.spacing[2],
    paddingBottom: theme.spacing[4],
    backgroundColor: theme.colors.white,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.borderLight,
  },
  title: {
    fontSize: theme.typography['2xl'],
    fontWeight: theme.typography.bold,
    color: theme.colors.textPrimary,
    marginBottom: theme.spacing[2],
  },
  toggleButton: {
    alignSelf: 'flex-start',
    paddingHorizontal: theme.spacing[4],
    paddingVertical: theme.spacing[2],
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.gray100,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  toggleButtonActive: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
  },
  toggleButtonText: {
    fontSize: theme.typography.sm,
    fontWeight: theme.typography.medium,
    color: theme.colors.textSecondary,
  },
  toggleButtonTextActive: {
    color: theme.colors.white,
  },
  filtersContainer: {
    backgroundColor: theme.colors.white,
    paddingHorizontal: theme.spacing[4],
    paddingVertical: theme.spacing[3],
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.borderLight,
  },
  filterRow: {
    flexDirection: 'row',
    gap: theme.spacing[2],
    marginBottom: theme.spacing[2],
  },
  dropdownContainer: {
    flex: 1,
    position: 'relative',
    zIndex: 10,
  },
  dropdownButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.gray50,
    paddingHorizontal: theme.spacing[3],
    paddingVertical: theme.spacing[2],
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  dropdownLabel: {
    fontSize: theme.typography.xs,
    color: theme.colors.textSecondary,
    marginRight: theme.spacing[1],
  },
  dropdownValue: {
    flex: 1,
    fontSize: theme.typography.sm,
    fontWeight: theme.typography.medium,
    color: theme.colors.textPrimary,
  },
  dropdownArrow: {
    fontSize: theme.typography.xs,
    color: theme.colors.textSecondary,
  },
  dropdownOptions: {
    position: 'absolute',
    top: '100%',
    left: 0,
    right: 0,
    backgroundColor: theme.colors.white,
    borderRadius: theme.borderRadius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    marginTop: theme.spacing[1],
    maxHeight: 200,
    zIndex: 1000,
    ...theme.shadows.lg,
  },
  dropdownOption: {
    paddingHorizontal: theme.spacing[3],
    paddingVertical: theme.spacing[2],
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.borderLight,
  },
  dropdownOptionSelected: {
    backgroundColor: theme.colors.primary + '10',
  },
  dropdownOptionText: {
    fontSize: theme.typography.sm,
    color: theme.colors.textPrimary,
  },
  dropdownOptionTextSelected: {
    color: theme.colors.primary,
    fontWeight: theme.typography.semibold,
  },
  colorFilterRow: {
    marginTop: theme.spacing[2],
  },
  colorFilterLabel: {
    fontSize: theme.typography.sm,
    fontWeight: theme.typography.medium,
    color: theme.colors.textSecondary,
    marginBottom: theme.spacing[2],
  },
  colorFilterOptions: {
    flexDirection: 'row',
    gap: theme.spacing[2],
  },
  colorCheckbox: {
    flex: 1,
    paddingVertical: theme.spacing[2],
    paddingHorizontal: theme.spacing[2],
    borderRadius: theme.borderRadius.md,
    borderWidth: 2,
    alignItems: 'center',
  },
  colorCheckboxText: {
    fontSize: theme.typography.xs,
    fontWeight: theme.typography.medium,
    color: theme.colors.textSecondary,
  },
  colorCheckboxTextSelected: {
    color: theme.colors.white,
    fontWeight: theme.typography.semibold,
  },
  list: {
    paddingHorizontal: theme.spacing[4],
    paddingTop: theme.spacing[4],
    paddingBottom: theme.spacing[8],
  },
  card: {
    backgroundColor: theme.colors.white,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing[4],
    marginBottom: theme.spacing[3],
    ...theme.shadows.base,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: theme.spacing[2],
  },
  cardTitleSection: {
    flex: 1,
    marginRight: theme.spacing[2],
  },
  cardTitle: {
    fontSize: theme.typography.lg,
    fontWeight: theme.typography.semibold,
    color: theme.colors.textPrimary,
    marginBottom: theme.spacing[1],
  },
  cardSchool: {
    fontSize: theme.typography.sm,
    color: theme.colors.textSecondary,
  },
  statusBadge: {
    paddingHorizontal: theme.spacing[3],
    paddingVertical: theme.spacing[1],
    borderRadius: theme.borderRadius.full,
  },
  statusText: {
    color: theme.colors.white,
    fontSize: theme.typography.xs,
    fontWeight: theme.typography.semibold,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: theme.spacing[2],
    borderTopWidth: 1,
    borderTopColor: theme.colors.borderLight,
  },
  cardDate: {
    fontSize: theme.typography.sm,
    color: theme.colors.textSecondary,
  },
  cardCategory: {
    fontSize: theme.typography.sm,
    color: theme.colors.primary,
    fontWeight: theme.typography.medium,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: theme.spacing[6],
  },
  emptyIcon: {
    fontSize: 64,
    marginBottom: theme.spacing[4],
  },
  emptyTitle: {
    fontSize: theme.typography.xl,
    fontWeight: theme.typography.semibold,
    color: theme.colors.textPrimary,
    marginBottom: theme.spacing[2],
  },
  emptySubtitle: {
    fontSize: theme.typography.base,
    color: theme.colors.textSecondary,
    textAlign: 'center',
    lineHeight: theme.typography.base * 1.5,
  },
  scrollTopButton: {
    position: 'absolute',
    bottom: theme.spacing[6],
    right: theme.spacing[6],
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: theme.colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    ...theme.shadows.lg,
  },
  scrollTopText: {
    fontSize: theme.typography.xl,
    color: theme.colors.white,
    fontWeight: theme.typography.bold,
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
    maxHeight: '80%',
  },
  modalTitle: {
    fontSize: theme.typography.xl,
    fontWeight: theme.typography.bold,
    color: theme.colors.textPrimary,
    marginBottom: theme.spacing[4],
  },
  modalSection: {
    marginBottom: theme.spacing[4],
  },
  modalLabel: {
    fontSize: theme.typography.sm,
    fontWeight: theme.typography.medium,
    color: theme.colors.textSecondary,
    marginBottom: theme.spacing[2],
  },
  modalInput: {
    backgroundColor: theme.colors.gray50,
    borderRadius: theme.borderRadius.md,
    paddingHorizontal: theme.spacing[4],
    paddingVertical: theme.spacing[3],
    fontSize: theme.typography.base,
    color: theme.colors.textPrimary,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  modalValue: {
    fontSize: theme.typography.base,
    color: theme.colors.textPrimary,
  },
  nutritionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing[3],
  },
  nutritionItem: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: theme.colors.gray50,
    padding: theme.spacing[3],
    borderRadius: theme.borderRadius.md,
  },
  nutritionLabel: {
    fontSize: theme.typography.sm,
    color: theme.colors.textSecondary,
    marginBottom: theme.spacing[1],
  },
  nutritionValue: {
    fontSize: theme.typography.lg,
    fontWeight: theme.typography.semibold,
    color: theme.colors.textPrimary,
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
  saveButton: {
    flex: 1,
    backgroundColor: theme.colors.primary,
    paddingVertical: theme.spacing[3],
    borderRadius: theme.borderRadius.md,
    alignItems: 'center',
  },
  saveButtonText: {
    color: theme.colors.white,
    fontSize: theme.typography.base,
    fontWeight: theme.typography.medium,
  },
});

export default HistoryScreen; 