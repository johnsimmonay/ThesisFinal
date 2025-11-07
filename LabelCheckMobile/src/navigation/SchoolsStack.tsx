import React from 'react';
import { createStackNavigator } from '@react-navigation/stack';
import SchoolsScreen from '../screens/SchoolsScreen';
import SchoolDetailsScreen from '../screens/SchoolDetailsScreen';

const Stack = createStackNavigator();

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

