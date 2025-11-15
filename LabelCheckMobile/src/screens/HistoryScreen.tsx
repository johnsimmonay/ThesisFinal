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
import Icon from 'react-native-vector-icons/Ionicons';
import { useAuth } from '../contexts/AuthContext';
import { authAPI } from '../services/api';
import { useLanguage } from '../contexts/LanguageContext';
import { scanAPI, storage, authAPI } from '../services/api';
import { useIsFocused, useRoute, RouteProp } from '@react-navigation/native';
import { theme, getComplianceColor, getComplianceEmoji } from '../styles/theme';

const { width, height } = Dimensions.get('window');

interface ScanEntry {
  id?: number;
  foodName?: string;
  productCategory?: string;
  school?: string;
  timestamp: string;
  scanResult: any;
  productCategory?: 'Biscuit' | 'Snack' | 'Beverage' | string;
  school?: string | null;
}

type SortOption = 'Newest' | 'Oldest' | 'A-Z' | 'Z-A';
type CategoryFilter = 'All' | 'Biscuit' | 'Snack' | 'Beverage';

type HistoryRouteParams = {
  preSelectedSchool?: string;
};

const HistoryScreen: React.FC = () => {
  const { user } = useAuth();
  const route = useRoute<RouteProp<{ params: HistoryRouteParams }, 'params'>>();
  const preSelectedSchool = route.params?.preSelectedSchool;
  
  const [history, setHistory] = useState<ScanEntry[]>([]);
  const [filteredHistory, setFilteredHistory] = useState<ScanEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const isFocused = useIsFocused();
  const { t } = useLanguage();
  
  // Filter states
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('All');
  const [sortOption, setSortOption] = useState<SortOption>('Newest');
  const [selectedSchool, setSelectedSchool] = useState<string>(preSelectedSchool || 'All');
  const [colorFilters, setColorFilters] = useState<Set<string>>(new Set(['GREEN', 'YELLOW', 'RED']));
  const [showAllSchools, setShowAllSchools] = useState(false); // For guest users
  
  // Dropdown states
  const [showCategoryDropdown, setShowCategoryDropdown] = useState(false);
  const [showSortDropdown, setShowSortDropdown] = useState(false);
  const [showSchoolDropdown, setShowSchoolDropdown] = useState(false);
  const [showSchoolModal, setShowSchoolModal] = useState(false);
  
  // Modal states
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [selectedItem, setSelectedItem] = useState<ScanEntry | null>(null);
  const [editingName, setEditingName] = useState('');
  const [savingName, setSavingName] = useState(false);
  
  // Delete functionality (for admin and guest only)
  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [selectedItems, setSelectedItems] = useState<Set<string>>(new Set());
  const [deleting, setDeleting] = useState(false);
  
  // Schools list
  const [schools, setSchools] = useState<string[]>([]);
  
  // Scroll to top
  const flatListRef = useRef<FlatList>(null);
  const [showScrollTop, setShowScrollTop] = useState(false);

  // Set pre-selected school when route params change
  useEffect(() => {
    if (preSelectedSchool) {
      setSelectedSchool(preSelectedSchool);
    }
  }, [preSelectedSchool]);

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
          // Guest user
          if (showAllSchools) {
            // When showing all schools, fetch from backend
            try {
              const response = await scanAPI.getHistory();
              setHistory(response || []);
              
              // Fetch schools list
              try {
                const schoolList = await authAPI.getSchools();
                const schoolNames = ['All', ...schoolList.map((s: any) => s.school).filter((s: string) => s && s.trim() !== '')];
                setSchools(schoolNames.length > 1 ? schoolNames : ['All']);
              } catch (err) {
                console.error('Error fetching schools:', err);
                setSchools(['All']);
              }
            } catch (err) {
              console.error('Error fetching backend history:', err);
              setHistory([]);
            }
          } else {
            // When showing own history, load from local storage
            const guestHistory = await storage.getGuestHistory();
            setHistory(guestHistory || []);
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
      // Guest: all schools when toggled - filter out local history (items without school)
      filtered = filtered.filter(item => item.school && item.school !== '');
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

  const toggleSelection = (itemId: string) => {
    const newSelected = new Set(selectedItems);
    if (newSelected.has(itemId)) {
      newSelected.delete(itemId);
    } else {
      newSelected.add(itemId);
    }
    setSelectedItems(newSelected);
  };

  const handleDeleteSelected = async () => {
    if (selectedItems.size === 0) return;
    
    Alert.alert(
      'Confirm Delete',
      `Are you sure you want to delete ${selectedItems.size} item(s)?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setDeleting(true);
            try {
              if (user && user.role !== 'anonymous') {
                // Backend delete
                const ids = Array.from(selectedItems).map(id => parseInt(id)).filter(id => !isNaN(id));
                if (ids.length > 0) {
                  await scanAPI.deleteHistoryBulk(ids);
                  const response = await scanAPI.getHistory();
                  setHistory(response);
                }
              } else {
                // Guest: delete from local storage
                const updated = history.filter(h => {
                  const itemId = h.id?.toString() || h.timestamp;
                  return !selectedItems.has(itemId);
                });
                await storage.saveGuestHistory(updated);
                setHistory(updated);
              }
              setSelectedItems(new Set());
              setIsSelectionMode(false);
              Alert.alert('Success', 'Items deleted successfully.');
            } catch (error) {
              console.error('Delete error:', error);
              Alert.alert('Error', 'Failed to delete items.');
            } finally {
              setDeleting(false);
            }
          }
        }
      ]
    );
  };

  const handleDeleteSingle = async (item: ScanEntry) => {
    const itemId = item.id?.toString() || item.timestamp;
    Alert.alert(
      'Confirm Delete',
      'Are you sure you want to delete this item?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setDeleting(true);
            try {
              if (user && user.role !== 'anonymous') {
                // Backend delete
                if (item.id) {
                  await scanAPI.deleteHistoryBulk([item.id]);
                  const response = await scanAPI.getHistory();
                  setHistory(response);
                }
              } else {
                // Guest: delete from local storage
                const updated = history.filter(h => {
                  const hId = h.id?.toString() || h.timestamp;
                  return hId !== itemId;
                });
                await storage.saveGuestHistory(updated);
                setHistory(updated);
              }
              Alert.alert('Success', 'Item deleted successfully.');
            } catch (error) {
              console.error('Delete error:', error);
              Alert.alert('Error', 'Failed to delete item.');
            } finally {
              setDeleting(false);
            }
          }
        }
      ]
    );
  };

  const renderItem = ({ item }: { item: ScanEntry }) => {
    const scanData = item.scanResult || item;
    const category = scanData.category || 'UNKNOWN';
    const color = getComplianceColor(category);
    const itemId = item.id?.toString() || item.timestamp;
    const isSelected = selectedItems.has(itemId);

    return (
      <TouchableOpacity
        style={[styles.card, isSelected && styles.cardSelected]}
        onPress={() => {
          if (isSelectionMode) {
            toggleSelection(itemId);
          } else {
            openDetailModal(item);
          }
        }}
        onLongPress={() => {
          if ((user?.role === 'admin' || user?.role === 'anonymous') && !isSelectionMode) {
            setIsSelectionMode(true);
            setSelectedItems(new Set([itemId]));
          }
        }}
        activeOpacity={0.7}
      >
        {isSelectionMode && (
          <View style={[styles.checkbox, isSelected && styles.checkboxSelected]}>
            {isSelected && <Text style={styles.checkmark}>✓</Text>}
          </View>
        )}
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
    onSelect: (option: string) => void,
    zIndex: number = 10,
    isSchoolDropdown: boolean = false
  ) => {
    const renderOption = (option: string, onPress?: () => void) => (
      <TouchableOpacity
        key={option}
        style={[
          styles.dropdownOption,
          value === option && styles.dropdownOptionSelected
        ]}
        onPress={() => {
          onSelect(option);
          if (onPress) {
            onPress();
          } else {
            onToggle();
          }
        }}
        activeOpacity={0.7}
      >
        <Text style={[
          styles.dropdownOptionText,
          value === option && styles.dropdownOptionTextSelected
        ]}>
          {option}
        </Text>
      </TouchableOpacity>
    );

    // For school dropdown with many options, use Modal instead
    const useModal = isSchoolDropdown && options.length > 5;

    return (
      <>
        <View style={[styles.dropdownContainer, { zIndex: visible ? zIndex : 10 }]}>
          <TouchableOpacity
            style={styles.dropdownButton}
            onPress={() => {
              if (useModal) {
                setShowSchoolModal(true);
              } else {
                onToggle();
              }
            }}
            activeOpacity={0.7}
          >
            <Text style={styles.dropdownLabel}>{label}:</Text>
            <Text style={styles.dropdownValue}>{value}</Text>
            <Text style={styles.dropdownArrow}>{visible ? '▲' : '▼'}</Text>
          </TouchableOpacity>
          {visible && !useModal && (
            <View 
              style={[styles.dropdownOptions, { zIndex: zIndex + 1 }]}
            >
              {options.map((option) => renderOption(option))}
            </View>
          )}
        </View>

        {/* Modal for school dropdown when many options */}
        {useModal && (
          <Modal
            visible={showSchoolModal}
            transparent
            animationType="fade"
            onRequestClose={() => setShowSchoolModal(false)}
          >
            <TouchableOpacity
              style={[styles.modalOverlay, { padding: theme.spacing[4] }]}
              activeOpacity={1}
              onPress={() => setShowSchoolModal(false)}
            >
              <View 
                style={styles.modalDropdownContainer}
                onStartShouldSetResponder={() => true}
              >
                <View style={styles.modalDropdownHeader}>
                  <Text style={styles.modalDropdownTitle}>Select School</Text>
                  <TouchableOpacity
                    onPress={() => setShowSchoolModal(false)}
                    style={styles.modalDropdownCloseButton}
                  >
                    <Text style={styles.modalDropdownCloseText}>✕</Text>
                  </TouchableOpacity>
                </View>
                <ScrollView
                  style={styles.modalDropdownScrollView}
                  contentContainerStyle={styles.modalDropdownScrollContent}
                  showsVerticalScrollIndicator={true}
                  bounces={false}
                  nestedScrollEnabled={true}
                >
                  {options.length > 0 ? (
                    options.map((option) => renderOption(option, () => setShowSchoolModal(false)))
                  ) : (
                    <View style={{ padding: theme.spacing[4] }}>
                      <Text style={{ color: theme.colors.textSecondary }}>No schools available</Text>
                    </View>
                  )}
                </ScrollView>
              </View>
            </TouchableOpacity>
          </Modal>
        )}
      </>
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
        <View style={styles.headerTopRow}>
          <Text style={styles.title}>Scan History</Text>
          {(user?.role === 'admin' || user?.role === 'anonymous') && !showAllSchools && (
            <TouchableOpacity
              style={styles.editButton}
              onPress={() => {
                if (isSelectionMode) {
                  setIsSelectionMode(false);
                  setSelectedItems(new Set());
                } else {
                  setIsSelectionMode(true);
                  setSelectedItems(new Set());
                }
              }}
            >
              <Text style={styles.editButtonText}>
                {isSelectionMode ? 'Done' : 'Edit'}
              </Text>
            </TouchableOpacity>
          )}
        </View>
        
        {isSelectionMode ? (
          <View style={styles.selectionControls}>
            <TouchableOpacity
              style={styles.selectAllButton}
              onPress={() => {
                if (selectedItems.size === filteredHistory.length) {
                  // Deselect all
                  setSelectedItems(new Set());
                } else {
                  // Select all
                  const allIds = new Set(filteredHistory.map(item => item.id?.toString() || item.timestamp));
                  setSelectedItems(allIds);
                }
              }}
            >
              <Text style={styles.selectAllButtonText}>
                {selectedItems.size === filteredHistory.length ? 'Deselect All' : 'Select All'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.deleteButton, selectedItems.size === 0 && styles.deleteButtonDisabled]}
              onPress={handleDeleteSelected}
              disabled={selectedItems.size === 0 || deleting}
            >
              <Text style={styles.deleteButtonText}>
                {deleting ? 'Deleting...' : `Delete (${selectedItems.size})`}
              </Text>
            </TouchableOpacity>
          </View>
        ) : null}
        
        <View style={styles.headerBottomRow}>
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
          <Text style={styles.recordCount}>
            {isSelectionMode 
              ? `${selectedItems.size} of ${filteredHistory.length} selected`
              : `${filteredHistory.length} scan${filteredHistory.length !== 1 ? 's' : ''} found`
            }
          </Text>
        </View>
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
            (option) => setCategoryFilter(option as CategoryFilter),
            showCategoryDropdown ? 30 : 10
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
            (option) => setSortOption(option as SortOption),
            showSortDropdown ? 30 : 10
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
              (option) => setSelectedSchool(option),
              showSchoolDropdown ? 20 : 10,
              true // isSchoolDropdown flag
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
            scrollEnabled={!(showSchoolDropdown || showSchoolModal || showCategoryDropdown || showSortDropdown)}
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
      <Modal 
        visible={showDetailModal} 
        animationType="slide" 
        transparent
        onRequestClose={() => {
          setShowDetailModal(false);
          setSelectedItem(null);
          setEditingName('');
        }}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Product Details</Text>
            </View>
            <View style={styles.modalScrollContainer}>
              <ScrollView 
                style={styles.modalScrollView}
                contentContainerStyle={styles.modalScrollContent}
                showsVerticalScrollIndicator={true}
                nestedScrollEnabled={true}
              >
              {!(user?.role === 'anonymous' && showAllSchools) ? (
                <View style={styles.modalSection}>
                  <Text style={styles.modalLabel}>Product Name</Text>
                  <TextInput
                    style={styles.modalInput}
                    value={editingName}
                    onChangeText={setEditingName}
                    placeholder="Enter product name"
                  />
                </View>
              ) : (
                <View style={styles.modalSection}>
                  <Text style={styles.modalLabel}>Product Name</Text>
                  <Text style={styles.modalValue}>
                    {selectedItem?.foodName || 'Unknown Product'}
                  </Text>
                </View>
              )}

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
              </ScrollView>
            </View>

            <View style={styles.modalButtons}>
              {/* Guest user viewing school history - only show Back button */}
              {user?.role === 'anonymous' && showAllSchools ? (
                <TouchableOpacity
                  style={styles.backButton}
                  onPress={() => {
                    setShowDetailModal(false);
                    setSelectedItem(null);
                    setEditingName('');
                  }}
                >
                  <Text style={styles.backButtonText}>Back</Text>
                </TouchableOpacity>
              ) : (
                <>
                  {(user?.role === 'admin' || user?.role === 'anonymous') && selectedItem && (
                    <TouchableOpacity
                      style={styles.deleteModalButton}
                      onPress={() => {
                        setShowDetailModal(false);
                        handleDeleteSingle(selectedItem);
                      }}
                      disabled={deleting}
                    >
                      <Text style={styles.deleteModalButtonText}>Delete</Text>
                    </TouchableOpacity>
                  )}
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
                </>
              )}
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
   headerTopRow: {
     flexDirection: 'row',
     justifyContent: 'space-between',
     alignItems: 'center',
     marginBottom: theme.spacing[2],
   },
   title: {
     fontSize: theme.typography['2xl'],
     fontWeight: theme.typography.bold,
     color: theme.colors.textPrimary,
     flex: 1,
   },
   editButton: {
     paddingVertical: theme.spacing[2],
     paddingHorizontal: theme.spacing[4],
     borderRadius: theme.borderRadius.md,
     backgroundColor: theme.colors.primary,
   },
   editButtonText: {
     color: theme.colors.white,
     fontSize: theme.typography.base,
     fontWeight: theme.typography.medium,
   },
   headerBottomRow: {
     flexDirection: 'row',
     justifyContent: 'space-between',
     alignItems: 'center',
     marginTop: theme.spacing[2],
   },
   recordCount: {
     fontSize: theme.typography.sm,
     color: theme.colors.textSecondary,
     fontWeight: theme.typography.medium,
   },
   selectionControls: {
     flexDirection: 'row',
     gap: theme.spacing[2],
     marginTop: theme.spacing[2],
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
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    overflow: 'hidden',
  },
  dropdownScrollView: {
    height: 195,
    width: '100%',
  },
  dropdownScrollContent: {
    flexGrow: 0,
  },
  dropdownNonScrollContent: {
    flex: 1,
  },
  dropdownOption: {
    paddingHorizontal: theme.spacing[3],
    paddingVertical: theme.spacing[2],
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.borderLight,
    minHeight: 44,
    justifyContent: 'center',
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
    marginHorizontal: theme.spacing[4],
    width: width - 32,
    maxHeight: '85%',
    flexDirection: 'column',
    overflow: 'hidden',
  },
  modalHeader: {
    padding: theme.spacing[6],
    paddingBottom: theme.spacing[4],
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.borderLight,
  },
  modalTitle: {
    fontSize: theme.typography.xl,
    fontWeight: theme.typography.bold,
    color: theme.colors.textPrimary,
  },
  modalScrollContainer: {
    height: height * 0.5,
    maxHeight: 500,
  },
  modalScrollView: {
    flex: 1,
  },
  modalScrollContent: {
    padding: theme.spacing[6],
    paddingBottom: theme.spacing[2],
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
    padding: theme.spacing[6],
    paddingTop: theme.spacing[4],
    borderTopWidth: 1,
    borderTopColor: theme.colors.borderLight,
    backgroundColor: theme.colors.white,
    borderBottomLeftRadius: theme.borderRadius.lg,
    borderBottomRightRadius: theme.borderRadius.lg,
  },
  deleteModalButton: {
    flex: 1,
    backgroundColor: theme.colors.error || '#ef4444',
    paddingVertical: theme.spacing[3],
    borderRadius: theme.borderRadius.md,
    alignItems: 'center',
  },
  deleteModalButtonText: {
    color: theme.colors.white,
    fontSize: theme.typography.base,
    fontWeight: theme.typography.medium,
  },
   selectAllButton: {
     flex: 1,
     paddingVertical: theme.spacing[2],
     paddingHorizontal: theme.spacing[3],
     backgroundColor: theme.colors.gray100,
     borderRadius: theme.borderRadius.md,
     alignItems: 'center',
   },
   selectAllButtonText: {
     color: theme.colors.textPrimary,
     fontSize: theme.typography.sm,
     fontWeight: theme.typography.medium,
   },
   deleteButton: {
     flex: 1,
     paddingVertical: theme.spacing[2],
     paddingHorizontal: theme.spacing[3],
     backgroundColor: theme.colors.error || '#ef4444',
     borderRadius: theme.borderRadius.md,
     alignItems: 'center',
   },
  deleteButtonDisabled: {
    backgroundColor: theme.colors.gray300,
    opacity: 0.5,
  },
  deleteButtonText: {
    color: theme.colors.white,
    fontSize: theme.typography.base,
    fontWeight: theme.typography.medium,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 4,
    borderWidth: 2,
    borderColor: theme.colors.border,
    marginRight: theme.spacing[3],
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkboxSelected: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
  },
  checkmark: {
    color: theme.colors.white,
    fontSize: 16,
    fontWeight: theme.typography.bold,
  },
  cardSelected: {
    backgroundColor: theme.colors.primaryLight || '#e0e7ff',
    borderColor: theme.colors.primary,
    borderWidth: 2,
  },
  backButton: {
    flex: 1,
    backgroundColor: theme.colors.primary,
    paddingVertical: theme.spacing[3],
    borderRadius: theme.borderRadius.md,
    alignItems: 'center',
  },
  backButtonText: {
    color: theme.colors.white,
    fontSize: theme.typography.base,
    fontWeight: theme.typography.medium,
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
  modalDropdownContainer: {
    backgroundColor: theme.colors.white,
    borderRadius: theme.borderRadius.lg,
    width: '100%',
    maxWidth: 400,
    maxHeight: '70%',
    overflow: 'hidden',
    ...theme.shadows.xl,
    flexDirection: 'column',
    minHeight: 250,
  },
  modalDropdownHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: theme.spacing[4],
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.borderLight,
    backgroundColor: theme.colors.white,
  },
  modalDropdownTitle: {
    fontSize: theme.typography.lg,
    fontWeight: theme.typography.semibold,
    color: theme.colors.textPrimary,
  },
  modalDropdownCloseButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: theme.colors.gray100,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalDropdownCloseText: {
    fontSize: theme.typography.lg,
    color: theme.colors.textSecondary,
    fontWeight: theme.typography.bold,
  },
  modalDropdownScrollView: {
    maxHeight: 400,
    minHeight: 200,
  },
  modalDropdownScrollContent: {
    paddingBottom: theme.spacing[2],
  },
});

export default HistoryScreen; 