// Large capture button component
import React from 'react';
import {
    TouchableOpacity,
    View,
    StyleSheet,
    Animated,
} from 'react-native';
import { COLORS, SHADOWS } from '../utils/constants';

const ScanButton = ({ onPress, disabled = false, size = 80 }) => {
    const scaleAnim = React.useRef(new Animated.Value(1)).current;

    const handlePressIn = () => {
        Animated.spring(scaleAnim, {
            toValue: 0.9,
            useNativeDriver: true,
        }).start();
    };

    const handlePressOut = () => {
        Animated.spring(scaleAnim, {
            toValue: 1,
            friction: 3,
            tension: 40,
            useNativeDriver: true,
        }).start();
    };

    return (
        <TouchableOpacity
            onPress={onPress}
            onPressIn={handlePressIn}
            onPressOut={handlePressOut}
            disabled={disabled}
            activeOpacity={0.9}
        >
            <Animated.View
                style={[
                    styles.outerRing,
                    {
                        width: size + 16,
                        height: size + 16,
                        borderRadius: (size + 16) / 2,
                        transform: [{ scale: scaleAnim }],
                        opacity: disabled ? 0.5 : 1,
                    },
                ]}
            >
                <View
                    style={[
                        styles.innerButton,
                        {
                            width: size,
                            height: size,
                            borderRadius: size / 2,
                        },
                    ]}
                />
            </Animated.View>
        </TouchableOpacity>
    );
};

const styles = StyleSheet.create({
    outerRing: {
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 4,
        borderColor: COLORS.textInverse,
        ...SHADOWS.md,
    },
    innerButton: {
        backgroundColor: COLORS.textInverse,
        ...SHADOWS.sm,
    },
});

export default ScanButton;
