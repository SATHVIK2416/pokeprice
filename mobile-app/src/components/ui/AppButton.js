import React from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import {
    COLORS,
    TYPOGRAPHY,
    SPACING,
    BORDER_RADIUS,
    SHADOWS,
} from '../../utils/constants';
import PressableScale from './PressableScale';

// Unified button: primary (gradient pill), secondary (bordered), danger, text
const AppButton = ({
    title,
    onPress,
    icon,
    variant = 'primary',
    size = 'lg',
    loading = false,
    disabled = false,
    style,
    textStyle,
}) => {
    const isPrimary = variant === 'primary';
    const isDanger = variant === 'danger';
    const isText = variant === 'text';
    const height = size === 'lg' ? 54 : 44;
    const iconColor = isPrimary ? COLORS.textInverse : isDanger ? COLORS.error : isText ? COLORS.primary : COLORS.textPrimary;

    const content = (
        <View style={styles.content}>
            {loading ? (
                <ActivityIndicator
                    size="small"
                    color={isPrimary ? COLORS.textInverse : isDanger ? COLORS.error : COLORS.primary}
                />
            ) : (
                <>
                    {icon && (
                        <Ionicons
                            name={icon}
                            size={size === 'lg' ? 20 : 18}
                            color={iconColor}
                            style={styles.icon}
                        />
                    )}
                    <Text
                        style={[
                            styles.text,
                            { fontSize: size === 'lg' ? TYPOGRAPHY.sizes.md : TYPOGRAPHY.sizes.sm },
                            isPrimary && styles.textPrimaryVariant,
                            isDanger && styles.textDanger,
                            isText && styles.textTextVariant,
                            textStyle,
                        ]}
                        numberOfLines={1}
                    >
                        {title}
                    </Text>
                </>
            )}
        </View>
    );

    if (isPrimary) {
        return (
            <PressableScale
                onPress={onPress}
                disabled={disabled || loading}
                accessibilityLabel={title}
                style={[styles.base, { height }, styles.primaryShadow, style]}
            >
                <LinearGradient
                    colors={[COLORS.gradientStart, COLORS.gradientEnd]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={[styles.gradient, { height }]}
                >
                    {content}
                </LinearGradient>
            </PressableScale>
        );
    }

    return (
        <PressableScale
            onPress={onPress}
            disabled={disabled || loading}
            accessibilityLabel={title}
            style={[
                styles.base,
                { height },
                isDanger ? styles.danger : isText ? styles.textVariant : styles.secondary,
                style,
            ]}
        >
            {content}
        </PressableScale>
    );
};

const styles = StyleSheet.create({
    base: {
        borderRadius: BORDER_RADIUS.round,
        overflow: 'hidden',
        alignSelf: 'stretch',
    },
    primaryShadow: {
        ...SHADOWS.md,
    },
    gradient: {
        borderRadius: BORDER_RADIUS.round,
        justifyContent: 'center',
        alignItems: 'center',
    },
    secondary: {
        backgroundColor: COLORS.surface,
        borderWidth: 1,
        borderColor: COLORS.border,
        justifyContent: 'center',
        alignItems: 'center',
    },
    danger: {
        backgroundColor: COLORS.errorLight,
        justifyContent: 'center',
        alignItems: 'center',
    },
    textVariant: {
        justifyContent: 'center',
        alignItems: 'center',
    },
    content: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: SPACING.lg,
    },
    icon: {
        marginRight: SPACING.sm,
    },
    text: {
        fontWeight: '700',
        color: COLORS.textPrimary,
    },
    textPrimaryVariant: {
        color: COLORS.textInverse,
    },
    textDanger: {
        color: COLORS.error,
    },
    textTextVariant: {
        color: COLORS.primary,
        fontWeight: '600',
    },
});

export default AppButton;
