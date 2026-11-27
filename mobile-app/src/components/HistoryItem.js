import React, { useEffect, useRef } from 'react';
import {
    View,
    Text,
    Image as RNImage,
    TouchableOpacity,
    StyleSheet,
    Animated,
} from 'react-native';
import {
    COLORS,
    TYPOGRAPHY,
    SPACING,
    BORDER_RADIUS,
    CARD_ASPECT_RATIO,
    MOTION,
} from '../utils/constants';

let ExpoImage = null;
try {
    // eslint-disable-next-line global-require
    ExpoImage = require('expo-image').Image;
} catch (_) {
    ExpoImage = null;
}
const Image = ExpoImage || RNImage;

let AppIcon = null;
try {
    // eslint-disable-next-line global-require
    AppIcon = require('./ui/AppIcon').default;
} catch (_) {
    AppIcon = null;
}

const THUMB_WIDTH = 56;
const THUMB_HEIGHT = Math.round(THUMB_WIDTH / (CARD_ASPECT_RATIO || 2.5 / 3.5));

const formatCurrency = (price, currency) => {
    const numeric = price == null || price === '' ? NaN : Number(price);
    if (!Number.isFinite(numeric)) {
        return { text: '—', valid: false };
    }
    try {
        return {
            text: new Intl.NumberFormat('en-US', {
                style: 'currency',
                currency: currency || 'USD',
            }).format(numeric),
            valid: true,
        };
    } catch (_) {
        return { text: `$${numeric.toFixed(2)}`, valid: true };
    }
};

const formatRelativeDate = (isoString) => {
    if (!isoString) return '';
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return '';

    const diffMs = Date.now() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;

    return date.toLocaleDateString();
};

const HistoryItem = ({ item, onPress, colors = COLORS, style }) => {
    // Hooks must run before any early return (Rules-of-Hooks invariant).
    // Perf: mount animation is a cheap single fade (no per-row spring —
    // FlatList jank guard). slideAnim retained for layout stability.
    const fadeAnim = useRef(new Animated.Value(0)).current;
    const slideAnim = useRef(new Animated.Value(0)).current;
    const scaleAnim = useRef(new Animated.Value(1)).current;

    useEffect(() => {
        Animated.timing(fadeAnim, {
            toValue: 1,
            duration: 150,
            useNativeDriver: true,
        }).start();
    }, [fadeAnim]);

    if (!item) return null;

    const themeColors = colors || COLORS;
    const borderColor = themeColors.border || '#D8D4CA';
    const { cardName, variant, set, cardNumber, price, currency, imageUrl, timestamp } = item;

    const subtitleText =
        variant ||
        [set, cardNumber ? `#${cardNumber}` : null].filter(Boolean).join(' ') ||
        null;

    const { text: formattedPrice, valid: hasValidPrice } = formatCurrency(price, currency);
    const formattedDate = formatRelativeDate(timestamp);

    const handlePressIn = () => {
        Animated.spring(scaleAnim, {
            toValue: MOTION?.pressScale || 0.98,
            tension: 420,
            friction: 28,
            useNativeDriver: true,
        }).start();
    };

    const handlePressOut = () => {
        Animated.spring(scaleAnim, {
            toValue: 1,
            tension: 420,
            friction: 28,
            useNativeDriver: true,
        }).start();
    };

    return (
        <TouchableOpacity
            onPress={onPress}
            onPressIn={handlePressIn}
            onPressOut={handlePressOut}
            activeOpacity={0.92}
            accessibilityRole="button"
            accessibilityLabel={cardName ? `View result for ${cardName}` : 'View scan result'}
        >
            <Animated.View
                style={[
                    styles.container,
                    {
                        backgroundColor: themeColors.surface,
                        borderColor,
                        opacity: fadeAnim,
                        transform: [
                            { translateY: slideAnim },
                            { scale: scaleAnim },
                        ],
                    },
                    style,
                ]}
            >
                {/* 2.5:3.5 Trading Card Thumbnail */}
                <View
                    style={[
                        styles.thumbnailContainer,
                        {
                            backgroundColor: themeColors.surfaceAlt,
                            borderColor,
                        },
                    ]}
                >
                    {imageUrl ? (
                        <Image
                            source={{ uri: imageUrl }}
                            style={styles.thumbnail}
                            contentFit="cover"
                            resizeMode="cover"
                            cachePolicy="memory-disk"
                        />
                    ) : (
                        <View
                            testID="history-item-placeholder"
                            style={[
                                styles.thumbnailPlaceholder,
                                { backgroundColor: themeColors.surfaceAlt },
                            ]}
                        >
                            {AppIcon ? (
                                <AppIcon
                                    name="cards-outline"
                                    size={20}
                                    color={themeColors.textTertiary}
                                />
                            ) : (
                                <View
                                    style={[
                                        styles.fallbackCardOutline,
                                        { borderColor },
                                    ]}
                                />
                            )}
                        </View>
                    )}
                </View>

                {/* Ledger Metadata */}
                <View style={styles.infoContainer}>
                    <Text
                        style={[
                            styles.cardName,
                            { color: themeColors.textPrimary },
                        ]}
                        numberOfLines={1}
                    >
                        {cardName || 'Unknown Card'}
                    </Text>
                    {subtitleText ? (
                        <Text
                            style={[
                                styles.variant,
                                { color: themeColors.textSecondary },
                            ]}
                            numberOfLines={1}
                        >
                            {subtitleText}
                        </Text>
                    ) : null}
                    {formattedDate ? (
                        <Text
                            style={[
                                styles.timestamp,
                                { color: themeColors.textTertiary },
                            ]}
                            numberOfLines={1}
                        >
                            {formattedDate}
                        </Text>
                    ) : null}
                </View>

                {/* Tabular Market Valuation */}
                <View style={styles.priceContainer}>
                    <Text
                        style={[
                            styles.price,
                            {
                                color: hasValidPrice
                                    ? themeColors.textPrimary
                                    : themeColors.textTertiary,
                            },
                        ]}
                        numberOfLines={1}
                    >
                        {formattedPrice}
                    </Text>
                </View>
            </Animated.View>
        </TouchableOpacity>
    );
};

