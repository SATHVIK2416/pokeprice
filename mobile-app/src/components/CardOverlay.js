// Optical viewfinder overlay with 2px L-bracket corner framing ticks
import React from 'react';
import { View, StyleSheet, useWindowDimensions } from 'react-native';
import { CARD_ASPECT_RATIO, BORDER_RADIUS } from '../utils/constants';
import { useTheme } from '../utils/theme';

const CORNER_SIZE = 24;
const CORNER_THICKNESS = 2;

const CardOverlay = ({ isActive = false }) => {
    const { colors } = useTheme();
    const { width: screenWidth, height: screenHeight } = useWindowDimensions();

    const safeWidth = Math.max(200, screenWidth || 390);
    const safeHeight = Math.max(200, screenHeight || 844);

    // Safe viewport math prevents negative vertical mask heights on landscape/web
    const cardWidth = Math.min(
        safeWidth * 0.78,
        Math.max(160, (safeHeight - 240) * CARD_ASPECT_RATIO)
    );
    const cardHeight = cardWidth / CARD_ASPECT_RATIO;
    const sideWidth = Math.max(0, (safeWidth - cardWidth) / 2);
    const verticalOverlayHeight = Math.max(0, (safeHeight - cardHeight) / 2);

    const bracketColor = isActive ? colors.primary : (colors.reticle || '#F2F0EA');
    const maskStyle = { backgroundColor: colors.overlay };

    return (
        <View style={styles.container} pointerEvents="none">
            {/* Top mask */}
            <View style={[styles.maskTop, maskStyle, { height: verticalOverlayHeight }]} />

            {/* Middle band: left mask | transparent card aperture | right mask */}
            <View style={[styles.middleRow, { height: cardHeight }]}>
                <View style={[maskStyle, { width: sideWidth, height: '100%' }]} />

                <View style={[styles.cardAperture, { width: cardWidth, height: cardHeight }]}>
                    <View
                        style={[
                            styles.corner,
                            styles.cornerTopLeft,
                            { borderColor: bracketColor },
                        ]}
                    />
                    <View
                        style={[
                            styles.corner,
                            styles.cornerTopRight,
                            { borderColor: bracketColor },
                        ]}
                    />
                    <View
                        style={[
                            styles.corner,
                            styles.cornerBottomLeft,
                            { borderColor: bracketColor },
                        ]}
                    />
                    <View
                        style={[
                            styles.corner,
                            styles.cornerBottomRight,
                            { borderColor: bracketColor },
                        ]}
                    />
                </View>

                <View style={[maskStyle, { flex: 1, height: '100%' }]} />
            </View>

            {/* Bottom mask */}
            <View style={[styles.maskBottom, maskStyle]} />
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        ...StyleSheet.absoluteFillObject,
    },
    maskTop: {
        width: '100%',
    },
    maskBottom: {
        flex: 1,
        width: '100%',
    },
    middleRow: {
        flexDirection: 'row',
        width: '100%',
    },
    cardAperture: {
        position: 'relative',
    },
    corner: {
        position: 'absolute',
        width: CORNER_SIZE,
        height: CORNER_SIZE,
    },
    cornerTopLeft: {
        top: 0,
        left: 0,
        borderTopWidth: CORNER_THICKNESS,
        borderLeftWidth: CORNER_THICKNESS,
        borderTopLeftRadius: BORDER_RADIUS.sm,
    },
    cornerTopRight: {
        top: 0,
        right: 0,
        borderTopWidth: CORNER_THICKNESS,
        borderRightWidth: CORNER_THICKNESS,
        borderTopRightRadius: BORDER_RADIUS.sm,
    },
    cornerBottomLeft: {
        bottom: 0,
        left: 0,
        borderBottomWidth: CORNER_THICKNESS,
        borderLeftWidth: CORNER_THICKNESS,
        borderBottomLeftRadius: BORDER_RADIUS.sm,
    },
    cornerBottomRight: {
        bottom: 0,
        right: 0,
        borderBottomWidth: CORNER_THICKNESS,
        borderRightWidth: CORNER_THICKNESS,
        borderBottomRightRadius: BORDER_RADIUS.sm,
    },
});

export default CardOverlay;
