// Register Screen - New account creation
import React, { useState, useEffect } from 'react';
import {
    View,
    Text,
    TextInput,
    StyleSheet,
    TouchableOpacity,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    ActivityIndicator,
    Alert,
    Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useDispatch, useSelector } from 'react-redux';
import { performRegister, performGoogleSignIn, clearAuthError } from '../store/authSlice';
import { COLORS, TYPOGRAPHY, SPACING, BORDER_RADIUS, SHADOWS } from '../utils/constants';

const RegisterScreen = ({ navigation }) => {
    const dispatch = useDispatch();
    const { isLoading, error } = useSelector((state) => state.auth);

    const [username, setUsername] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [displayName, setDisplayName] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [fieldErrors, setFieldErrors] = useState({});

    // Clear errors when screen is focused
    useEffect(() => {
        return () => dispatch(clearAuthError());
    }, [dispatch]);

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
                            style={styles.googleButton}
                            onPress={handleGoogleSignIn}
                            disabled={isLoading}
                        >
                            <Ionicons name="logo-google" size={20} color="#DB4437" style={styles.googleIcon} />
                            <Text style={styles.googleButtonText}>Sign up with Google</Text>
                        </TouchableOpacity>

                        <View style={styles.dividerContainer}>
                            <View style={styles.dividerLine} />
                            <Text style={styles.dividerText}>OR</Text>
                            <View style={styles.dividerLine} />
                        </View>

                        {/* Username */}
                        <View style={styles.inputGroup}>
                            <Text style={styles.label}>Username</Text>
                            <View style={[styles.inputWrapper, fieldErrors.username && styles.inputError]}>
                                <Ionicons name="person-outline" size={20} color={COLORS.textSecondary} style={styles.inputIcon} />
                                <TextInput
                                    style={styles.input}
                                    placeholder="Choose a username"
                                    placeholderTextColor={COLORS.textTertiary}
                                    value={username}
                                    onChangeText={(text) => { setUsername(text); setFieldErrors(prev => ({ ...prev, username: null })); }}
                                    autoCapitalize="none"
                                    maxLength={50}
                                />
                            </View>
                            {fieldErrors.username && (
                                <Text style={styles.fieldError}>{fieldErrors.username}</Text>
                            )}
                        </View>

                        {/* Email */}
                        <View style={styles.inputGroup}>
                            <Text style={styles.label}>Email</Text>
                            <View style={[styles.inputWrapper, fieldErrors.email && styles.inputError]}>
                                <Ionicons name="mail-outline" size={20} color={COLORS.textSecondary} style={styles.inputIcon} />
                                <TextInput
                                    style={styles.input}
                                    placeholder="Enter your email"
                                    placeholderTextColor={COLORS.textTertiary}
                                    value={email}
                                    onChangeText={(text) => { setEmail(text); setFieldErrors(prev => ({ ...prev, email: null })); }}
                                    keyboardType="email-address"
                                    autoCapitalize="none"
                                />
                            </View>
                            {fieldErrors.email && (
                                <Text style={styles.fieldError}>{fieldErrors.email}</Text>
                            )}
                        </View>

                        {/* Display Name (optional) */}
                        <View style={styles.inputGroup}>
                            <Text style={styles.label}>Display Name <Text style={styles.optional}>(optional)</Text></Text>
                            <View style={styles.inputWrapper}>
                                <Ionicons name="text-outline" size={20} color={COLORS.textSecondary} style={styles.inputIcon} />
                                <TextInput
                                    style={styles.input}
                                    placeholder="How should we call you?"
                                    placeholderTextColor={COLORS.textTertiary}
                                    value={displayName}
                                    onChangeText={setDisplayName}
                                    maxLength={100}
                                />
                            </View>
                        </View>

                        {/* Password */}
                        <View style={styles.inputGroup}>
                            <Text style={styles.label}>Password</Text>
                            <View style={[styles.inputWrapper, fieldErrors.password && styles.inputError]}>
                                <Ionicons name="lock-closed-outline" size={20} color={COLORS.textSecondary} style={styles.inputIcon} />
                                <TextInput
                                    style={styles.input}
                                    placeholder="Create a password"
                                    placeholderTextColor={COLORS.textTertiary}
                                    value={password}
                                    onChangeText={(text) => { setPassword(text); setFieldErrors(prev => ({ ...prev, password: null })); }}
                                    secureTextEntry={!showPassword}
                                />
                                <TouchableOpacity
                                    onPress={() => setShowPassword(!showPassword)}
                                    style={styles.eyeIcon}
                                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                                >
                                    <Ionicons
                                        name={showPassword ? "eye-off-outline" : "eye-outline"}
                                        size={20}
                                        color={COLORS.textSecondary}
                                    />
                                </TouchableOpacity>
                            </View>
                            {fieldErrors.password && (
                                <Text style={styles.fieldError}>{fieldErrors.password}</Text>
                            )}
                        </View>

                        {/* Confirm Password */}
                        <View style={styles.inputGroup}>
                            <Text style={styles.label}>Confirm Password</Text>
                            <View style={[styles.inputWrapper, fieldErrors.confirmPassword && styles.inputError]}>
                                <Ionicons name="lock-closed-outline" size={20} color={COLORS.textSecondary} style={styles.inputIcon} />
                                <TextInput
                                    style={styles.input}
                                    placeholder="Confirm your password"
                                    placeholderTextColor={COLORS.textTertiary}
                                    value={confirmPassword}
                                    onChangeText={(text) => { setConfirmPassword(text); setFieldErrors(prev => ({ ...prev, confirmPassword: null })); }}
                                    secureTextEntry={!showConfirmPassword}
                                />
                                <TouchableOpacity
                                    onPress={() => setShowConfirmPassword(!showConfirmPassword)}
                                    style={styles.eyeIcon}
                                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                                >
                                    <Ionicons
                                        name={showConfirmPassword ? "eye-off-outline" : "eye-outline"}
                                        size={20}
                                        color={COLORS.textSecondary}
                                    />
                                </TouchableOpacity>
                            </View>
                            {fieldErrors.confirmPassword && (
                                <Text style={styles.fieldError}>{fieldErrors.confirmPassword}</Text>
                            )}
                        </View>

                        {/* Register Button */}
                        <TouchableOpacity
                            style={[styles.primaryButton, isLoading && styles.primaryButtonDisabled]}
                            onPress={handleRegister}
                            disabled={isLoading}
                        >
                            {isLoading ? (
                                <ActivityIndicator color={COLORS.textInverse} />
                            ) : (
                                <Text style={styles.primaryButtonText}>Create Account</Text>
                            )}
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
