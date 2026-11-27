import React, { useState } from 'react';
import {
    Text,
    StyleSheet,
    ActivityIndicator,
    View,
} from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import * as AuthSession from 'expo-auth-session';
import { useOAuth } from '@clerk/clerk-expo';
import { useWarmUpBrowser } from '../hooks/useWarmUpBrowser';
import { TYPOGRAPHY, SPACING, BORDER_RADIUS } from '../utils/constants';
import { useTheme } from '../utils/theme';
import { AppIcon, PressableScale, useToast } from './ui';

WebBrowser.maybeCompleteAuthSession();

const SocialOAuthButton = ({
    onSuccess,
    onError,
    label = 'Continue with Google',
}) => {
    useWarmUpBrowser();
    const { colors } = useTheme();
    const showToast = useToast();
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
                showToast?.('Signed in with Google', 'success');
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
            if (typeof __DEV__ !== "undefined" && __DEV__) console.warn('Google OAuth failed:', err?.errors?.[0]?.message || err?.message);
            const errorMessage = err?.errors?.[0]?.message || err?.message || 'Google Sign-In failed';
            if (onError) {
                onError(errorMessage);
            }
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <PressableScale
            style={[
                styles.button,
                {
                    backgroundColor: colors.surface,
                    borderColor: colors.borderStrong,
                },
            ]}
            onPress={handlePress}
            disabled={isLoading}
            accessibilityLabel={label}
        >
            {isLoading ? (
                <ActivityIndicator color={colors.textPrimary} size="small" />
            ) : (
                <View style={styles.content}>
                    <AppIcon
                        name="google"
                        family="mci"
                        size={18}
                        color={colors.textPrimary}
                        style={styles.icon}
                    />
                    <Text style={[styles.label, { color: colors.textPrimary }]}>{label}</Text>
                </View>
            )}
        </PressableScale>
    );
};

const styles = StyleSheet.create({
    button: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderRadius: BORDER_RADIUS.md,
        height: 50,
        paddingHorizontal: SPACING.lg,
        width: '100%',
    },
    content: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
    },
    icon: {
        marginRight: SPACING.sm + 2,
    },
    label: {
        fontFamily: TYPOGRAPHY.fontFamily.semibold,
        fontSize: TYPOGRAPHY.sizes.md,
    },
});

export default SocialOAuthButton;
