import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, TYPOGRAPHY, SPACING, BORDER_RADIUS } from '../../utils/constants';
import PressableScale from './PressableScale';

// Shared inline error banner for form screens
const ErrorBanner = ({ message, onDismiss }) => {
    if (!message) return null;

    return (
        <View style={styles.container}>
            <Ionicons
                name="alert-circle"
                size={20}
                color={COLORS.error}
                style={styles.icon}
            />
            <Text style={styles.message}>{message}</Text>
            {onDismiss && (
                <PressableScale
                    onPress={onDismiss}
                    style={styles.close}
                    accessibilityLabel="Dismiss error"
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                    <Ionicons name="close" size={18} color={COLORS.error} />
                </PressableScale>
            )}
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: COLORS.errorLight,
        borderRadius: BORDER_RADIUS.md,
        paddingHorizontal: SPACING.md,
        paddingVertical: SPACING.sm + 4,
        marginBottom: SPACING.md,
    },
    icon: {
        marginRight: SPACING.sm,
    },
    message: {
        flex: 1,
        fontSize: TYPOGRAPHY.sizes.sm,
        color: COLORS.error,
        fontWeight: '500',
    },
    close: {
        marginLeft: SPACING.sm,
    },
});

export default ErrorBanner;
