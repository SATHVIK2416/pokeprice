// Reset Password Screen - Enter emailed code + new password
import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Image, TouchableOpacity, ActivityIndicator, Alert } from 'react-native';
import { useSignIn } from '@clerk/clerk-expo';
import { useDispatch } from 'react-redux';
import { clearGuestMode } from '../store/authSlice';
import { AnimatedInput } from '../components';
import { Screen, ScreenHeader, AppButton, ErrorBanner, useToast } from '../components/ui';
import { COLORS, TYPOGRAPHY, SPACING, BORDER_RADIUS, SHADOWS } from '../utils/constants';

const ResetPasswordScreen = ({ navigation, route }) => {
    const dispatch = useDispatch();
    const toast = useToast();
    const { isLoaded, signIn, setActive } = useSignIn();
    const { email } = route.params || {};
    const [token, setToken] = useState('');
    const [newPassword, setNewPassword] = useState('');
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
        if (!email || !isLoaded) return;
        setIsResending(true);
        setError('');

        try {
            await signIn.create({
                strategy: 'reset_password_email_code',
                identifier: email,
            });
            setCooldown(60);
            toast('New code sent', 'success');
        } catch (err) {
            console.error('Resend Code Error:', err);
            setError(err?.errors?.[0]?.message || err?.message || 'Failed to resend code.');
        } finally {
            setIsResending(false);
        }
    };

    const handleResetPassword = async () => {
        if (!token.trim() || !newPassword.trim()) {
            setError('Please enter both the reset code and your new password');
            return;
        }
        if (!isLoaded) return;

        setIsLoading(true);
        setError('');

        try {
            const result = await signIn.attemptFirstFactor({
                strategy: 'reset_password_email_code',
                code: token.trim(),
                password: newPassword,
            });

            if (result.status === 'complete') {
                dispatch(clearGuestMode());
                await setActive({ session: result.createdSessionId });
                toast('Password reset successfully', 'success');
                navigation.replace('Main');
            } else {
                setError('Password reset incomplete. Please try again.');
            }
        } catch (err) {
            console.error('Reset Password Error:', err);
            setError(err?.errors?.[0]?.message || err?.message || 'Failed to reset password');
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <Screen scroll keyboardAvoid>
            <ScreenHeader title="Reset Password" onBack={() => navigation.goBack()} />

            <View style={styles.content}>
                <View style={styles.headerContainer}>
                    <View style={styles.iconContainer}>
                        <Image
                            source={require('../../assets/icon.png')}
                            style={styles.icon}
                            resizeMode="contain"
                        />
                    </View>
                    <Text style={styles.title}>Reset your password</Text>
                    <Text style={styles.subtitle}>
                        {email
                            ? `Enter the code sent to ${email} and your new password.`
                            : 'Enter your reset code and new password.'}
                    </Text>
                </View>

                <ErrorBanner message={error} onDismiss={() => setError('')} />

                <AnimatedInput
                    label="Reset Code"
                    icon="ticket-outline"
                    placeholder="Enter reset code"
                    value={token}
                    onChangeText={(text) => {
                        setToken(text.toUpperCase());
                        if (error) setError('');
                    }}
                    autoCapitalize="characters"
                />

                <AnimatedInput
                    label="New Password"
                    icon="lock-closed-outline"
                    placeholder="Enter new password"
                    value={newPassword}
                    onChangeText={(text) => {
                        setNewPassword(text);
                        if (error) setError('');
                    }}
                    isPassword={true}
                />
                <Text style={styles.helperText}>
                    Must contain at least 8 characters, an uppercase letter, a lowercase letter, and a number.
                </Text>

                <AppButton
                    title="Reset Password"
                    onPress={handleResetPassword}
                    loading={isLoading}
                    style={styles.submitButton}
                />

                <TouchableOpacity
                    onPress={handleResendCode}
                    disabled={cooldown > 0 || isResending}
                    style={styles.resendButton}
                    accessibilityRole="button"
                    accessibilityLabel="Resend code"
                >
                    {isResending ? (
                        <ActivityIndicator size="small" color={COLORS.primary} />
                    ) : (
                        <Text
                            style={[
                                styles.resendButtonText,
                                cooldown > 0 && styles.resendButtonTextDisabled,
                            ]}
                        >
                            {cooldown > 0 ? `Resend Code (${cooldown}s)` : 'Resend Code'}
                        </Text>
                    )}
                </TouchableOpacity>
            </View>
        </Screen>
    );
};

const styles = StyleSheet.create({
    content: {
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
    icon: {
        width: 48,
        height: 48,
        borderRadius: 12,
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
    helperText: {
        fontSize: TYPOGRAPHY.sizes.xs,
        color: COLORS.textTertiary,
        marginTop: SPACING.xs,
        marginBottom: SPACING.md,
        paddingHorizontal: SPACING.xs,
    },
    submitButton: {
        marginTop: SPACING.md,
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
