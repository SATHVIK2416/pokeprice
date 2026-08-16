// Main App entry point with navigation and state management
import React, { useCallback, useEffect, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Provider, useSelector } from 'react-redux';
import { store } from './src/store';
import * as SplashScreen from 'expo-splash-screen';
import { View } from 'react-native';
import {
  LoginScreen,
  RegisterScreen,
  ForgotPasswordScreen,
  ResetPasswordScreen,
  CameraScreen,
  ProcessingScreen,
  ResultsScreen,
} from './src/screens';

import MainTabs from './src/navigation/MainTabs';
import { ClerkProvider, useAuth } from '@clerk/clerk-expo';
import * as SecureStore from 'expo-secure-store';
import * as WebBrowser from 'expo-web-browser';
import { ToastProvider } from './src/components/ui';

import { COLORS } from './src/utils/constants';
import AnimatedSplashScreen from './src/components/AnimatedSplashScreen';
import AuthTokenSync from './src/components/AuthTokenSync';

WebBrowser.maybeCompleteAuthSession();

const tokenCache = {
  async getToken(key) {
    try {
      return await SecureStore.getItemAsync(key);
    } catch (err) {
      return null;
    }
  },
  async saveToken(key, value) {
    try {
      return await SecureStore.setItemAsync(key, value);
    } catch (err) {
      return;
    }
  },
};

const publishableKey = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY;

if (!publishableKey) {
  console.warn('Missing EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY in environment variables.');
}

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
 * Inner app content with access to Redux store
 */
function AppContent() {
  const { isLoaded, isSignedIn } = useAuth();
  const { isGuest } = useSelector((state) => state.auth);
  const [isAnimationFinished, setIsAnimationFinished] = useState(false);
  const [clerkTimedOut, setClerkTimedOut] = useState(false);

  // Fallback: never let a blocked/unreachable auth provider keep the app
  // stuck on the splash screen - proceed as signed-out instead.
  useEffect(() => {
    if (isLoaded || clerkTimedOut) return;
    const timer = setTimeout(() => setClerkTimedOut(true), 8000);
    return () => clearTimeout(timer);
  }, [isLoaded, clerkTimedOut]);

  const onLayoutRootView = useCallback(async () => {
    await new Promise(resolve => setTimeout(resolve, 500)); // Small buffer
    await SplashScreen.hideAsync().catch(console.warn);
  }, []);

  // Determine initial route based on auth state
  const initialRoute = (isSignedIn || isGuest) ? 'Main' : 'Login';

  // Show loading screen while checking session or finishing animation
  if ((!isLoaded && !clerkTimedOut) || !isAnimationFinished) {
    return (
      <AnimatedSplashScreen
        isReady={isLoaded || clerkTimedOut}
        onFinish={() => setIsAnimationFinished(true)}
      />
    );
  }

  return (
    <SafeAreaProvider>
      <AuthTokenSync />
      <ToastProvider>
        <View style={{ flex: 1, backgroundColor: COLORS.background }} onLayout={onLayoutRootView}>
          <NavigationContainer>
            <StatusBar style="dark" />
            <Stack.Navigator
              initialRouteName={initialRoute}
              screenOptions={screenOptions}
            >
              {/* Auth screens - shown outside the tabs */}
              <Stack.Screen name="Login" component={LoginScreen} />
              <Stack.Screen name="Register" component={RegisterScreen} />
              <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
              <Stack.Screen name="ResetPassword" component={ResetPasswordScreen} />

              {/* Main app - bottom tabs (Home · History · Scan · Profile) */}
              <Stack.Screen name="Main" component={MainTabs} />

              {/* Camera - Card scanning modal */}
              <Stack.Screen
                name="Camera"
                component={CameraScreen}
                options={{
                  animation: 'slide_from_bottom',
                  gestureEnabled: false,
                }}
              />

              {/* Processing - Upload and analysis modal */}
              <Stack.Screen
                name="Processing"
                component={ProcessingScreen}
                options={{
                  animation: 'fade',
                  gestureEnabled: false,
                }}
              />

              {/* Results - Scan results display */}
              <Stack.Screen name="Results" component={ResultsScreen} />
            </Stack.Navigator>
          </NavigationContainer>
        </View>
      </ToastProvider>
    </SafeAreaProvider>
  );
}

/**
 * Main App component with Redux store and navigation
 */
export default function App() {
  return (
    <ClerkProvider publishableKey={publishableKey || ''} tokenCache={tokenCache}>
      <Provider store={store}>
        <AppContent />
      </Provider>
    </ClerkProvider>
  );
}
