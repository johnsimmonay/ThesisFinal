import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import SchoolsScreen from '../screens/SchoolsScreen';
import SchoolDetailsScreen from '../screens/SchoolDetailsScreen';

const Stack = createNativeStackNavigator();

const SchoolsStack: React.FC = () => {
  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
      }}
    >
      <Stack.Screen name="SchoolsList" component={SchoolsScreen} />
      <Stack.Screen name="SchoolDetails" component={SchoolDetailsScreen} />
    </Stack.Navigator>
  );
};

export default SchoolsStack;

