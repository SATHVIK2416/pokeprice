// Forgot Password Screen - Requests a password reset code via email
import React, { useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { useSignIn } from '@clerk/clerk-expo';
import { AnimatedInput, AuthHeader, AuthFooterLink } from '../components';
import { Screen, ScreenHeader, AppButton, ErrorBanner, useToast } from '../components/ui';
import { SPACING } from '../utils/constants';

const ForgotPasswordScreen = ({ navigation }) => {
    const showToast = useToast();
    const { isLoaded, signIn } = useSignIn();
    const [email, setEmail] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState('');

    const handleForgotPassword = async () => {
        const trimmedEmail = email.trim();
        if (!trimmedEmail) {
            setError('Enter the email address linked to your account.');
            return;
        }
        if (!isLoaded) return;

        setIsLoading(true);
        setError('');

        try {
            await signIn.create({
                strategy: 'reset_password_email_code',
                identifier: trimmedEmail,
            });

            showToast?.(`Reset code sent to ${trimmedEmail}`, 'success');
            navigation.navigate('ResetPassword', { email: trimmedEmail });
        } catch (err) {
            if (typeof __DEV__ !== 'undefined' && __DEV__) {
                console.warn('Forgot password failed:', err?.errors?.[0]?.message || err?.message);
            }
            setError(err?.errors?.[0]?.message || err?.message || 'Failed to send reset code.');
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <Screen scroll keyboardAvoid>
            <ScreenHeader title="" onBack={() => navigation.goBack()} style={styles.headerBar} />

            <View style={styles.content}>
                <AuthHeader
                    badge="ACCOUNT RECOVERY"
                    title="Forgot Password"
                    subtitle="Enter your account email and we will send a 6-digit reset code."
                    size="xl"
                    variant="tile"
                    subtitleStyle={styles.headerSubtitle}
                />

                <ErrorBanner message={error} onDismiss={() => setError('')} />

                <AnimatedInput
                    label="Email"
                    icon="mail"
                    placeholder="you@example.com"
                    value={email}
                    onChangeText={(text) => {
                        setEmail(text);
                        if (error) setError('');
                    }}
                    keyboardType="email-address"
                    autoCapitalize="none"
                />

                <AppButton
                    title="Send Reset Code"
                    onPress={handleForgotPassword}
                    loading={isLoading}
                    style={styles.submitButton}
                />

                <AuthFooterLink
                    text="Remembered your password?"
                    linkText="Sign In"
                    onPress={() => navigation.navigate('Login')}
                    accessibilityLabel="Go back to sign in"
                    style={styles.footerLink}
                />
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
    submitButton: {
        marginTop: SPACING.sm,
    },
    footerLink: {
        marginTop: SPACING.xl,
    },
});

export default ForgotPasswordScreen;
