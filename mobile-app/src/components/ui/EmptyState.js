import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { TYPOGRAPHY, SPACING, BORDER_RADIUS } from '../../utils/constants';
import { useTheme } from '../../utils/theme';
import AppButton from './AppButton';
import AppIcon from './AppIcon';

// Shared empty state: framed icon box + title + subtitle + optional full-width action
const EmptyState = ({
    icon = 'cards-outline',
    title,
    subtitle,
    actionLabel,
    onAction,
    actionVariant = 'secondary',
    actionIcon,
    style,
}) => {
    const { colors } = useTheme();

    return (
        <View style={[styles.container, style]}>
            <View
                style={[
                    styles.iconWrap,
                    {
                        backgroundColor: colors.surfaceAlt,
                        borderColor: colors.border,
                    },
                ]}
            >
                <AppIcon name={icon} size={24} color={colors.textTertiary} />
            </View>
            {title ? (
                <Text style={[styles.title, { color: colors.textPrimary }]}>{title}</Text>
            ) : null}
            {subtitle ? (
                <Text style={[styles.subtitle, { color: colors.textSecondary }]}>{subtitle}</Text>
            ) : null}
            {actionLabel && onAction ? (
                <AppButton
                    title={actionLabel}
                    icon={actionIcon}
                    onPress={onAction}
                    variant={actionVariant}
                    size="md"
                    style={styles.action}
                />
            ) : null}
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        width: '100%',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: SPACING.xl,
        paddingHorizontal: SPACING.lg,
    },
    iconWrap: {
        width: 56,
        height: 56,
        borderRadius: BORDER_RADIUS.md,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: SPACING.md,
    },
    title: {
        fontFamily: TYPOGRAPHY.fontFamily.bold,
        fontSize: TYPOGRAPHY.sizes.lg,
        letterSpacing: -0.3,
        textAlign: 'center',
    },
    subtitle: {
        fontFamily: TYPOGRAPHY.fontFamily.medium,
        fontSize: TYPOGRAPHY.sizes.sm,
        textAlign: 'center',
        marginTop: SPACING.xs,
        lineHeight: 20,
        maxWidth: 300,
    },
    action: {
        marginTop: SPACING.lg,
        alignSelf: 'stretch',
    },
});

export default EmptyState;
