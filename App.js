// Main App entry point with navigation and state management
import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Provider } from 'react-redux';
import { store } from './src/store';
import {
  HomeScreen,
  CameraScreen,
  ProcessingScreen,
  ResultsScreen,
  HistoryScreen,
} from './src/screens';
import { COLORS } from './src/utils/constants';

const Stack = createNativeStackNavigator();

/**
 * Navigation configuration with screen options
 */
const screenOptions = {
  headerShown: false,
  animation: 'slide_from_right',
  contentStyle: {
    backgroundColor: COLORS.background,
  },
};

/**
 * Main App component with navigation and Redux store
 */
export default function App() {
  return (
    <Provider store={store}>
      <SafeAreaProvider>
        <NavigationContainer>
          <StatusBar style="dark" />
          <Stack.Navigator
            initialRouteName="Home"
            screenOptions={screenOptions}
          >
            {/* Home - Landing screen */}
            <Stack.Screen name="Home" component={HomeScreen} />

            {/* Camera - Card scanning screen */}
            <Stack.Screen
              name="Camera"
              component={CameraScreen}
              options={{
                animation: 'slide_from_bottom',
                gestureEnabled: false,
              }}
            />

            {/* Processing - Upload and analysis screen */}
            <Stack.Screen
              name="Processing"
              component={ProcessingScreen}
              options={{
                animation: 'fade',
                gestureEnabled: false,
              }}
            />

            {/* Results - Scan results display */}
            <Stack.Screen
              name="Results"
              component={ResultsScreen}
              options={{
                animation: 'slide_from_right',
              }}
            />

            {/* History - Past scans list */}
            <Stack.Screen name="History" component={HistoryScreen} />
          </Stack.Navigator>
        </NavigationContainer>
      </SafeAreaProvider>
    </Provider>
  );
}

