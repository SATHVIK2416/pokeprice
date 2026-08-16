import React, { useRef } from 'react';
import { View, Text, TextInput, StyleSheet, Pressable } from 'react-native';
import { COLORS, TYPOGRAPHY, SPACING, BORDER_RADIUS, SHADOWS } from '../../utils/constants';

// Segmented one-digit-per-box code input with a single hidden TextInput.
// Calls onComplete once all boxes are filled.
const OtpInput = ({ value, onChangeText, length = 6, onComplete, error, autoFocus = true }) => {
    const inputRef = useRef(null);
    const chars = value.split('');

    const handleChange = (text) => {
        const cleaned = text.replace(/[^0-9]/g, '').slice(0, length);
        onChangeText(cleaned);
        if (cleaned.length === length && onComplete) onComplete(cleaned);
    };

    return (
        <Pressable onPress={() => inputRef.current?.focus()} style={styles.wrap}>
            <View style={styles.row} pointerEvents="none">
                {Array.from({ length }).map((_, i) => (
                    <View
                        key={i}
                        style={[
                            styles.box,
                            value.length === i && styles.boxActive,
                            error && styles.boxError,
                        ]}
                    >
                        <Text style={styles.char}>{chars[i] || ''}</Text>
                    </View>
                ))}
            </View>
            <TextInput
                ref={inputRef}
                value={value}
                onChangeText={handleChange}
                keyboardType="number-pad"
                maxLength={length}
                autoFocus={autoFocus}
                caretHidden
                style={styles.hidden}
                accessibilityLabel="Verification code"
            />
        </Pressable>
    );
};

const styles = StyleSheet.create({
    wrap: {
        position: 'relative',
        marginBottom: SPACING.md,
    },
    row: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        gap: SPACING.sm,
    },
    box: {
        flex: 1,
        aspectRatio: 0.8,
        borderRadius: BORDER_RADIUS.md,
        backgroundColor: COLORS.surface,
        borderWidth: 1,
        borderColor: COLORS.border,
        alignItems: 'center',
        justifyContent: 'center',
        ...SHADOWS.sm,
    },
    boxActive: {
        borderColor: COLORS.primary,
        borderWidth: 2,
    },
    boxError: {
        borderColor: COLORS.error,
    },
    char: {
        fontSize: TYPOGRAPHY.sizes.xxl,
        fontWeight: '700',
        color: COLORS.textPrimary,
    },
    hidden: {
        position: 'absolute',
        opacity: 0,
        width: '100%',
        height: '100%',
    },
});

export default OtpInput;
