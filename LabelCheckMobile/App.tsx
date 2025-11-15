import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { ActivityIndicator, View, StyleSheet, Text, StatusBar } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import type { RouteProp } from '@react-navigation/native';
import { AuthProvider, useAuth } from './src/contexts/AuthContext';
import { LanguageProvider, useLanguage } from './src/contexts/LanguageContext';
import Ionicons from 'react-native-vector-icons/Ionicons';
import LoginScreen from './src/screens/LoginScreen';
import HomeScreen from './src/screens/HomeScreen';
import MoreScreen from './src/screens/MoreScreen';
import ScanScreen from './ScanScreen';
import HistoryScreen from './src/screens/HistoryScreen';
import SchoolsScreen from './src/screens/SchoolsScreen';
import SchoolsStack from './src/navigation/SchoolsStack';
import ReportsScreen from './src/screens/ReportsScreen';
import MapScreen from './src/screens/MapScreen';

const Tab = createBottomTabNavigator();

const AppNavigator: React.FC = () => {
  const { isAuthenticated, isLoading, user } = useAuth();
  const { t } = useLanguage();

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#6366f1" />
        <Text style={styles.loadingText}>{t('loading')}</Text>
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
  const isGuest = user?.role === 'anonymous';
  // Guest or anonymous: show History, not Schools

  return (
    <SafeAreaProvider>
      <SafeAreaView style={{ flex: 1 }} edges={['top', 'bottom', 'left', 'right']}>
      <NavigationContainer>
      <Tab.Navigator
        screenOptions={({ route }: { route: RouteProp<any, string> }) => ({
          headerShown: false,
          tabBarStyle: styles.tabBar,
          tabBarActiveTintColor: '#6366f1',
          tabBarInactiveTintColor: '#9ca3af',
          tabBarLabelStyle: styles.tabBarLabel,
          tabBarItemStyle: { paddingVertical: 6, flex: 1 },
          tabBarIcon: ({ color, size, focused }: { color: string; size: number; focused: boolean }) => {
            const iconProps = { color, size };
            switch (route.name) {
              case 'Home':
                return <Ionicons name={focused ? 'home' : 'home-outline'} {...iconProps} />;
              case 'History':
                return <Ionicons name={focused ? 'time' : 'time-outline'} {...iconProps} />;
              case 'Schools':
                return <Ionicons name={focused ? 'school' : 'school-outline'} {...iconProps} />;
              case 'Reports':
                return <Ionicons name={focused ? 'clipboard' : 'clipboard-outline'} {...iconProps} />;
              case 'Scan':
                // For superadmin, show history icon; for others, show camera icon
                const scanIcon = isSuperadmin 
                  ? (focused ? 'time' : 'time-outline')
                  : (focused ? 'camera' : 'camera-outline');
                return <Ionicons name={scanIcon} {...iconProps} />;
              case 'Map':
                return <Ionicons name={focused ? 'map' : 'map-outline'} {...iconProps} />;
              case 'More':
                return <Ionicons name={focused ? 'ellipsis-horizontal-circle' : 'ellipsis-horizontal-circle-outline'} {...iconProps} />;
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
              name="History" 
              component={HistoryScreen}
              options={{ tabBarLabel: 'History' }}
            />
            <Tab.Screen 
              name="Schools" 
              component={SchoolsStack}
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
          component={isSuperadmin ? HistoryScreen : ScanScreen}
          options={{ tabBarLabel: isSuperadmin ? 'History' : 'Scan' }}
        />
        {(isSuperadmin || isGuest) && (
          <Tab.Screen 
            name="Map" 
            component={MapScreen}
            options={{ tabBarLabel: 'Map' }}
          />
        )}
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
    <LanguageProvider>
      <StatusBar 
        barStyle="dark-content" 
        backgroundColor="#1a1a1a" 
        translucent={false}
        animated={true}
        hidden={false}
      />
      <AppNavigator />
    </LanguageProvider>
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
