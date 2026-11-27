import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { TYPOGRAPHY, SPACING, BORDER_RADIUS } from '../../utils/constants';
import { useTheme } from '../../utils/theme';
import AppIcon from './AppIcon';
import PressableScale from './PressableScale';

// Shared screen header: centered title with 1px hairline-bordered left/right action buttons
const ScreenHeader = ({
    title,
    onBack,
    left,
    right,
    subtitle,
    borderBottom = false,
    showBorder = false,
    maxWidth,
    contentContainerStyle,
    style,
}) => {
    const { colors } = useTheme();
    const hasBorder = Boolean(borderBottom || showBorder);

    const leftAction =
        left || (onBack
            ? { icon: 'chevron-left', onPress: onBack, accessibilityLabel: 'Go back' }
            : null);

    const headerContent = (
        <>
            <View style={styles.side}>
                {leftAction ? (
                    <PressableScale
                        onPress={leftAction.onPress}
                        style={[
                            styles.iconButton,
                            {
                                backgroundColor: colors.surface,
                                borderColor: colors.border,
                            },
                        ]}
                        accessibilityLabel={leftAction.accessibilityLabel || leftAction.label}
                    >
                        <AppIcon
                            name={leftAction.icon}
                            family={leftAction.family}
                            size={20}
                            color={leftAction.color || colors.textPrimary}
                        />
                    </PressableScale>
                ) : null}
            </View>

            <View style={styles.center}>
                <Text style={[styles.title, { color: colors.textPrimary }]} numberOfLines={1}>
                    {title}
                </Text>
                {subtitle ? (
                    <Text style={[styles.subtitle, { color: colors.textTertiary }]} numberOfLines={1}>
                        {subtitle}
                    </Text>
                ) : null}
            </View>

            <View style={styles.side}>
                {right ? (
                    <PressableScale
                        onPress={right.onPress}
                        style={[
                            styles.iconButton,
                            {
                                backgroundColor: colors.surface,
                                borderColor: colors.border,
                            },
                        ]}
                        accessibilityLabel={right.accessibilityLabel || right.label}
                    >
                        <AppIcon
                            name={right.icon}
                            family={right.family}
                            size={20}
                            color={right.color || colors.textPrimary}
                        />
                    </PressableScale>
                ) : null}
            </View>
        </>
    );

    const borderStyle = hasBorder
        ? {
              borderBottomWidth: 1,
              borderBottomColor: colors.border,
          }
        : null;

    if (maxWidth !== undefined || contentContainerStyle !== undefined) {
        return (
            <View style={[styles.outer, borderStyle, style]}>
                <View
                    style={[
                        styles.container,
                        maxWidth !== undefined && {
                            maxWidth,
                            width: '100%',
                            alignSelf: 'center',
                        },
                        contentContainerStyle,
                    ]}
                >
                    {headerContent}
                </View>
            </View>
        );
    }

    return (
        <View style={[styles.container, borderStyle, style]}>
            {headerContent}
        </View>
    );
};

const styles = StyleSheet.create({
    outer: {
        width: '100%',
    },
    container: {
        flexDirection: 'row',
        alignItems: 'center',
        minHeight: 56,
        paddingHorizontal: SPACING.sm,
    },
    side: {
        width: 56,
        alignItems: 'center',
        justifyContent: 'center',
    },
    center: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    title: {
        fontFamily: TYPOGRAPHY.fontFamily.bold,
        fontSize: TYPOGRAPHY.sizes.lg,
        letterSpacing: -0.3,
    },
    subtitle: {
        fontFamily: TYPOGRAPHY.fontFamily.medium,
        fontSize: TYPOGRAPHY.sizes.xs,
        marginTop: 2,
    },
    iconButton: {
        width: 40,
        height: 40,
        borderRadius: BORDER_RADIUS.md,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
});

export default ScreenHeader;
