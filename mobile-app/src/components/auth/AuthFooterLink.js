// src/components/auth/AuthFooterLink.js
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { TYPOGRAPHY } from '../../utils/constants';
import { useTheme } from '../../utils/theme';

/**
 * Reusable footer navigation prompt and touchable link.
 * Used for "Don't have an account? Sign Up" and "Already have an account? Login".
 */
const AuthFooterLink = ({
    text,
    linkText,
    onPress,
    accessibilityLabel,
    style,
    textStyle,
    linkStyle,
    testID = 'auth-footer-link',
}) => {
    const { colors } = useTheme();
    const normalizedText = text ? (text.endsWith(' ') ? text : `${text} `) : '';
    const computedAccessibilityLabel =
        accessibilityLabel || `Go to ${linkText ? linkText.toLowerCase() : 'page'}`;

    return (
        <View style={[styles.container, style]} testID={testID}>
            {normalizedText ? (
                <Text
                    style={[styles.text, { color: colors.textSecondary }, textStyle]}
                    testID={`${testID}-text`}
                >
                    {normalizedText}
                </Text>
            ) : null}
            {linkText ? (
                <TouchableOpacity
                    onPress={onPress}
                    accessibilityRole="link"
                    accessibilityLabel={computedAccessibilityLabel}
                    activeOpacity={0.7}
                    testID={`${testID}-button`}
                >
                    <Text
                        style={[styles.link, { color: colors.primaryText }, linkStyle]}
                        testID={`${testID}-link-text`}
                    >
                        {linkText}
                    </Text>
                </TouchableOpacity>
            ) : null}
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
    },
    text: {
        fontFamily: TYPOGRAPHY.fontFamily.medium,
        fontSize: TYPOGRAPHY.sizes.md,
    },
    link: {
        fontFamily: TYPOGRAPHY.fontFamily.bold,
        fontSize: TYPOGRAPHY.sizes.md,
    },
});

export default AuthFooterLink;
