// Results Screen - Displays scan results with card info and pricing
import React, { useRef } from 'react';
import {
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    ScrollView,
    Share,
    Animated,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch } from 'react-redux';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { resetScan } from '../store/scanSlice';
import { addScanToHistory } from '../store/historySlice';
import { ResultCard } from '../components';
import { COLORS, TYPOGRAPHY, SPACING, BORDER_RADIUS, SHADOWS } from '../utils/constants';

const ResultsScreen = ({ navigation, route }) => {
    const dispatch = useDispatch();
    const scanResult = route.params?.scanResult;

    const scanScaleAnim = useRef(new Animated.Value(1)).current;
    const homeScaleAnim = useRef(new Animated.Value(1)).current;

    const handleScanPressIn = () => {
        Animated.spring(scanScaleAnim, {
            toValue: 0.95,
            useNativeDriver: true,
        }).start();
    };

    const handleScanPressOut = () => {
        Animated.spring(scanScaleAnim, {
            toValue: 1,
            friction: 4,
            tension: 40,
            useNativeDriver: true,
        }).start();
    };

    const handleHomePressIn = () => {
        Animated.spring(homeScaleAnim, {
            toValue: 0.95,
            useNativeDriver: true,
        }).start();
    };

    const handleHomePressOut = () => {
        Animated.spring(homeScaleAnim, {
            toValue: 1,
            friction: 4,
            tension: 40,
            useNativeDriver: true,
        }).start();
    };

    const handleScanAnother = () => {
        dispatch(resetScan());
        navigation.navigate('Camera');
    };

    const handleGoHome = () => {
        dispatch(resetScan());
        navigation.navigate('Home');
    };

    const handleShare = async () => {
        if (!scanResult) return;

        try {
            const message = `Check out this ${scanResult.cardName} card! 
Variant: ${scanResult.variant}
Estimated Price: ${formatPrice(scanResult.price, scanResult.currency)}

Scanned with PokéPrice`;

            await Share.share({
                message,
                title: `${scanResult.cardName} - PokéPrice`,
            });
        } catch (error) {
            console.error('Share error:', error);
        }
    };

    const formatPrice = (price, currency) => {
        return new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: currency || 'USD',
        }).format(price);
    };

    if (!scanResult) {
        return (
            <SafeAreaView style={styles.container}>
                <View style={styles.errorContainer}>
                    <Ionicons name="alert-circle-outline" size={64} color={COLORS.textSecondary} />
                    <Text style={styles.errorText}>No scan result available</Text>
                    <TouchableOpacity style={styles.primaryButton} onPress={handleGoHome}>
                        <Text style={styles.primaryButtonText}>Go to Home</Text>
                    </TouchableOpacity>
                </View>
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView style={styles.container}>
            {/* Header */}
            <View style={styles.header}>
                <TouchableOpacity style={styles.headerButton} onPress={handleGoHome}>
                    <Ionicons name="home-outline" size={24} color={COLORS.textPrimary} />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>Scan Result</Text>
                <TouchableOpacity style={styles.headerButton} onPress={handleShare}>
                    <Ionicons name="share-outline" size={24} color={COLORS.textPrimary} />
                </TouchableOpacity>
            </View>

            {/* Content */}
            <ScrollView
                style={styles.scrollView}
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
            >
                {/* Result card */}
                <ResultCard result={scanResult} style={styles.resultCard} />

                {/* Additional info */}
                <View style={styles.infoSection}>
                    <View style={styles.infoRow}>
                        <Ionicons name="information-circle-outline" size={20} color={COLORS.textSecondary} />
                        <Text style={styles.infoText}>
                            Prices are estimates based on recent market data
                        </Text>
                    </View>
                </View>
            </ScrollView>

            {/* Footer actions */}
            <View style={styles.footer}>
                <TouchableOpacity
                    onPress={handleGoHome}
                    onPressIn={handleHomePressIn}
                    onPressOut={handleHomePressOut}
                    activeOpacity={0.8}
                >
                    <Animated.View style={{ transform: [{ scale: homeScaleAnim }] }}>
                        <View style={styles.secondaryButton}>
                            <Text style={styles.secondaryButtonText}>Home</Text>
                        </View>
                    </Animated.View>
                </TouchableOpacity>

                <TouchableOpacity
                    onPress={handleScanAnother}
                    onPressIn={handleScanPressIn}
                    onPressOut={handleScanPressOut}
                    activeOpacity={0.9}
                >
                    <Animated.View style={{ transform: [{ scale: scanScaleAnim }] }}>
                        <LinearGradient
                            colors={[COLORS.primary, COLORS.accent]}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 0 }}
                            style={styles.primaryButton}
                        >
                            <Ionicons name="camera" size={20} color={COLORS.textInverse} />
                            <Text style={styles.primaryButtonText}>Scan Another</Text>
                        </LinearGradient>
                    </Animated.View>
                </TouchableOpacity>
            </View>
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: COLORS.background,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: SPACING.lg,
        paddingVertical: SPACING.md,
    },
    headerButton: {
        width: 40,
        height: 40,
        alignItems: 'center',
        justifyContent: 'center',
    },
    headerTitle: {
        fontSize: TYPOGRAPHY.sizes.lg,
        fontWeight: '600',
        color: COLORS.textPrimary,
    },
    scrollView: {
        flex: 1,
    },
    scrollContent: {
        paddingHorizontal: SPACING.lg,
        paddingBottom: SPACING.xl,
    },
    resultCard: {
        marginTop: SPACING.md,
    },
    infoSection: {
        marginTop: SPACING.lg,
        padding: SPACING.md,
        backgroundColor: COLORS.surfaceAlt,
        borderRadius: BORDER_RADIUS.md,
    },
    infoRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: SPACING.sm,
    },
    infoText: {
        flex: 1,
        fontSize: TYPOGRAPHY.sizes.sm,
        color: COLORS.textSecondary,
    },
    errorContainer: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        padding: SPACING.xl,
    },
    errorText: {
        fontSize: TYPOGRAPHY.sizes.md,
        color: COLORS.textSecondary,
        marginTop: SPACING.md,
        marginBottom: SPACING.xl,
    },
    footer: {
        flexDirection: 'row',
        paddingHorizontal: SPACING.lg,
        paddingVertical: SPACING.md,
        gap: SPACING.md,
        borderTopWidth: 1,
        borderTopColor: COLORS.surfaceAlt,
    },
    primaryButton: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: COLORS.primary,
        paddingVertical: SPACING.md,
        borderRadius: BORDER_RADIUS.round,
        gap: SPACING.sm,
        ...SHADOWS.sm,
    },
    primaryButtonText: {
        fontSize: TYPOGRAPHY.sizes.md,
        fontWeight: '600',
        color: COLORS.textInverse,
    },
    secondaryButton: {
        flex: 0.5,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: COLORS.surface,
        paddingVertical: SPACING.md,
        borderRadius: BORDER_RADIUS.round,
        borderWidth: 1,
        borderColor: COLORS.surfaceAlt,
    },
    secondaryButtonText: {
        fontSize: TYPOGRAPHY.sizes.md,
        fontWeight: '600',
        color: COLORS.textSecondary,
    },
});

export default ResultsScreen;
