// Register Screen - New account creation with email code verification
import React, { useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useDispatch } from 'react-redux';
import { clearGuestMode } from '../store/authSlice';
import {
    AnimatedInput,
    SocialOAuthButton,
    AuthHeader,
    AuthDivider,
    AuthFooterLink,
} from '../components';
import { Screen, ScreenHeader, AppButton, ErrorBanner, OtpInput, PressableScale } from '../components/ui';
import { TYPOGRAPHY, SPACING } from '../utils/constants';
import { useTheme } from '../utils/theme';
import { useSignUp } from '@clerk/clerk-expo';

const RegisterScreen = ({ navigation }) => {
    const dispatch = useDispatch();
    const { colors } = useTheme();
    const { isLoaded, signUp, setActive } = useSignUp();

    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [pendingVerification, setPendingVerification] = useState(false);
    const [code, setCode] = useState('');

    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState('');

    const handleRegister = async () => {
        if (!email.trim() || !password) {
            setError('Enter an email address and password to create your account.');
            return;
        }
        if (!isLoaded) return;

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
            if (typeof __DEV__ !== 'undefined' && __DEV__) {
                console.warn('Registration failed:', err?.errors?.[0]?.message);
            }
            setError(err.errors?.[0]?.message || 'Could not create account. Please try again.');
        } finally {
            setIsLoading(false);
        }
    };

    const handleVerifyCode = async (finalCode) => {
        if (!isLoaded) return;
        const verifyCode = finalCode || code;
        if (!verifyCode || verifyCode.length < 6) {
            setError('Enter the 6-digit verification code sent to your email.');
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
                navigation.reset({ index: 0, routes: [{ name: 'Main' }] });
            } else {
                setError('Verification incomplete. Check your code and try again.');
            }
        } catch (err) {
            if (typeof __DEV__ !== 'undefined' && __DEV__) {
                console.warn('Verification failed:', err?.errors?.[0]?.message);
            }
            setError(err.errors?.[0]?.message || 'Invalid verification code.');
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <Screen scroll keyboardAvoid>
            <ScreenHeader title="" onBack={() => navigation.goBack()} style={styles.headerBar} />

            <View style={styles.content}>
                <AuthHeader
                    badge={pendingVerification ? 'STEP 2 · VERIFY' : 'NEW COLLECTOR'}
                    title={pendingVerification ? 'Check Your Inbox' : 'Create Account'}
                    subtitle={
                        pendingVerification
                            ? `Enter the 6-digit code sent to ${email.trim()}`
                            : 'Save card scans and market comps across your devices'
                    }
                    size="xxl"
                    style={styles.headerContainer}
                />

                <ErrorBanner message={error} onDismiss={() => setError('')} />

                <View style={styles.formContainer}>
                    {!pendingVerification ? (
                        <>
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

                            <AnimatedInput
                                label="Password"
                                icon="lock"
                                placeholder="Create a password"
                                value={password}
                                onChangeText={(text) => {
                                    setPassword(text);
                                    if (error) setError('');
                                }}
                                isPassword={true}
                            />

                            <Text style={[styles.helperText, { color: colors.textTertiary }]}>
                                Use at least 8 characters with letters and a number.
                            </Text>
                        </>
                    ) : (
                        <>
                            <Text style={[styles.otpLabel, { color: colors.textPrimary }]}>
                                Verification Code
                            </Text>
                            <OtpInput
                                value={code}
                                onChangeText={(val) => {
                                    setCode(val);
                                    if (error) setError('');
                                }}
                                error={!!error}
                                onComplete={(fullCode) => handleVerifyCode(fullCode)}
                            />
                        </>
                    )}

                    <AppButton
                        title={pendingVerification ? 'Verify Email' : 'Create Account'}
                        onPress={() =>
                            pendingVerification ? handleVerifyCode() : handleRegister()
                        }
                        loading={isLoading}
                        style={styles.submitButton}
                    />

                    {pendingVerification ? (
                        <PressableScale
                            onPress={() => {
                                setPendingVerification(false);
                                setCode('');
                                setError('');
                            }}
                            style={styles.changeEmailButton}
                            accessibilityRole="button"
                            accessibilityLabel="Use a different email address"
                            hitSlop={{ top: 8, bottom: 8, left: 12, right: 12 }}
                        >
                            <Text style={[styles.changeEmailText, { color: colors.primaryText }]}>
                                Use a different email
                            </Text>
                        </PressableScale>
                    ) : (
                        <>
                            <AuthDivider />

                            <SocialOAuthButton
                                label="Sign up with Google"
                                onSuccess={() => {
                                    dispatch(clearGuestMode());
                                    navigation.reset({ index: 0, routes: [{ name: 'Main' }] });
                                }}
                                onError={(errMessage) => setError(errMessage)}
                            />

                            <AuthFooterLink
                                text="Already have an account?"
                                linkText="Sign In"
                                onPress={() => navigation.navigate('Login')}
                                accessibilityLabel="Go to login"
                                style={styles.loginContainer}
                            />
                        </>
                    )}
                </View>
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
        paddingBottom: SPACING.xxl,
    },
    headerContainer: {
        marginTop: SPACING.sm,
    },
    formContainer: {
        width: '100%',
    },
    helperText: {
        ...TYPOGRAPHY.presets.caption,
        marginTop: -SPACING.xs,
        marginBottom: SPACING.md,
        paddingHorizontal: 2,
    },
    otpLabel: {
        fontFamily: TYPOGRAPHY.fontFamily.semibold,
        fontSize: TYPOGRAPHY.sizes.sm,
        marginBottom: SPACING.xs + 2,
    },
    submitButton: {
        marginTop: SPACING.sm,
        marginBottom: SPACING.xs,
    },
    changeEmailButton: {
        marginTop: SPACING.lg,
        alignSelf: 'center',
        paddingVertical: SPACING.xs,
    },
    changeEmailText: {
        ...TYPOGRAPHY.presets.caption,
        fontFamily: TYPOGRAPHY.fontFamily.semibold,
    },
    loginContainer: {
        marginTop: SPACING.xl,
    },
});

export default RegisterScreen;
