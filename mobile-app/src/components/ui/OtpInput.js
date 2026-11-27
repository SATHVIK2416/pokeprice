import React, { useRef } from 'react';
import { View, Text, TextInput, StyleSheet, Pressable } from 'react-native';
import { TYPOGRAPHY, SPACING, BORDER_RADIUS } from '../../utils/constants';
import { useTheme } from '../../utils/theme';

// Segmented one-digit-per-box code input with a single hidden TextInput.
// Static 1px border width eliminates layout shift; mono + tabular-nums align digits crisply.
const OtpInput = ({ value = '', onChangeText, length = 6, onComplete, error, autoFocus = true }) => {
    const { colors } = useTheme();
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
                {Array.from({ length }).map((_, i) => {
                    const isActive = value.length === i;
                    const hasChar = Boolean(chars[i]);
                    const borderColor = error
                        ? colors.error
                        : isActive
                        ? colors.primary
                        : hasChar
                        ? colors.borderStrong
                        : colors.border;

                    return (
                        <View
                            key={i}
                            style={[
                                styles.box,
                                {
                                    backgroundColor: isActive ? colors.surface : colors.surfaceAlt,
                                    borderColor,
                                },
                            ]}
                        >
                            <Text style={[styles.char, { color: colors.textPrimary }]}>
                                {chars[i] || ''}
                            </Text>
                            {isActive ? (
                                <View
                                    style={[
                                        styles.activeBar,
                                        { backgroundColor: error ? colors.error : colors.primary },
                                    ]}
                                />
                            ) : null}
                        </View>
                    );
                })}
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
        aspectRatio: 0.82,
        borderRadius: BORDER_RADIUS.md,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
        position: 'relative',
    },
    activeBar: {
        position: 'absolute',
        bottom: 6,
        width: 16,
        height: 2,
        borderRadius: 1,
    },
    char: {
        fontFamily: TYPOGRAPHY.fontFamily.monoBold,
        fontSize: TYPOGRAPHY.sizes.xxl,
        ...TYPOGRAPHY.tabular,
    },
    hidden: {
        position: 'absolute',
        opacity: 0,
        width: '100%',
        height: '100%',
    },
});

export default OtpInput;
