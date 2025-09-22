import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { ActivityIndicator, View, StyleSheet, Text, StatusBar } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { AuthProvider, useAuth } from './src/contexts/AuthContext';
import LoginScreen from './src/screens/LoginScreen';
import HomeScreen from './src/screens/HomeScreen';
import MoreScreen from './src/screens/MoreScreen';
import ScanScreen from './ScanScreen';
import HistoryScreen from './src/screens/HistoryScreen';
import SchoolsScreen from './src/screens/SchoolsScreen';
import ReportsScreen from './src/screens/ReportsScreen';
import MapScreen from './src/screens/MapScreen';

const Tab = createBottomTabNavigator();

const AppNavigator: React.FC = () => {
  const { isAuthenticated, isLoading, user } = useAuth();

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#6366f1" />
        <Text style={styles.loadingText}>Loading...</Text>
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
    <SafeAreaProvider>
      <SafeAreaView style={{ flex: 1 }} edges={['top', 'bottom', 'left', 'right']}>
      <NavigationContainer>
      <Tab.Navigator
        screenOptions={({ route }) => ({
          headerShown: false,
          tabBarStyle: styles.tabBar,
          tabBarActiveTintColor: '#6366f1',
          tabBarInactiveTintColor: '#9ca3af',
          tabBarLabelStyle: styles.tabBarLabel,
          tabBarIcon: ({ color, size, focused }) => {
            // Use emoji as fallback for icons with better styling
            const iconStyle = {
              fontSize: size,
              opacity: focused ? 1 : 0.7,
            };
            
            switch (route.name) {
              case 'Home':
                return <Text style={[iconStyle, { color }]}>🏠</Text>;
              case 'History':
                return <Text style={[iconStyle, { color }]}>📜</Text>;
              case 'Schools':
                return <Text style={[iconStyle, { color }]}>🏫</Text>;
              case 'Reports':
                return <Text style={[iconStyle, { color }]}>📋</Text>;
              case 'Scan':
                return <Text style={[iconStyle, { color }]}>📷</Text>;
              case 'Map':
                return <Text style={[iconStyle, { color }]}>🗺️</Text>;
              case 'More':
                return <Text style={[iconStyle, { color }]}>☰</Text>;
              default:
                return null;
            }
          },
        })}
      >
        <Tab.Screen 
          name="Home" 
          component={HomeScreen}
          options={{ tabBarLabel: 'Home' }}
        />
        {isSuperadmin ? (
          <>
            <Tab.Screen 
              name="Schools" 
              component={SchoolsScreen}
              options={{ tabBarLabel: 'Schools' }}
            />
            <Tab.Screen 
              name="Reports" 
              component={ReportsScreen}
              options={{ tabBarLabel: 'Reports' }}
            />
          </>
        ) : (
          <Tab.Screen 
            name="History" 
            component={HistoryScreen}
            options={{ tabBarLabel: 'History' }}
          />
        )}
        <Tab.Screen 
          name="Scan" 
          component={ScanScreen}
          options={{ tabBarLabel: 'Scan' }}
        />
        <Tab.Screen 
          name="Map" 
          component={MapScreen}
          options={{ tabBarLabel: 'Map' }}
        />
        <Tab.Screen 
          name="More" 
          component={MoreScreen}
          options={{ tabBarLabel: 'More' }}
        />
      </Tab.Navigator>
    </NavigationContainer>
    </SafeAreaView>
    </SafeAreaProvider>
  );
};

const App: React.FC = () => (
  <AuthProvider>
    <StatusBar 
      barStyle="dark-content" 
      backgroundColor="#1a1a1a" 
      translucent={false}
      animated={true}
      hidden={false}
    />
    <AppNavigator />
  </AuthProvider>
);

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#64748b',
    fontWeight: '500',
  },
  tabBar: {
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    paddingTop: 8,
    paddingBottom: 8,
    height: 80,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: -2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 8,
  },
  tabBarLabel: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 4,
  },
});

export default App;
