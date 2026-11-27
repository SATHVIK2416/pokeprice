import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { TYPOGRAPHY, SPACING, BORDER_RADIUS } from '../../utils/constants';
import { useTheme } from '../../utils/theme';
import AppIcon from './AppIcon';
import PressableScale from './PressableScale';

// Shared inline error banner for form screens
const ErrorBanner = ({ message, onDismiss, style }) => {
    const { colors } = useTheme();

    if (!message) return null;

    return (
        <View
            style={[
                styles.container,
                {
                    backgroundColor: colors.errorSubtle,
                    borderColor: colors.error,
                },
                style,
            ]}
        >
            <AppIcon
                name="alert-circle"
                size={18}
                color={colors.error}
                style={styles.icon}
            />
            <Text style={[styles.message, { color: colors.error }]}>{message}</Text>
            {onDismiss ? (
                <PressableScale
                    onPress={onDismiss}
                    style={styles.close}
                    accessibilityLabel="Dismiss error"
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                    <AppIcon name="x" size={16} color={colors.error} />
                </PressableScale>
            ) : null}
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1,
        borderRadius: BORDER_RADIUS.md,
        paddingHorizontal: SPACING.md,
        paddingVertical: SPACING.sm + 3,
        marginBottom: SPACING.md,
    },
    icon: {
        marginRight: SPACING.sm,
    },
    message: {
        flex: 1,
        fontFamily: TYPOGRAPHY.fontFamily.medium,
        fontSize: TYPOGRAPHY.sizes.sm,
        lineHeight: 19,
    },
    close: {
        marginLeft: SPACING.sm,
    },
});

export default ErrorBanner;
