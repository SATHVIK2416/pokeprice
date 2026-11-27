// Results Screen - Archival slab valuation and verification ledger
import React, { useMemo } from 'react';
import { View, Text, StyleSheet, ScrollView, Share } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useDispatch } from 'react-redux';
import { resetScan } from '../store/scanSlice';
import { ResultCard } from '../components';
import { ScreenHeader, AppButton, EmptyState, AppIcon } from '../components/ui';
import { TYPOGRAPHY, SPACING, BORDER_RADIUS } from '../utils/constants';
import { useTheme } from '../utils/theme';

const formatPriceSafe = (price, currency) => {
    if (price === null || price === undefined || price === '') {
        return 'Unavailable';
    }
    const numeric = Number(price);
    if (!Number.isFinite(numeric)) {
        return 'Unavailable';
    }
    try {
        return new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: currency || 'USD',
        }).format(numeric);
    } catch (_) {
        return `$${numeric.toFixed(2)}`;
    }
};

const toPercent = (value) => {
    if (typeof value !== 'number' || !Number.isFinite(value)) return null;
    const pct = value <= 1 ? value * 100 : value;
    return Math.max(0, Math.min(100, Math.round(pct)));
};

const formatClassName = (className) => {
    if (!className || typeof className !== 'string') return 'Unknown card';
    if (className.includes('_')) {
        const [prefix, namePart] = className.split('_', 2);
        const cleanName = namePart.replace(/[-_]+/g, ' ').trim();
        if (prefix.includes('-')) {
            const idx = prefix.lastIndexOf('-');
            const setId = prefix.slice(0, idx);
            const num = prefix.slice(idx + 1);
            return `${cleanName} (${setId} #${num})`;
        }
        return `${cleanName} (${prefix})`;
    }
    return className;
};

const formatLatency = (ms) => {
    if (typeof ms !== 'number' || !Number.isFinite(ms) || ms <= 0) return null;
    if (ms >= 1000) return `${(ms / 1000).toFixed(2)}s`;
    return `${Math.round(ms)} ms`;
};

const formatTimestamp = (iso) => {
    if (!iso || typeof iso !== 'string') return null;
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return null;
    try {
        return d.toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
        });
    } catch (_) {
        return null;
    }
};

const LedgerRow = ({ label, value, isLast = false, colors, mono = false, valueColor }) => (
    <View
        style={[
            styles.ledgerRow,
            !isLast && { borderBottomWidth: 1, borderBottomColor: colors.border },
        ]}
    >
        <Text style={[styles.ledgerLabel, { color: colors.textSecondary }]}>{label}</Text>
        <Text
            style={[
                mono ? styles.ledgerValueMono : styles.ledgerValue,
                { color: valueColor || colors.textPrimary },
            ]}
            numberOfLines={2}
        >
            {value}
        </Text>
    </View>
);

