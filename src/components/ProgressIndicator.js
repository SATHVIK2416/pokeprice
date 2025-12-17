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
        }
    }, []);

    const rotation = rotateAnim.interpolate({
        inputRange: [0, 1],
        outputRange: ['0deg', '360deg'],
    });

    const circumference = 2 * Math.PI * ((size - strokeWidth) / 2);

    const strokeDashoffset = progressAnim.interpolate({
        inputRange: [0, 100],
        outputRange: [circumference, 0],
    });

    return (
        <View style={styles.container}>
            <View style={[styles.progressContainer, { width: size, height: size }]}>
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
