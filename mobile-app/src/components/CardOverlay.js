import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Dimensions, Animated } from 'react-native';
import { COLORS, CARD_ASPECT_RATIO, SPACING, TYPOGRAPHY } from '../utils/constants';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

// Calculate card overlay dimensions
const OVERLAY_WIDTH = SCREEN_WIDTH * 0.8;
const OVERLAY_HEIGHT = OVERLAY_WIDTH / CARD_ASPECT_RATIO;

const CardOverlay = () => {
    const pulseAnim = useRef(new Animated.Value(0.5)).current;

    useEffect(() => {
        Animated.loop(
            Animated.sequence([
                Animated.timing(pulseAnim, {
                    toValue: 1,
                    duration: 1200,
                    useNativeDriver: true,
                }),
                Animated.timing(pulseAnim, {
                    toValue: 0.5,
                    duration: 1200,
                    useNativeDriver: true,
                }),
            ])
        ).start();
    }, [pulseAnim]);

    return (
        <View style={styles.container} pointerEvents="none">
            {/* Top overlay */}
            <View style={[styles.overlay, styles.overlayTop]} />

            {/* Middle section with card cutout */}
            <View style={styles.middleRow}>
                {/* Left overlay */}
                <View style={[styles.overlay, styles.overlaySide]} />

                {/* Card frame */}
                <View style={styles.cardFrame}>
                    {/* Corner markers */}
                    <Animated.View style={[styles.corner, styles.cornerTopLeft, { opacity: pulseAnim }]} />
                    <Animated.View style={[styles.corner, styles.cornerTopRight, { opacity: pulseAnim }]} />
                    <Animated.View style={[styles.corner, styles.cornerBottomLeft, { opacity: pulseAnim }]} />
                    <Animated.View style={[styles.corner, styles.cornerBottomRight, { opacity: pulseAnim }]} />
                </View>

                {/* Right overlay */}
                <View style={[styles.overlay, styles.overlaySide]} />
            </View>

            {/* Bottom overlay with instruction */}
            <View style={[styles.overlay, styles.overlayBottom]}>
                <View style={styles.instructionContainer}>
                    <Text style={styles.instructionText}>
                        Align your Pokémon card within the frame
                    </Text>
                </View>
            </View>
        </View>
    );
};

const CORNER_SIZE = 24;
const CORNER_THICKNESS = 3;

const styles = StyleSheet.create({
    container: {
        ...StyleSheet.absoluteFillObject,
        justifyContent: 'center',
        alignItems: 'center',
    },
    overlay: {
        backgroundColor: COLORS.overlay,
    },
    overlayTop: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        height: (SCREEN_HEIGHT - OVERLAY_HEIGHT) / 2,
    },
    overlayBottom: {
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        height: (SCREEN_HEIGHT - OVERLAY_HEIGHT) / 2,
    },
    middleRow: {
        flexDirection: 'row',
        height: OVERLAY_HEIGHT,
    },
    overlaySide: {
        width: (SCREEN_WIDTH - OVERLAY_WIDTH) / 2,
        height: OVERLAY_HEIGHT,
    },
    cardFrame: {
        width: OVERLAY_WIDTH,
        height: OVERLAY_HEIGHT,
        borderWidth: 2,
        borderColor: COLORS.primary,
        borderRadius: 12,
        position: 'relative',
    },
    corner: {
        position: 'absolute',
        width: CORNER_SIZE,
        height: CORNER_SIZE,
    },
    cornerTopLeft: {
        top: -CORNER_THICKNESS,
        left: -CORNER_THICKNESS,
        borderTopWidth: CORNER_THICKNESS,
        borderLeftWidth: CORNER_THICKNESS,
        borderColor: COLORS.primary,
        borderTopLeftRadius: 12,
    },
    cornerTopRight: {
        top: -CORNER_THICKNESS,
        right: -CORNER_THICKNESS,
        borderTopWidth: CORNER_THICKNESS,
        borderRightWidth: CORNER_THICKNESS,
        borderColor: COLORS.primary,
        borderTopRightRadius: 12,
    },
    cornerBottomLeft: {
        bottom: -CORNER_THICKNESS,
        left: -CORNER_THICKNESS,
        borderBottomWidth: CORNER_THICKNESS,
        borderLeftWidth: CORNER_THICKNESS,
        borderColor: COLORS.primary,
        borderBottomLeftRadius: 12,
    },
    cornerBottomRight: {
        bottom: -CORNER_THICKNESS,
        right: -CORNER_THICKNESS,
        borderBottomWidth: CORNER_THICKNESS,
        borderRightWidth: CORNER_THICKNESS,
        borderColor: COLORS.primary,
        borderBottomRightRadius: 12,
    },
    instructionContainer: {
        marginTop: SPACING.xl,
        paddingHorizontal: SPACING.lg,
    },
    instructionText: {
        color: COLORS.textInverse,
        fontSize: TYPOGRAPHY.sizes.md,
        textAlign: 'center',
        opacity: 0.9,
    },
});

export default CardOverlay;
