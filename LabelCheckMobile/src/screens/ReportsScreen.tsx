import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Modal,
  ScrollView,
  Image,
  Dimensions,
} from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { theme, getComplianceColor, getComplianceEmoji } from '../styles/theme';
import { useLanguage } from '../contexts/LanguageContext';
import { scanAPI, API_BASE_URL } from '../services/api';

const { width } = Dimensions.get('window');

interface Report {
  id: number;
  reporterName?: string;
  schoolName: string;
  phoneNumber: string;
  productName: string;
  imageUrl: string;
  scanResult: any;
  status: 'pending' | 'reviewed' | 'resolved' | 'dismissed';
  adminNotes?: string;
  reportDate: string;
  createdAt: string;
}

const ReportsScreen: React.FC = () => {
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedReport, setSelectedReport] = useState<Report | null>(null);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [stats, setStats] = useState<any>(null);
  const isFocused = useIsFocused();
  const { t } = useLanguage();

  useEffect(() => {
    if (isFocused) {
      loadReports();
      loadStats();
    }
  }, [isFocused, statusFilter]);

  const loadReports = async () => {
    try {
      setLoading(true);
      const response = await scanAPI.getReports(statusFilter);
      setReports(response.reports);
    } catch (error) {
      console.error('Error loading reports:', error);
      Alert.alert('Error', 'Failed to load reports');
    } finally {
      setLoading(false);
    }
  };

  const loadStats = async () => {
    try {
      const response = await scanAPI.getReportStats();
      setStats(response);
    } catch (error) {
      console.error('Error loading stats:', error);
    }
  };

  const updateReportStatus = async (reportId: number, status: string, notes?: string) => {
    try {
      await scanAPI.updateReportStatus(reportId, status, notes);
      Alert.alert('Success', 'Report status updated successfully');
      // Refresh data then close the modal
      await loadReports();
      await loadStats();
      setShowDetailModal(false);
      setSelectedReport(null);
    } catch (error) {
      console.error('Error updating report status:', error);
      Alert.alert('Error', 'Failed to update report status');
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending':
        return theme.colors.warning;
      case 'reviewed':
        return theme.colors.primary;
      case 'resolved':
        return theme.colors.success;
      case 'dismissed':
        return theme.colors.error;
      default:
        return theme.colors.gray400;
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case 'pending':
        return 'Pending';
      case 'reviewed':
        return 'Reviewed';
      case 'resolved':
        return 'Resolved';
      case 'dismissed':
        return 'Dismissed';
      default:
        return status;
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString() + ' ' + date.toLocaleTimeString([], { 
      hour: '2-digit', 
      minute: '2-digit' 
    });
  };

  const renderReportItem = ({ item }: { item: Report }) => (
    <TouchableOpacity 
      style={styles.reportCard}
      onPress={() => {
        setSelectedReport(item);
        setShowDetailModal(true);
      }}
    >
      <View style={styles.reportHeader}>
        <View style={styles.reportInfo}>
          <Text style={styles.productName}>{item.productName}</Text>
          <Text style={styles.schoolName}>{item.schoolName}</Text>
          <Text style={styles.reportDate}>{formatDate(item.reportDate)}</Text>
        </View>
        <View style={[
          styles.statusBadge,
          { backgroundColor: getStatusColor(item.status) }
        ]}>
          <Text style={styles.statusText}>{getStatusText(item.status)}</Text>
        </View>
      </View>
      
      <View style={styles.reportDetails}>
        <Text style={styles.detailText}>
          <Text style={styles.detailLabel}>Reporter: </Text>
          {item.reporterName || 'Anonymous'}
        </Text>
        <Text style={styles.detailText}>
          <Text style={styles.detailLabel}>Phone: </Text>
          {item.phoneNumber}
        </Text>
        <Text style={styles.detailText}>
          <Text style={styles.detailLabel}>Category: </Text>
          {getComplianceEmoji(item.scanResult.category)} {item.scanResult.category}
        </Text>
      </View>
    </TouchableOpacity>
  );

  const renderStats = () => {
    if (!stats) return null;

    return (
      <View style={styles.statsContainer}>
        <Text style={styles.statsTitle}>Report Statistics</Text>
        <View style={styles.statsGrid}>
          <View style={styles.statCard}>
            <Text style={styles.statNumber}>{stats.total}</Text>
            <Text style={styles.statLabel}>Total Reports</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={[styles.statNumber, { color: theme.colors.warning }]}>
              {stats.pending}
            </Text>
            <Text style={styles.statLabel}>Pending</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={[styles.statNumber, { color: theme.colors.primary }]}>
              {stats.reviewed}
            </Text>
            <Text style={styles.statLabel}>Reviewed</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={[styles.statNumber, { color: theme.colors.success }]}>
              {stats.resolved}
            </Text>
            <Text style={styles.statLabel}>Resolved</Text>
          </View>
        </View>
      </View>
    );
  };

  const renderFilters = () => (
    <View style={styles.filtersContainer}>
      <Text style={styles.filtersTitle}>Filter by Status</Text>
      <View style={styles.filterButtons}>
        {['all', 'pending', 'reviewed', 'resolved', 'dismissed'].map((status) => (
          <TouchableOpacity
            key={status}
            style={[
              styles.filterButton,
              statusFilter === status && styles.filterButtonActive
            ]}
            onPress={() => setStatusFilter(status)}
          >
            <Text style={[
              styles.filterButtonText,
              statusFilter === status && styles.filterButtonTextActive
            ]}>
              {status === 'all' ? 'All' : getStatusText(status)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );

  if (loading && reports.length === 0) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
        <Text style={styles.loadingText}>Loading reports...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView 
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>Guest Reports</Text>
          <Text style={styles.subtitle}>
            Reports from guest users about non-compliant products
          </Text>
        </View>

        {/* Statistics */}
        {renderStats()}

        {/* Filters */}
        {renderFilters()}

        {/* Reports List */}
        {reports.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyIcon}>📋</Text>
            <Text style={styles.emptyTitle}>No Reports Found</Text>
            <Text style={styles.emptySubtitle}>
              {statusFilter === 'all' 
                ? 'No reports have been submitted yet.'
                : `No ${statusFilter} reports found.`
              }
            </Text>
          </View>
        ) : (
          <View style={styles.reportsContainer}>
            {reports.map((item) => (
              <View key={item.id.toString()}>
                {renderReportItem({ item })}
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      {/* Report Detail Modal */}
      <Modal
        visible={showDetailModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowDetailModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { maxHeight: '90%' }]}>
            <ScrollView showsVerticalScrollIndicator={false}>
              {selectedReport && (
                <>
                  <View style={styles.modalHeader}>
                    <Text style={styles.modalTitle}>Report Details</Text>
                    <TouchableOpacity
                      style={styles.closeButton}
                      onPress={() => setShowDetailModal(false)}
                    >
                      <Text style={styles.closeButtonText}>✕</Text>
                    </TouchableOpacity>
                  </View>

                  <View style={styles.detailSection}>
                    <Text style={styles.sectionTitle}>Product Information</Text>
                    <Text style={styles.detailText}>
                      <Text style={styles.detailLabel}>Product: </Text>
                      {selectedReport.productName}
                    </Text>
                    <Text style={styles.detailText}>
                      <Text style={styles.detailLabel}>Category: </Text>
                      {getComplianceEmoji(selectedReport.scanResult.category)} {selectedReport.scanResult.category}
                    </Text>
                    <Text style={styles.detailText}>
                      <Text style={styles.detailLabel}>School: </Text>
                      {selectedReport.schoolName}
                    </Text>
                  </View>

                  <View style={styles.detailSection}>
                    <Text style={styles.sectionTitle}>Reporter Information</Text>
                    <Text style={styles.detailText}>
                      <Text style={styles.detailLabel}>Name: </Text>
                      {selectedReport.reporterName || 'Anonymous'}
                    </Text>
                    <Text style={styles.detailText}>
                      <Text style={styles.detailLabel}>Phone: </Text>
                      {selectedReport.phoneNumber}
                    </Text>
                    <Text style={styles.detailText}>
                      <Text style={styles.detailLabel}>Reported: </Text>
                      {formatDate(selectedReport.reportDate)}
                    </Text>
                  </View>

                  <View style={styles.detailSection}>
                    <Text style={styles.sectionTitle}>Product Image</Text>
                    <Image
                      source={{ uri: `${API_BASE_URL}/reports/image/${selectedReport.imageUrl}` }}
                      style={styles.productImage}
                      resizeMode="contain"
                    />
                  </View>

                  <View style={styles.detailSection}>
                    <Text style={styles.sectionTitle}>Nutritional Values</Text>
                    <View style={styles.nutritionGrid}>
                      <View style={styles.nutritionItem}>
                        <Text style={styles.nutritionLabel}>Carbs</Text>
                        <Text style={styles.nutritionValue}>
                          {selectedReport.scanResult.totalCarb !== null && selectedReport.scanResult.totalCarb !== undefined ? `${selectedReport.scanResult.totalCarb}g` : 'N/A'}
                        </Text>
                      </View>
                      <View style={styles.nutritionItem}>
                        <Text style={styles.nutritionLabel}>Sodium</Text>
                        <Text style={styles.nutritionValue}>
                          {selectedReport.scanResult.sodium !== null && selectedReport.scanResult.sodium !== undefined ? `${selectedReport.scanResult.sodium}mg` : 'N/A'}
                        </Text>
                      </View>
                      <View style={styles.nutritionItem}>
                        <Text style={styles.nutritionLabel}>Sat Fat</Text>
                        <Text style={styles.nutritionValue}>
                          {selectedReport.scanResult.satFat !== null && selectedReport.scanResult.satFat !== undefined ? `${selectedReport.scanResult.satFat}g` : 'N/A'}
                        </Text>
                      </View>
                      <View style={styles.nutritionItem}>
                        <Text style={styles.nutritionLabel}>Trans Fat</Text>
                        <Text style={styles.nutritionValue}>
                          {selectedReport.scanResult.transFat !== null && selectedReport.scanResult.transFat !== undefined ? `${selectedReport.scanResult.transFat}g` : 'N/A'}
                        </Text>
                      </View>
                    </View>
                  </View>

                  <View style={styles.detailSection}>
                    <Text style={styles.sectionTitle}>Status Actions</Text>
                    <View style={styles.actionButtons}>
                      {selectedReport.status === 'pending' && (
                        <>
                          <TouchableOpacity
                            style={[styles.actionButton, { backgroundColor: theme.colors.primary }]}
                            onPress={() => updateReportStatus(selectedReport.id, 'reviewed')}
                          >
                            <Text style={styles.actionButtonText}>Mark as Reviewed</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            style={[styles.actionButton, { backgroundColor: theme.colors.success }]}
                            onPress={() => updateReportStatus(selectedReport.id, 'resolved')}
                          >
                            <Text style={styles.actionButtonText}>Mark as Resolved</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            style={[styles.actionButton, { backgroundColor: theme.colors.error }]}
                            onPress={() => updateReportStatus(selectedReport.id, 'dismissed')}
                          >
                            <Text style={styles.actionButtonText}>Dismiss Report</Text>
                          </TouchableOpacity>
                        </>
                      )}
                      {selectedReport.status === 'reviewed' && (
                        <>
                          <TouchableOpacity
                            style={[styles.actionButton, { backgroundColor: theme.colors.success }]}
                            onPress={() => updateReportStatus(selectedReport.id, 'resolved')}
                          >
                            <Text style={styles.actionButtonText}>Mark as Resolved</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            style={[styles.actionButton, { backgroundColor: theme.colors.error }]}
                            onPress={() => updateReportStatus(selectedReport.id, 'dismissed')}
                          >
                            <Text style={styles.actionButtonText}>Dismiss Report</Text>
                          </TouchableOpacity>
                        </>
                      )}
                      {/* Delete report */}
                      <TouchableOpacity
                        style={[styles.actionButton, { backgroundColor: theme.colors.error }]}
                        onPress={async () => {
                          if (!selectedReport) return;
                          Alert.alert('Delete Report', 'Are you sure you want to delete this report?', [
                            { text: 'Cancel', style: 'cancel' },
                            { text: 'Delete', style: 'destructive', onPress: async () => {
                              try {
                                await scanAPI.deleteReport(selectedReport.id);
                                setShowDetailModal(false);
                                setSelectedReport(null);
                                loadReports();
                                loadStats();
                                Alert.alert('Deleted', 'Report deleted successfully');
                              } catch (e) {
                                Alert.alert('Error', 'Failed to delete report');
                              }
                            }}
                          ]);
                        }}
                      >
                        <Text style={styles.actionButtonText}>Delete Report</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </>
              )}
            </ScrollView>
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
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: theme.spacing[8],
  },
  reportsContainer: {
    paddingHorizontal: theme.spacing[6],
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
    paddingTop: theme.spacing[1],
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
  statsContainer: {
    backgroundColor: theme.colors.white,
    marginHorizontal: theme.spacing[6],
    marginTop: theme.spacing[4],
    marginBottom: theme.spacing[4],
    padding: theme.spacing[5],
    borderRadius: theme.borderRadius.lg,
    ...theme.shadows.base,
  },
  statsTitle: {
    fontSize: theme.typography.lg,
    fontWeight: theme.typography.semibold,
    color: theme.colors.textPrimary,
    marginBottom: theme.spacing[4],
  },
  statsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  statCard: {
    alignItems: 'center',
    flex: 1,
  },
  statNumber: {
    fontSize: theme.typography['2xl'],
    fontWeight: theme.typography.bold,
    color: theme.colors.textPrimary,
    marginBottom: theme.spacing[1],
  },
  statLabel: {
    fontSize: theme.typography.sm,
    color: theme.colors.textSecondary,
    textAlign: 'center',
  },
  filtersContainer: {
    backgroundColor: theme.colors.white,
    marginHorizontal: theme.spacing[6],
    marginBottom: theme.spacing[4],
    padding: theme.spacing[5],
    borderRadius: theme.borderRadius.lg,
    ...theme.shadows.base,
  },
  filtersTitle: {
    fontSize: theme.typography.lg,
    fontWeight: theme.typography.semibold,
    color: theme.colors.textPrimary,
    marginBottom: theme.spacing[4],
  },
  filterButtons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing[2],
  },
  filterButton: {
    paddingHorizontal: theme.spacing[4],
    paddingVertical: theme.spacing[2],
    borderRadius: theme.borderRadius.full,
    backgroundColor: theme.colors.gray100,
  },
  filterButtonActive: {
    backgroundColor: theme.colors.primary,
  },
  filterButtonText: {
    fontSize: theme.typography.sm,
    color: theme.colors.textSecondary,
    fontWeight: theme.typography.medium,
  },
  filterButtonTextActive: {
    color: theme.colors.white,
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
    paddingBottom: theme.spacing[8],
  },
  reportCard: {
    backgroundColor: theme.colors.white,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing[5],
    marginBottom: theme.spacing[4],
    ...theme.shadows.base,
  },
  reportHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: theme.spacing[4],
  },
  reportInfo: {
    flex: 1,
    marginRight: theme.spacing[4],
  },
  productName: {
    fontSize: theme.typography.lg,
    fontWeight: theme.typography.semibold,
    color: theme.colors.textPrimary,
    marginBottom: theme.spacing[1],
  },
  schoolName: {
    fontSize: theme.typography.base,
    color: theme.colors.textSecondary,
    marginBottom: theme.spacing[1],
  },
  reportDate: {
    fontSize: theme.typography.sm,
    color: theme.colors.textTertiary,
  },
  statusBadge: {
    paddingHorizontal: theme.spacing[3],
    paddingVertical: theme.spacing[2],
    borderRadius: theme.borderRadius.full,
  },
  statusText: {
    color: theme.colors.white,
    fontSize: theme.typography.sm,
    fontWeight: theme.typography.semibold,
  },
  reportDetails: {
    borderTopWidth: 1,
    borderTopColor: theme.colors.borderLight,
    paddingTop: theme.spacing[4],
  },
  detailText: {
    fontSize: theme.typography.sm,
    color: theme.colors.textSecondary,
    marginBottom: theme.spacing[1],
  },
  detailLabel: {
    fontWeight: theme.typography.medium,
    color: theme.colors.textPrimary,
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
    maxHeight: '90%',
    ...theme.shadows.xl,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: theme.spacing[6],
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.borderLight,
  },
  modalTitle: {
    fontSize: theme.typography.xl,
    fontWeight: theme.typography.bold,
    color: theme.colors.textPrimary,
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: theme.colors.gray100,
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeButtonText: {
    fontSize: theme.typography.lg,
    color: theme.colors.textSecondary,
    fontWeight: theme.typography.bold,
  },
  detailSection: {
    padding: theme.spacing[6],
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.borderLight,
  },
  sectionTitle: {
    fontSize: theme.typography.lg,
    fontWeight: theme.typography.semibold,
    color: theme.colors.textPrimary,
    marginBottom: theme.spacing[4],
  },
  productImage: {
    width: '100%',
    height: 200,
    borderRadius: theme.borderRadius.md,
  },
  nutritionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing[4],
  },
  nutritionItem: {
    flex: 1,
    minWidth: '45%',
  },
  nutritionLabel: {
    fontSize: theme.typography.sm,
    color: theme.colors.textSecondary,
    marginBottom: theme.spacing[1],
  },
  nutritionValue: {
    fontSize: theme.typography.base,
    fontWeight: theme.typography.semibold,
    color: theme.colors.textPrimary,
  },
  actionButtons: {
    gap: theme.spacing[3],
  },
  actionButton: {
    paddingVertical: theme.spacing[3],
    borderRadius: theme.borderRadius.md,
    alignItems: 'center',
  },
  actionButtonText: {
    color: theme.colors.white,
    fontSize: theme.typography.base,
    fontWeight: theme.typography.medium,
  },
});

export default ReportsScreen; 