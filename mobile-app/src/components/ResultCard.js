// Archival slab result card: compact 2.5:3.5 card tray + metadata + hero market estimate
import React from 'react';
import {
    View,
    Text,
    Image as RNImage,
    StyleSheet,
} from 'react-native';

let ExpoImage = null;
try {
    // eslint-disable-next-line global-require
    ExpoImage = require('expo-image').Image;
} catch (_) {
    ExpoImage = null;
}
const Image = ExpoImage || RNImage;

import { CARD_ASPECT_RATIO, TYPOGRAPHY, SPACING, BORDER_RADIUS } from '../utils/constants';
import { useTheme } from '../utils/theme';
import AppIcon from './ui/AppIcon';

const RARE_VARIANT_REGEX = /\b(holo|foil|secret|alt\s*art|full\s*art|vmax|vstar|rainbow|gold|radiant|sir|sar|ur|promo)\b/i;

const formatMarketPrice = (price, currency) => {
    if (price === null || price === undefined || price === '') {
        return { formatted: 'Unavailable', isAvailable: false };
    }
    const numeric = Number(price);
    if (!Number.isFinite(numeric)) {
        return { formatted: 'Unavailable', isAvailable: false };
    }
    try {
        const formatted = new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: currency || 'USD',
        }).format(numeric);
        return { formatted, isAvailable: true };
    } catch (_) {
        return { formatted: `$${numeric.toFixed(2)}`, isAvailable: true };
    }
};

const normalizeConfidencePercent = (confidence) => {
    if (typeof confidence !== 'number' || !Number.isFinite(confidence)) {
        return null;
    }
    const pct = confidence <= 1 ? confidence * 100 : confidence;
    return Math.max(0, Math.min(100, Math.round(pct)));
};

const formatSetAndNumber = (setName, cardNumber) => {
    if (setName && cardNumber) return `${setName} · #${cardNumber}`;
    if (setName) return String(setName);
    if (cardNumber) return `#${cardNumber}`;
    return null;
};

