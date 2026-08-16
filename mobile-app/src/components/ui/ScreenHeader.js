import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, TYPOGRAPHY, SPACING } from '../../utils/constants';
import PressableScale from './PressableScale';

// Shared screen header: centered title with optional left/right actions.
// Default left is a back arrow via `onBack`; pass `left`/`right` as
// { icon, onPress, accessibilityLabel, color } for custom icon actions.
const ScreenHeader = ({ title, onBack, left, right, subtitle }) => {
    const leftAction =
        left || (onBack
            ? { icon: 'chevron-back', onPress: onBack, accessibilityLabel: 'Go back' }
            : null);

    return (
        <View style={styles.container}>
            <View style={styles.side}>
                {leftAction && (
                    <PressableScale
                        onPress={leftAction.onPress}
                        style={styles.iconButton}
                        accessibilityLabel={leftAction.accessibilityLabel || leftAction.label}
                    >
                        <Ionicons
                            name={leftAction.icon}
                            size={24}
                            color={leftAction.color || COLORS.textPrimary}
                        />
                    </PressableScale>
                )}
            </View>

            <View style={styles.center}>
                <Text style={styles.title} numberOfLines={1}>
                    {title}
                </Text>
                {subtitle ? (
                    <Text style={styles.subtitle} numberOfLines={1}>
                        {subtitle}
                    </Text>
                ) : null}
            </View>

            <View style={styles.side}>
                {right && (
                    <PressableScale
                        onPress={right.onPress}
                        style={styles.iconButton}
                        accessibilityLabel={right.accessibilityLabel || right.label}
                    >
                        <Ionicons
                            name={right.icon}
                            size={22}
                            color={right.color || COLORS.textPrimary}
                        />
                    </PressableScale>
                )}
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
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
        fontSize: TYPOGRAPHY.sizes.lg,
        fontWeight: '700',
        color: COLORS.textPrimary,
    },
    subtitle: {
        fontSize: TYPOGRAPHY.sizes.xs,
        color: COLORS.textTertiary,
        marginTop: 1,
    },
    iconButton: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: COLORS.surface,
        alignItems: 'center',
        justifyContent: 'center',
    },
});

export default ScreenHeader;
