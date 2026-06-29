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
    const pulseAnim = React.useRef(new Animated.Value(0)).current;

    React.useEffect(() => {
        if (!disabled) {
            Animated.loop(
                Animated.sequence([
                    Animated.timing(pulseAnim, {
                        toValue: 1,
                        duration: 2000,
                        useNativeDriver: true,
                    }),
                    Animated.timing(pulseAnim, {
                        toValue: 0,
                        duration: 0,
                        useNativeDriver: true,
                    })
                ])
            ).start();
        } else {
            pulseAnim.setValue(0);
        }
    }, [disabled]);

    const handlePressIn = () => {
        Animated.spring(scaleAnim, {
            toValue: 0.85,
            useNativeDriver: true,
        }).start();
    };

    const handlePressOut = () => {
        Animated.spring(scaleAnim, {
            toValue: 1,
            friction: 4,
            tension: 40,
            useNativeDriver: true,
        }).start();
    };

    const pulseScale = pulseAnim.interpolate({
        inputRange: [0, 1],
        outputRange: [1, 1.35],
    });

    const pulseOpacity = pulseAnim.interpolate({
        inputRange: [0, 0.8, 1],
        outputRange: [0.5, 0.2, 0],
    });

    return (
        <TouchableOpacity
            onPress={onPress}
            onPressIn={handlePressIn}
            onPressOut={handlePressOut}
            disabled={disabled}
            activeOpacity={0.9}
        >
            <View style={{ width: size + 32, height: size + 32, justifyContent: 'center', alignItems: 'center' }}>
                {/* Shutter focus pulse */}
                {!disabled && (
                    <Animated.View
                        style={[
                            styles.pulseRing,
                            {
                                width: size + 16,
                                height: size + 16,
                                borderRadius: (size + 16) / 2,
                                transform: [{ scale: pulseScale }],
                                opacity: pulseOpacity,
                            }
                        ]}
                    />
                )}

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
            </View>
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
    pulseRing: {
        position: 'absolute',
        borderWidth: 2,
        borderColor: 'rgba(255, 255, 255, 0.6)',
        backgroundColor: 'rgba(255, 255, 255, 0.1)',
    },
});

export default ScanButton;
