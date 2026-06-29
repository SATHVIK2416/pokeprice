import React from 'react';
import {
    View,
    Text,
    Image,
    StyleSheet,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { COLORS, TYPOGRAPHY, SPACING, BORDER_RADIUS, SHADOWS } from '../utils/constants';

const ResultCard = ({ result, style }) => {
    if (!result) return null;

    const { cardName, variant, price, currency, confidence, imageUrl } = result;

    // Format price
    const formattedPrice = new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: currency || 'USD',
    }).format(price);

    // Format confidence as percentage
    const confidencePercent = confidence ? Math.round(confidence * 100) : null;

    // Get confidence color
    const getConfidenceColor = (conf) => {
        if (conf >= 90) return COLORS.success;
        if (conf >= 70) return COLORS.warning;
        return COLORS.error;
    };

    return (
        <View style={[styles.container, style]}>
            {/* Card image */}
            <View style={styles.imageContainer}>
                {imageUrl ? (
                    <Image
                        source={{ uri: imageUrl }}
                        style={styles.cardImage}
                        resizeMode="contain"
                    />
                ) : (
                    <View style={styles.imagePlaceholder}>
                        <Text style={styles.placeholderText}>No Image</Text>
                    </View>
                )}
            </View>

            {/* Card info */}
            <View style={styles.infoContainer}>
                {/* Card name */}
                <Text style={styles.cardName} numberOfLines={2}>
                    {cardName}
                </Text>

                {/* Variant badge */}
                {variant && (
                    <LinearGradient
                        colors={[COLORS.primary, COLORS.accent]}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 0 }}
                        style={styles.variantBadge}
                    >
                        <Text style={styles.variantText}>{variant}</Text>
                    </LinearGradient>
                )}

                {/* Price */}
                <View style={styles.priceContainer}>
                    <Text style={styles.priceLabel}>Estimated Market Price</Text>
                    <Text style={styles.priceValue}>{formattedPrice}</Text>
                </View>

                {/* Confidence score */}
                {confidencePercent && (
                    <View style={styles.confidenceContainer}>
                        <Text style={styles.confidenceLabel}>Confidence</Text>
                        <View style={styles.confidenceBar}>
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
                )}
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        backgroundColor: COLORS.surface,
        borderRadius: BORDER_RADIUS.lg,
        overflow: 'hidden',
        ...SHADOWS.md,
    },
    imageContainer: {
        width: '100%',
        aspectRatio: 0.71, // Standard card aspect ratio
        backgroundColor: COLORS.surfaceAlt,
        alignItems: 'center',
        justifyContent: 'center',
    },
    cardImage: {
        width: '90%',
        height: '90%',
    },
    imagePlaceholder: {
        alignItems: 'center',
        justifyContent: 'center',
    },
    placeholderText: {
        color: COLORS.textTertiary,
        fontSize: TYPOGRAPHY.sizes.md,
    },
    infoContainer: {
        padding: SPACING.lg,
    },
    cardName: {
        fontSize: TYPOGRAPHY.sizes.xl,
        fontWeight: '700',
        color: COLORS.textPrimary,
        marginBottom: SPACING.sm,
    },
    variantBadge: {
        alignSelf: 'flex-start',
        paddingHorizontal: SPACING.md,
        paddingVertical: 6,
        borderRadius: BORDER_RADIUS.round,
        marginBottom: SPACING.md,
        ...SHADOWS.sm,
    },
    variantText: {
        fontSize: TYPOGRAPHY.sizes.sm,
        fontWeight: '700',
        color: COLORS.textInverse,
    },
    priceContainer: {
        marginTop: SPACING.sm,
        paddingTop: SPACING.md,
        borderTopWidth: 1,
        borderTopColor: COLORS.surfaceAlt,
    },
    priceLabel: {
        fontSize: TYPOGRAPHY.sizes.sm,
        color: COLORS.textSecondary,
        marginBottom: SPACING.xs,
    },
    priceValue: {
        fontSize: TYPOGRAPHY.sizes.xxl,
        fontWeight: '700',
        color: COLORS.textPrimary,
    },
    confidenceContainer: {
        marginTop: SPACING.md,
        flexDirection: 'row',
        alignItems: 'center',
    },
    confidenceLabel: {
        fontSize: TYPOGRAPHY.sizes.sm,
        color: COLORS.textSecondary,
        marginRight: SPACING.sm,
    },
    confidenceBar: {
        flex: 1,
        height: 6,
        backgroundColor: COLORS.surfaceAlt,
        borderRadius: 3,
        overflow: 'hidden',
        marginRight: SPACING.sm,
    },
    confidenceFill: {
        height: '100%',
        borderRadius: 3,
    },
    confidenceValue: {
        fontSize: TYPOGRAPHY.sizes.sm,
        fontWeight: '600',
        minWidth: 40,
        textAlign: 'right',
    },
});

export default ResultCard;
