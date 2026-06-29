// Custom progress indicator component
import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated, Easing } from 'react-native';
import { COLORS, TYPOGRAPHY, SPACING } from '../utils/constants';

const ProgressIndicator = ({
    progress = 0,
    size = 120,
    strokeWidth = 8,
    status = 'Uploading...',
}) => {
    const rotateAnim = useRef(new Animated.Value(0)).current;
    const progressAnim = useRef(new Animated.Value(0)).current;
    const pulse1 = useRef(new Animated.Value(0)).current;
    const pulse2 = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        // Animate progress value
        Animated.timing(progressAnim, {
            toValue: progress,
            duration: 300,
            useNativeDriver: false,
        }).start();
    }, [progress]);

    useEffect(() => {
        // Continuous rotation for indeterminate state
        if (progress === 0) {
            Animated.loop(
                Animated.timing(rotateAnim, {
                    toValue: 1,
                    duration: 1500,
                    easing: Easing.linear,
                    useNativeDriver: true,
                })
            ).start();

            // Ripple pulse loop
            const createPulse = (value, delay) => {
                return Animated.loop(
                    Animated.sequence([
                        Animated.delay(delay),
                        Animated.timing(value, {
                            toValue: 1,
                            duration: 2000,
                            easing: Easing.out(Easing.ease),
                            useNativeDriver: true,
                        }),
                        Animated.timing(value, {
                            toValue: 0,
                            duration: 0,
                            useNativeDriver: true,
                        })
                    ])
                );
            };

            Animated.parallel([
                createPulse(pulse1, 0),
                createPulse(pulse2, 1000),
            ]).start();
        }
    }, [progress]);

    const rotation = rotateAnim.interpolate({
        inputRange: [0, 1],
        outputRange: ['0deg', '360deg'],
    });

    const circumference = 2 * Math.PI * ((size - strokeWidth) / 2);

    const strokeDashoffset = progressAnim.interpolate({
        inputRange: [0, 100],
        outputRange: [circumference, 0],
    });

    const scale1 = pulse1.interpolate({
        inputRange: [0, 1],
        outputRange: [1, 1.8],
    });
    const opacity1 = pulse1.interpolate({
        inputRange: [0, 1],
        outputRange: [0.5, 0],
    });

    const scale2 = pulse2.interpolate({
        inputRange: [0, 1],
        outputRange: [1, 1.8],
    });
    const opacity2 = pulse2.interpolate({
        inputRange: [0, 1],
        outputRange: [0.5, 0],
    });

    return (
        <View style={styles.container}>
            <View style={[styles.progressContainer, { width: size, height: size }]}>
                {/* Concentric animated pulse rings */}
                {progress === 0 && (
                    <>
                        <Animated.View
                            style={[
                                styles.pulseRing,
                                {
                                    width: size,
                                    height: size,
                                    borderRadius: size / 2,
                                    transform: [{ scale: scale1 }],
                                    opacity: opacity1,
                                },
                            ]}
                        />
                        <Animated.View
                            style={[
                                styles.pulseRing,
                                {
                                    width: size,
                                    height: size,
                                    borderRadius: size / 2,
                                    transform: [{ scale: scale2 }],
                                    opacity: opacity2,
                                },
                            ]}
                        />
                    </>
                )}

                {/* Background circle */}
                <View
                    style={[
                        styles.backgroundCircle,
                        {
                            width: size,
                            height: size,
                            borderRadius: size / 2,
                            borderWidth: strokeWidth,
                        },
                    ]}
                />

                {/* SVG-like progress arc using View borders */}
                <Animated.View
                    style={[
                        styles.progressArc,
                        {
                            width: size,
                            height: size,
                            borderRadius: size / 2,
                            borderWidth: strokeWidth,
                            transform: progress === 0 ? [{ rotate: rotation }] : [],
                        },
                    ]}
                />

                {/* Percentage text */}
                <View style={styles.textContainer}>
                    <Text style={styles.progressText}>
                        {progress > 0 ? `${Math.round(progress)}%` : ''}
                    </Text>
                </View>
            </View>

            {/* Status text */}
            <Text style={styles.statusText}>{status}</Text>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        alignItems: 'center',
        justifyContent: 'center',
    },
    progressContainer: {
        position: 'relative',
        alignItems: 'center',
        justifyContent: 'center',
    },
    backgroundCircle: {
        position: 'absolute',
        borderColor: COLORS.surfaceAlt,
    },
    pulseRing: {
        position: 'absolute',
        borderWidth: 1.5,
        borderColor: COLORS.primary,
        backgroundColor: COLORS.primary + '08',
    },
    progressArc: {
        position: 'absolute',
        borderColor: 'transparent',
        borderTopColor: COLORS.primary,
        borderRightColor: COLORS.primary,
    },
    textContainer: {
        position: 'absolute',
        alignItems: 'center',
        justifyContent: 'center',
    },
    progressText: {
        fontSize: TYPOGRAPHY.sizes.xl,
        fontWeight: '600',
        color: COLORS.textPrimary,
    },
    statusText: {
        marginTop: SPACING.md,
        fontSize: TYPOGRAPHY.sizes.md,
        color: COLORS.textSecondary,
    },
});

export default ProgressIndicator;
