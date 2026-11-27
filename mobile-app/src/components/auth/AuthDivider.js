// src/components/auth/AuthDivider.js
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { TYPOGRAPHY, SPACING } from '../../utils/constants';
import { useTheme } from '../../utils/theme';

/**
 * Reusable horizontal divider with optional centered text label.
 * Used to visually separate primary form actions from OAuth/alternate logins.
 */
const AuthDivider = ({
    text = 'OR',
    style,
    lineStyle,
    textStyle,
    testID = 'auth-divider',
}) => {
    const { colors } = useTheme();
    const hasText = Boolean(text);

    return (
        <View
            style={[styles.dividerContainer, style]}
            accessibilityRole="none"
            testID={testID}
        >
            <View
                style={[styles.dividerLine, { backgroundColor: colors.border }, lineStyle]}
                testID={`${testID}-line-left`}
            />
            {hasText ? (
                <Text
                    style={[styles.dividerText, { color: colors.textTertiary }, textStyle]}
                    testID={`${testID}-text`}
                >
                    {text}
                </Text>
            ) : null}
            {hasText ? (
                <View
                    style={[styles.dividerLine, { backgroundColor: colors.border }, lineStyle]}
                    testID={`${testID}-line-right`}
                />
            ) : null}
        </View>
    );
};

const styles = StyleSheet.create({
    dividerContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        marginVertical: SPACING.md,
    },
    dividerLine: {
        flex: 1,
        height: 1,
    },
    dividerText: {
        marginHorizontal: SPACING.md,
        fontFamily: TYPOGRAPHY.fontFamily.monoSemiBold,
        fontSize: TYPOGRAPHY.sizes.micro,
        letterSpacing: 0.9,
    },
});

export default AuthDivider;