const ResultsScreen = ({ navigation, route }) => {
    const dispatch = useDispatch();
    const { colors, isDark } = useTheme();
    const rawResult = route.params?.scanResult;

    // Validate deep-link / navigation params — ignore forged shapes.
    const scanResult =
        rawResult && typeof rawResult.cardName === 'string' ? rawResult : null;

    const handleScanAnother = () => {
        dispatch(resetScan());
        navigation.navigate('Camera');
    };

    const handleGoHome = () => {
        dispatch(resetScan());
        navigation.popToTop();
    };

    const handleShare = async () => {
        if (!scanResult) return;

        try {
            const lines = [scanResult.cardName];
            if (scanResult.variant) {
                lines.push(`Variant: ${scanResult.variant}`);
            } else if (scanResult.set || scanResult.cardNumber) {
                const parts = [
                    scanResult.set,
                    scanResult.cardNumber ? `#${scanResult.cardNumber}` : null,
                ].filter(Boolean);
                if (parts.length > 0) lines.push(`Set: ${parts.join(' ')}`);
            }
            lines.push(`Market Estimate: ${formatPriceSafe(scanResult.price, scanResult.currency)}`);
            lines.push('', 'Scanned with PokéPrice');

            await Share.share({
                message: lines.join('\n'),
                title: `${scanResult.cardName} - PokéPrice`,
            });
        } catch (error) {
            if (typeof __DEV__ !== 'undefined' && __DEV__) {
                console.warn('Share failed:', error?.message);
            }
        }
    };

    const ledgerEntries = useMemo(() => {
        if (!scanResult) return [];
        const rows = [];

        const setParts = [];
        if (scanResult.set) setParts.push(scanResult.set);
        if (scanResult.cardNumber) setParts.push(`#${scanResult.cardNumber}`);
        const setCardValue = setParts.join(' · ') || scanResult.variant || null;
        if (setCardValue) {
            rows.push({ key: 'set', label: 'Set & Card #', value: setCardValue, mono: true });
        }

        const confPct = toPercent(scanResult.confidence);
        if (confPct !== null) {
            const confColor =
                confPct >= 90 ? colors.success : confPct >= 70 ? colors.warning : colors.error;
            rows.push({
                key: 'confidence',
                label: 'Match Confidence',
                value: `${confPct}%`,
                mono: true,
                valueColor: confColor,
            });
        }

        const locPct = toPercent(scanResult.localizationConfidence);
        if (locPct !== null && locPct > 0) {
            rows.push({
                key: 'localization',
                label: 'Frame Lock',
                value: `${locPct}%`,
                mono: true,
            });
        }

        const ocr = scanResult.ocr;
        if (ocr && (ocr.cardName || ocr.cardNumber)) {
            const ocrParts = [];
            if (ocr.cardName) ocrParts.push(ocr.cardName);
            if (ocr.cardNumber) ocrParts.push(`#${ocr.cardNumber}`);
            rows.push({
                key: 'ocr',
                label: 'OCR Verification',
                value: ocrParts.join(' · '),
            });
        }

        const latency = formatLatency(scanResult.totalTimeMs);
        if (latency) {
            rows.push({
                key: 'latency',
                label: 'Scan Latency',
                value: latency,
                mono: true,
            });
        }

        const recordedDate = formatTimestamp(scanResult.timestamp);
        if (recordedDate) {
            rows.push({
                key: 'recorded',
                label: 'Recorded',
                value: recordedDate,
                mono: true,
            });
        }

        if (rows.length === 0) {
            rows.push({
                key: 'currency',
                label: 'Quote Currency',
                value: (scanResult.currency || 'USD').toUpperCase(),
                mono: true,
            });
        }

        return rows;
    }, [scanResult, colors]);

    if (!scanResult) {
        return (
            <SafeAreaView
                style={[styles.container, { backgroundColor: colors.background }]}
                edges={['top', 'bottom']}
            >
                <StatusBar style={isDark ? 'light' : 'dark'} />
                <View style={[styles.headerOuter, { borderBottomColor: colors.border }]}>
                    <ScreenHeader
                        title="Scan Result"
                        onBack={handleGoHome}
                        style={styles.headerInner}
                    />
                </View>
                <View style={styles.emptyWrap}>
                    <EmptyState
                        icon="alert-circle"
                        title="No scan result available"
                        subtitle="Your last scan result could not be found"
                        actionLabel="Done"
                        onAction={handleGoHome}
                    />
                </View>
            </SafeAreaView>
        );
    }

    const topPredictions = Array.isArray(scanResult.predictions)
        ? scanResult.predictions.slice(0, 3)
        : [];
    const showCandidates = topPredictions.length > 1;
    const headerLatency = formatLatency(scanResult.totalTimeMs);

    return (
        <SafeAreaView
            style={[styles.container, { backgroundColor: colors.background }]}
            edges={['top', 'bottom']}
        >
            <StatusBar style={isDark ? 'light' : 'dark'} />
            <View style={[styles.headerOuter, { borderBottomColor: colors.border }]}>
                <ScreenHeader
                    title="Scan Result"
                    style={styles.headerInner}
                    left={{
                        icon: 'home',
                        onPress: handleGoHome,
                        accessibilityLabel: 'Go to home',
                    }}
                    right={{
                        icon: 'share',
                        onPress: handleShare,
                        accessibilityLabel: 'Share result',
                    }}
                />
            </View>

            <ScrollView
                style={styles.scrollView}
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
            >
                <ResultCard result={scanResult} style={styles.resultCard} />

                {/* Valuation & Verification Ledger */}
                <View
                    style={[
                        styles.ledgerCard,
                        {
                            backgroundColor: colors.surface,
                            borderColor: colors.border,
                        },
                    ]}
                >
                    <View style={[styles.ledgerHeader, { borderBottomColor: colors.border }]}>
                        <Text style={[styles.ledgerTitle, { color: colors.textTertiary }]}>
                            VALUATION & VERIFICATION
                        </Text>
                        {headerLatency ? (
                            <Text style={[styles.ledgerLatency, { color: colors.textTertiary }]}>
                                {headerLatency}
                            </Text>
                        ) : null}
                    </View>

                    <View style={styles.ledgerBody}>
                        {ledgerEntries.map((entry, idx) => (
                            <LedgerRow
                                key={entry.key}
                                label={entry.label}
                                value={entry.value}
                                mono={entry.mono}
                                valueColor={entry.valueColor}
                                isLast={!showCandidates && idx === ledgerEntries.length - 1}
                                colors={colors}
                            />
                        ))}
                    </View>

                    {showCandidates ? (
                        <View style={[styles.candidatesSection, { borderTopColor: colors.border }]}>
                            <Text style={[styles.candidatesTitle, { color: colors.textTertiary }]}>
                                TOP CANDIDATES
                            </Text>
                            <View style={styles.candidatesList}>
                                {topPredictions.map((pred, idx) => {
                                    const pct = toPercent(pred.confidence);
                                    const isTop = idx === 0;
                                    const rankNum = pred.rank || idx + 1;
                                    return (
                                        <View
                                            key={`${rankNum}-${pred.className || idx}`}
                                            style={styles.candidateRow}
                                        >
                                            <Text
                                                style={[
                                                    styles.candidateRank,
                                                    {
                                                        color: isTop
                                                            ? colors.primaryText
                                                            : colors.textTertiary,
                                                    },
                                                ]}
                                            >
                                                #{rankNum}
                                            </Text>
                                            <Text
                                                style={[
                                                    styles.candidateName,
                                                    {
                                                        color: isTop
                                                            ? colors.textPrimary
                                                            : colors.textSecondary,
                                                    },
                                                ]}
                                                numberOfLines={1}
                                            >
                                                {formatClassName(pred.className)}
                                            </Text>
                                            {pred.ocrBoost > 0 ? (
                                                <View
                                                    style={[
                                                        styles.ocrChip,
                                                        { backgroundColor: colors.successSubtle },
                                                    ]}
                                                >
                                                    <Text
                                                        style={[
                                                            styles.ocrChipText,
                                                            { color: colors.success },
                                                        ]}
                                                    >
                                                        +OCR
                                                    </Text>
                                                </View>
                                            ) : null}
                                            <Text
                                                style={[
                                                    styles.candidateScore,
                                                    {
                                                        color: isTop
                                                            ? colors.textPrimary
                                                            : colors.textSecondary,
                                                    },
                                                ]}
                                            >
                                                {pct !== null ? `${pct}%` : '—'}
                                            </Text>
                                        </View>
                                    );
                                })}
                            </View>
                        </View>
                    ) : null}
                </View>

                {/* Concise market data note */}
                <View
                    style={[
                        styles.noteBox,
                        {
                            backgroundColor: colors.surfaceAlt,
                            borderColor: colors.border,
                        },
                    ]}
                >
                    <AppIcon name="info" size={16} color={colors.textTertiary} />
                    <Text style={[styles.noteText, { color: colors.textSecondary }]}>
                        Market estimates reflect recent recorded sales.
                    </Text>
                </View>
            </ScrollView>

            {/* Bottom action bar */}
            <View
                style={[
                    styles.footer,
                    {
                        backgroundColor: colors.surface,
                        borderTopColor: colors.border,
                    },
                ]}
            >
                <View style={styles.footerInner}>
                    <AppButton
                        title="Done"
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
            </View>
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    headerOuter: {
        width: '100%',
        borderBottomWidth: 1,
    },
    headerInner: {
        width: '100%',
        maxWidth: 640,
        alignSelf: 'center',
    },
    emptyWrap: {
        flex: 1,
        width: '100%',
        maxWidth: 640,
        alignSelf: 'center',
        justifyContent: 'center',
        padding: SPACING.lg,
    },
    scrollView: {
        flex: 1,
    },
    scrollContent: {
        width: '100%',
        maxWidth: 640,
        alignSelf: 'center',
        paddingHorizontal: SPACING.lg,
        paddingBottom: SPACING.xl,
    },
    resultCard: {
        marginTop: SPACING.md,
    },
    ledgerCard: {
        marginTop: SPACING.md,
        borderRadius: BORDER_RADIUS.lg,
        borderWidth: 1,
        overflow: 'hidden',
    },
    ledgerHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: SPACING.md,
        paddingVertical: SPACING.sm + 4,
        borderBottomWidth: 1,
    },
    ledgerTitle: {
        ...TYPOGRAPHY.presets.microLabel,
    },
    ledgerLatency: {
        ...TYPOGRAPHY.presets.mono,
        fontSize: TYPOGRAPHY.sizes.micro,
        ...TYPOGRAPHY.tabular,
    },
    ledgerBody: {
        paddingHorizontal: SPACING.md,
    },
    ledgerRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: SPACING.sm + 3,
        gap: SPACING.md,
    },
    ledgerLabel: {
        ...TYPOGRAPHY.presets.caption,
    },
    ledgerValue: {
        ...TYPOGRAPHY.presets.bodyStrong,
        fontSize: TYPOGRAPHY.sizes.sm,
        flexShrink: 1,
        textAlign: 'right',
    },
    ledgerValueMono: {
        ...TYPOGRAPHY.presets.monoSemiBold,
        fontSize: TYPOGRAPHY.sizes.sm,
        flexShrink: 1,
        textAlign: 'right',
        ...TYPOGRAPHY.tabular,
    },
    candidatesSection: {
        paddingHorizontal: SPACING.md,
        paddingVertical: SPACING.md,
        borderTopWidth: 1,
    },
    candidatesTitle: {
        ...TYPOGRAPHY.presets.microLabel,
        marginBottom: SPACING.sm,
    },
    candidatesList: {
        gap: SPACING.xs + 2,
    },
    candidateRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: SPACING.sm,
    },
    candidateRank: {
        ...TYPOGRAPHY.presets.monoSemiBold,
        fontSize: TYPOGRAPHY.sizes.xs,
        width: 22,
        ...TYPOGRAPHY.tabular,
    },
    candidateName: {
        ...TYPOGRAPHY.presets.caption,
        flex: 1,
    },
    ocrChip: {
        paddingHorizontal: 6,
        paddingVertical: 2,
        borderRadius: BORDER_RADIUS.xs,
    },
    ocrChipText: {
        fontFamily: TYPOGRAPHY.fontFamily.monoSemiBold,
        fontSize: 10,
        letterSpacing: 0.3,
    },
    candidateScore: {
        ...TYPOGRAPHY.presets.monoSemiBold,
        fontSize: TYPOGRAPHY.sizes.xs,
        minWidth: 36,
        textAlign: 'right',
        ...TYPOGRAPHY.tabular,
    },
    noteBox: {
        marginTop: SPACING.md,
        padding: SPACING.sm + 4,
        borderRadius: BORDER_RADIUS.md,
        borderWidth: 1,
        flexDirection: 'row',
        alignItems: 'center',
        gap: SPACING.sm,
    },
    noteText: {
        ...TYPOGRAPHY.presets.caption,
        flex: 1,
    },
    footer: {
        paddingHorizontal: SPACING.lg,
        paddingVertical: SPACING.md,
        borderTopWidth: 1,
    },
    footerInner: {
        flexDirection: 'row',
        gap: SPACING.md,
        width: '100%',
        maxWidth: 640,
        alignSelf: 'center',
    },
    footerButton: {
        flex: 1,
    },
});

export default ResultsScreen;
