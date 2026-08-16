import React, { useEffect, useRef } from 'react';
import {
    View,
    Text,
    Image,
    TouchableOpacity,
    StyleSheet,
    Animated,
} from 'react-native';
import { COLORS, TYPOGRAPHY, SPACING, BORDER_RADIUS, SHADOWS } from '../utils/constants';

const HistoryItem = ({ item, onPress }) => {
    // Slide/fade animation on mount (hooks must run before any early return)
    const fadeAnim = useRef(new Animated.Value(0)).current;
    const slideAnim = useRef(new Animated.Value(15)).current;
    const scaleAnim = useRef(new Animated.Value(1)).current;

    if (!item) return null;

    const { cardName, variant, price, currency, imageUrl, timestamp } = item;

    useEffect(() => {
        Animated.parallel([
            Animated.timing(fadeAnim, {
                toValue: 1,
                duration: 350,
                useNativeDriver: true,
            }),
            Animated.spring(slideAnim, {
                toValue: 0,
                friction: 6,
                tension: 40,
                useNativeDriver: true,
            }),
        ]).start();
    }, []);

    const handlePressIn = () => {
        Animated.spring(scaleAnim, {
            toValue: 0.96,
            useNativeDriver: true,
        }).start();
    };

    const handlePressOut = () => {
        Animated.spring(scaleAnim, {
            toValue: 1,
            friction: 5,
            tension: 50,
            useNativeDriver: true,
        }).start();
    };

    // Format price
    const formattedPrice = new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: currency || 'USD',
    }).format(price);

    // Format date
    const formatDate = (isoString) => {
        const date = new Date(isoString);
        const now = new Date();
        const diffMs = now - date;
        const diffMins = Math.floor(diffMs / 60000);
        const diffHours = Math.floor(diffMs / 3600000);
        const diffDays = Math.floor(diffMs / 86400000);

        if (diffMins < 1) return 'Just now';
        if (diffMins < 60) return `${diffMins}m ago`;
        if (diffHours < 24) return `${diffHours}h ago`;
        if (diffDays < 7) return `${diffDays}d ago`;

        return date.toLocaleDateString();
    };

    return (
        <TouchableOpacity
            onPress={onPress}
            onPressIn={handlePressIn}
            onPressOut={handlePressOut}
            activeOpacity={0.9}
            accessibilityRole="button"
            accessibilityLabel={item ? `View result for ${item.cardName}` : 'View scan result'}
        >
            <Animated.View
                style={[
                    styles.container,
                    {
                        opacity: fadeAnim,
                        transform: [
                            { translateY: slideAnim },
                            { scale: scaleAnim },
                        ],
                    },
                ]}
            >
            {/* Thumbnail */}
            <View style={styles.thumbnailContainer}>
                {imageUrl ? (
                    <Image
                        source={{ uri: imageUrl }}
                        style={styles.thumbnail}
                        resizeMode="cover"
                    />
                ) : (
                    <View style={styles.thumbnailPlaceholder}>
                        <Text style={styles.thumbnailPlaceholderText}>?</Text>
                    </View>
                )}
            </View>

            {/* Info */}
            <View style={styles.infoContainer}>
                <Text style={styles.cardName} numberOfLines={1}>
                    {cardName}
                </Text>
                {variant && (
                    <Text style={styles.variant} numberOfLines={1}>
                        {variant}
                    </Text>
                )}
                <Text style={styles.timestamp}>{formatDate(timestamp)}</Text>
            </View>

            {/* Price */}
            <View style={styles.priceContainer}>
                <Text style={styles.price}>{formattedPrice}</Text>
            </View>
            </Animated.View>
        </TouchableOpacity>
    );
};

const styles = StyleSheet.create({
    container: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: COLORS.surface,
        borderRadius: BORDER_RADIUS.md,
        padding: SPACING.md,
        marginBottom: SPACING.sm,
        ...SHADOWS.sm,
    },
    thumbnailContainer: {
        width: 60,
        height: 84,
        borderRadius: BORDER_RADIUS.sm,
        overflow: 'hidden',
        backgroundColor: COLORS.surfaceAlt,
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
    thumbnailPlaceholderText: {
        fontSize: TYPOGRAPHY.sizes.xl,
        color: COLORS.textTertiary,
    },
    infoContainer: {
        flex: 1,
        marginLeft: SPACING.md,
    },
    cardName: {
        fontSize: TYPOGRAPHY.sizes.md,
        fontWeight: '600',
        color: COLORS.textPrimary,
    },
    variant: {
        fontSize: TYPOGRAPHY.sizes.sm,
        color: COLORS.textSecondary,
        marginTop: 2,
    },
    timestamp: {
        fontSize: TYPOGRAPHY.sizes.xs,
        color: COLORS.textTertiary,
        marginTop: SPACING.xs,
    },
    priceContainer: {
        marginLeft: SPACING.md,
    },
    price: {
        fontSize: TYPOGRAPHY.sizes.lg,
        fontWeight: '700',
        color: COLORS.primary,
    },
});

export default HistoryItem;
