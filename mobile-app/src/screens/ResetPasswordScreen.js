import React, { useState, useEffect, useRef } from 'react';
import {
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    KeyboardAvoidingView,
    Platform,
    ActivityIndicator,
    Alert,
    Image,
    Animated,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useSignIn } from '@clerk/clerk-expo';
import { useDispatch } from 'react-redux';
import { clearGuestMode } from '../store/authSlice';
import { AnimatedInput } from '../components';
import { COLORS, TYPOGRAPHY, SPACING, BORDER_RADIUS, SHADOWS } from '../utils/constants';

const ResetPasswordScreen = ({ navigation, route }) => {
    const dispatch = useDispatch();
    const { isLoaded, signIn, setActive } = useSignIn();
    const { email } = route.params || {};
    const [token, setToken] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [isResending, setIsResending] = useState(false);
    const [error, setError] = useState('');
    const [cooldown, setCooldown] = useState(60);

    const resetScaleAnim = useRef(new Animated.Value(1)).current;
    const resendScaleAnim = useRef(new Animated.Value(1)).current;
    const backScaleAnim = useRef(new Animated.Value(1)).current;

    useEffect(() => {
        let timer;
        if (cooldown > 0) {
            timer = setTimeout(() => setCooldown(cooldown - 1), 1000);
        }
        return () => clearTimeout(timer);
    }, [cooldown]);

    const handleResetPressIn = () => {
        Animated.spring(resetScaleAnim, {
            toValue: 0.95,
            useNativeDriver: true,
        }).start();
    };

    const handleResetPressOut = () => {
        Animated.spring(resetScaleAnim, {
            toValue: 1,
            friction: 4,
            tension: 40,
            useNativeDriver: true,
        }).start();
    };

    const handleResendPressIn = () => {
        Animated.spring(resendScaleAnim, {
            toValue: 0.95,
            useNativeDriver: true,
        }).start();
    };

    const handleResendPressOut = () => {
        Animated.spring(resendScaleAnim, {
            toValue: 1,
            friction: 4,
            tension: 40,
            useNativeDriver: true,
        }).start();
    };

    const handleBackPressIn = () => {
        Animated.spring(backScaleAnim, {
            toValue: 0.85,
            useNativeDriver: true,
        }).start();
    };

    const handleBackPressOut = () => {
        Animated.spring(backScaleAnim, {
            toValue: 1,
            friction: 4,
            tension: 40,
            useNativeDriver: true,
        }).start();
    };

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
            Alert.alert('Code Sent', 'A new reset code has been sent to your email.');
        } catch (err) {
            console.error('Resend Code Error:', err);
            setError(err?.errors?.[0]?.message || err?.message || 'Failed to resend code.');
        } finally {
            setIsResending(false);
        }
    };

    const handleResetPassword = async () => {
        if (!token.trim() || !newPassword.trim()) {
            setError('Please enter both the reset token and your new password');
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
                Alert.alert(
                    'Success',
                    'Your password has been reset successfully. You are now logged in.',
                    [
                        { 
                            text: 'OK', 
                            onPress: () => navigation.replace('Home') 
                        }
                    ]
                );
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
        <SafeAreaView style={styles.container}>
            <View style={styles.headerRow}>
                <TouchableOpacity 
                    onPress={() => navigation.goBack()}
                    onPressIn={handleBackPressIn}
                    onPressOut={handleBackPressOut}
                    activeOpacity={0.8}
                >
                    <Animated.View style={{ transform: [{ scale: backScaleAnim }] }}>
                        <Ionicons name="arrow-back" size={24} color={COLORS.textPrimary} style={styles.backButton} />
                    </Animated.View>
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
                    <AnimatedInput
                        label="Reset Token"
                        icon="ticket-outline"
                        placeholder="Enter reset token"
                        value={token}
                        onChangeText={(text) => {
                            setToken(text.toUpperCase());
                            if (error) setError('');
                        }}
                        autoCapitalize="characters"
                    />

                    {/* New Password Input */}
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

                    <TouchableOpacity
                        onPress={handleResetPassword}
                        onPressIn={handleResetPressIn}
                        onPressOut={handleResetPressOut}
                        disabled={isLoading}
                        activeOpacity={0.9}
                    >
                        <Animated.View style={{ transform: [{ scale: resetScaleAnim }] }}>
                            <LinearGradient
                                colors={[COLORS.primary, COLORS.accent]}
                                start={{ x: 0, y: 0 }}
                                end={{ x: 1, y: 0 }}
                                style={[styles.primaryButton, isLoading && styles.primaryButtonDisabled]}
                            >
                                {isLoading ? (
                                    <ActivityIndicator color={COLORS.textInverse} />
                                ) : (
                                    <Text style={styles.primaryButtonText}>Reset Password</Text>
                                )}
                            </LinearGradient>
                        </Animated.View>
                    </TouchableOpacity>

                    {/* Resend Code Button */}
                    <TouchableOpacity
                        onPress={handleResendCode}
                        onPressIn={handleResendPressIn}
                        onPressOut={handleResendPressOut}
                        disabled={cooldown > 0 || isResending}
                        activeOpacity={0.8}
                    >
                        <Animated.View style={{ transform: [{ scale: resendScaleAnim }] }}>
                            <View style={styles.resendButton}>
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
                            </View>
                        </Animated.View>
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
