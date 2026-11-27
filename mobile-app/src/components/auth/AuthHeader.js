// src/components/auth/AuthHeader.js
import React from 'react';
import { View, Text, Image, StyleSheet } from 'react-native';
import { TYPOGRAPHY, SPACING, BORDER_RADIUS } from '../../utils/constants';
import { useTheme } from '../../utils/theme';
import BrandMark from '../ui/BrandMark';

/**
 * Reusable branding header for authentication and onboarding screens.
 * Uses geometric BrandMark by default (no baked-in wordmark bitmap),
 * while preserving logoSource, size, variant, badge, and testID contracts.
 */
const AuthHeader = ({
    title = 'PokéPrice',
    subtitle,
    badge,
    logoSource,
    showLogo = true,
    size = 'display',
    variant = 'tile',
    hasShadow,
    style,
    titleStyle,
    subtitleStyle,
    logoTileStyle,
    logoStyle,
    badgeStyle,
    badgeTextStyle,
    testID = 'auth-header',
}) => {
    const { colors } = useTheme();
    const isCircular = variant === 'circle' || variant === 'circular';
    const isRegisterSize = size === 'xxl';
    const isCompact = size === 'xl' || isCircular;
    const markSize = isCompact ? 38 : isRegisterSize ? 42 : 46;

    return (
        <View style={[styles.headerContainer, style]} testID={testID}>
            {showLogo ? (
                <View
                    style={[
                        styles.logoTile,
                        {
                            backgroundColor: colors.surface,
                            borderColor: colors.border,
                        },
                        isRegisterSize && styles.logoTileXxl,
                        isCircular && styles.logoTileCircular,
                        hasShadow === false && styles.noBorder,
                        logoTileStyle,
                    ]}
                    testID={`${testID}-logo-tile`}
                >
                    {logoSource ? (
                        <Image
                            source={logoSource}
                            style={[
                                styles.logo,
                                isRegisterSize && styles.logoXxl,
                                isCircular && styles.logoCircular,
                                logoStyle,
                            ]}
                            resizeMode="contain"
                            testID={`${testID}-logo`}
                        />
                    ) : (
                        <BrandMark
                            size={markSize}
                            style={logoStyle}
                            testID={`${testID}-logo`}
                        />
                    )}
                </View>
            ) : null}

            {badge ? (
                typeof badge === 'string' ? (
                    <View
                        style={[
                            styles.badge,
                            {
                                backgroundColor: colors.primarySubtle,
                                borderColor: colors.primary,
                            },
                            badgeStyle,
                        ]}
                        testID={`${testID}-badge`}
                    >
                        <Text
                            style={[
                                styles.badgeText,
                                { color: colors.primaryText },
                                badgeTextStyle,
                            ]}
                        >
                            {badge}
                        </Text>
                    </View>
                ) : (
                    badge
                )
            ) : null}

            {title ? (
                <Text
                    style={[
                        styles.appTitle,
                        { color: colors.textPrimary },
                        isRegisterSize && styles.appTitleXxl,
                        isCompact && styles.appTitleXl,
                        titleStyle,
                    ]}
                    accessibilityRole="header"
                    testID={`${testID}-title`}
                >
                    {title}
                </Text>
            ) : null}

            {subtitle ? (
                <Text
                    style={[
                        styles.appSubtitle,
                        { color: colors.textSecondary },
                        (isRegisterSize || isCircular) && styles.appSubtitleCentered,
                        isCircular && styles.appSubtitleCircular,
                        subtitleStyle,
                    ]}
                    testID={`${testID}-subtitle`}
                >
                    {subtitle}
                </Text>
            ) : null}
        </View>
    );
};

const styles = StyleSheet.create({
    headerContainer: {
        alignItems: 'center',
        marginBottom: SPACING.xl,
    },
    logoTile: {
        width: 72,
        height: 72,
        borderRadius: BORDER_RADIUS.lg,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: SPACING.md,
    },
    noBorder: {
        borderWidth: 1,
    },
    logoTileXxl: {
        width: 68,
        height: 68,
        borderRadius: BORDER_RADIUS.lg,
    },
    logoTileCircular: {
        width: 64,
        height: 64,
        borderRadius: BORDER_RADIUS.round,
    },
    logo: {
        width: 48,
        height: 48,
        borderRadius: BORDER_RADIUS.md,
    },
    logoXxl: {
        width: 44,
        height: 44,
        borderRadius: BORDER_RADIUS.md,
    },
    logoCircular: {
        width: 40,
        height: 40,
        borderRadius: BORDER_RADIUS.sm,
    },
    badge: {
        borderWidth: 1,
        paddingHorizontal: SPACING.sm,
        paddingVertical: 3,
        borderRadius: BORDER_RADIUS.xs,
        marginBottom: SPACING.xs + 2,
        alignSelf: 'center',
    },
    badgeText: {
        fontFamily: TYPOGRAPHY.fontFamily.monoSemiBold,
        fontSize: TYPOGRAPHY.sizes.micro,
        letterSpacing: 0.9,
        textTransform: 'uppercase',
    },
    appTitle: {
        fontFamily: TYPOGRAPHY.fontFamily.extrabold,
        fontSize: 28,
        letterSpacing: -0.7,
    },
    appTitleXxl: {
        fontSize: TYPOGRAPHY.sizes.xxl,
        letterSpacing: -0.6,
    },
    appTitleXl: {
        fontSize: TYPOGRAPHY.sizes.xl,
        letterSpacing: -0.4,
        marginBottom: SPACING.xs,
    },
    appSubtitle: {
        fontFamily: TYPOGRAPHY.fontFamily.medium,
        fontSize: TYPOGRAPHY.sizes.md,
        marginTop: SPACING.xs,
        lineHeight: 22,
    },
    appSubtitleCentered: {
        textAlign: 'center',
    },
    appSubtitleCircular: {
        paddingHorizontal: SPACING.lg,
        lineHeight: 22,
    },
});

export default AuthHeader;
