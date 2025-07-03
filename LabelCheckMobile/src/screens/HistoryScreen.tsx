import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, ActivityIndicator } from 'react-native';
import { useAuth } from '../contexts/AuthContext';
import { scanAPI, storage } from '../services/api';
import { useIsFocused } from '@react-navigation/native';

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

  const renderItem = ({ item }: { item: ScanEntry }) => (
    <View style={styles.entry}>
      <Text style={styles.foodName}>{item.foodName || 'Unknown Food'}</Text>
      <Text style={styles.timestamp}>{new Date(item.timestamp).toLocaleString()}</Text>
      <Text style={styles.result}>Result: {item.scanResult?.category || 'N/A'}</Text>
    </View>
  );

  if (loading) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="large" color="#007AFF" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Scan History</Text>
      {history.length === 0 ? (
        <Text style={styles.empty}>No scan history found.</Text>
      ) : (
        <FlatList
          data={history}
          keyExtractor={(item, idx) => item.id?.toString() || idx.toString()}
          renderItem={renderItem}
          contentContainerStyle={styles.list}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
    padding: 16,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 16,
    textAlign: 'center',
  },
  empty: {
    textAlign: 'center',
    color: '#888',
    marginTop: 32,
  },
  list: {
    paddingBottom: 32,
  },
  entry: {
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.07,
    shadowRadius: 4,
    elevation: 2,
  },
  foodName: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  timestamp: {
    fontSize: 13,
    color: '#666',
    marginBottom: 4,
  },
  result: {
    fontSize: 15,
    color: '#333',
  },
});

export default HistoryScreen; 