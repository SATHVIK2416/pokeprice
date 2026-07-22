// Login Screen - Authentication UI matching the app's design language
import React, { useState, useRef } from 'react';
import {
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    KeyboardAvoidingView,
    Platform,
    ActivityIndicator,
    Image,
    Animated,
    Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useDispatch } from 'react-redux';
import { setGuestMode, clearGuestMode } from '../store/authSlice';
import { AnimatedInput, SocialOAuthButton } from '../components';
import { COLORS, TYPOGRAPHY, SPACING, BORDER_RADIUS, SHADOWS } from '../utils/constants';
import { useSignIn } from '@clerk/clerk-expo';

const LoginScreen = ({ navigation }) => {
    const dispatch = useDispatch();
    const { signIn, setActive, isLoaded } = useSignIn();
    
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState('');

    const loginScaleAnim = useRef(new Animated.Value(1)).current;

    const handleLoginPressIn = () => {
        Animated.spring(loginScaleAnim, {
            toValue: 0.95,
            useNativeDriver: true,
        }).start();
    };

    const handleLoginPressOut = () => {
        Animated.spring(loginScaleAnim, {
            toValue: 1,
            friction: 4,
            tension: 40,
            useNativeDriver: true,
        }).start();
    };

    const handleLogin = async () => {
        if (!isLoaded) return;
        if (!email.trim() || !password.trim()) {
            setError('Please enter both email and password');
            return;
        }

        setIsLoading(true);
        setError('');

        try {
            const completeSignIn = await signIn.create({
                identifier: email.trim(),
                password,
            });

            if (completeSignIn.status === 'complete') {
                dispatch(clearGuestMode());
                await setActive({ session: completeSignIn.createdSessionId });
                Alert.alert('Welcome to PokéPrice! 🎉', 'You have successfully signed in.');
                navigation.replace('Home');
            } else {
                setError('Additional steps required for login');
            }
        } catch (err) {
            console.error(JSON.stringify(err, null, 2));
            setError(err.errors?.[0]?.message || 'Login failed');
        } finally {
            setIsLoading(false);
        }
    };

    const handleSkip = () => {
        dispatch(setGuestMode());
        navigation.replace('Home');
    };

    return (
        <SafeAreaView style={styles.container}>
            <KeyboardAvoidingView 
                behavior={Platform.OS === "ios" ? "padding" : "height"}
                style={styles.keyboardView}
            >
                {/* Header Section */}
                <View style={styles.headerContainer}>
                    <View style={styles.logoPlaceholder}>
                        <Image source={require('../../assets/icon.png')} style={{ width: 80, height: 80, borderRadius: 20 }} resizeMode="contain" />
                    </View>
                    <Text style={styles.appTitle}>PokéPrice</Text>
                    <Text style={styles.appSubtitle}>Welcome back! Please login below.</Text>
                </View>

                {/* Form Section */}
                <View style={styles.formContainer}>
                    {/* Error Banner */}
                    {error ? (
                        <View style={styles.errorBanner}>
                            <Ionicons name="alert-circle" size={18} color={COLORS.error} />
                            <Text style={styles.errorText}>{error}</Text>
                        </View>
                    ) : null}

                    {/* Email Input */}
                    <AnimatedInput
                        label="Email"
                        icon="mail-outline"
                        placeholder="Enter your email"
                        value={email}
                        onChangeText={setEmail}
                        keyboardType="email-address"
                        autoCapitalize="none"
                    />

                    {/* Password Input */}
                    <AnimatedInput
                        label="Password"
                        icon="lock-closed-outline"
                        placeholder="Enter your password"
                        value={password}
                        onChangeText={setPassword}
                        isPassword={true}
                    />

                    {/* Forgot Password Link */}
                    <TouchableOpacity
                        style={styles.forgotPassword}
                        onPress={() => navigation.navigate('ForgotPassword')}
                        activeOpacity={0.8}
                    >
                        <Text style={styles.forgotPasswordText}>Forgot Password?</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                        onPress={handleLogin}
                        onPressIn={handleLoginPressIn}
                        onPressOut={handleLoginPressOut}
                        disabled={isLoading}
                        activeOpacity={0.9}
                    >
                        <Animated.View style={{ transform: [{ scale: loginScaleAnim }] }}>
                            <LinearGradient
                                colors={[COLORS.primary, COLORS.accent]}
                                start={{ x: 0, y: 0 }}
                                end={{ x: 1, y: 0 }}
                                style={[styles.primaryButton, isLoading && styles.primaryButtonDisabled]}
                            >
                                {isLoading ? (
                                    <ActivityIndicator color={COLORS.textInverse} />
                                ) : (
                                    <Text style={styles.primaryButtonText}>Login</Text>
                                )}
                            </LinearGradient>
                        </Animated.View>
                    </TouchableOpacity>

                    {/* Divider */}
                    <View style={styles.dividerContainer}>
                        <View style={styles.dividerLine} />
                        <Text style={styles.dividerText}>OR</Text>
                        <View style={styles.dividerLine} />
                    </View>

                    {/* Google OAuth Button */}
                    <SocialOAuthButton
                        label="Sign in with Google"
                        onSuccess={() => {
                            dispatch(clearGuestMode());
                            navigation.replace('Home');
                        }}
                        onError={(errMessage) => setError(errMessage)}
                    />

                    <TouchableOpacity style={styles.secondaryButton} onPress={handleSkip}>
                        <Text style={styles.secondaryButtonText}>Continue as Guest</Text>
                    </TouchableOpacity>

                    {/* Sign Up Link */}
                    <View style={styles.signupContainer}>
                        <Text style={styles.signupText}>Don't have an account? </Text>
                        <TouchableOpacity onPress={() => navigation.navigate('Register')}>
                            <Text style={styles.signupLink}>Sign Up</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: COLORS.background,
    },
    keyboardView: {
        flex: 1,
        paddingHorizontal: SPACING.lg,
        justifyContent: 'center',
    },
    headerContainer: {
        alignItems: 'center',
        marginBottom: SPACING.xl,
    },
    logoPlaceholder: {
        width: 100,
        height: 100,
        borderRadius: BORDER_RADIUS.xl,
        backgroundColor: COLORS.surfaceAlt,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: SPACING.md,
        ...SHADOWS.sm,
    },
    appTitle: {
        fontSize: TYPOGRAPHY.sizes.display,
        fontWeight: '800',
        color: COLORS.textPrimary,
        letterSpacing: -1,
    },
    appSubtitle: {
        fontSize: TYPOGRAPHY.sizes.md,
        color: COLORS.textSecondary,
        marginTop: SPACING.xs,
    },
    formContainer: {
        width: '100%',
    },
    errorBanner: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#FEE2E2',
        borderRadius: BORDER_RADIUS.md,
        padding: SPACING.md,
        marginBottom: SPACING.md,
        gap: SPACING.sm,
    },
    errorText: {
        flex: 1,
        fontSize: TYPOGRAPHY.sizes.sm,
        color: COLORS.error,
    },
    forgotPassword: {
        alignSelf: 'flex-end',
        marginBottom: SPACING.xl,
    },
    forgotPasswordText: {
        fontSize: TYPOGRAPHY.sizes.sm,
        fontWeight: '600',
        color: COLORS.primary,
    },
    primaryButton: {
        backgroundColor: COLORS.primary,
        borderRadius: BORDER_RADIUS.round,
        paddingVertical: SPACING.md,
        alignItems: 'center',
        marginBottom: SPACING.md,
        ...SHADOWS.md,
    },
    primaryButtonDisabled: {
        opacity: 0.7,
    },
    primaryButtonText: {
        fontSize: TYPOGRAPHY.sizes.md,
        fontWeight: '700',
        color: COLORS.textInverse,
    },
    dividerContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        marginVertical: SPACING.md,
    },
    dividerLine: {
        flex: 1,
        height: 1,
        backgroundColor: COLORS.border,
    },
    dividerText: {
        marginHorizontal: SPACING.md,
        fontSize: TYPOGRAPHY.sizes.sm,
        fontWeight: '600',
        color: COLORS.textTertiary,
    },
    secondaryButton: {
        paddingVertical: SPACING.sm,
        alignItems: 'center',
        marginTop: SPACING.xs,
        marginBottom: SPACING.lg,
    },
    secondaryButtonText: {
        fontSize: TYPOGRAPHY.sizes.md,
        fontWeight: '600',
        color: COLORS.textSecondary,
    },
    signupContainer: {
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
    },
    signupText: {
        fontSize: TYPOGRAPHY.sizes.md,
        color: COLORS.textSecondary,
    },
    signupLink: {
        fontSize: TYPOGRAPHY.sizes.md,
        fontWeight: '700',
        color: COLORS.primary,
    },
});

export default LoginScreen;
