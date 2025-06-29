import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import ScanScreen from './ScanScreen';

const Stack = createNativeStackNavigator();

const App: React.FC = () => (
  <NavigationContainer>
    <Stack.Navigator>
      <Stack.Screen name="Scan" component={ScanScreen} />
      {/* later: add History, Settings, etc. */}
    </Stack.Navigator>
  </NavigationContainer>
);

export default App;
