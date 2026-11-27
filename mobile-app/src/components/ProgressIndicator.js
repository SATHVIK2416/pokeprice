// Linear progress track with tabular percentage readout
import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated, Easing } from 'react-native';
import { TYPOGRAPHY, SPACING, BORDER_RADIUS } from '../utils/constants';
import { useTheme } from '../utils/theme';

const ProgressIndicator = ({
    progress = 0,
    status = 'Isolating card frame…',
    style,
}) => {
    const { colors } = useTheme();
    const numeric = Number(progress);
    const clampedProgress = Math.max(0, Math.min(100, Number.isFinite(numeric) ? numeric : 0));
    const isDeterminate = clampedProgress > 0;

    const progressAnim = useRef(new Animated.Value(clampedProgress)).current;
    const sweepAnim = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        Animated.timing(progressAnim, {
            toValue: clampedProgress,
            duration: 240,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: false,
        }).start();
    }, [clampedProgress, progressAnim]);

    useEffect(() => {
        if (!isDeterminate) {
            const loop = Animated.loop(
                Animated.sequence([
                    Animated.timing(sweepAnim, {
                        toValue: 1,
                        duration: 950,
                        easing: Easing.inOut(Easing.cubic),
                        useNativeDriver: false,
                    }),
                    Animated.timing(sweepAnim, {
                        toValue: 0,
                        duration: 950,
                        easing: Easing.inOut(Easing.cubic),
                        useNativeDriver: false,
                    }),
                ])
            );
            loop.start();
            return () => loop.stop();
        }
        sweepAnim.setValue(0);
    }, [isDeterminate, sweepAnim]);

    const fillWidth = progressAnim.interpolate({
        inputRange: [0, 100],
        outputRange: ['0%', '100%'],
        extrapolate: 'clamp',
    });

    const sweepLeft = sweepAnim.interpolate({
        inputRange: [0, 1],
        outputRange: ['0%', '68%'],
    });

    return (
        <View style={[styles.container, style]}>
            <View style={styles.headerRow}>
                <Text
                    style={[styles.statusText, { color: colors.textPrimary }]}
                    numberOfLines={1}
                >
                    {status}
                </Text>
                <Text
                    style={[
                        styles.percentText,
                        { color: isDeterminate ? colors.primaryText : colors.textTertiary },
                    ]}
                >
                    {`${Math.round(clampedProgress)}%`}
                </Text>
            </View>

            <View
                style={[
                    styles.track,
                    {
                        backgroundColor: colors.surfaceAlt,
                        borderColor: colors.border,
                    },
                ]}
            >
                {isDeterminate ? (
                    <Animated.View
                        style={[
                            styles.fill,
                            {
                                backgroundColor: colors.primary,
                                width: fillWidth,
                            },
                        ]}
                    />
                ) : (
                    <Animated.View
                        style={[
                            styles.indeterminateFill,
                            {
                                backgroundColor: colors.primary,
                                left: sweepLeft,
                            },
                        ]}
                    />
                )}
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        width: '100%',
        maxWidth: 320,
    },
    headerRow: {
        flexDirection: 'row',
        alignItems: 'baseline',
        justifyContent: 'space-between',
        marginBottom: SPACING.sm,
    },
    statusText: {
        ...TYPOGRAPHY.presets.bodyStrong,
        flex: 1,
        marginRight: SPACING.sm,
    },
    percentText: {
        ...TYPOGRAPHY.presets.monoSemiBold,
        fontSize: TYPOGRAPHY.sizes.md,
        ...TYPOGRAPHY.tabular,
    },
    track: {
        width: '100%',
        height: 6,
        borderRadius: BORDER_RADIUS.xs,
        borderWidth: 1,
        overflow: 'hidden',
        position: 'relative',
    },
    fill: {
        height: '100%',
        borderRadius: BORDER_RADIUS.xs,
    },
    indeterminateFill: {
        position: 'absolute',
        top: 0,
        bottom: 0,
        width: '32%',
        borderRadius: BORDER_RADIUS.xs,
    },
});

export default ProgressIndicator;
