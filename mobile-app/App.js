// Main App entry point with navigation, theme, fonts, and state management
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer, DefaultTheme, DarkTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Provider, useSelector } from 'react-redux';
import { store } from './src/store';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import { View, StyleSheet } from 'react-native';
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
import tokenCache from './src/utils/tokenCache';
import * as WebBrowser from 'expo-web-browser';
import { ToastProvider, AnimatedSplashScreen, AuthTokenSync } from './src/components';
import { ThemeProvider, useTheme } from './src/utils/theme';

WebBrowser.maybeCompleteAuthSession();

const publishableKey = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY;

if (!publishableKey && typeof __DEV__ !== 'undefined' && __DEV__) {
  console.warn('Missing EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY in environment variables.');
}

// Deep-linking: only allow the OAuth callback. All other pokeprice://
// URLs are ignored to prevent param injection (e.g. forged Results).
const linking = {
  prefixes: ['pokeprice://', 'exp+pokeprice://'],
  config: {
    screens: {
      Login: 'login',
      Register: 'register',
      Main: 'main',
    },
  },
  // Reject anything that is not an explicit OAuth callback.
  getStateFromPath: (path, options) => {
    if (!path.includes('oauth-native-callback')) return undefined;
    const { getStateFromPath: defaultGetState } = require('@react-navigation/native');
    try {
      return defaultGetState(path, options);
    } catch {
      return undefined;
    }
  },
};

export const requireAuth = (navigation, isSignedIn, isGuest, target = 'Login') => {
  if (isSignedIn || isGuest) return true;
  navigation?.reset({ index: 0, routes: [{ name: target }] });
  return false;
};

// Keep the splash screen visible while we fetch resources
SplashScreen.preventAutoHideAsync().catch(() => {});

const Stack = createNativeStackNavigator();

/**
 * Inner app content with access to Redux store, fonts, and theme
 */
function AppContent() {
  const { colors, isDark } = useTheme();
  const { isLoaded, isSignedIn } = useAuth();
  const { isGuest } = useSelector((state) => state.auth);
  const [isAnimationFinished, setIsAnimationFinished] = useState(false);
  const [clerkTimedOut, setClerkTimedOut] = useState(false);

  const [fontsLoaded, fontError] = useFonts({
    'PlusJakartaSans-Medium': require('./assets/fonts/PlusJakartaSans-Medium.ttf'),
    'PlusJakartaSans-SemiBold': require('./assets/fonts/PlusJakartaSans-SemiBold.ttf'),
    'PlusJakartaSans-Bold': require('./assets/fonts/PlusJakartaSans-Bold.ttf'),
    'PlusJakartaSans-ExtraBold': require('./assets/fonts/PlusJakartaSans-ExtraBold.ttf'),
    'JetBrainsMono-Medium': require('./assets/fonts/JetBrainsMono-Medium.ttf'),
    'JetBrainsMono-SemiBold': require('./assets/fonts/JetBrainsMono-SemiBold.ttf'),
    'JetBrainsMono-Bold': require('./assets/fonts/JetBrainsMono-Bold.ttf'),
  });

  const fontsReady = fontsLoaded || Boolean(fontError);

  useEffect(() => {
    if (fontError && typeof __DEV__ !== 'undefined' && __DEV__) {
      console.warn('Font loading error, falling back to system fonts:', fontError);
    }
  }, [fontError]);

  // Fallback: never let a blocked/unreachable auth provider keep the app
  // stuck on the splash screen - proceed as signed-out instead.
  useEffect(() => {
    if (isLoaded || clerkTimedOut) return;
    const timer = setTimeout(() => setClerkTimedOut(true), 8000);
    return () => clearTimeout(timer);
  }, [isLoaded, clerkTimedOut]);

  useEffect(() => {
    if (fontsReady) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [fontsReady]);

  const onLayoutRootView = useCallback(async () => {
    await new Promise((resolve) => setTimeout(resolve, 500));
    await SplashScreen.hideAsync().catch(() => {});
  }, []);

  const navigationTheme = useMemo(() => {
    const baseTheme = isDark ? DarkTheme : DefaultTheme;
    return {
      ...baseTheme,
      dark: isDark,
      colors: {
        ...baseTheme.colors,
        primary: colors.primary,
        background: colors.background,
        card: colors.surface,
        text: colors.textPrimary,
        border: colors.border,
        notification: colors.primary,
      },
    };
  }, [isDark, colors]);

  const screenOptions = useMemo(
    () => ({
      headerShown: false,
      animation: 'slide_from_right',
      contentStyle: {
        backgroundColor: colors.background,
      },
    }),
    [colors.background]
  );

  const rootContainerStyle = useMemo(
    () => ({
      flex: 1,
      backgroundColor: colors.background,
    }),
    [colors.background]
  );

  // Determine initial route based on auth state (AuthGate pattern:
  // unauthenticated users only ever land on Login; see requireAuth).
  const isAuthed = isSignedIn || isGuest;
  const initialRoute = isAuthed ? 'Main' : 'Login';
  const appReady = (isLoaded || clerkTimedOut) && fontsReady;

  // Show animated splash while fonts load, auth initializes, or intro animation finishes
  if (!appReady || !isAnimationFinished) {
    return (
      <>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <AnimatedSplashScreen
          isReady={appReady}
          onFinish={() => setIsAnimationFinished(true)}
        />
      </>
    );
  }

  return (
    <SafeAreaProvider style={rootContainerStyle}>
      <AuthTokenSync />
      <ToastProvider>
        <View style={styles.container} onLayout={onLayoutRootView}>
          <NavigationContainer linking={linking} theme={navigationTheme}>
            <StatusBar style={isDark ? 'light' : 'dark'} />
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
 * Main App component with Redux store, theme, and navigation
 */
export default function App() {
  return (
    <ClerkProvider publishableKey={publishableKey || ''} tokenCache={tokenCache}>
      <Provider store={store}>
        <ThemeProvider>
          <AppContent />
        </ThemeProvider>
      </Provider>
    </ClerkProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});
