import React, { useState, useRef } from 'react';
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
import { forgotPassword } from '../services/authService';
import { AnimatedInput } from '../components';
import { COLORS, TYPOGRAPHY, SPACING, BORDER_RADIUS, SHADOWS } from '../utils/constants';

const ForgotPasswordScreen = ({ navigation }) => {
    const [email, setEmail] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState('');

    const buttonScaleAnim = useRef(new Animated.Value(1)).current;
    const backScaleAnim = useRef(new Animated.Value(1)).current;

    const handleButtonPressIn = () => {
        Animated.spring(buttonScaleAnim, {
            toValue: 0.95,
            useNativeDriver: true,
        }).start();
    };

    const handleButtonPressOut = () => {
        Animated.spring(buttonScaleAnim, {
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

    const handleForgotPassword = async () => {
        if (!email.trim()) {
            setError('Please enter your email address');
            return;
        }
        
        setIsLoading(true);
        setError('');
        
        const result = await forgotPassword(email.trim());
        
        setIsLoading(false);
        
        if (result.success) {
            if (result.email_registered === false) {
                setError('No account found with this email. Please check for typos or register a new account.');
                return;
            }
            Alert.alert(
                'Reset Token Sent',
                result.message || 'If an account with that email exists, a password reset link has been sent.',
                [
                    { 
                        text: 'OK', 
                        onPress: () => navigation.navigate('ResetPassword', { email: email.trim() }) 
                    }
                ]
            );
        } else {
            setError(result.error || 'Failed to request password reset');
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
                    <Text style={styles.title}>Forgot Password?</Text>
                    <Text style={styles.subtitle}>Enter your email address and we'll send you a token to reset your password.</Text>
                </View>

                <View style={styles.formContainer}>
                    {error ? (
                        <View style={styles.errorBanner}>
                            <Ionicons name="alert-circle" size={18} color={COLORS.error} />
                            <Text style={styles.errorText}>{error}</Text>
                        </View>
                    ) : null}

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

                    <TouchableOpacity
                        onPress={handleForgotPassword}
                        onPressIn={handleButtonPressIn}
                        onPressOut={handleButtonPressOut}
                        disabled={isLoading}
                        activeOpacity={0.9}
                    >
                        <Animated.View style={{ transform: [{ scale: buttonScaleAnim }] }}>
                            <LinearGradient
                                colors={[COLORS.primary, COLORS.accent]}
                                start={{ x: 0, y: 0 }}
                                end={{ x: 1, y: 0 }}
                                style={[styles.primaryButton, isLoading && styles.primaryButtonDisabled]}
                            >
                                {isLoading ? (
                                    <ActivityIndicator color={COLORS.textInverse} />
                                ) : (
                                    <Text style={styles.primaryButtonText}>Send Reset Token</Text>
                                )}
                            </LinearGradient>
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
        marginBottom: SPACING.xl,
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
    primaryButton: {
        backgroundColor: COLORS.primary,
        borderRadius: BORDER_RADIUS.round,
        paddingVertical: SPACING.md,
        alignItems: 'center',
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
});

export default ForgotPasswordScreen;
