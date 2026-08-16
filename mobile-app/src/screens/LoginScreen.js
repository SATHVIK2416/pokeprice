// Login Screen - Authentication UI matching the app's design language
import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image } from 'react-native';
import { useDispatch } from 'react-redux';
import { setGuestMode, clearGuestMode } from '../store/authSlice';
import { AnimatedInput, SocialOAuthButton } from '../components';
import { Screen, AppButton, ErrorBanner } from '../components/ui';
import { COLORS, TYPOGRAPHY, SPACING, BORDER_RADIUS, SHADOWS } from '../utils/constants';
import { useSignIn } from '@clerk/clerk-expo';

const LoginScreen = ({ navigation }) => {
    const dispatch = useDispatch();
    const { signIn, setActive, isLoaded } = useSignIn();

    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState('');

    const handleLogin = async () => {
        if (!isLoaded) return;
        if (!email.trim() || !password.trim()) {
            setError('Please enter both email and password');
            return;
        }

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
                navigation.replace('Main');
            } else {
                setError('Additional steps required for login');
            }
        } catch (err) {
            console.error(JSON.stringify(err, null, 2));
            setError(err.errors?.[0]?.message || 'Login failed');
        } finally {
            setIsLoading(false);
        }
    };

    const handleSkip = () => {
        dispatch(setGuestMode());
        navigation.replace('Main');
    };

    return (
        <Screen scroll keyboardAvoid>
            <View style={styles.content}>
                {/* Header Section */}
                <View style={styles.headerContainer}>
                    <View style={styles.logoTile}>
                        <Image
                            source={require('../../assets/icon.png')}
                            style={styles.logo}
                            resizeMode="contain"
                        />
                    </View>
                    <Text style={styles.appTitle}>PokéPrice</Text>
                    <Text style={styles.appSubtitle}>Welcome back! Please login below.</Text>
                </View>

                {/* Form Section */}
                <View style={styles.formContainer}>
                    <ErrorBanner message={error} onDismiss={() => setError('')} />

                    <AnimatedInput
                        label="Email"
                        icon="mail-outline"
                        placeholder="Enter your email"
                        value={email}
                        onChangeText={setEmail}
                        keyboardType="email-address"
                        autoCapitalize="none"
                    />

                    <AnimatedInput
                        label="Password"
                        icon="lock-closed-outline"
                        placeholder="Enter your password"
                        value={password}
                        onChangeText={setPassword}
                        isPassword={true}
                    />

                    <TouchableOpacity
                        style={styles.forgotPassword}
                        onPress={() => navigation.navigate('ForgotPassword')}
                        activeOpacity={0.8}
                        accessibilityRole="link"
                        accessibilityLabel="Forgot password"
                    >
                        <Text style={styles.forgotPasswordText}>Forgot Password?</Text>
                    </TouchableOpacity>

                    <AppButton
                        title="Login"
                        onPress={handleLogin}
                        loading={isLoading}
                        style={styles.loginButton}
                    />

                    {/* Divider */}
                    <View style={styles.dividerContainer}>
                        <View style={styles.dividerLine} />
                        <Text style={styles.dividerText}>OR</Text>
                        <View style={styles.dividerLine} />
                    </View>

                    {/* Google OAuth Button */}
                    <SocialOAuthButton
                        label="Sign in with Google"
                        onSuccess={() => {
                            dispatch(clearGuestMode());
                            navigation.replace('Main');
                        }}
                        onError={(errMessage) => setError(errMessage)}
                    />

                    <TouchableOpacity
                        style={styles.secondaryButton}
                        onPress={handleSkip}
                        accessibilityRole="button"
                        accessibilityLabel="Continue as guest"
                    >
                        <Text style={styles.secondaryButtonText}>Continue as Guest</Text>
                    </TouchableOpacity>

                    {/* Sign Up Link */}
                    <View style={styles.signupContainer}>
                        <Text style={styles.signupText}>Don't have an account? </Text>
                        <TouchableOpacity
                            onPress={() => navigation.navigate('Register')}
                            accessibilityRole="link"
                            accessibilityLabel="Go to sign up"
                        >
                            <Text style={styles.signupLink}>Sign Up</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </View>
        </Screen>
    );
};

const styles = StyleSheet.create({
    content: {
        flex: 1,
        paddingHorizontal: SPACING.lg,
        justifyContent: 'center',
    },
    headerContainer: {
        alignItems: 'center',
        marginBottom: SPACING.xl,
    },
    logoTile: {
        width: 88,
        height: 88,
        borderRadius: BORDER_RADIUS.lg,
        backgroundColor: COLORS.surfaceAlt,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: SPACING.md,
        ...SHADOWS.sm,
    },
    logo: {
        width: 64,
        height: 64,
        borderRadius: BORDER_RADIUS.md,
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
    forgotPassword: {
        alignSelf: 'flex-end',
        marginBottom: SPACING.xl,
    },
    forgotPasswordText: {
        fontSize: TYPOGRAPHY.sizes.sm,
        fontWeight: '600',
        color: COLORS.primary,
    },
    loginButton: {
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
    secondaryButton: {
        paddingVertical: SPACING.sm,
        alignItems: 'center',
        marginTop: SPACING.xs,
        marginBottom: SPACING.lg,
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
