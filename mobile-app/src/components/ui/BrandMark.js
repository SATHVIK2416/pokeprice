import React from 'react';
import { View, StyleSheet } from 'react-native';
import { BORDER_RADIUS } from '../../utils/constants';
import { useTheme } from '../../utils/theme';

// Pure RN View geometric Poké-tag emblem (avoids squished bitmap icon.png with baked-in text)
const BrandMark = ({ size = 48, variant = 'emblem', style, testID }) => {
    const { colors, isDark } = useTheme();
    const emblemSize = variant === 'framed' ? Math.round(size * 0.68) : size;
    const stroke = Math.max(2, Math.round(emblemSize * 0.065));
    const bandHeight = Math.max(3, Math.round(emblemSize * 0.095));
    const centerSize = Math.round(emblemSize * 0.34);
    const innerDotSize = Math.max(4, Math.round(emblemSize * 0.13));

    const rimColor = isDark ? colors.borderStrong : '#141413';
    const bandColor = isDark ? '#0E0F12' : '#141413';
    const lowerFill = isDark ? '#F2F0EA' : '#FFFFFF';
    const hubFill = isDark ? '#16181D' : '#FFFFFF';

    const emblem = (
        <View
            testID={variant === 'framed' ? undefined : testID}
            style={[
                styles.emblem,
                {
                    width: emblemSize,
                    height: emblemSize,
                    borderRadius: emblemSize / 2,
                    borderWidth: stroke,
                    borderColor: rimColor,
                },
                variant === 'emblem' && style,
            ]}
        >
            <View style={[styles.topHalf, { backgroundColor: colors.primary }]} />
            <View style={[styles.bottomHalf, { backgroundColor: lowerFill }]} />
            <View style={[styles.band, { height: bandHeight, backgroundColor: bandColor }]} />
            <View
                style={[
                    styles.centerRing,
                    {
                        width: centerSize,
                        height: centerSize,
                        borderRadius: centerSize / 2,
                        borderWidth: stroke,
                        borderColor: bandColor,
                        backgroundColor: hubFill,
                    },
                ]}
            >
                <View
                    style={{
                        width: innerDotSize,
                        height: innerDotSize,
                        borderRadius: innerDotSize / 2,
                        backgroundColor: colors.primary,
                    }}
                />
            </View>
        </View>
    );

    if (variant === 'framed') {
        return (
            <View
                testID={testID}
                style={[
                    styles.framed,
                    {
                        width: size,
                        height: size,
                        borderRadius: BORDER_RADIUS.md,
                        backgroundColor: colors.surfaceAlt,
                        borderColor: colors.border,
                    },
                    style,
                ]}
            >
                {emblem}
            </View>
        );
    }

    return emblem;
};

const styles = StyleSheet.create({
    framed: {
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    emblem: {
        overflow: 'hidden',
        position: 'relative',
        alignItems: 'center',
        justifyContent: 'center',
    },
    topHalf: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        height: '50%',
    },
    bottomHalf: {
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        height: '50%',
    },
    band: {
        position: 'absolute',
        left: 0,
        right: 0,
    },
    centerRing: {
        alignItems: 'center',
        justifyContent: 'center',
    },
});

export default BrandMark;
