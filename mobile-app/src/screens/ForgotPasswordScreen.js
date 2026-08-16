// Forgot Password Screen - Requests a reset code via email
import React, { useState } from 'react';
import { View, Text, StyleSheet, Image, Alert } from 'react-native';
import { useSignIn } from '@clerk/clerk-expo';
import { AnimatedInput } from '../components';
import { Screen, ScreenHeader, AppButton, ErrorBanner } from '../components/ui';
import { COLORS, TYPOGRAPHY, SPACING, BORDER_RADIUS, SHADOWS } from '../utils/constants';

const ForgotPasswordScreen = ({ navigation }) => {
    const { isLoaded, signIn } = useSignIn();
    const [email, setEmail] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState('');

    const handleForgotPassword = async () => {
        if (!email.trim()) {
            setError('Please enter your email address');
            return;
        }
        if (!isLoaded) return;

        setIsLoading(true);
        setError('');

        try {
            await signIn.create({
                strategy: 'reset_password_email_code',
                identifier: email.trim(),
            });

            Alert.alert(
                'Reset Code Sent',
                'A password reset code has been sent to your email.',
                [
                    {
                        text: 'OK',
                        onPress: () => navigation.navigate('ResetPassword', { email: email.trim() }),
                    },
                ]
            );
        } catch (err) {
            console.error('Forgot Password Error:', err);
            setError(err?.errors?.[0]?.message || err?.message || 'Failed to request password reset');
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <Screen scroll keyboardAvoid>
            <ScreenHeader title="Forgot Password" onBack={() => navigation.goBack()} />

            <View style={styles.content}>
                <View style={styles.headerContainer}>
                    <View style={styles.iconContainer}>
                        <Image
                            source={require('../../assets/icon.png')}
                            style={styles.icon}
                            resizeMode="contain"
                        />
                    </View>
                    <Text style={styles.title}>Forgot your password?</Text>
                    <Text style={styles.subtitle}>
                        Enter your email address and we'll send you a code to reset your password.
                    </Text>
                </View>

                <ErrorBanner message={error} onDismiss={() => setError('')} />

                <AnimatedInput
                    label="Email"
                    icon="mail-outline"
                    placeholder="Enter your email"
                    value={email}
                    onChangeText={(text) => {
                        setEmail(text);
                        if (error) setError('');
                    }}
                    keyboardType="email-address"
                />

                <AppButton
                    title="Send Reset Code"
                    onPress={handleForgotPassword}
                    loading={isLoading}
                    style={styles.submitButton}
                />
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
    submitButton: {
        marginTop: SPACING.md,
    },
});

export default ForgotPasswordScreen;
