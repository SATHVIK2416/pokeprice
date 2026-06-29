// Register Screen - New account creation
import React, { useState, useEffect, useRef } from 'react';
import {
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    ActivityIndicator,
    Alert,
    Image,
    Animated,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useDispatch, useSelector } from 'react-redux';
import { performRegister, performGoogleSignIn, clearAuthError } from '../store/authSlice';
import { AnimatedInput } from '../components';
import { COLORS, TYPOGRAPHY, SPACING, BORDER_RADIUS, SHADOWS } from '../utils/constants';

const RegisterScreen = ({ navigation }) => {
    const dispatch = useDispatch();
    const { isLoading, error } = useSelector((state) => state.auth);

    const [username, setUsername] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [displayName, setDisplayName] = useState('');
    const [fieldErrors, setFieldErrors] = useState({});

    const registerScaleAnim = useRef(new Animated.Value(1)).current;
    const googleScaleAnim = useRef(new Animated.Value(1)).current;

    // Clear errors when screen is focused
    useEffect(() => {
        return () => dispatch(clearAuthError());
    }, [dispatch]);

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

    const handleGooglePressIn = () => {
        Animated.spring(googleScaleAnim, {
            toValue: 0.96,
            useNativeDriver: true,
        }).start();
    };

    const handleGooglePressOut = () => {
        Animated.spring(googleScaleAnim, {
            toValue: 1,
            friction: 4,
            tension: 40,
            useNativeDriver: true,
        }).start();
    };

    const validateFields = () => {
        const errors = {};

        if (!username.trim()) {
            errors.username = 'Username is required';
        } else if (username.length < 3) {
            errors.username = 'Username must be at least 3 characters';
        } else if (!/^[a-zA-Z0-9_]+$/.test(username)) {
            errors.username = 'Only letters, numbers, and underscores allowed';
        }

        if (!email.trim()) {
            errors.email = 'Email is required';
        } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            errors.email = 'Please enter a valid email address';
        }

        if (!password) {
            errors.password = 'Password is required';
        } else if (password.length < 8) {
            errors.password = 'Password must be at least 8 characters';
        } else if (!/[A-Z]/.test(password)) {
            errors.password = 'Must contain at least one uppercase letter';
        } else if (!/[a-z]/.test(password)) {
            errors.password = 'Must contain at least one lowercase letter';
        } else if (!/[0-9]/.test(password)) {
            errors.password = 'Must contain at least one digit';
        }

        if (!confirmPassword) {
            errors.confirmPassword = 'Please confirm your password';
        } else if (password !== confirmPassword) {
            errors.confirmPassword = 'Passwords do not match';
        }

        setFieldErrors(errors);
        return Object.keys(errors).length === 0;
    };

    const handleRegister = async () => {
        if (!validateFields()) return;

        const result = await dispatch(performRegister({
            username: username.trim(),
            email: email.trim(),
            password,
            displayName: displayName.trim() || null,
        }));

        if (performRegister.fulfilled.match(result)) {
            navigation.replace('Home');
        }
    };

    const handleGoogleSignIn = async () => {
        const result = await dispatch(performGoogleSignIn());
        if (performGoogleSignIn.fulfilled.match(result)) {
            navigation.replace('Home');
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
                        <Text style={styles.appTitle}>Create Account</Text>
                        <Text style={styles.appSubtitle}>Join PokéPrice to track your collection</Text>
                    </View>

                    {/* Error Banner */}
                    {error && (
                        <View style={styles.errorBanner}>
                            <Ionicons name="alert-circle" size={18} color={COLORS.error} />
                            <Text style={styles.errorText}>{error}</Text>
                        </View>
                    )}

                    {/* Form */}
                    <View style={styles.formContainer}>
                        <TouchableOpacity 
                            onPress={handleGoogleSignIn}
                            onPressIn={handleGooglePressIn}
                            onPressOut={handleGooglePressOut}
                            disabled={isLoading}
                            activeOpacity={0.9}
                        >
                            <Animated.View style={{ transform: [{ scale: googleScaleAnim }] }}>
                                <View style={styles.googleButton}>
                                    <Ionicons name="logo-google" size={20} color="#DB4437" style={styles.googleIcon} />
                                    <Text style={styles.googleButtonText}>Sign up with Google</Text>
                                </View>
                            </Animated.View>
                        </TouchableOpacity>

                        <View style={styles.dividerContainer}>
                            <View style={styles.dividerLine} />
                            <Text style={styles.dividerText}>OR</Text>
                            <View style={styles.dividerLine} />
                        </View>

                        {/* Username */}
                        <AnimatedInput
                            label="Username"
                            icon="person-outline"
                            placeholder="Choose a username"
                            value={username}
                            onChangeText={(text) => { setUsername(text); setFieldErrors(prev => ({ ...prev, username: null })); }}
                            error={fieldErrors.username}
                            maxLength={50}
                        />

                        {/* Email */}
                        <AnimatedInput
                            label="Email"
                            icon="mail-outline"
                            placeholder="Enter your email"
                            value={email}
                            onChangeText={(text) => { setEmail(text); setFieldErrors(prev => ({ ...prev, email: null })); }}
                            keyboardType="email-address"
                            error={fieldErrors.email}
                        />

                        {/* Display Name (optional) */}
                        <AnimatedInput
                            label="Display Name (optional)"
                            icon="text-outline"
                            placeholder="How should we call you?"
                            value={displayName}
                            onChangeText={setDisplayName}
                            maxLength={100}
                        />

                        {/* Password */}
                        <AnimatedInput
                            label="Password"
                            icon="lock-closed-outline"
                            placeholder="Create a password"
                            value={password}
                            onChangeText={(text) => { setPassword(text); setFieldErrors(prev => ({ ...prev, password: null })); }}
                            isPassword={true}
                            error={fieldErrors.password}
                        />

                        {/* Confirm Password */}
                        <AnimatedInput
                            label="Confirm Password"
                            icon="lock-closed-outline"
                            placeholder="Confirm your password"
                            value={confirmPassword}
                            onChangeText={(text) => { setConfirmPassword(text); setFieldErrors(prev => ({ ...prev, confirmPassword: null })); }}
                            isPassword={true}
                            error={fieldErrors.confirmPassword}
                        />

                        {/* Register Button */}
                        <TouchableOpacity
                            onPress={handleRegister}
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
                                        <Text style={styles.primaryButtonText}>Create Account</Text>
                                    )}
                                </LinearGradient>
                            </Animated.View>
                        </TouchableOpacity>

                        {/* Login Link */}
                        <View style={styles.loginContainer}>
                            <Text style={styles.loginText}>Already have an account? </Text>
                            <TouchableOpacity onPress={() => navigation.navigate('Login')}>
                                <Text style={styles.loginLink}>Login</Text>
                            </TouchableOpacity>
                        </View>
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
    inputGroup: {
        marginBottom: SPACING.md,
    },
    label: {
        fontSize: TYPOGRAPHY.sizes.sm,
        fontWeight: '600',
        color: COLORS.textPrimary,
        marginBottom: SPACING.xs,
    },
    optional: {
        fontWeight: '400',
        color: COLORS.textTertiary,
    },
    inputWrapper: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: COLORS.surface,
        borderWidth: 1,
        borderColor: COLORS.surfaceAlt,
        borderRadius: BORDER_RADIUS.md,
        paddingHorizontal: SPACING.md,
        height: 56,
        ...SHADOWS.sm,
    },
    inputError: {
        borderColor: COLORS.error,
    },
    inputIcon: {
        marginRight: SPACING.sm,
    },
    input: {
        flex: 1,
        fontSize: TYPOGRAPHY.sizes.md,
        color: COLORS.textPrimary,
        height: '100%',
    },
    eyeIcon: {
        marginLeft: SPACING.sm,
    },
    fieldError: {
        fontSize: TYPOGRAPHY.sizes.xs,
        color: COLORS.error,
        marginTop: SPACING.xs,
        marginLeft: SPACING.xs,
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
    loginContainer: {
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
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
    dividerContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        marginVertical: SPACING.md,
    },
    dividerLine: {
        flex: 1,
        height: 1,
        backgroundColor: COLORS.surfaceAlt,
    },
    dividerText: {
        marginHorizontal: SPACING.sm,
        color: COLORS.textTertiary,
        fontSize: TYPOGRAPHY.sizes.sm,
        fontWeight: '600',
    },
    googleButton: {
        flexDirection: 'row',
        backgroundColor: COLORS.surface,
        borderRadius: BORDER_RADIUS.round,
        paddingVertical: SPACING.md,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: SPACING.sm,
        borderWidth: 1,
        borderColor: '#E0E0E0',
        ...SHADOWS.sm,
    },
    googleIcon: {
        marginRight: SPACING.sm,
    },
    googleButtonText: {
        fontSize: TYPOGRAPHY.sizes.md,
        fontWeight: '600',
        color: COLORS.textPrimary,
    },
});

export default RegisterScreen;
