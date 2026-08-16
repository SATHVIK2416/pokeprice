// Register Screen - New account creation with email code verification
import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image } from 'react-native';
import { useDispatch } from 'react-redux';
import { clearGuestMode } from '../store/authSlice';
import { AnimatedInput, SocialOAuthButton } from '../components';
import { Screen, ScreenHeader, AppButton, ErrorBanner, OtpInput } from '../components/ui';
import { COLORS, TYPOGRAPHY, SPACING } from '../utils/constants';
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

    const handleVerifyCode = async (finalCode) => {
        if (!isLoaded) return;
        const verifyCode = finalCode || code;
        if (!verifyCode) {
            setError('Please enter the verification code');
            return;
        }

        setIsLoading(true);
        setError('');

        try {
            const completeSignUp = await signUp.attemptEmailAddressVerification({
                code: verifyCode,
            });

            if (completeSignUp.status === 'complete') {
                dispatch(clearGuestMode());
                await setActive({ session: completeSignUp.createdSessionId });
                navigation.replace('Main');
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
        <Screen scroll keyboardAvoid>
            <ScreenHeader title={pendingVerification ? 'Verify Email' : 'Create Account'} onBack={() => navigation.goBack()} />

            <View style={styles.content}>
                {/* Header */}
                <View style={styles.headerContainer}>
                    <View style={styles.logoTile}>
                        <Image
                            source={require('../../assets/icon.png')}
                            style={styles.logo}
                            resizeMode="contain"
                        />
                    </View>
                    <Text style={styles.appTitle}>
                        {pendingVerification ? 'Check your inbox' : 'Create Account'}
                    </Text>
                    <Text style={styles.appSubtitle}>
                        {pendingVerification
                            ? `Enter the 6-digit code sent to ${email.trim()}`
                            : 'Join PokéPrice to track your collection'}
                    </Text>
                </View>

                <ErrorBanner message={error} onDismiss={() => setError('')} />

                {/* Form */}
                <View style={styles.formContainer}>
                    {!pendingVerification && (
                        <>
                            <AnimatedInput
                                label="Email"
                                icon="mail-outline"
                                placeholder="Enter your email"
                                value={email}
                                onChangeText={setEmail}
                                keyboardType="email-address"
                            />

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
                        <OtpInput
                            value={code}
                            onChangeText={setCode}
                            error={!!error}
                            onComplete={(fullCode) => handleVerifyCode(fullCode)}
                        />
                    )}

                    <AppButton
                        title={pendingVerification ? 'Verify Email' : 'Create Account'}
                        onPress={() =>
                            pendingVerification ? handleVerifyCode() : handleRegister()
                        }
                        loading={isLoading}
                        style={styles.submitButton}
                    />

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
                                    navigation.replace('Main');
                                }}
                                onError={(errMessage) => setError(errMessage)}
                            />

                            {/* Login Link */}
                            <View style={styles.loginContainer}>
                                <Text style={styles.loginText}>Already have an account? </Text>
                                <TouchableOpacity
                                    onPress={() => navigation.navigate('Login')}
                                    accessibilityRole="link"
                                    accessibilityLabel="Go to login"
                                >
                                    <Text style={styles.loginLink}>Login</Text>
                                </TouchableOpacity>
                            </View>
                        </>
                    )}
                </View>
            </View>
        </Screen>
    );
};

const styles = StyleSheet.create({
    content: {
        paddingHorizontal: SPACING.lg,
        paddingBottom: SPACING.xxl,
    },
    headerContainer: {
        alignItems: 'center',
        marginTop: SPACING.md,
        marginBottom: SPACING.xl,
    },
    logoTile: {
        width: 88,
        height: 88,
        borderRadius: 24,
        backgroundColor: COLORS.surfaceAlt,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: SPACING.md,
    },
    logo: {
        width: 64,
        height: 64,
        borderRadius: 16,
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
    formContainer: {
        width: '100%',
    },
    submitButton: {
        marginTop: SPACING.md,
        marginBottom: SPACING.md,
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
