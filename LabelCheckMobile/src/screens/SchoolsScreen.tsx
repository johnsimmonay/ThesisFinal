import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList, ActivityIndicator } from 'react-native';
import { authAPI } from '../services/api';

const SchoolsScreen: React.FC = () => {
  const [schools, setSchools] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchSchools = async () => {
      setLoading(true);
      try {
        const data = await authAPI.getSchools();
        setSchools(data);
      } catch (err) {
        setSchools([]);
      } finally {
        setLoading(false);
      }
    };
    fetchSchools();
  }, []);

  const renderItem = ({ item }: { item: any }) => (
    <View style={styles.schoolCard}>
      <Text style={styles.schoolName}>{item.school}</Text>
      <Text style={styles.schoolLocation}>{item.location}</Text>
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
      <Text style={styles.title}>Schools</Text>
      {schools.length === 0 ? (
        <Text style={styles.empty}>No schools found.</Text>
      ) : (
        <FlatList
          data={schools}
          keyExtractor={(item, idx) => item.school || idx.toString()}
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
  schoolCard: {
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
  schoolName: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  schoolLocation: {
    fontSize: 13,
    color: '#666',
  },
});

export default SchoolsScreen; 