const styles = StyleSheet.create({
    container: {
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1,
        borderRadius: BORDER_RADIUS.md,
        padding: SPACING.md,
    },
    thumbnailContainer: {
        width: THUMB_WIDTH,
        height: THUMB_HEIGHT,
        borderRadius: BORDER_RADIUS.sm,
        borderWidth: 1,
        overflow: 'hidden',
    },
    thumbnail: {
        width: '100%',
        height: '100%',
    },
    thumbnailPlaceholder: {
        width: '100%',
        height: '100%',
        alignItems: 'center',
        justifyContent: 'center',
    },
    fallbackCardOutline: {
        width: 24,
        height: 34,
        borderWidth: 1,
        borderRadius: BORDER_RADIUS.xs || 4,
    },
    infoContainer: {
        flex: 1,
        marginLeft: SPACING.md,
        justifyContent: 'center',
    },
    cardName: {
        fontSize: TYPOGRAPHY.sizes.md,
        ...(TYPOGRAPHY.fontFamily?.semibold
            ? { fontFamily: TYPOGRAPHY.fontFamily.semibold }
            : { fontWeight: '600' }),
    },
    variant: {
        fontSize: TYPOGRAPHY.sizes.sm,
        ...(TYPOGRAPHY.fontFamily?.medium
            ? { fontFamily: TYPOGRAPHY.fontFamily.medium }
            : {}),
        marginTop: 2,
    },
    timestamp: {
        fontSize: TYPOGRAPHY.sizes.xs,
        ...(TYPOGRAPHY.presets?.mono || { fontVariant: ['tabular-nums'] }),
        marginTop: SPACING.xs,
    },
    priceContainer: {
        marginLeft: SPACING.md,
        alignItems: 'flex-end',
        justifyContent: 'center',
    },
    price: {
        fontSize: TYPOGRAPHY.sizes.md + 1,
        ...(TYPOGRAPHY.presets?.monoSemiBold || {
            fontWeight: '600',
            fontVariant: ['tabular-nums'],
        }),
    },
});

export default HistoryItem;
