// Main App entry point with navigation and state management
import React, { useCallback, useEffect, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Provider, useDispatch, useSelector } from 'react-redux';
import { store } from './src/store';
import * as SplashScreen from 'expo-splash-screen';
import { View, StyleSheet, ActivityIndicator } from 'react-native';
import {
  HomeScreen,
  LoginScreen,
  RegisterScreen,
  ProfileScreen,
  CameraScreen,
  ProcessingScreen,
  ResultsScreen,
  HistoryScreen,
  ForgotPasswordScreen,
  ResetPasswordScreen,
} from './src/screens';
import { restoreSession } from './src/store/authSlice';
import { ClerkProvider } from '@clerk/clerk-expo';
import * as SecureStore from 'expo-secure-store';
import { COLORS } from './src/utils/constants';
import AnimatedSplashScreen from './src/components/AnimatedSplashScreen';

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
  throw new Error('Missing EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY');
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
  const dispatch = useDispatch();
  const { isRestoringSession, isAuthenticated, isGuest } = useSelector((state) => state.auth);
  const [isAnimationFinished, setIsAnimationFinished] = useState(false);

  const onLayoutRootView = useCallback(async () => {
    console.log("App.js: Root Layout Ready, Hiding Splash Screen");
    await new Promise(resolve => setTimeout(resolve, 500)); // Small buffer
    await SplashScreen.hideAsync().catch(console.warn);
  }, []);

  // Restore session on app launch
  useEffect(() => {
    dispatch(restoreSession());
  }, [dispatch]);

  // Determine initial route based on auth state
  const initialRoute = (isAuthenticated || isGuest) ? 'Home' : 'Login';

  // Show loading screen while checking session or finishing animation
  if (isRestoringSession || !isAnimationFinished) {
    return (
      <AnimatedSplashScreen 
        isReady={!isRestoringSession} 
        onFinish={() => setIsAnimationFinished(true)} 
      />
    );
  }

  return (
    <SafeAreaProvider>
      <View style={{ flex: 1, backgroundColor: COLORS.background }} onLayout={onLayoutRootView}>
        <NavigationContainer onReady={() => console.log("Navigation Container Ready")}>
          {/* Explicitly set light status bar for contrast if needed, or stick to dark content */}
          <StatusBar style="dark" />
          <Stack.Navigator
            initialRouteName={initialRoute}
            screenOptions={screenOptions}
          >
            {/* Login - Auth screen */}
            <Stack.Screen name="Login" component={LoginScreen} />

            {/* Register - New account screen */}
            <Stack.Screen name="Register" component={RegisterScreen} />

            {/* Forgot Password screen */}
            <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />

            {/* Reset Password screen */}
            <Stack.Screen name="ResetPassword" component={ResetPasswordScreen} />

            {/* Home - Landing screen */}
            <Stack.Screen name="Home" component={HomeScreen} />

            {/* Profile - User profile management */}
            <Stack.Screen name="Profile" component={ProfileScreen} />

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
  );
}

/**
 * Main App component with navigation and Redux store
 */
export default function App() {
  console.log("App.js: Full App Rendering...");

  return (
    <ClerkProvider publishableKey={publishableKey} tokenCache={tokenCache}>
      <Provider store={store}>
        <AppContent />
      </Provider>
    </ClerkProvider>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    backgroundColor: COLORS.background,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
