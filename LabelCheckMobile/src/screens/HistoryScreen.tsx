import React, { useEffect, useState } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  FlatList, 
  ActivityIndicator, 
  Dimensions, 
  TouchableOpacity, 
  Alert 
} from 'react-native';
import { useAuth } from '../contexts/AuthContext';
import { scanAPI, storage } from '../services/api';
import { useIsFocused } from '@react-navigation/native';
import { theme, getComplianceColor, getComplianceEmoji } from '../styles/theme';

const { width } = Dimensions.get('window');

interface ScanEntry {
  id?: number;
  foodName?: string;
  timestamp: string;
  scanResult: any;
}

const HistoryScreen: React.FC = () => {
  const { user } = useAuth();
  const [history, setHistory] = useState<ScanEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState(false);
  const [selectedItems, setSelectedItems] = useState<Set<string>>(new Set());
  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const isFocused = useIsFocused();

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
      'Delete Selected Items',
      `Are you sure you want to delete ${selectedItems.size} item${selectedItems.size > 1 ? 's' : ''}? This action cannot be undone.`,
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
              
              Alert.alert('Success', 'Selected items have been deleted.');
            } catch (error) {
              console.error('Error deleting items:', error);
              Alert.alert('Error', 'Failed to delete selected items. Please try again.');
            } finally {
              setDeleting(false);
            }
          }
        }
      ]
    );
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
            <View style={[
              styles.complianceBadge,
              { backgroundColor: getComplianceColor(category) }
            ]}>
              <Text style={styles.complianceText}>
                {getComplianceEmoji(category)} {category}
              </Text>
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

      {history.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyIcon}>📜</Text>
          <Text style={styles.emptyTitle}>No Scan History</Text>
          <Text style={styles.emptySubtitle}>
            Your scan history will appear here once you start scanning food labels.
          </Text>
        </View>
      ) : (
        <FlatList
          data={history}
          keyExtractor={(item, idx) => item.id?.toString() || item.timestamp}
          renderItem={renderItem}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
        />
      )}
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
    paddingTop: theme.spacing[16],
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
});

export default HistoryScreen; 