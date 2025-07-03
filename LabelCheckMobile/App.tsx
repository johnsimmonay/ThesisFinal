import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { ActivityIndicator, View, StyleSheet, Text } from 'react-native';

import { AuthProvider, useAuth } from './src/contexts/AuthContext';
import LoginScreen from './src/screens/LoginScreen';
import HomeScreen from './src/screens/HomeScreen';
import MoreScreen from './src/screens/MoreScreen';
import ScanScreen from './ScanScreen';
import HistoryScreen from './src/screens/HistoryScreen';
import SchoolsScreen from './src/screens/SchoolsScreen';
import MapScreen from './src/screens/MapScreen';

const Tab = createBottomTabNavigator();

const AppNavigator: React.FC = () => {
  const { isAuthenticated, isLoading, user } = useAuth();

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#007AFF" />
      </View>
    );
  }

  if (!isAuthenticated) {
    return (
      <NavigationContainer>
        <LoginScreen />
      </NavigationContainer>
    );
  }

  // Determine which tabs to show based on role
  const isSuperadmin = user?.role === 'superadmin';
  const isAdmin = user?.role === 'admin';
  // Guest or anonymous: show History, not Schools

  return (
    <NavigationContainer>
      <Tab.Navigator
        screenOptions={({ route }) => ({
          headerShown: false,
          tabBarIcon: ({ color, size }) => {
            // Use emoji as fallback for icons
            switch (route.name) {
              case 'Home':
                return <Text style={{ fontSize: size }}>🏠</Text>;
              case 'History':
                return <Text style={{ fontSize: size }}>📜</Text>;
              case 'Schools':
                return <Text style={{ fontSize: size }}>🏫</Text>;
              case 'Scan':
                return <Text style={{ fontSize: size }}>📷</Text>;
              case 'Map':
                return <Text style={{ fontSize: size }}>🗺️</Text>;
              case 'More':
                return <Text style={{ fontSize: size }}>☰</Text>;
              default:
                return null;
            }
          },
        })}
      >
        <Tab.Screen name="Home" component={HomeScreen} />
        {isSuperadmin ? (
          <Tab.Screen name="Schools" component={SchoolsScreen} />
        ) : (
          <Tab.Screen name="History" component={HistoryScreen} />
        )}
        <Tab.Screen name="Scan" component={ScanScreen} />
        <Tab.Screen name="Map" component={MapScreen} />
        <Tab.Screen name="More" component={MoreScreen} />
      </Tab.Navigator>
    </NavigationContainer>
  );
};

const App: React.FC = () => (
  <AuthProvider>
    <AppNavigator />
  </AuthProvider>
);

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
  },
});

export default App;
