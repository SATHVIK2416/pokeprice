// Mechanical Halide-style camera shutter button
import React, { useRef } from 'react';
import {
    Pressable,
    View,
    ActivityIndicator,
    StyleSheet,
    Animated,
} from 'react-native';
import { SHADOWS } from '../utils/constants';
import { useTheme } from '../utils/theme';

const ScanButton = ({
    onPress,
    disabled = false,
    isCapturing = false,
    size = 72,
    accessibilityLabel = 'Capture card photo',
}) => {
    const { colors } = useTheme();
    const scaleAnim = useRef(new Animated.Value(1)).current;

    const handlePressIn = () => {
        if (disabled) return;
        Animated.spring(scaleAnim, {
            toValue: 0.94,
            tension: 480,
            friction: 30,
            useNativeDriver: true,
        }).start();
    };

    const handlePressOut = () => {
        Animated.spring(scaleAnim, {
            toValue: 1,
            tension: 420,
            friction: 28,
            useNativeDriver: true,
        }).start();
    };

    const reticleColor = colors.reticle || '#F2F0EA';
    const outerSize = size + 10;
    const innerSize = Math.max(40, size - 4);
    const touchSize = size + 24;

    return (
        <Pressable
            onPress={onPress}
            onPressIn={handlePressIn}
            onPressOut={handlePressOut}
            disabled={disabled}
            accessibilityRole="button"
            accessibilityLabel={accessibilityLabel}
            accessibilityState={{
                disabled: Boolean(disabled),
                busy: Boolean(isCapturing),
            }}
        >
            <View style={[styles.touchContainer, { width: touchSize, height: touchSize }]}>
                <View
                    style={[
                        styles.outerRing,
                        {
                            width: outerSize,
                            height: outerSize,
                            borderRadius: outerSize / 2,
                            borderColor: isCapturing ? colors.primary : reticleColor,
                            opacity: disabled && !isCapturing ? 0.45 : 1,
                        },
                    ]}
                >
                    <Animated.View
                        style={[
                            styles.innerDisc,
                            {
                                width: innerSize,
                                height: innerSize,
                                borderRadius: innerSize / 2,
                                backgroundColor: isCapturing ? colors.primary : reticleColor,
                                transform: [{ scale: scaleAnim }],
                            },
                        ]}
                    >
                        {isCapturing ? (
                            <ActivityIndicator size="small" color={colors.textInverse} />
                        ) : null}
                    </Animated.View>
                </View>
            </View>
        </Pressable>
    );
};

const styles = StyleSheet.create({
    touchContainer: {
        justifyContent: 'center',
        alignItems: 'center',
    },
    outerRing: {
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 2,
        backgroundColor: 'rgba(14, 15, 18, 0.36)',
        ...SHADOWS.shutter,
    },
    innerDisc: {
        justifyContent: 'center',
        alignItems: 'center',
    },
});

export default ScanButton;
