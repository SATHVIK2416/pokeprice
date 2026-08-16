import React, { useEffect, useRef } from 'react';
import { View, Animated, StyleSheet, Dimensions } from 'react-native';
import { SKELETON, BORDER_RADIUS, SPACING } from '../../utils/constants';

// Pulsing placeholder block used while lists load
const Skeleton = ({ width = '100%', height = 16, radius = BORDER_RADIUS.sm, style }) => {
    const opacity = useRef(new Animated.Value(1)).current;

    useEffect(() => {
        const loop = Animated.loop(
            Animated.sequence([
                Animated.timing(opacity, {
                    toValue: 0.45,
                    duration: 800,
                    useNativeDriver: true,
                }),
                Animated.timing(opacity, {
                    toValue: 1,
                    duration: 800,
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
                    backgroundColor: SKELETON.base,
                    opacity,
                },
                style,
            ]}
        />
    );
};

// Placeholder row shaped like a HistoryItem: thumbnail + name lines + price
const SkeletonCardRow = () => {
    return (
        <View style={styles.row}>
            <Skeleton width={60} height={84} radius={BORDER_RADIUS.md} />
            <View style={styles.lines}>
                <Skeleton width="75%" height={14} />
                <Skeleton width="45%" height={12} />
                <Skeleton width="30%" height={12} />
            </View>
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
        paddingHorizontal: SPACING.lg,
    },
    row: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: 'transparent',
        paddingVertical: SPACING.md,
    },
    lines: {
        flex: 1,
        marginLeft: SPACING.md,
        gap: SPACING.sm,
    },
});

export { Skeleton, SkeletonCardRow, SkeletonList };
export default Skeleton;
