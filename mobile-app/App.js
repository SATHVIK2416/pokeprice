// Main App entry point with navigation and state management
import React, { useCallback } from 'react';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Provider } from 'react-redux';
import { store } from './src/store';
import * as SplashScreen from 'expo-splash-screen';
import { View, StyleSheet } from 'react-native';
import {
  HomeScreen,
  LoginScreen,
  CameraScreen,
  ProcessingScreen,
  ResultsScreen,
  HistoryScreen,
} from './src/screens';
import { COLORS } from './src/utils/constants';

// Keep the splash screen visible while we fetch resources
SplashScreen.preventAutoHideAsync().catch(() => { });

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
  console.log("App.js: Full App Rendering...");

  const onLayoutRootView = useCallback(async () => {
    console.log("App.js: Root Layout Ready, Hiding Splash Screen");
    await new Promise(resolve => setTimeout(resolve, 500)); // Small buffer
    await SplashScreen.hideAsync().catch(console.warn);
  }, []);

  return (
    <Provider store={store}>
      <SafeAreaProvider>
        <View style={{ flex: 1, backgroundColor: COLORS.background }} onLayout={onLayoutRootView}>
          <NavigationContainer onReady={() => console.log("Navigation Container Ready")}>
            {/* Explicitly set light status bar for contrast if needed, or stick to dark content */}
            <StatusBar style="dark" />
            <Stack.Navigator
              initialRouteName="Login"
              screenOptions={screenOptions}
            >
              {/* Login - Auth screen */}
              <Stack.Screen name="Login" component={LoginScreen} />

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
        </View>
      </SafeAreaProvider>
    </Provider>
  );
}
