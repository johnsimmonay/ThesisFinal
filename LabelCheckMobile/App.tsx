import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import {
  ActivityIndicator,
  View,
  StyleSheet,
  Text,
  StatusBar,
} from 'react-native';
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
import SchoolsStack from './src/navigation/SchoolsStack';
import ReportsScreen from './src/screens/ReportsScreen';
import MapScreen from './src/screens/MapScreen';
import ServerWakeBanner from './src/components/ServerWakeBanner';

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
      <SafeAreaProvider>
        <SafeAreaView
          style={{ flex: 1 }}
          edges={['top', 'bottom', 'left', 'right']}
        >
          <ServerWakeBanner />
          <NavigationContainer>
            <LoginScreen />
          </NavigationContainer>
        </SafeAreaView>
      </SafeAreaProvider>
    );
  }

  // Determine which tabs to show based on role
  const isSuperadmin = user?.role === 'superadmin';
  const isGuest = user?.role === 'anonymous';
  // Superadmins review everyone's history and reports; schools and guests scan.

  return (
    <SafeAreaProvider>
      <SafeAreaView
        style={{ flex: 1 }}
        edges={['top', 'bottom', 'left', 'right']}
      >
        <ServerWakeBanner />
        <NavigationContainer>
          <Tab.Navigator
            screenOptions={({ route }: { route: RouteProp<any, string> }) => ({
              headerShown: false,
              tabBarStyle: styles.tabBar,
              tabBarActiveTintColor: '#6366f1',
              tabBarInactiveTintColor: '#9ca3af',
              tabBarLabelStyle: styles.tabBarLabel,
              tabBarItemStyle: { flex: 1 },
              tabBarIcon: ({
                color,
                size,
                focused,
              }: {
                color: string;
                size: number;
                focused: boolean;
              }) => {
                const iconProps = { color, size };
                switch (route.name) {
                  case 'Home':
                    return (
                      <Ionicons
                        name={focused ? 'home' : 'home-outline'}
                        {...iconProps}
                      />
                    );
                  case 'History':
                    return (
                      <Ionicons
                        name={focused ? 'time' : 'time-outline'}
                        {...iconProps}
                      />
                    );
                  case 'Schools':
                    return (
                      <Ionicons
                        name={focused ? 'school' : 'school-outline'}
                        {...iconProps}
                      />
                    );
                  case 'Reports':
                    return (
                      <Ionicons
                        name={focused ? 'clipboard' : 'clipboard-outline'}
                        {...iconProps}
                      />
                    );
                  case 'Scan':
                    return (
                      <Ionicons
                        name={focused ? 'camera' : 'camera-outline'}
                        {...iconProps}
                      />
                    );
                  case 'Map':
                    return (
                      <Ionicons
                        name={focused ? 'map' : 'map-outline'}
                        {...iconProps}
                      />
                    );
                  case 'More':
                    return (
                      <Ionicons
                        name={
                          focused
                            ? 'ellipsis-horizontal-circle'
                            : 'ellipsis-horizontal-circle-outline'
                        }
                        {...iconProps}
                      />
                    );
                  default:
                    return null;
                }
              },
            })}
          >
            <Tab.Screen
              name="Home"
              component={HomeScreen}
              options={{ tabBarLabel: t('home') }}
            />
            {isSuperadmin ? (
              <>
                <Tab.Screen
                  name="Schools"
                  component={SchoolsStack}
                  options={{ tabBarLabel: t('schools') }}
                />
                <Tab.Screen
                  name="Reports"
                  component={ReportsScreen}
                  options={{ tabBarLabel: t('reports') }}
                />
                <Tab.Screen
                  name="History"
                  component={HistoryScreen}
                  options={{ tabBarLabel: t('history') }}
                />
              </>
            ) : (
              <>
                <Tab.Screen
                  name="Scan"
                  component={ScanScreen}
                  options={{ tabBarLabel: t('scan') }}
                />
                <Tab.Screen
                  name="History"
                  component={HistoryScreen}
                  options={{ tabBarLabel: t('history') }}
                />
              </>
            )}
            {isSuperadmin || isGuest ? (
              <Tab.Screen
                name="Map"
                component={MapScreen}
                options={{ tabBarLabel: t('map') }}
              />
            ) : null}
            <Tab.Screen
              name="More"
              component={MoreScreen}
              options={{ tabBarLabel: t('more') }}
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
    paddingTop: 6,
    paddingBottom: 6,
    height: 68,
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
  },
});

export default App;
