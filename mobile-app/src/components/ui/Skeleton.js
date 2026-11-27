import React, { useEffect, useRef } from 'react';
import { View, Animated, StyleSheet } from 'react-native';
import { BORDER_RADIUS, CARD_ASPECT_RATIO, SPACING } from '../../utils/constants';
import { useTheme } from '../../utils/theme';

// Pulsing placeholder block used while lists load (must never import Dimensions)
const Skeleton = ({ width = '100%', height = 16, radius = BORDER_RADIUS.sm, style }) => {
    const { colors } = useTheme();
    const opacity = useRef(new Animated.Value(1)).current;

    useEffect(() => {
        const loop = Animated.loop(
            Animated.sequence([
                Animated.timing(opacity, {
                    toValue: 0.45,
                    duration: 750,
                    useNativeDriver: true,
                }),
                Animated.timing(opacity, {
                    toValue: 1,
                    duration: 750,
                    useNativeDriver: true,
                }),
            ])
        );
        loop.start();
        return () => loop.stop();
    }, [opacity]);

    return (
        <Animated.View
            style={[
                {
                    width,
                    height,
                    borderRadius: radius,
                    backgroundColor: colors.skeletonBase,
                    opacity,
                },
                style,
            ]}
        />
    );
};

// Placeholder row shaped like a 2.5:3.5 card scan entry: thumbnail + name lines + price
const SkeletonCardRow = () => {
    const { colors } = useTheme();
    const thumbWidth = 56;
    const thumbHeight = Math.round(thumbWidth / CARD_ASPECT_RATIO);

    return (
        <View
            style={[
                styles.row,
                {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                },
            ]}
        >
            <Skeleton width={thumbWidth} height={thumbHeight} radius={BORDER_RADIUS.sm} />
            <View style={styles.lines}>
                <Skeleton width="72%" height={14} radius={BORDER_RADIUS.xs} />
                <Skeleton width="44%" height={12} radius={BORDER_RADIUS.xs} />
                <Skeleton width="28%" height={11} radius={BORDER_RADIUS.xs} />
            </View>
            <Skeleton width={52} height={16} radius={BORDER_RADIUS.xs} />
        </View>
    );
};

const SkeletonList = ({ count = 4 }) => {
    return (
        <View style={styles.list}>
            {Array.from({ length: count }).map((_, i) => (
                <SkeletonCardRow key={i} />
            ))}
        </View>
    );
};

const styles = StyleSheet.create({
    list: {
        gap: SPACING.sm,
    },
    row: {
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1,
        borderRadius: BORDER_RADIUS.md,
        padding: SPACING.md,
    },
    lines: {
        flex: 1,
        marginLeft: SPACING.md,
        marginRight: SPACING.sm,
        gap: SPACING.sm,
    },
});

export { Skeleton, SkeletonCardRow, SkeletonList };
export default Skeleton;
