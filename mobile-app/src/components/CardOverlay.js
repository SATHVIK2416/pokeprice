import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated, useWindowDimensions } from 'react-native';
import { COLORS, CARD_ASPECT_RATIO, SPACING, TYPOGRAPHY, BORDER_RADIUS } from '../utils/constants';

const CardOverlay = () => {
    const pulseAnim = useRef(new Animated.Value(0.5)).current;
    const { width: screenWidth, height: screenHeight } = useWindowDimensions();

    // Card cutout dimensions, recalculated on rotation/resize
    const overlayWidth = screenWidth * 0.8;
    const overlayHeight = overlayWidth / CARD_ASPECT_RATIO;
    const sideWidth = (screenWidth - overlayWidth) / 2;
    const verticalOverlayHeight = (screenHeight - overlayHeight) / 2;

    useEffect(() => {
        const loop = Animated.loop(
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
        );
        loop.start();
        return () => loop.stop();
    }, [pulseAnim]);

    return (
        <View style={styles.container} pointerEvents="none">
            {/* Top overlay */}
            <View style={[styles.overlay, styles.overlayTop, { height: verticalOverlayHeight }]} />

            {/* Middle section with card cutout */}
            <View style={[styles.middleRow, { height: overlayHeight }]}>
                {/* Left overlay */}
                <View style={[styles.overlay, styles.overlaySide, { width: sideWidth }]} />

                {/* Card frame */}
                <View style={[styles.cardFrame, { width: overlayWidth }]}>
                    {/* Corner markers */}
                    <Animated.View style={[styles.corner, styles.cornerTopLeft, { opacity: pulseAnim }]} />
                    <Animated.View style={[styles.corner, styles.cornerTopRight, { opacity: pulseAnim }]} />
                    <Animated.View style={[styles.corner, styles.cornerBottomLeft, { opacity: pulseAnim }]} />
                    <Animated.View style={[styles.corner, styles.cornerBottomRight, { opacity: pulseAnim }]} />
                </View>

                {/* Right overlay */}
                <View style={[styles.overlay, styles.overlaySide, { width: sideWidth }]} />
            </View>

            {/* Bottom overlay with instruction */}
            <View style={[styles.overlay, styles.overlayBottom, { height: verticalOverlayHeight }]}>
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
    },
    overlayBottom: {
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        alignItems: 'center',
    },
    middleRow: {
        flexDirection: 'row',
    },
    overlaySide: {
        height: '100%',
    },
    cardFrame: {
        height: '100%',
        borderWidth: 2,
        borderColor: COLORS.primary,
        borderRadius: BORDER_RADIUS.md,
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
        borderTopLeftRadius: BORDER_RADIUS.md,
    },
    cornerTopRight: {
        top: -CORNER_THICKNESS,
        right: -CORNER_THICKNESS,
        borderTopWidth: CORNER_THICKNESS,
        borderRightWidth: CORNER_THICKNESS,
        borderColor: COLORS.primary,
        borderTopRightRadius: BORDER_RADIUS.md,
    },
    cornerBottomLeft: {
        bottom: -CORNER_THICKNESS,
        left: -CORNER_THICKNESS,
        borderBottomWidth: CORNER_THICKNESS,
        borderLeftWidth: CORNER_THICKNESS,
        borderColor: COLORS.primary,
        borderBottomLeftRadius: BORDER_RADIUS.md,
    },
    cornerBottomRight: {
        bottom: -CORNER_THICKNESS,
        right: -CORNER_THICKNESS,
        borderBottomWidth: CORNER_THICKNESS,
        borderRightWidth: CORNER_THICKNESS,
        borderColor: COLORS.primary,
        borderBottomRightRadius: BORDER_RADIUS.md,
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
