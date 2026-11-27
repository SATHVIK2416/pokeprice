// Home Screen - Collector scan module and recent valuations ledger
import React, { useEffect, useMemo } from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { useUser } from '@clerk/clerk-expo';
import { loadHistory } from '../store/historySlice';
import { HistoryItem } from '../components';
import { AppIcon, BrandMark, PressableScale, SkeletonList } from '../components/ui';
import { useHaptics } from '../hooks/useHaptics';
import { TYPOGRAPHY, SPACING, BORDER_RADIUS } from '../utils/constants';
import { useTheme } from '../utils/theme';

const formatTotalValue = (items) => {
    let sum = 0;
    let validCount = 0;
    for (const item of items) {
        if (item && item.price != null && item.price !== '') {
            const numeric = Number(item.price);
            if (Number.isFinite(numeric)) {
                sum += numeric;
                validCount += 1;
            }
        }
    }
    if (validCount === 0) return '—';
    try {
        return new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: 'USD',
            maximumFractionDigits: 2,
        }).format(sum);
    } catch (_) {
        return `$${sum.toFixed(2)}`;
    }
};

const HomeScreen = ({ navigation }) => {
    const dispatch = useDispatch();
    const haptics = useHaptics();
    const { colors, isDark, toggleTheme } = useTheme();
    const { items: historyItems, isLoading, hasLoaded } = useSelector((state) => state.history);
    const { user } = useUser();

    useEffect(() => {
        dispatch(loadHistory(user?.id));
    }, [dispatch, user?.id]);

    const recentScans = useMemo(() => historyItems.slice(0, 4), [historyItems]);
    const estimatedTotal = useMemo(() => formatTotalValue(historyItems), [historyItems]);

    const handleStartScan = () => {
        haptics.light();
        navigation.navigate('Camera');
    };

    const handleHistoryItemPress = (item) => {
        navigation.navigate('Results', { scanResult: item });
    };

    const handleToggleTheme = () => {
        haptics.selection();
        toggleTheme();
    };

    return (
        <SafeAreaView
            style={[styles.container, { backgroundColor: colors.background }]}
            edges={['top']}
        >
            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.scrollContent}
            >
                {/* Header */}
                <View style={styles.header}>
                    <View style={styles.brandRow}>
                        <BrandMark size={28} />
                        <Text style={[styles.appTitle, { color: colors.textPrimary }]}>
                            PokéPrice
                        </Text>
                    </View>
                    <PressableScale
                        onPress={handleToggleTheme}
                        style={[
                            styles.themeButton,
                            {
                                backgroundColor: colors.surface,
                                borderColor: colors.border,
                            },
                        ]}
                        accessibilityLabel={
                            isDark ? 'Switch to light theme' : 'Switch to dark theme'
                        }
                    >
                        <AppIcon
                            name={isDark ? 'sun' : 'moon'}
                            size={18}
                            color={colors.textPrimary}
                        />
                    </PressableScale>
                </View>

                {/* Collector Scan Module */}
                <View
                    style={[
                        styles.scanModule,
                        {
                            backgroundColor: colors.surface,
                            borderColor: colors.border,
                        },
                    ]}
                >
                    <PressableScale
                        onPress={handleStartScan}
                        style={styles.scanRow}
                        accessibilityLabel="Scan card"
                    >
                        <View style={styles.scanCopy}>
                            <Text
                                style={[
                                    styles.kicker,
                                    { color: colors.textTertiary },
                                ]}
                            >
                                QUICK VALUATION
                            </Text>
                            <Text
                                style={[
                                    styles.scanTitle,
                                    { color: colors.textPrimary },
                                ]}
                            >
                                Scan Card
                            </Text>
                            <Text
                                style={[
                                    styles.scanSubtitle,
                                    { color: colors.textSecondary },
                                ]}
                            >
                                Identify set, variant & market comp
                            </Text>
                        </View>
                        <View
                            style={[
                                styles.scanTrigger,
                                { backgroundColor: colors.primary },
                            ]}
                        >
                            <AppIcon
                                name="camera"
                                size={22}
                                color={colors.textInverse}
                            />
                        </View>
                    </PressableScale>

                    {historyItems.length > 0 ? (
                        <View
                            style={[
                                styles.ledgerStrip,
                                { borderTopColor: colors.border },
                            ]}
                        >
                            <View style={styles.ledgerStat}>
                                <Text
                                    style={[
                                        styles.kicker,
                                        { color: colors.textTertiary },
                                    ]}
                                >
                                    SCANNED
                                </Text>
                                <Text
                                    style={[
                                        styles.ledgerValue,
                                        { color: colors.textPrimary },
                                    ]}
                                >
                                    {historyItems.length}
                                </Text>
                            </View>
                            <View
                                style={[
                                    styles.ledgerDivider,
                                    { backgroundColor: colors.border },
                                ]}
                            />
                            <View style={styles.ledgerStat}>
                                <Text
                                    style={[
                                        styles.kicker,
                                        { color: colors.textTertiary },
                                    ]}
                                >
                                    EST. VALUE
                                </Text>
                                <Text
                                    style={[
                                        styles.ledgerValue,
                                        { color: colors.textPrimary },
                                    ]}
                                    numberOfLines={1}
                                >
                                    {estimatedTotal}
                                </Text>
                            </View>
                        </View>
                    ) : null}
                </View>

                {/* Recent Scans */}
                <View style={styles.recentSection}>
                    <View style={styles.sectionHeader}>
                        <Text
                            style={[
                                styles.sectionTitle,
                                { color: colors.textPrimary },
                            ]}
                        >
                            Recent Scans
                        </Text>
                        {historyItems.length > 0 ? (
                            <PressableScale
                                onPress={() => navigation.navigate('HistoryTab')}
                                style={styles.seeAllButton}
                                accessibilityLabel="See all scans"
                            >
                                <Text
                                    style={[
                                        styles.seeAllText,
                                        { color: colors.primaryText },
                                    ]}
                                >
                                    See all
                                </Text>
                                <AppIcon
                                    name="chevron-right"
                                    size={15}
                                    color={colors.primaryText}
                                />
                            </PressableScale>
                        ) : null}
                    </View>

                    {!hasLoaded && isLoading && historyItems.length === 0 ? (
                        <SkeletonList count={3} />
                    ) : recentScans.length > 0 ? (
                        <View style={styles.list}>
                            {recentScans.map((item) => (
                                <HistoryItem
                                    key={item.id}
                                    item={item}
                                    colors={colors}
                                    onPress={() => handleHistoryItemPress(item)}
                                />
                            ))}
                        </View>
                    ) : (
                        <View
                            style={[
                                styles.emptyLedger,
                                {
                                    backgroundColor: colors.surface,
                                    borderColor: colors.border,
                                },
                            ]}
                        >
                            <View
                                style={[
                                    styles.emptyIconWrap,
                                    {
                                        backgroundColor: colors.surfaceAlt,
                                        borderColor: colors.border,
                                    },
                                ]}
                            >
                                <AppIcon
                                    name="cards-outline"
                                    size={22}
                                    color={colors.textTertiary}
                                />
                            </View>
                            <Text
                                style={[
                                    styles.emptyTitle,
                                    { color: colors.textPrimary },
                                ]}
                            >
                                No scans recorded yet
                            </Text>
                            <Text
                                style={[
                                    styles.emptySubtitle,
                                    { color: colors.textSecondary },
                                ]}
                            >
                                Captured cards and market estimates will appear in this ledger
                            </Text>
                        </View>
                    )}
                </View>
            </ScrollView>
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    scrollContent: {
        paddingBottom: SPACING.xl,
        maxWidth: 640,
        width: '100%',
        alignSelf: 'center',
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: SPACING.lg,
        paddingTop: SPACING.md,
        paddingBottom: SPACING.md,
    },
    brandRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: SPACING.sm + 2,
    },
    appTitle: {
        ...TYPOGRAPHY.presets.h1,
    },
    themeButton: {
        width: 38,
        height: 38,
        borderRadius: BORDER_RADIUS.md,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    scanModule: {
        marginHorizontal: SPACING.lg,
        marginBottom: SPACING.lg,
        borderWidth: 1,
        borderRadius: BORDER_RADIUS.lg,
        padding: SPACING.lg,
    },
    scanRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: SPACING.md,
    },
    scanCopy: {
        flex: 1,
    },
    kicker: {
        ...TYPOGRAPHY.presets.microLabel,
    },
    scanTitle: {
        fontFamily: TYPOGRAPHY.fontFamily.extrabold,
        fontSize: TYPOGRAPHY.sizes.xl,
        lineHeight: 28,
        letterSpacing: -0.4,
        marginTop: SPACING.xs,
    },
    scanSubtitle: {
        ...TYPOGRAPHY.presets.caption,
        marginTop: 2,
    },
    scanTrigger: {
        width: 48,
        height: 48,
        borderRadius: BORDER_RADIUS.round,
        alignItems: 'center',
        justifyContent: 'center',
    },
    ledgerStrip: {
        flexDirection: 'row',
        alignItems: 'center',
        borderTopWidth: 1,
        marginTop: SPACING.md,
        paddingTop: SPACING.md,
    },
    ledgerStat: {
        flex: 1,
    },
    ledgerDivider: {
        width: 1,
        height: 30,
        marginHorizontal: SPACING.md,
    },
    ledgerValue: {
        ...TYPOGRAPHY.presets.monoBold,
        fontSize: TYPOGRAPHY.sizes.lg,
        marginTop: 2,
    },
    recentSection: {
        paddingHorizontal: SPACING.lg,
    },
    sectionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: SPACING.sm + 4,
    },
    sectionTitle: {
        ...TYPOGRAPHY.presets.h2,
    },
    seeAllButton: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 2,
        paddingVertical: SPACING.xs,
    },
    seeAllText: {
        fontFamily: TYPOGRAPHY.fontFamily.semibold,
        fontSize: TYPOGRAPHY.sizes.sm,
    },
    list: {
        gap: SPACING.sm,
    },
    emptyLedger: {
        borderWidth: 1,
        borderRadius: BORDER_RADIUS.md,
        paddingVertical: SPACING.xl,
        paddingHorizontal: SPACING.lg,
        alignItems: 'center',
    },
    emptyIconWrap: {
        width: 48,
        height: 48,
        borderRadius: BORDER_RADIUS.md,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: SPACING.md,
    },
    emptyTitle: {
        ...TYPOGRAPHY.presets.bodyStrong,
        textAlign: 'center',
    },
    emptySubtitle: {
        ...TYPOGRAPHY.presets.caption,
        textAlign: 'center',
        marginTop: SPACING.xs,
        maxWidth: 260,
    },
});

export default HomeScreen;
