import React from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import {
    TYPOGRAPHY,
    SPACING,
    BORDER_RADIUS,
} from '../../utils/constants';
import { useTheme } from '../../utils/theme';
import AppIcon from './AppIcon';
import PressableScale from './PressableScale';

// Unified architectural button: primary (solid crimson), secondary (1px hairline), ghost (or 'text'), danger
const AppButton = ({
    title,
    onPress,
    icon,
    iconFamily,
    variant = 'primary',
    size = 'lg',
    loading = false,
    disabled = false,
    style,
    textStyle,
    accessibilityLabel,
    testID,
}) => {
    const { colors } = useTheme();
    const isPrimary = variant === 'primary';
    const isDanger = variant === 'danger';
    const isGhost = variant === 'ghost' || variant === 'text';

    const height = size === 'lg' ? 50 : size === 'sm' ? 36 : 44;
    const fontSize =
        size === 'lg' ? TYPOGRAPHY.sizes.md : size === 'sm' ? TYPOGRAPHY.sizes.xs : TYPOGRAPHY.sizes.sm;
    const iconSize = size === 'lg' ? 18 : size === 'sm' ? 15 : 16;

    const iconColor = isPrimary
        ? colors.textInverse
        : isDanger
        ? colors.error
        : isGhost
        ? colors.primaryText
        : colors.textPrimary;

    const variantStyle = isPrimary
        ? { backgroundColor: colors.primary }
        : isDanger
        ? {
              backgroundColor: colors.errorSubtle,
              borderWidth: 1,
              borderColor: colors.error,
          }
        : isGhost
        ? { backgroundColor: 'transparent' }
        : {
              backgroundColor: colors.surface,
              borderWidth: 1,
              borderColor: colors.borderStrong,
          };

    const labelColor = isPrimary
        ? colors.textInverse
        : isDanger
        ? colors.error
        : isGhost
        ? colors.primaryText
        : colors.textPrimary;

    return (
        <PressableScale
            onPress={onPress}
            disabled={disabled || loading}
            accessibilityLabel={accessibilityLabel || title}
            testID={testID}
            style={[styles.base, { height }, variantStyle, style]}
        >
            <View style={styles.content}>
                {loading ? (
                    <ActivityIndicator size="small" color={iconColor} />
                ) : (
                    <>
                        {icon ? (
                            <AppIcon
                                name={icon}
                                family={iconFamily}
                                size={iconSize}
                                color={iconColor}
                                style={styles.icon}
                            />
                        ) : null}
                        <Text
                            style={[
                                styles.text,
                                {
                                    fontSize,
                                    color: labelColor,
                                    fontFamily: isGhost
                                        ? TYPOGRAPHY.fontFamily.semibold
                                        : TYPOGRAPHY.fontFamily.bold,
                                },
                                textStyle,
                            ]}
                            numberOfLines={1}
                        >
                            {title}
                        </Text>
                    </>
                )}
            </View>
        </PressableScale>
    );
};

const styles = StyleSheet.create({
    base: {
        borderRadius: BORDER_RADIUS.md,
        overflow: 'hidden',
        alignSelf: 'stretch',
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
        letterSpacing: -0.1,
    },
});

export default AppButton;
