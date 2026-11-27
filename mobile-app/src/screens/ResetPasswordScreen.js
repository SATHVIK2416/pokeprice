// Reset Password Screen - Enter 6-digit reset code + new password
import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { useSignIn } from '@clerk/clerk-expo';
import { useDispatch } from 'react-redux';
import { clearGuestMode } from '../store/authSlice';
import { AnimatedInput, AuthHeader } from '../components';
import {
    Screen,
    ScreenHeader,
    AppButton,
    ErrorBanner,
    OtpInput,
    PressableScale,
    useToast,
} from '../components/ui';
import { TYPOGRAPHY, SPACING } from '../utils/constants';
import { useTheme } from '../utils/theme';

const ResetPasswordScreen = ({ navigation, route }) => {
    const dispatch = useDispatch();
    const { colors } = useTheme();
    const showToast = useToast();
    const { isLoaded, signIn, setActive } = useSignIn();
    const { email } = route.params || {};
    const [token, setToken] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [isResending, setIsResending] = useState(false);
    const [error, setError] = useState('');
    const [cooldown, setCooldown] = useState(60);

    useEffect(() => {
        if (cooldown <= 0) return undefined;
        const timer = setTimeout(() => setCooldown((prev) => Math.max(0, prev - 1)), 1000);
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
            showToast?.('New reset code sent', 'success');
        } catch (err) {
            if (typeof __DEV__ !== 'undefined' && __DEV__) {
                console.warn('Resend code failed:', err?.errors?.[0]?.message);
            }
            setError(err?.errors?.[0]?.message || err?.message || 'Failed to resend code.');
        } finally {
            setIsResending(false);
        }
    };

    const handleResetPassword = async () => {
        if (token.trim().length < 6 || !newPassword.trim()) {
            setError('Enter the 6-digit reset code and a new password.');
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
                showToast?.('Password updated', 'success');
                navigation.reset({ index: 0, routes: [{ name: 'Main' }] });
            } else {
                setError('Password reset incomplete. Check your code and try again.');
            }
        } catch (err) {
            if (typeof __DEV__ !== 'undefined' && __DEV__) {
                console.warn('Reset password failed:', err?.errors?.[0]?.message);
            }
            setError(err?.errors?.[0]?.message || err?.message || 'Failed to reset password.');
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <Screen scroll keyboardAvoid>
            <ScreenHeader title="" onBack={() => navigation.goBack()} style={styles.headerBar} />

            <View style={styles.content}>
                <AuthHeader
                    badge="STEP 2 · RESET"
                    title="Reset Password"
                    subtitle={
                        email
                            ? `Enter the 6-digit code sent to ${email} and set a new password.`
                            : 'Enter your 6-digit reset code and set a new password.'
                    }
                    size="xl"
                    variant="tile"
                    subtitleStyle={styles.headerSubtitle}
                />

                <ErrorBanner message={error} onDismiss={() => setError('')} />

                <Text style={[styles.otpLabel, { color: colors.textPrimary }]}>
                    6-Digit Reset Code
                </Text>
                <OtpInput
                    value={token}
                    onChangeText={(text) => {
                        setToken(text);
                        if (error) setError('');
                    }}
                    error={!!error}
                />

                <AnimatedInput
                    label="New Password"
                    icon="lock"
                    placeholder="Create a new password"
                    value={newPassword}
                    onChangeText={(text) => {
                        setNewPassword(text);
                        if (error) setError('');
                    }}
                    isPassword={true}
                />

                <Text style={[styles.helperText, { color: colors.textTertiary }]}>
                    Minimum 8 characters with uppercase, lowercase, and a number.
                </Text>

                <AppButton
                    title="Update Password"
                    onPress={handleResetPassword}
                    loading={isLoading}
                    style={styles.submitButton}
                />

                {email ? (
                    <PressableScale
                        onPress={handleResendCode}
                        disabled={cooldown > 0 || isResending}
                        style={styles.resendButton}
                        accessibilityLabel={
                            cooldown > 0
                                ? `Resend reset code in ${cooldown} seconds`
                                : 'Resend reset code'
                        }
                        hitSlop={{ top: 8, bottom: 8, left: 12, right: 12 }}
                    >
                        {isResending ? (
                            <ActivityIndicator size="small" color={colors.primaryText} />
                        ) : (
                            <Text
                                style={[
                                    styles.resendButtonText,
                                    {
                                        color:
                                            cooldown > 0 ? colors.textTertiary : colors.primaryText,
                                    },
                                ]}
                            >
                                {cooldown > 0
                                    ? `Resend code in ${cooldown}s`
                                    : 'Resend Reset Code'}
                            </Text>
                        )}
                    </PressableScale>
                ) : null}
            </View>
        </Screen>
    );
};

const styles = StyleSheet.create({
    headerBar: {
        width: '100%',
        maxWidth: 460,
        alignSelf: 'center',
    },
    content: {
        flex: 1,
        width: '100%',
        maxWidth: 460,
        alignSelf: 'center',
        paddingHorizontal: SPACING.lg,
        justifyContent: 'center',
        paddingBottom: SPACING.xxl,
    },
    headerSubtitle: {
        textAlign: 'center',
        paddingHorizontal: SPACING.sm,
    },
    otpLabel: {
        fontFamily: TYPOGRAPHY.fontFamily.semibold,
        fontSize: TYPOGRAPHY.sizes.sm,
        marginBottom: SPACING.xs + 2,
    },
    helperText: {
        ...TYPOGRAPHY.presets.caption,
        marginTop: -SPACING.xs,
        marginBottom: SPACING.lg,
        paddingHorizontal: 2,
    },
    submitButton: {
        marginTop: SPACING.xs,
    },
    resendButton: {
        marginTop: SPACING.lg,
        alignSelf: 'center',
        paddingVertical: SPACING.sm,
        paddingHorizontal: SPACING.md,
    },
    resendButtonText: {
        ...TYPOGRAPHY.presets.caption,
        fontFamily: TYPOGRAPHY.fontFamily.semibold,
        ...TYPOGRAPHY.tabular,
    },
});

export default ResetPasswordScreen;
