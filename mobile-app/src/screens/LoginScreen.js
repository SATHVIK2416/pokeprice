// Login Screen - Authentication UI matching the app's design language
import React, { useState } from 'react';
import {
    View,
    Text,
    TextInput,
    StyleSheet,
    TouchableOpacity,
    KeyboardAvoidingView,
    Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, TYPOGRAPHY, SPACING, BORDER_RADIUS, SHADOWS } from '../utils/constants';

const LoginScreen = ({ navigation }) => {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);

    const handleLogin = () => {
        // Placeholder for future authentication logic
        console.log('Login attempt with:', email);
        // On successful login, navigate to Home
        navigation.replace('Home');
    };

    const handleSkip = () => {
        // Allows users to use the app without logging in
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
                        <Ionicons name="albums" size={64} color={COLORS.primary} />
                    </View>
                    <Text style={styles.appTitle}>PokéPrice</Text>
                    <Text style={styles.appSubtitle}>Welcome back! Please login below.</Text>
                </View>

                {/* Form Section */}
                <View style={styles.formContainer}>
                    {/* Email Input */}
                    <View style={styles.inputGroup}>
                        <Text style={styles.label}>Email</Text>
                        <View style={styles.inputWrapper}>
                            <Ionicons name="mail-outline" size={20} color={COLORS.textSecondary} style={styles.inputIcon} />
                            <TextInput
                                style={styles.input}
                                placeholder="Enter your email"
                                placeholderTextColor={COLORS.textTertiary}
                                value={email}
                                onChangeText={setEmail}
                                keyboardType="email-address"
                                autoCapitalize="none"
                            />
                        </View>
                    </View>

                    {/* Password Input */}
                    <View style={styles.inputGroup}>
                        <Text style={styles.label}>Password</Text>
                        <View style={styles.inputWrapper}>
                            <Ionicons name="lock-closed-outline" size={20} color={COLORS.textSecondary} style={styles.inputIcon} />
                            <TextInput
                                style={styles.input}
                                placeholder="Enter your password"
                                placeholderTextColor={COLORS.textTertiary}
                                value={password}
                                onChangeText={setPassword}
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
                    </View>

                    <TouchableOpacity style={styles.forgotPassword}>
                        <Text style={styles.forgotPasswordText}>Forgot Password?</Text>
                    </TouchableOpacity>

                    {/* Action Buttons */}
                    <TouchableOpacity style={styles.primaryButton} onPress={handleLogin}>
                        <Text style={styles.primaryButtonText}>Login</Text>
                    </TouchableOpacity>

                    <TouchableOpacity style={styles.secondaryButton} onPress={handleSkip}>
                        <Text style={styles.secondaryButtonText}>Continue as Guest</Text>
                    </TouchableOpacity>

                    {/* Sign Up Link */}
                    <View style={styles.signupContainer}>
                        <Text style={styles.signupText}>Don't have an account? </Text>
                        <TouchableOpacity>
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
    inputGroup: {
        marginBottom: SPACING.lg,
    },
    label: {
        fontSize: TYPOGRAPHY.sizes.sm,
        fontWeight: '600',
        color: COLORS.textPrimary,
        marginBottom: SPACING.xs,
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
    primaryButtonText: {
        fontSize: TYPOGRAPHY.sizes.md,
        fontWeight: '700',
        color: COLORS.textInverse,
    },
    secondaryButton: {
        paddingVertical: SPACING.sm,
        alignItems: 'center',
        marginBottom: SPACING.xl,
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