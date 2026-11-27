// Login Screen - Collector authentication with email, Google OAuth, and guest access
import React, { useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useDispatch } from 'react-redux';
import { setGuestMode, clearGuestMode } from '../store/authSlice';
import {
    AnimatedInput,
    SocialOAuthButton,
    AuthHeader,
    AuthDivider,
    AuthFooterLink,
} from '../components';
import { Screen, AppButton, ErrorBanner, PressableScale, AppIcon } from '../components/ui';
import { TYPOGRAPHY, SPACING, BORDER_RADIUS } from '../utils/constants';
import { useTheme } from '../utils/theme';
import { useSignIn } from '@clerk/clerk-expo';

const LoginScreen = ({ navigation }) => {
    const dispatch = useDispatch();
    const { colors } = useTheme();
    const { signIn, setActive, isLoaded } = useSignIn();

    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState('');

    const handleLogin = async () => {
        if (!email.trim() || !password.trim()) {
            setError('Enter both your email and password to sign in.');
            return;
        }
        if (!isLoaded) return;

        setIsLoading(true);
        setError('');

        try {
            const completeSignIn = await signIn.create({
                identifier: email.trim(),
                password,
            });

            if (completeSignIn.status === 'complete') {
                dispatch(clearGuestMode());
                await setActive({ session: completeSignIn.createdSessionId });
                navigation.reset({ index: 0, routes: [{ name: 'Main' }] });
            } else {
                setError('Additional verification is required to complete sign-in.');
            }
        } catch (err) {
            if (typeof __DEV__ !== 'undefined' && __DEV__) {
                console.warn('Login failed:', err?.errors?.[0]?.message || err?.message);
            }
            setError(err.errors?.[0]?.message || 'Unable to sign in. Check your credentials.');
        } finally {
            setIsLoading(false);
        }
    };

    const handleSkip = () => {
        dispatch(setGuestMode());
        navigation.reset({ index: 0, routes: [{ name: 'Main' }] });
    };

    return (
        <Screen scroll keyboardAvoid>
            <View style={styles.content}>
                <AuthHeader
                    subtitle="Sign in to sync scans and valuation history"
                    subtitleStyle={styles.headerSubtitle}
                />

                <View style={styles.formContainer}>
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

                    <AnimatedInput
                        label="Password"
                        icon="lock"
                        placeholder="Enter your password"
                        value={password}
                        onChangeText={(text) => {
                            setPassword(text);
                            if (error) setError('');
                        }}
                        isPassword={true}
                    />

                    <PressableScale
                        style={styles.forgotPassword}
                        onPress={() => navigation.navigate('ForgotPassword')}
                        accessibilityRole="link"
                        accessibilityLabel="Forgot password"
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    >
                        <Text style={[styles.forgotPasswordText, { color: colors.primaryText }]}>
                            Forgot Password?
                        </Text>
                    </PressableScale>

                    <AppButton
                        title="Sign In"
                        onPress={handleLogin}
                        loading={isLoading}
                        style={styles.loginButton}
                    />

                    <AuthDivider />

                    <SocialOAuthButton
                        label="Continue with Google"
                        onSuccess={() => {
                            dispatch(clearGuestMode());
                            navigation.reset({ index: 0, routes: [{ name: 'Main' }] });
                        }}
                        onError={(errMessage) => setError(errMessage)}
                    />

                    <PressableScale
                        style={[
                            styles.guestButton,
                            {
                                backgroundColor: colors.surfaceAlt,
                                borderColor: colors.border,
                            },
                        ]}
                        onPress={handleSkip}
                        accessibilityRole="button"
                        accessibilityLabel="Continue as guest"
                    >
                        <View style={styles.guestButtonContent}>
                            <Text style={[styles.guestButtonText, { color: colors.textSecondary }]}>
                                Continue as Guest
                            </Text>
                            <AppIcon
                                name="arrow-right"
                                size={15}
                                color={colors.textSecondary}
                                style={styles.guestButtonIcon}
                            />
                        </View>
                    </PressableScale>

                    <AuthFooterLink
                        text="New to PokéPrice?"
                        linkText="Create Account"
                        onPress={() => navigation.navigate('Register')}
                        accessibilityLabel="Go to sign up"
                        style={styles.footerLink}
                    />
                </View>
            </View>
        </Screen>
    );
};

const styles = StyleSheet.create({
    content: {
        flex: 1,
        width: '100%',
        maxWidth: 460,
        alignSelf: 'center',
        paddingHorizontal: SPACING.lg,
        paddingVertical: SPACING.xl,
        justifyContent: 'center',
    },
    headerSubtitle: {
        textAlign: 'center',
        paddingHorizontal: SPACING.md,
    },
    formContainer: {
        width: '100%',
    },
    forgotPassword: {
        alignSelf: 'flex-end',
        marginBottom: SPACING.lg,
    },
    forgotPasswordText: {
        ...TYPOGRAPHY.presets.caption,
        fontFamily: TYPOGRAPHY.fontFamily.semibold,
    },
    loginButton: {
        marginBottom: SPACING.xs,
    },
    guestButton: {
        marginTop: SPACING.md,
        height: 44,
        borderRadius: BORDER_RADIUS.md,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    guestButtonContent: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
    },
    guestButtonText: {
        ...TYPOGRAPHY.presets.bodyStrong,
        fontSize: TYPOGRAPHY.sizes.sm,
    },
    guestButtonIcon: {
        marginLeft: SPACING.xs + 2,
    },
    footerLink: {
        marginTop: SPACING.xl,
    },
});

export default LoginScreen;
