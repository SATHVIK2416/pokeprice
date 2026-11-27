import React, { useState, useRef } from 'react';
import {
    View,
    Text,
    TextInput,
    StyleSheet,
    Animated,
    TouchableOpacity,
    Platform,
} from 'react-native';
import { TYPOGRAPHY, SPACING, BORDER_RADIUS, MOTION } from '../utils/constants';
import { useTheme } from '../utils/theme';
import { AppIcon } from './ui';

const AnimatedInput = ({
    label,
    icon,
    iconFamily,
    value,
    onChangeText,
    placeholder,
    isPassword = false,
    keyboardType = 'default',
    autoCapitalize = 'none',
    error,
    maxLength,
    editable = true,
}) => {
    const { colors } = useTheme();
    const focusAnim = useRef(new Animated.Value(0)).current;
    const [isFocused, setIsFocused] = useState(false);
    const [showPassword, setShowPassword] = useState(false);

    const handleFocus = () => {
        if (!editable) return;
        setIsFocused(true);
        Animated.timing(focusAnim, {
            toValue: 1,
            duration: MOTION.duration.fast,
            useNativeDriver: false,
        }).start();
    };

    const handleBlur = () => {
        setIsFocused(false);
        Animated.timing(focusAnim, {
            toValue: 0,
            duration: MOTION.duration.fast,
            useNativeDriver: false,
        }).start();
    };

    const borderColor = focusAnim.interpolate({
        inputRange: [0, 1],
        outputRange: [
            error ? colors.error : colors.border,
            error ? colors.error : colors.primary,
        ],
    });

    const iconColor = error
        ? colors.error
        : isFocused
        ? colors.primaryText
        : colors.textTertiary;

    return (
        <View style={styles.inputGroup}>
            {label ? (
                <Text style={[styles.label, { color: colors.textPrimary }]}>{label}</Text>
            ) : null}
            <Animated.View
                style={[
                    styles.inputWrapper,
                    {
                        backgroundColor: editable ? colors.surface : colors.surfaceAlt,
                        borderColor: editable ? borderColor : colors.border,
                    },
                ]}
            >
                {icon ? (
                    <AppIcon
                        name={icon}
                        family={iconFamily}
                        size={18}
                        color={iconColor}
                        style={styles.inputIcon}
                    />
                ) : null}
                <TextInput
                    style={[
                        styles.input,
                        { color: editable ? colors.textPrimary : colors.textSecondary },
                    ]}
                    placeholder={placeholder}
                    placeholderTextColor={colors.textTertiary}
                    value={value}
                    onChangeText={onChangeText}
                    secureTextEntry={isPassword && !showPassword}
                    keyboardType={keyboardType}
                    autoCapitalize={autoCapitalize}
                    onFocus={handleFocus}
                    onBlur={handleBlur}
                    maxLength={maxLength}
                    editable={editable}
                />
                {isPassword && editable ? (
                    <TouchableOpacity
                        onPress={() => setShowPassword(!showPassword)}
                        style={styles.eyeIcon}
                        accessibilityRole="button"
                        accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    >
                        <AppIcon
                            name={showPassword ? 'eye-off' : 'eye'}
                            size={18}
                            color={colors.textSecondary}
                        />
                    </TouchableOpacity>
                ) : null}
            </Animated.View>
            {error ? (
                <Text style={[styles.fieldError, { color: colors.error }]}>{error}</Text>
            ) : null}
        </View>
    );
};

const styles = StyleSheet.create({
    inputGroup: {
        marginBottom: SPACING.md,
    },
    label: {
        fontFamily: TYPOGRAPHY.fontFamily.semibold,
        fontSize: TYPOGRAPHY.sizes.sm,
        marginBottom: SPACING.xs + 2,
    },
    inputWrapper: {
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1,
        borderRadius: BORDER_RADIUS.md,
        paddingHorizontal: SPACING.md,
        height: 48,
    },
    inputIcon: {
        marginRight: SPACING.sm + 2,
    },
    input: {
        flex: 1,
        fontFamily: TYPOGRAPHY.fontFamily.medium,
        fontSize: TYPOGRAPHY.sizes.md,
        height: '100%',
        ...Platform.select({
            web: { outlineStyle: 'none' },
            default: {},
        }),
    },
    eyeIcon: {
        marginLeft: SPACING.sm,
    },
    fieldError: {
        fontFamily: TYPOGRAPHY.fontFamily.medium,
        fontSize: TYPOGRAPHY.sizes.xs,
        marginTop: SPACING.xs,
        marginLeft: 2,
    },
});

export default AnimatedInput;
