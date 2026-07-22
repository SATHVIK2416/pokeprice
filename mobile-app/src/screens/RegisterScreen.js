// Register Screen - New account creation
import React, { useState, useRef } from 'react';
import {
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    ActivityIndicator,
    Image,
    Animated,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useDispatch } from 'react-redux';
import { clearGuestMode } from '../store/authSlice';
import { AnimatedInput, SocialOAuthButton } from '../components';
import { COLORS, TYPOGRAPHY, SPACING, BORDER_RADIUS, SHADOWS } from '../utils/constants';
import { useSignUp } from '@clerk/clerk-expo';

const RegisterScreen = ({ navigation }) => {
    const dispatch = useDispatch();
    const { isLoaded, signUp, setActive } = useSignUp();

    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [pendingVerification, setPendingVerification] = useState(false);
    const [code, setCode] = useState('');
    
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState('');

    const registerScaleAnim = useRef(new Animated.Value(1)).current;

    const handleRegisterPressIn = () => {
        Animated.spring(registerScaleAnim, {
            toValue: 0.95,
            useNativeDriver: true,
        }).start();
    };

    const handleRegisterPressOut = () => {
        Animated.spring(registerScaleAnim, {
            toValue: 1,
            friction: 4,
            tension: 40,
            useNativeDriver: true,
        }).start();
    };

    const handleRegister = async () => {
        if (!isLoaded) return;
        if (!email.trim() || !password) {
            setError('Email and password are required');
            return;
        }

        setIsLoading(true);
        setError('');

        try {
            await signUp.create({
                emailAddress: email.trim(),
                password,
            });

            await signUp.prepareEmailAddressVerification({ strategy: 'email_code' });
            setPendingVerification(true);
        } catch (err) {
            console.error(JSON.stringify(err, null, 2));
            setError(err.errors?.[0]?.message || 'Registration failed');
        } finally {
            setIsLoading(false);
        }
    };

    const handleVerifyCode = async () => {
        if (!isLoaded) return;

        setIsLoading(true);
        setError('');

        try {
            const completeSignUp = await signUp.attemptEmailAddressVerification({
                code,
            });

            if (completeSignUp.status === 'complete') {
                dispatch(clearGuestMode());
                await setActive({ session: completeSignUp.createdSessionId });
                navigation.replace('Home');
            } else {
                setError('Verification failed, please try again.');
            }
        } catch (err) {
            console.error(JSON.stringify(err, null, 2));
            setError(err.errors?.[0]?.message || 'Verification failed');
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <SafeAreaView style={styles.container}>
            <KeyboardAvoidingView
                behavior={Platform.OS === "ios" ? "padding" : "height"}
                style={styles.keyboardView}
            >
                <ScrollView
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={styles.scrollContent}
                    keyboardShouldPersistTaps="handled"
                >
                    {/* Header */}
                    <View style={styles.headerContainer}>
                        <View style={styles.logoPlaceholder}>
                            <Image source={require('../../assets/icon.png')} style={{ width: 80, height: 80, borderRadius: 20 }} resizeMode="contain" />
                        </View>
                        <Text style={styles.appTitle}>{pendingVerification ? "Verify Email" : "Create Account"}</Text>
                        <Text style={styles.appSubtitle}>
                            {pendingVerification ? "Enter the code sent to your email" : "Join PokéPrice to track your collection"}
                        </Text>
                    </View>

                    {/* Error Banner */}
                    {error ? (
                        <View style={styles.errorBanner}>
                            <Ionicons name="alert-circle" size={18} color={COLORS.error} />
                            <Text style={styles.errorText}>{error}</Text>
                        </View>
                    ) : null}

                    {/* Form */}
                    <View style={styles.formContainer}>
                        {!pendingVerification && (
                            <>
                                {/* Email */}
                                <AnimatedInput
                                    label="Email"
                                    icon="mail-outline"
                                    placeholder="Enter your email"
                                    value={email}
                                    onChangeText={setEmail}
                                    keyboardType="email-address"
                                />

                                {/* Password */}
                                <AnimatedInput
                                    label="Password"
                                    icon="lock-closed-outline"
                                    placeholder="Create a password"
                                    value={password}
                                    onChangeText={setPassword}
                                    isPassword={true}
                                />
                            </>
                        )}
                        
                        {pendingVerification && (
                            <AnimatedInput
                                label="Verification Code"
                                icon="key-outline"
                                placeholder="Enter verification code"
                                value={code}
                                onChangeText={setCode}
                                keyboardType="number-pad"
                            />
                        )}

                        {/* Register / Verify Button */}
                        <TouchableOpacity
                            onPress={pendingVerification ? handleVerifyCode : handleRegister}
                            onPressIn={handleRegisterPressIn}
                            onPressOut={handleRegisterPressOut}
                            disabled={isLoading}
                            activeOpacity={0.9}
                        >
                            <Animated.View style={{ transform: [{ scale: registerScaleAnim }] }}>
                                <LinearGradient
                                    colors={[COLORS.primary, COLORS.accent]}
                                    start={{ x: 0, y: 0 }}
                                    end={{ x: 1, y: 0 }}
                                    style={[styles.primaryButton, isLoading && styles.primaryButtonDisabled]}
                                >
                                    {isLoading ? (
                                        <ActivityIndicator color={COLORS.textInverse} />
                                    ) : (
                                        <Text style={styles.primaryButtonText}>
                                            {pendingVerification ? "Verify Email" : "Create Account"}
                                        </Text>
                                    )}
                                </LinearGradient>
                            </Animated.View>
                        </TouchableOpacity>

                        {!pendingVerification && (
                            <>
                                {/* Divider */}
                                <View style={styles.dividerContainer}>
                                    <View style={styles.dividerLine} />
                                    <Text style={styles.dividerText}>OR</Text>
                                    <View style={styles.dividerLine} />
                                </View>

                                {/* Google Sign Up */}
                                <SocialOAuthButton
                                    label="Sign up with Google"
                                    onSuccess={() => {
                                        dispatch(clearGuestMode());
                                        navigation.replace('Home');
                                    }}
                                    onError={(errMessage) => setError(errMessage)}
                                />

                                {/* Login Link */}
                                <View style={styles.loginContainer}>
                                    <Text style={styles.loginText}>Already have an account? </Text>
                                    <TouchableOpacity onPress={() => navigation.navigate('Login')}>
                                        <Text style={styles.loginLink}>Login</Text>
                                    </TouchableOpacity>
                                </View>
                            </>
                        )}
                    </View>
                </ScrollView>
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
    },
    scrollContent: {
        paddingHorizontal: SPACING.lg,
        paddingBottom: SPACING.xxl,
    },
    headerContainer: {
        alignItems: 'center',
        marginTop: SPACING.xl,
        marginBottom: SPACING.lg,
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
        fontSize: TYPOGRAPHY.sizes.xxl,
        fontWeight: '800',
        color: COLORS.textPrimary,
        letterSpacing: -1,
    },
    appSubtitle: {
        fontSize: TYPOGRAPHY.sizes.md,
        color: COLORS.textSecondary,
        marginTop: SPACING.xs,
        textAlign: 'center',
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
    formContainer: {
        width: '100%',
    },
    primaryButton: {
        backgroundColor: COLORS.primary,
        borderRadius: BORDER_RADIUS.round,
        paddingVertical: SPACING.md,
        alignItems: 'center',
        marginTop: SPACING.md,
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
    loginContainer: {
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        marginTop: SPACING.lg,
    },
    loginText: {
        fontSize: TYPOGRAPHY.sizes.md,
        color: COLORS.textSecondary,
    },
    loginLink: {
        fontSize: TYPOGRAPHY.sizes.md,
        fontWeight: '700',
        color: COLORS.primary,
    },
});

export default RegisterScreen;
