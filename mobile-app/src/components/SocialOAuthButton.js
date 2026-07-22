import React, { useState } from 'react';
import {
    TouchableOpacity,
    Text,
    StyleSheet,
    ActivityIndicator,
    View,
    Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as WebBrowser from 'expo-web-browser';
import * as AuthSession from 'expo-auth-session';
import { useOAuth } from '@clerk/clerk-expo';
import { useWarmUpBrowser } from '../hooks/useWarmUpBrowser';
import { COLORS, TYPOGRAPHY, SPACING, BORDER_RADIUS, SHADOWS } from '../utils/constants';

WebBrowser.maybeCompleteAuthSession();

const SocialOAuthButton = ({
    onSuccess,
    onError,
    label = 'Continue with Google',
}) => {
    useWarmUpBrowser();
    const [isLoading, setIsLoading] = useState(false);

    const { startOAuthFlow } = useOAuth({ strategy: 'oauth_google' });

    const handlePress = async () => {
        setIsLoading(true);
        try {
            const redirectUrl = AuthSession.makeRedirectUri({
                scheme: 'pokeprice',
                path: 'oauth-native-callback',
            });

            const { createdSessionId, setActive, signUp, signIn } = await startOAuthFlow({
                redirectUrl,
            });

            if (createdSessionId && setActive) {
                await setActive({ session: createdSessionId });
                Alert.alert('Welcome to PokéPrice! 🎉', 'You have successfully signed in with Google.');
                if (onSuccess) {
                    onSuccess(createdSessionId);
                }
            } else if (signUp?.status === 'missing_requirements') {
                if (onError) {
                    onError('Google account registered. Additional info required to complete setup.');
                }
            } else if (signIn?.status === 'needs_first_factor' || signIn?.status === 'needs_second_factor') {
                if (onError) {
                    onError('Additional verification required for Google Sign-In.');
                }
            } else {
                if (onError) {
                    onError('Google Sign-In incomplete or cancelled');
                }
            }
        } catch (err) {
            console.error('Google OAuth Error:', err);
            const errorMessage = err?.errors?.[0]?.message || err?.message || 'Google Sign-In failed';
            if (onError) {
                onError(errorMessage);
            }
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <TouchableOpacity
            style={[styles.button, isLoading && styles.buttonDisabled]}
            onPress={handlePress}
            disabled={isLoading}
            activeOpacity={0.85}
        >
            {isLoading ? (
                <ActivityIndicator color={COLORS.textPrimary} size="small" />
            ) : (
                <View style={styles.content}>
                    <Ionicons name="logo-google" size={20} color="#EA4335" style={styles.icon} />
                    <Text style={styles.label}>{label}</Text>
                </View>
            )}
        </TouchableOpacity>
    );
};

const styles = StyleSheet.create({
    button: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: COLORS.surface,
        borderWidth: 1,
        borderColor: COLORS.border,
        borderRadius: BORDER_RADIUS.round,
        paddingVertical: SPACING.md,
        paddingHorizontal: SPACING.lg,
        width: '100%',
        ...SHADOWS.sm,
    },
    buttonDisabled: {
        opacity: 0.7,
    },
    content: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
    },
    icon: {
        marginRight: SPACING.sm,
    },
    label: {
        fontSize: TYPOGRAPHY.sizes.md,
        fontWeight: '600',
        color: COLORS.textPrimary,
    },
});

export default SocialOAuthButton;