const ResultCard = ({ result, style }) => {
    const { colors } = useTheme();
    if (!result) return null;

    const {
        cardName,
        set,
        cardNumber,
        variant,
        price,
        currency,
        confidence,
        imageUrl,
    } = result;

    const { formatted: formattedPrice, isAvailable: hasValidPrice } = formatMarketPrice(
        price,
        currency
    );
    const confidencePercent = normalizeConfidencePercent(confidence);
    const setNumberText = formatSetAndNumber(set, cardNumber);

    const getConfidenceColor = (pct) => {
        if (pct >= 90) return colors.success;
        if (pct >= 70) return colors.warning;
        return colors.error;
    };

    const stampLabel = variant || setNumberText;
    const isRareStamp = Boolean(stampLabel && RARE_VARIANT_REGEX.test(stampLabel));
    const variantHasSetOrNumber = Boolean(
        variant &&
            ((set && variant.toLowerCase().includes(String(set).toLowerCase())) ||
                (cardNumber && variant.includes(String(cardNumber))))
    );
    const showSeparateSetLine = Boolean(variant && setNumberText && !variantHasSetOrNumber);

    return (
        <View
            style={[
                styles.container,
                {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                },
                style,
            ]}
        >
            {/* Recessed archival slab tray framing the 2.5:3.5 card */}
            <View
                style={[
                    styles.slabTray,
                    {
                        backgroundColor: colors.surfaceAlt,
                        borderBottomColor: colors.border,
                    },
                ]}
            >
                <View
                    style={[
                        styles.cardFrame,
                        {
                            backgroundColor: colors.surface,
                            borderColor: colors.borderStrong,
                        },
                    ]}
                >
                    {imageUrl ? (
                        <Image
                            source={{ uri: imageUrl }}
                            style={styles.cardImage}
                            contentFit="contain"
                            resizeMode="contain"
                            cachePolicy="memory-disk"
                        />
                    ) : (
                        <View style={styles.imagePlaceholder}>
                            <AppIcon
                                name="cards-outline"
                                size={28}
                                color={colors.textTertiary}
                            />
                            <Text
                                style={[
                                    styles.placeholderLabel,
                                    { color: colors.textTertiary },
                                ]}
                            >
                                NO PHOTO
                            </Text>
                        </View>
                    )}
                </View>
            </View>

            {/* Slab inscription & market valuation */}
            <View style={styles.infoContainer}>
                {(stampLabel || showSeparateSetLine) ? (
                    <View style={styles.stampRow}>
                        {stampLabel ? (
                            <View
                                style={[
                                    styles.variantStamp,
                                    isRareStamp
                                        ? {
                                              backgroundColor: colors.goldSubtle,
                                              borderColor: colors.gold,
                                          }
                                        : {
                                              backgroundColor: colors.surfaceAlt,
                                              borderColor: colors.border,
                                          },
                                ]}
                            >
                                <Text
                                    style={[
                                        styles.variantText,
                                        {
                                            color: isRareStamp
                                                ? colors.gold
                                                : colors.textSecondary,
                                        },
                                    ]}
                                    numberOfLines={1}
                                >
                                    {stampLabel}
                                </Text>
                            </View>
                        ) : null}

                        {showSeparateSetLine ? (
                            <Text
                                style={[styles.setInlineText, { color: colors.textTertiary }]}
                                numberOfLines={1}
                            >
                                {setNumberText}
                            </Text>
                        ) : null}
                    </View>
                ) : null}

                <Text
                    style={[styles.cardName, { color: colors.textPrimary }]}
                    numberOfLines={2}
                >
                    {cardName}
                </Text>

                {/* Market Estimate */}
                <View style={[styles.priceContainer, { borderTopColor: colors.border }]}>
                    <View style={styles.priceHeaderRow}>
                        <Text style={[styles.priceLabel, { color: colors.textTertiary }]}>
                            MARKET EST.
                        </Text>
                        {hasValidPrice ? (
                            <Text style={[styles.currencyTag, { color: colors.textTertiary }]}>
                                {(currency || 'USD').toUpperCase()}
                            </Text>
                        ) : null}
                    </View>
                    <Text
                        style={[
                            styles.priceValue,
                            !hasValidPrice && styles.priceUnavailable,
                            {
                                color: hasValidPrice ? colors.textPrimary : colors.textTertiary,
                            },
                        ]}
                    >
                        {formattedPrice}
                    </Text>
                </View>

                {/* Match Confidence */}
                {confidencePercent !== null ? (
                    <View style={styles.confidenceContainer}>
                        <Text style={[styles.confidenceLabel, { color: colors.textSecondary }]}>
                            Match Confidence
                        </Text>
                        <View
                            style={[
                                styles.confidenceBar,
                                {
                                    backgroundColor: colors.surfaceAlt,
                                    borderColor: colors.border,
                                },
                            ]}
                        >
                            <View
                                style={[
                                    styles.confidenceFill,
                                    {
                                        width: `${confidencePercent}%`,
                                        backgroundColor: getConfidenceColor(confidencePercent),
                                    },
                                ]}
                            />
                        </View>
                        <Text
                            style={[
                                styles.confidenceValue,
                                { color: getConfidenceColor(confidencePercent) },
                            ]}
                        >
                            {confidencePercent}%
                        </Text>
                    </View>
                ) : null}
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        borderRadius: BORDER_RADIUS.lg,
        borderWidth: 1,
        overflow: 'hidden',
    },
    slabTray: {
        width: '100%',
        paddingVertical: SPACING.md,
        paddingHorizontal: SPACING.lg,
        borderBottomWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    cardFrame: {
        width: 172,
        aspectRatio: CARD_ASPECT_RATIO,
        borderRadius: BORDER_RADIUS.sm,
        borderWidth: 1,
        overflow: 'hidden',
        alignItems: 'center',
        justifyContent: 'center',
    },
    cardImage: {
        width: '100%',
        height: '100%',
    },
    imagePlaceholder: {
        alignItems: 'center',
        justifyContent: 'center',
        gap: SPACING.xs,
    },
    placeholderLabel: {
        ...TYPOGRAPHY.presets.microLabel,
    },
    infoContainer: {
        padding: SPACING.md + 4,
    },
    stampRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: SPACING.sm,
        marginBottom: SPACING.xs + 2,
    },
    variantStamp: {
        paddingHorizontal: SPACING.sm,
        paddingVertical: 3,
        borderRadius: BORDER_RADIUS.xs,
        borderWidth: 1,
        maxWidth: '100%',
    },
    variantText: {
        fontFamily: TYPOGRAPHY.fontFamily.monoSemiBold,
        fontSize: TYPOGRAPHY.sizes.micro,
        letterSpacing: 0.4,
        ...TYPOGRAPHY.tabular,
    },
    setInlineText: {
        ...TYPOGRAPHY.presets.mono,
        fontSize: TYPOGRAPHY.sizes.xs,
    },
    cardName: {
        fontFamily: TYPOGRAPHY.fontFamily.extrabold,
        fontSize: 22,
        lineHeight: 27,
        letterSpacing: -0.5,
    },
    priceContainer: {
        marginTop: SPACING.md,
        paddingTop: SPACING.md,
        borderTopWidth: 1,
    },
    priceHeaderRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 4,
    },
    priceLabel: {
        ...TYPOGRAPHY.presets.microLabel,
    },
    currencyTag: {
        ...TYPOGRAPHY.presets.microLabel,
    },
    priceValue: {
        ...TYPOGRAPHY.presets.heroPrice,
    },
    priceUnavailable: {
        fontSize: 24,
        lineHeight: 30,
        letterSpacing: -0.5,
    },
    confidenceContainer: {
        marginTop: SPACING.md,
        flexDirection: 'row',
        alignItems: 'center',
    },
    confidenceLabel: {
        ...TYPOGRAPHY.presets.caption,
        marginRight: SPACING.sm,
    },
    confidenceBar: {
        flex: 1,
        height: 6,
        borderRadius: BORDER_RADIUS.xs,
        borderWidth: 1,
        overflow: 'hidden',
        marginRight: SPACING.sm,
    },
    confidenceFill: {
        height: '100%',
        borderRadius: BORDER_RADIUS.xs,
    },
    confidenceValue: {
        ...TYPOGRAPHY.presets.monoSemiBold,
        fontSize: TYPOGRAPHY.sizes.sm,
        minWidth: 42,
        textAlign: 'right',
        ...TYPOGRAPHY.tabular,
    },
});

export default ResultCard;
