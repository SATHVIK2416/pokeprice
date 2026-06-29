import React, { useState, useEffect } from 'react';
import {
    View,
    Text,
    TextInput,
    StyleSheet,
    TouchableOpacity,
    KeyboardAvoidingView,
    Platform,
    ActivityIndicator,
    Alert,
    Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { resetPassword, forgotPassword } from '../services/authService';
import { COLORS, TYPOGRAPHY, SPACING, BORDER_RADIUS, SHADOWS } from '../utils/constants';

const ResetPasswordScreen = ({ navigation, route }) => {
    const { email } = route.params || {};
    const [token, setToken] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [isResending, setIsResending] = useState(false);
    const [error, setError] = useState('');
    const [cooldown, setCooldown] = useState(60);

    useEffect(() => {
        let timer;
        if (cooldown > 0) {
            timer = setTimeout(() => setCooldown(cooldown - 1), 1000);
        }
        return () => clearTimeout(timer);
    }, [cooldown]);

    const handleResendCode = async () => {
        if (!email) return;
        setIsResending(true);
        setError('');
        
        const result = await forgotPassword(email);
        setIsResending(false);
        
        if (result.success) {
            setCooldown(60);
            Alert.alert('Code Sent', 'A new reset code has been sent to your email.');
        } else {
            setError(result.error || 'Failed to resend code.');
        }
    };

    const handleResetPassword = async () => {
        if (!token.trim() || !newPassword.trim()) {
            setError('Please enter both the reset token and your new password');
            return;
        }

        setIsLoading(true);
        setError('');

        const result = await resetPassword(token.trim(), email, newPassword);

        setIsLoading(false);

        if (result.success) {
            Alert.alert(
                'Success',
                result.message || 'Your password has been reset successfully. You can now log in.',
                [
                    { 
                        text: 'Login', 
                        onPress: () => navigation.navigate('Login') 
                    }
                ]
            );
        } else {
            setError(result.error || 'Failed to reset password');
        }
    };

    return (
        <SafeAreaView style={styles.container}>
            <View style={styles.headerRow}>
                <TouchableOpacity 
                    style={styles.backButton} 
                    onPress={() => navigation.goBack()}
                >
                    <Ionicons name="arrow-back" size={24} color={COLORS.textPrimary} />
                </TouchableOpacity>
            </View>

            <KeyboardAvoidingView 
                behavior={Platform.OS === "ios" ? "padding" : "height"}
                style={styles.keyboardView}
            >
                <View style={styles.headerContainer}>
                    <View style={styles.iconContainer}>
                        <Image source={require('../../assets/icon.png')} style={{ width: 64, height: 64, borderRadius: 16 }} resizeMode="contain" />
                    </View>
                    <Text style={styles.title}>Reset Password</Text>
                    <Text style={styles.subtitle}>
                        {email ? `Enter the token sent to ${email} and your new password.` : 'Enter your reset token and new password.'}
                    </Text>
                </View>

                <View style={styles.formContainer}>
                    {error ? (
                        <View style={styles.errorBanner}>
                            <Ionicons name="alert-circle" size={18} color={COLORS.error} />
                            <Text style={styles.errorText}>{error}</Text>
                        </View>
                    ) : null}

                    {/* Token Input */}
                    <View style={styles.inputGroup}>
                        <Text style={styles.label}>Reset Token</Text>
                        <View style={styles.inputWrapper}>
                            <Ionicons name="ticket-outline" size={20} color={COLORS.textSecondary} style={styles.inputIcon} />
                            <TextInput
                                style={styles.input}
                                placeholder="Enter reset token"
                                placeholderTextColor={COLORS.textTertiary}
                                value={token}
                                onChangeText={(text) => {
                                    setToken(text.toUpperCase());
                                    if (error) setError('');
                                }}
                                autoCapitalize="characters"
                            />
                        </View>
                    </View>

                    {/* New Password Input */}
                    <View style={styles.inputGroup}>
                        <Text style={styles.label}>New Password</Text>
                        <View style={styles.inputWrapper}>
                            <Ionicons name="lock-closed-outline" size={20} color={COLORS.textSecondary} style={styles.inputIcon} />
                            <TextInput
                                style={styles.input}
                                placeholder="Enter new password"
                                placeholderTextColor={COLORS.textTertiary}
                                value={newPassword}
                                onChangeText={(text) => {
                                    setNewPassword(text);
                                    if (error) setError('');
                                }}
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
                        <Text style={styles.helperText}>
                            Must contain at least 8 characters, an uppercase letter, a lowercase letter, and a number.
                        </Text>
                    </View>

                    <TouchableOpacity
                        style={[styles.primaryButton, isLoading && styles.primaryButtonDisabled]}
                        onPress={handleResetPassword}
                        disabled={isLoading}
                    >
                        {isLoading ? (
                            <ActivityIndicator color={COLORS.textInverse} />
                        ) : (
                            <Text style={styles.primaryButtonText}>Reset Password</Text>
                        )}
                    </TouchableOpacity>

                    {/* Resend Code Button */}
                    <TouchableOpacity
                        style={styles.resendButton}
                        onPress={handleResendCode}
                        disabled={cooldown > 0 || isResending}
                    >
                        {isResending ? (
                            <ActivityIndicator size="small" color={COLORS.primary} />
                        ) : (
                            <Text style={[
                                styles.resendButtonText,
                                cooldown > 0 && styles.resendButtonTextDisabled
                            ]}>
                                {cooldown > 0 ? `Resend Code (${cooldown}s)` : 'Resend Code'}
                            </Text>
                        )}
                    </TouchableOpacity>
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
    headerRow: {
        paddingHorizontal: SPACING.md,
        paddingTop: SPACING.sm,
    },
    backButton: {
        padding: SPACING.sm,
        alignSelf: 'flex-start',
    },
    keyboardView: {
        flex: 1,
        paddingHorizontal: SPACING.lg,
        justifyContent: 'center',
        paddingBottom: SPACING.xxl,
    },
    headerContainer: {
        alignItems: 'center',
        marginBottom: SPACING.xl,
    },
    iconContainer: {
        width: 80,
        height: 80,
        borderRadius: BORDER_RADIUS.round,
        backgroundColor: COLORS.surfaceAlt,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: SPACING.md,
        ...SHADOWS.sm,
    },
    title: {
        fontSize: TYPOGRAPHY.sizes.xl,
        fontWeight: '800',
        color: COLORS.textPrimary,
        marginBottom: SPACING.xs,
    },
    subtitle: {
        fontSize: TYPOGRAPHY.sizes.md,
        color: COLORS.textSecondary,
        textAlign: 'center',
        paddingHorizontal: SPACING.lg,
        lineHeight: 22,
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
    helperText: {
        fontSize: TYPOGRAPHY.sizes.xs,
        color: COLORS.textTertiary,
        marginTop: SPACING.xs,
        paddingHorizontal: SPACING.xs,
    },
    primaryButton: {
        backgroundColor: COLORS.primary,
        borderRadius: BORDER_RADIUS.round,
        paddingVertical: SPACING.md,
        alignItems: 'center',
        marginTop: SPACING.md,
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
    resendButton: {
        marginTop: SPACING.lg,
        alignItems: 'center',
        paddingVertical: SPACING.sm,
    },
    resendButtonText: {
        color: COLORS.primary,
        fontSize: TYPOGRAPHY.sizes.sm,
        fontWeight: '600',
    },
    resendButtonTextDisabled: {
        color: COLORS.textTertiary,
    },
});

export default ResetPasswordScreen;
