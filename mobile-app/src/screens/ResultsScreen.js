// Results Screen - Displays scan results with card info and pricing
import React from 'react';
import { View, Text, StyleSheet, ScrollView, Share } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch } from 'react-redux';
import { Ionicons } from '@expo/vector-icons';
import { resetScan } from '../store/scanSlice';
import { ResultCard } from '../components';
import { ScreenHeader, AppButton, EmptyState } from '../components/ui';
import { COLORS, TYPOGRAPHY, SPACING, BORDER_RADIUS } from '../utils/constants';

const ResultsScreen = ({ navigation, route }) => {
    const dispatch = useDispatch();
    const scanResult = route.params?.scanResult;

    const handleScanAnother = () => {
        dispatch(resetScan());
        navigation.navigate('Camera');
    };

    const handleGoHome = () => {
        dispatch(resetScan());
        navigation.popToTop();
    };

    const formatPrice = (price, currency) => {
        return new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: currency || 'USD',
        }).format(price);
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

    if (!scanResult) {
        return (
            <SafeAreaView style={styles.container}>
                <ScreenHeader title="Scan Result" onBack={handleGoHome} />
                <View style={styles.emptyWrap}>
                    <EmptyState
                        icon="alert-circle-outline"
                        title="No scan result available"
                        subtitle="Your last scan result could not be found"
                        actionLabel="Go to Home"
                        onAction={handleGoHome}
                    />
                </View>
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView style={styles.container}>
            {/* Header */}
            <ScreenHeader
                title="Scan Result"
                left={{
                    icon: 'home-outline',
                    onPress: handleGoHome,
                    accessibilityLabel: 'Go to home',
                }}
                right={{
                    icon: 'share-outline',
                    onPress: handleShare,
                    accessibilityLabel: 'Share result',
                }}
            />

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
                        <Ionicons
                            name="information-circle-outline"
                            size={20}
                            color={COLORS.textSecondary}
                        />
                        <Text style={styles.infoText}>
                            Prices are estimates based on recent market data
                        </Text>
                    </View>
                </View>
            </ScrollView>

            {/* Footer actions */}
            <View style={styles.footer}>
                <AppButton
                    title="Home"
                    onPress={handleGoHome}
                    variant="secondary"
                    style={styles.footerButton}
                />
                <AppButton
                    title="Scan Another"
                    icon="camera"
                    onPress={handleScanAnother}
                    style={styles.footerButton}
                />
            </View>
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: COLORS.background,
    },
    emptyWrap: {
        flex: 1,
        justifyContent: 'center',
        padding: SPACING.lg,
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
    footer: {
        flexDirection: 'row',
        paddingHorizontal: SPACING.lg,
        paddingVertical: SPACING.md,
        gap: SPACING.md,
        borderTopWidth: 1,
        borderTopColor: COLORS.border,
        backgroundColor: COLORS.surface,
    },
    footerButton: {
        flex: 1,
    },
});

export default ResultsScreen;
