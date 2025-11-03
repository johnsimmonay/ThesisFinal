import React, { useEffect, useState } from 'react';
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
  TextInput
} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import { useAuth } from '../contexts/AuthContext';
import { authAPI } from '../services/api';
import { useLanguage } from '../contexts/LanguageContext';
import { scanAPI, storage } from '../services/api';
import { useIsFocused } from '@react-navigation/native';
import { theme, getComplianceColor, getComplianceEmoji } from '../styles/theme';

const { width } = Dimensions.get('window');

interface ScanEntry {
  id?: number;
  foodName?: string;
  timestamp: string;
  scanResult: any;
  productCategory?: 'Biscuit' | 'Snack' | 'Beverage' | string;
  school?: string | null;
}

const HistoryScreen: React.FC = () => {
  const { user } = useAuth();
  const [history, setHistory] = useState<ScanEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState(false);
  const [selectedItems, setSelectedItems] = useState<Set<string>>(new Set());
  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const isFocused = useIsFocused();
  const { t } = useLanguage();
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingItem, setEditingItem] = useState<ScanEntry | null>(null);
  const [editedName, setEditedName] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [sortBy, setSortBy] = useState<'alpha-asc' | 'alpha-desc' | 'date-new' | 'date-old' | 'category'>('date-new');
  const [filterGreen, setFilterGreen] = useState(true);
  const [filterYellow, setFilterYellow] = useState(true);
  const [filterRed, setFilterRed] = useState(true);
  const [selectedSchool, setSelectedSchool] = useState<string>('All');
  const [showSortDropdown, setShowSortDropdown] = useState(false);
  const [showSchoolDropdown, setShowSchoolDropdown] = useState(false);
  const [schoolOptions, setSchoolOptions] = useState<string[]>(['All']);

  useEffect(() => {
    const fetchHistory = async () => {
      setLoading(true);
      try {
        if (user && user.role !== 'anonymous') {
          // Fetch from backend
          const response = await scanAPI.getHistory();
          setHistory(response);
        } else {
          // Guest: load from local storage
          const guestHistory = await storage.getGuestHistory();
          setHistory(guestHistory || []);
        }
      } catch (err) {
        setHistory([]);
      } finally {
        setLoading(false);
      }
    };
    if (isFocused) fetchHistory();
  }, [user, isFocused]);

  // Load school options for dropdown (superadmin/guest) from API, not from history
  useEffect(() => {
    const loadSchools = async () => {
      try {
        if (user?.role === 'superadmin' || user?.role === 'anonymous') {
          const schools = await authAPI.getSchools();
          const names = Array.from(new Set((schools || []).map((s: any) => s.school).filter(Boolean)));
          setSchoolOptions(['All', ...names]);
        } else if (user?.role === 'admin' && user.school) {
          setSchoolOptions(['All', user.school]);
        } else {
          setSchoolOptions(['All']);
        }
      } catch (e) {
        setSchoolOptions(['All']);
      }
    };
    loadSchools();
  }, [user]);

  // Reset selection when leaving selection mode
  useEffect(() => {
    if (!isSelectionMode) {
      setSelectedItems(new Set());
    }
  }, [isSelectionMode]);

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

  const toggleSelection = (itemId: string) => {
    const newSelected = new Set(selectedItems);
    if (newSelected.has(itemId)) {
      newSelected.delete(itemId);
    } else {
      newSelected.add(itemId);
    }
    setSelectedItems(newSelected);
  };

  const toggleSelectionMode = () => {
    setIsSelectionMode(!isSelectionMode);
  };

  const selectAll = () => {
    const allIds = history.map(item => item.id?.toString() || item.timestamp);
    setSelectedItems(new Set(allIds));
  };

  const deselectAll = () => {
    setSelectedItems(new Set());
  };

  const handleDelete = async () => {
    if (selectedItems.size === 0) return;

    Alert.alert(
      t('deleteSelectedItems'),
      t('deleteConfirm', { count: selectedItems.size, plural: selectedItems.size > 1 ? 's' : '' }),
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Delete', 
          style: 'destructive',
          onPress: async () => {
            setDeleting(true);
            try {
              if (user && user.role !== 'anonymous') {
                // Delete from backend
                const selectedIds = Array.from(selectedItems).map(id => parseInt(id));
                await scanAPI.deleteHistoryBulk(selectedIds);
                
                // Refresh history
                const response = await scanAPI.getHistory();
                setHistory(response);
              } else {
                // Delete from local storage for guests
                const selectedIds = Array.from(selectedItems);
                const updatedHistory = history.filter(item => 
                  !selectedIds.includes(item.id?.toString() || item.timestamp)
                );
                await storage.saveGuestHistory(updatedHistory);
                setHistory(updatedHistory);
              }
              
              // Exit selection mode
              setIsSelectionMode(false);
              setSelectedItems(new Set());
              
              Alert.alert('Success', t('deletedSuccess'));
            } catch (error) {
              console.error('Error deleting items:', error);
              Alert.alert(t('deleteError'), t('deleteFailed'));
            } finally {
              setDeleting(false);
            }
          }
        }
      ]
    );
  };

  const openEditModal = (item: ScanEntry) => {
    if (isSelectionMode) return;
    setEditingItem(item);
    setEditedName(item.foodName || '');
    setShowEditModal(true);
  };

  const handleSaveEdit = async () => {
    if (!editingItem) return;
    const trimmed = editedName.trim();
    if (!trimmed) {
      Alert.alert('Validation', 'Please enter a product name.');
      return;
    }
    setSavingEdit(true);
    try {
      if (user && user.role !== 'anonymous') {
        if (!editingItem.id) throw new Error('Missing item id');
        await scanAPI.updateFoodName(editingItem.id, trimmed);
        const response = await scanAPI.getHistory();
        setHistory(response);
      } else {
        // Guest: update local storage entry
        const key = editingItem.id?.toString() || editingItem.timestamp;
        const updated = history.map(h =>
          (h.id?.toString() || h.timestamp) === key ? { ...h, foodName: trimmed } : h
        );
        await storage.saveGuestHistory(updated);
        setHistory(updated);
      }
      setShowEditModal(false);
      setEditingItem(null);
      setEditedName('');
    } catch (e) {
      console.error('Error updating food name:', e);
      Alert.alert('Error', 'Failed to update the food name.');
    } finally {
      setSavingEdit(false);
    }
  };

  const renderItem = ({ item }: { item: ScanEntry }) => {
    const itemId = item.id?.toString() || item.timestamp;
    const isSelected = selectedItems.has(itemId);

    // Handle both data structures: backend (nested scanResult) and guest (flat)
    const scanData = item.scanResult || item;
    const category = scanData.category || 'UNKNOWN';
    const totalCarb = scanData.totalCarb;
    const sodium = scanData.sodium;
    const satFat = scanData.satFat;
    const transFat = scanData.transFat;

    // Helper function to format nutrient values (handle 0 values correctly)
    const formatNutrientValue = (value: number | null | undefined, unit: string) => {
      if (value === null || value === undefined) return `N/A`;
      return `${value}${unit}`;
    };

    return (
      <TouchableOpacity
        style={[
          styles.entry,
          isSelectionMode && styles.entrySelectable,
          isSelected && styles.entrySelected
        ]}
        onPress={() => {
          if (isSelectionMode) {
            toggleSelection(itemId);
          }
        }}
        onLongPress={() => {
          if (!isSelectionMode) {
            setIsSelectionMode(true);
            setSelectedItems(new Set([itemId]));
          }
        }}
      >
        {isSelectionMode && (
          <View style={[styles.checkbox, isSelected && styles.checkboxSelected]}>
            {isSelected && <Text style={styles.checkmark}>✓</Text>}
          </View>
        )}
        
        <View style={styles.entryContent}>
          <View style={styles.entryHeader}>
            <View style={styles.foodInfo}>
              <Text style={styles.foodName}>{item.foodName || 'Unknown Food'}</Text>
              <Text style={styles.timestamp}>{formatDate(item.timestamp)}</Text>
            </View>
            <View style={styles.rightSide}>
              <View style={[
                styles.complianceBadge,
                { backgroundColor: getComplianceColor(category) }
              ]}>
                <Text style={styles.complianceText}>
                  {getComplianceEmoji(category)} {category}
                </Text>
              </View>
              {!isSelectionMode && (
                <TouchableOpacity
                  style={styles.renameIconButton}
                  onPress={() => openEditModal(item)}
                  accessibilityLabel="Rename"
                >
                  <Icon name="create-outline" size={18} color={theme.colors.textPrimary} />
                </TouchableOpacity>
              )}
            </View>
          </View>
          
          <View style={styles.nutritionInfo}>
            <View style={styles.nutritionRow}>
              <Text style={styles.nutritionLabel}>Carbs:</Text>
              <Text style={styles.nutritionValue}>
                {formatNutrientValue(totalCarb, 'g')}
              </Text>
            </View>
            <View style={styles.nutritionRow}>
              <Text style={styles.nutritionLabel}>Sodium:</Text>
              <Text style={styles.nutritionValue}>
                {formatNutrientValue(sodium, 'mg')}
              </Text>
            </View>
            <View style={styles.nutritionRow}>
              <Text style={styles.nutritionLabel}>Sat Fat:</Text>
              <Text style={styles.nutritionValue}>
                {formatNutrientValue(satFat, 'g')}
              </Text>
            </View>
            <View style={styles.nutritionRow}>
              <Text style={styles.nutritionLabel}>Trans Fat:</Text>
              <Text style={styles.nutritionValue}>
                {formatNutrientValue(transFat, 'g')}
              </Text>
            </View>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  // Derived lists: filtering by school and color, sorting, and grouping by product category
  const filtered = (history || []).filter((h) => {
    const scanData = h.scanResult || h;
    const color = scanData.category;
    if (selectedSchool !== 'All' && (h.school || '') !== selectedSchool) return false;
    if (color === 'GREEN' && !filterGreen) return false;
    if (color === 'YELLOW' && !filterYellow) return false;
    if (color === 'RED' && !filterRed) return false;
    return true;
  });

  const sorted = [...filtered].sort((a, b) => {
    const aName = (a.foodName || '').toLowerCase();
    const bName = (b.foodName || '').toLowerCase();
    const aDate = new Date(a.timestamp).getTime();
    const bDate = new Date(b.timestamp).getTime();
    const aCat = (a.productCategory || '').toString();
    const bCat = (b.productCategory || '').toString();
    switch (sortBy) {
      case 'alpha-asc':
        return aName.localeCompare(bName);
      case 'alpha-desc':
        return bName.localeCompare(aName);
      case 'date-old':
        return aDate - bDate;
      case 'category':
        return aCat.localeCompare(bCat) || bDate - aDate;
      case 'date-new':
      default:
        return bDate - aDate;
    }
  });

  const categories: Array<'Biscuit' | 'Snack' | 'Beverage'> = ['Biscuit', 'Snack', 'Beverage'];
  const grouped: Record<string, ScanEntry[]> = {
    Biscuit: [],
    Snack: [],
    Beverage: [],
  };
  sorted.forEach((item) => {
    const cat = (item.productCategory as any) || 'Snack';
    if (grouped[cat]) grouped[cat].push(item);
    else {
      // ignore unknowns from main columns for now
    }
  });

  // Dropdown options come from API-loaded `schoolOptions`

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
        <Text style={styles.loadingText}>Loading history...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <Text style={styles.title}>Scan History</Text>
          {history.length > 0 && (
            <TouchableOpacity 
              style={styles.editButton} 
              onPress={toggleSelectionMode}
            >
              <Text style={styles.editButtonText}>
                {isSelectionMode ? 'Cancel' : 'Edit'}
              </Text>
            </TouchableOpacity>
          )}
        </View>
        <Text style={styles.subtitle}>
          {isSelectionMode 
            ? `${selectedItems.size} of ${history.length} selected`
            : `${history.length} scan${history.length !== 1 ? 's' : ''} found`
          }
        </Text>
      </View>

      {/* Selection Mode Actions */}
      {isSelectionMode && history.length > 0 && (
        <View style={styles.selectionActions}>
          <TouchableOpacity 
            style={styles.actionButton} 
            onPress={selectedItems.size === history.length ? deselectAll : selectAll}
          >
            <Text style={styles.actionButtonText}>
              {selectedItems.size === history.length ? 'Deselect All' : 'Select All'}
            </Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={[
              styles.deleteButton, 
              selectedItems.size === 0 && styles.deleteButtonDisabled
            ]} 
            onPress={handleDelete}
            disabled={selectedItems.size === 0 || deleting}
          >
            {deleting ? (
              <ActivityIndicator size="small" color={theme.colors.white} />
            ) : (
              <Text style={styles.deleteButtonText}>
                Delete ({selectedItems.size})
              </Text>
            )}
          </TouchableOpacity>
        </View>
      )}

      {/* Controls row 1: Sort + School as dropdowns */}
      <View style={{ paddingHorizontal: theme.spacing[6], paddingTop: theme.spacing[2] }}>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: theme.colors.textSecondary, marginBottom: 6 }}>Sort</Text>
            <TouchableOpacity
              onPress={() => setShowSortDropdown(true)}
              style={styles.dropdownButton}
            >
              <Text style={styles.dropdownButtonText}>
                {({
                  'date-new': 'Newest',
                  'date-old': 'Oldest',
                  'alpha-asc': 'A–Z',
                  'alpha-desc': 'Z–A',
                  'category': 'Category',
                } as any)[sortBy]}
              </Text>
              <Icon name="chevron-down" size={16} color={theme.colors.textSecondary} />
            </TouchableOpacity>
          </View>
          {(user?.role === 'superadmin' || user?.role === 'anonymous') && (
            <View style={{ flex: 1 }}>
              <Text style={{ color: theme.colors.textSecondary, marginBottom: 6 }}>Filter by School</Text>
              <TouchableOpacity
                onPress={() => setShowSchoolDropdown(true)}
                style={styles.dropdownButton}
              >
                <Text style={styles.dropdownButtonText}>{selectedSchool}</Text>
                <Icon name="chevron-down" size={16} color={theme.colors.textSecondary} />
              </TouchableOpacity>
            </View>
          )}
        </View>
      </View>

      {/* Controls row 2: Filter by Color with checkboxes */}
      <View style={{ paddingHorizontal: theme.spacing[6], paddingVertical: theme.spacing[4] }}>
        <Text style={{ color: theme.colors.textSecondary, marginBottom: 6 }}>Filter by Color</Text>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <TouchableOpacity onPress={() => setFilterGreen(!filterGreen)} style={styles.checkboxRow}>
            <View style={[styles.checkboxBox, filterGreen && styles.checkboxBoxChecked]}>
              {filterGreen && <Text style={styles.checkboxCheck}>✓</Text>}
            </View>
            <Text style={styles.checkboxLabel}>🟢 Green</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => setFilterYellow(!filterYellow)} style={styles.checkboxRow}>
            <View style={[styles.checkboxBox, filterYellow && styles.checkboxBoxChecked]}>
              {filterYellow && <Text style={styles.checkboxCheck}>✓</Text>}
            </View>
            <Text style={styles.checkboxLabel}>🟡 Yellow</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => setFilterRed(!filterRed)} style={styles.checkboxRow}>
            <View style={[styles.checkboxBox, filterRed && styles.checkboxBoxChecked]}>
              {filterRed && <Text style={styles.checkboxCheck}>✓</Text>}
            </View>
            <Text style={styles.checkboxLabel}>🔴 Red</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Sort dropdown modal */}
      <Modal visible={showSortDropdown} animationType="fade" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { paddingVertical: 0, paddingHorizontal: 0, width: width - 80 }]}> 
            {[
              { key: 'date-new', label: 'Newest' },
              { key: 'date-old', label: 'Oldest' },
              { key: 'alpha-asc', label: 'A–Z' },
              { key: 'alpha-desc', label: 'Z–A' },
              { key: 'category', label: 'Category' },
            ].map((opt: any, idx: number) => (
              <TouchableOpacity
                key={opt.key}
                style={[styles.dropdownItem, idx > 0 && styles.dropdownItemDivider]}
                onPress={() => { setSortBy(opt.key); setShowSortDropdown(false); }}
              >
                <Text style={styles.dropdownItemText}>{opt.label}</Text>
                {sortBy === opt.key && <Icon name="checkmark" size={16} color={theme.colors.primary} />}
              </TouchableOpacity>
            ))}
            <TouchableOpacity style={[styles.dropdownItem, styles.dropdownCancel]} onPress={() => setShowSortDropdown(false)}>
              <Text style={styles.dropdownCancelText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* School dropdown modal */}
      <Modal visible={showSchoolDropdown} animationType="fade" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { paddingVertical: 0, paddingHorizontal: 0, width: width - 80 }]}> 
            {schoolOptions.map((s, idx) => (
              <TouchableOpacity
                key={s}
                style={[styles.dropdownItem, idx > 0 && styles.dropdownItemDivider]}
                onPress={() => { setSelectedSchool(s); setShowSchoolDropdown(false); }}
              >
                <Text style={styles.dropdownItemText}>{s}</Text>
                {selectedSchool === s && <Icon name="checkmark" size={16} color={theme.colors.primary} />}
              </TouchableOpacity>
            ))}
            <TouchableOpacity style={[styles.dropdownItem, styles.dropdownCancel]} onPress={() => setShowSchoolDropdown(false)}>
              <Text style={styles.dropdownCancelText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {sorted.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyIcon}>📜</Text>
          <Text style={styles.emptyTitle}>{t('noScanHistory')}</Text>
          <Text style={styles.emptySubtitle}>
            {t('historyEmpty')}
          </Text>
        </View>
      ) : (
        <View style={{ paddingHorizontal: theme.spacing[6], paddingTop: theme.spacing[4], paddingBottom: theme.spacing[8] }}>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            {categories.map((cat) => (
              <View key={cat} style={{ flex: 1 }}>
                <Text style={{ fontWeight: theme.typography.semibold, color: theme.colors.textPrimary, marginBottom: 8 }}>{cat}</Text>
                {grouped[cat].length === 0 ? (
                  <Text style={{ color: theme.colors.textSecondary, fontSize: theme.typography.sm }}>No items</Text>
                ) : (
                  grouped[cat].map((entry) => (
                    <View key={entry.id?.toString() || entry.timestamp} style={{ marginBottom: theme.spacing[4] }}>
                      {renderItem({ item: entry } as any)}
                    </View>
                  ))
                )}
              </View>
            ))}
          </View>
        </View>
      )}

      {/* Edit Name Modal */}
      <Modal visible={showEditModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Edit Product Name</Text>
            <Text style={styles.modalSubtitle}>Update the name shown in history:</Text>

            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>Product Name</Text>
              <TextInput
                style={styles.input}
                value={editedName}
                onChangeText={setEditedName}
                placeholder="e.g., Chips Ahoy Cookies"
              />
            </View>

            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={styles.cancelButton}
                onPress={() => {
                  setShowEditModal(false);
                  setEditingItem(null);
                  setEditedName('');
                }}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.submitButton, savingEdit && { opacity: 0.6 }]}
                onPress={handleSaveEdit}
                disabled={savingEdit}
              >
                {savingEdit ? (
                  <ActivityIndicator size="small" color={theme.colors.white} />
                ) : (
                  <Text style={styles.submitButtonText}>Save</Text>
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
    paddingBottom: theme.spacing[6],
    backgroundColor: theme.colors.white,
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: theme.spacing[2],
  },
  title: {
    fontSize: theme.typography['2xl'],
    fontWeight: theme.typography.bold,
    color: theme.colors.textPrimary,
  },
  editButton: {
    paddingHorizontal: theme.spacing[4],
    paddingVertical: theme.spacing[2],
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.primary,
  },
  editButtonText: {
    color: theme.colors.white,
    fontSize: theme.typography.sm,
    fontWeight: theme.typography.semibold,
  },
  subtitle: {
    fontSize: theme.typography.base,
    color: theme.colors.textSecondary,
  },
  selectionActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: theme.spacing[6],
    paddingVertical: theme.spacing[4],
    backgroundColor: theme.colors.white,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.borderLight,
  },
  actionButton: {
    paddingHorizontal: theme.spacing[4],
    paddingVertical: theme.spacing[2],
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.gray100,
  },
  actionButtonText: {
    color: theme.colors.textPrimary,
    fontSize: theme.typography.sm,
    fontWeight: theme.typography.medium,
  },
  deleteButton: {
    paddingHorizontal: theme.spacing[4],
    paddingVertical: theme.spacing[2],
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.error,
  },
  deleteButtonDisabled: {
    backgroundColor: theme.colors.gray300,
  },
  deleteButtonText: {
    color: theme.colors.white,
    fontSize: theme.typography.sm,
    fontWeight: theme.typography.semibold,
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
  list: {
    paddingHorizontal: theme.spacing[6],
    paddingTop: theme.spacing[4],
    paddingBottom: theme.spacing[8],
  },
  entry: {
    backgroundColor: theme.colors.white,
    borderRadius: theme.borderRadius.lg,
    marginBottom: theme.spacing[4],
    ...theme.shadows.base,
  },
  entrySelectable: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: theme.spacing[5],
  },
  entrySelected: {
    borderWidth: 2,
    borderColor: theme.colors.primary,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: theme.colors.border,
    marginRight: theme.spacing[4],
    marginTop: theme.spacing[1],
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkboxSelected: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
  },
  checkmark: {
    color: theme.colors.white,
    fontSize: theme.typography.sm,
    fontWeight: theme.typography.bold,
  },
  entryContent: {
    flex: 1,
    padding: theme.spacing[5],
  },
  entryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: theme.spacing[4],
  },
  foodInfo: {
    flex: 1,
    marginRight: theme.spacing[4],
  },
  foodName: {
    fontSize: theme.typography.lg,
    fontWeight: theme.typography.semibold,
    color: theme.colors.textPrimary,
    marginBottom: theme.spacing[1],
  },
  timestamp: {
    fontSize: theme.typography.sm,
    color: theme.colors.textSecondary,
  },
  complianceBadge: {
    paddingHorizontal: theme.spacing[3],
    paddingVertical: theme.spacing[2],
    borderRadius: theme.borderRadius.full,
  },
  complianceText: {
    color: theme.colors.white,
    fontSize: theme.typography.sm,
    fontWeight: theme.typography.semibold,
  },
  nutritionInfo: {
    borderTopWidth: 1,
    borderTopColor: theme.colors.borderLight,
    paddingTop: theme.spacing[4],
  },
  nutritionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: theme.spacing[1],
  },
  nutritionLabel: {
    fontSize: theme.typography.sm,
    color: theme.colors.textSecondary,
    fontWeight: theme.typography.medium,
  },
  nutritionValue: {
    fontSize: theme.typography.sm,
    color: theme.colors.textPrimary,
    fontWeight: theme.typography.semibold,
  },
  rightSide: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing[2],
  },
  renameIconButton: {
    paddingHorizontal: theme.spacing[2],
    paddingVertical: theme.spacing[1],
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.gray100,
    marginLeft: theme.spacing[2],
  },
  renameIconText: {
    fontSize: theme.typography.base,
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
  filterChip: {
    paddingHorizontal: theme.spacing[3],
    paddingVertical: theme.spacing[2],
    borderRadius: theme.borderRadius.md,
    backgroundColor: theme.colors.gray100,
  },
  dropdownButton: {
    backgroundColor: theme.colors.white,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.borderRadius.md,
    paddingHorizontal: theme.spacing[4],
    paddingVertical: theme.spacing[3],
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dropdownButtonText: {
    color: theme.colors.textPrimary,
    fontSize: theme.typography.base,
  },
  dropdownItem: {
    paddingHorizontal: theme.spacing[5],
    paddingVertical: theme.spacing[4],
    backgroundColor: theme.colors.white,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dropdownItemDivider: {
    borderTopWidth: 1,
    borderTopColor: theme.colors.borderLight,
  },
  dropdownCancel: {
    backgroundColor: theme.colors.gray50,
  },
  dropdownCancelText: {
    color: theme.colors.textSecondary,
    fontWeight: theme.typography.medium,
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing[2],
  },
  checkboxBox: {
    width: 20,
    height: 20,
    borderWidth: 2,
    borderColor: theme.colors.border,
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.white,
  },
  checkboxBoxChecked: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
  },
  checkboxCheck: {
    color: theme.colors.white,
    fontSize: theme.typography.sm,
    lineHeight: theme.typography.sm,
  },
  checkboxLabel: {
    color: theme.colors.textPrimary,
    fontSize: theme.typography.base,
  },
});

export default HistoryScreen; 