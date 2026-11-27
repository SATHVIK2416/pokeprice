// History Screen - All past scans with search filter, ledger totals, and swipe-to-delete
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
    View,
    Text,
    TextInput,
    StyleSheet,
    FlatList,
    RefreshControl,
    Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { useUser } from '@clerk/clerk-expo';
import { loadHistory, deleteScan, clearHistory } from '../store/historySlice';
import { HistoryItem } from '../components';
import {
    AppButton,
    AppIcon,
    EmptyState,
    PressableScale,
    ScreenHeader,
    SkeletonList,
    SwipeToDelete,
    useToast,
} from '../components/ui';
import { useHaptics } from '../hooks/useHaptics';
import { TYPOGRAPHY, SPACING, BORDER_RADIUS } from '../utils/constants';
import { useTheme } from '../utils/theme';

const computeTrackedTotal = (items) => {
    let total = 0;
    let pricedCount = 0;
    for (const item of items) {
        if (item && item.price != null && item.price !== '') {
            const numeric = Number(item.price);
            if (Number.isFinite(numeric)) {
                total += numeric;
                pricedCount += 1;
            }
        }
    }
    if (pricedCount === 0) return '—';
    try {
        return new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: 'USD',
            maximumFractionDigits: 2,
        }).format(total);
    } catch (_) {
        return `$${total.toFixed(2)}`;
    }
};

const HistoryScreen = ({ navigation }) => {
    const dispatch = useDispatch();
    const haptics = useHaptics();
    const toast = useToast();
    const { colors } = useTheme();
    const { user } = useUser();
    const userId = user?.id;
    const { items, isLoading, hasLoaded } = useSelector((state) => state.history);

    const [openId, setOpenId] = useState(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [isSearchFocused, setIsSearchFocused] = useState(false);
    const [confirmClear, setConfirmClear] = useState(false);
    const [isClearing, setIsClearing] = useState(false);

    useEffect(() => {
        dispatch(loadHistory(userId));
    }, [dispatch, userId]);

    useEffect(() => {
        if (items.length === 0) {
            setConfirmClear(false);
            setSearchQuery('');
        }
    }, [items.length]);

    const filteredItems = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) return items;
        return items.filter((item) => {
            const haystack = [item?.cardName, item?.variant, item?.set, item?.cardNumber]
                .filter(Boolean)
                .join(' ')
                .toLowerCase();
            return haystack.includes(q);
        });
    }, [items, searchQuery]);

    const trackedTotal = useMemo(
        () => computeTrackedTotal(filteredItems),
        [filteredItems]
    );

    const handleItemPress = useCallback(
        (item) => {
            if (item && typeof item.cardName === 'string') {
                navigation.navigate('Results', { scanResult: item });
            }
        },
        [navigation]
    );

    const handleRefresh = () => {
        dispatch(loadHistory(userId));
    };

    const handleDelete = async (item) => {
        setOpenId(null);
        haptics.warning();
        const result = await dispatch(deleteScan({ scanId: item.id, userId }));
        if (deleteScan.rejected.match(result)) {
            toast('Could not delete scan', 'error');
        } else {
            toast('Scan deleted', 'success');
        }
    };

    const handleRequestClear = () => {
        haptics.selection();
        setConfirmClear((prev) => !prev);
    };

    const handleConfirmClear = async () => {
        setIsClearing(true);
        haptics.warning();
        const result = await dispatch(clearHistory(userId));
        setIsClearing(false);
        setConfirmClear(false);
        if (clearHistory.rejected.match(result)) {
            toast('Could not clear history', 'error');
        } else {
            toast('History cleared', 'success');
        }
    };

    const countText = searchQuery.trim()
        ? `${filteredItems.length} / ${items.length}`
        : `${items.length}`;

    return (
        <SafeAreaView
            style={[styles.container, { backgroundColor: colors.background }]}
            edges={['top']}
        >
            <ScreenHeader
                title="History"
                style={styles.constrained}
                right={
                    items.length > 0
                        ? {
                              icon: confirmClear ? 'x' : 'trash-2',
                              color: confirmClear ? colors.textPrimary : colors.error,
                              onPress: handleRequestClear,
                              accessibilityLabel: confirmClear
                                  ? 'Cancel clear history'
                                  : 'Clear all scans',
                          }
                        : null
                }
            />

            {/* Inline 2-step Clear All Confirmation (works cleanly on mobile and web) */}
            {confirmClear && items.length > 0 ? (
                <View style={styles.confirmWrap}>
                    <View
                        style={[
                            styles.confirmBanner,
                            {
                                backgroundColor: colors.errorSubtle,
                                borderColor: colors.error,
                            },
                        ]}
                    >
                        <View style={styles.confirmCopy}>
                            <Text
                                style={[
                                    styles.confirmTitle,
                                    { color: colors.textPrimary },
                                ]}
                            >
                                Clear all {items.length} scans?
                            </Text>
                            <Text
                                style={[
                                    styles.confirmSubtitle,
                                    { color: colors.textSecondary },
                                ]}
                            >
                                This removes your local valuation ledger and cannot be undone.
                            </Text>
                        </View>
                        <View style={styles.confirmActions}>
                            <AppButton
                                title="Cancel"
                                variant="secondary"
                                size="sm"
                                onPress={() => setConfirmClear(false)}
                                style={styles.confirmButton}
                            />
                            <AppButton
                                title="Confirm Clear"
                                variant="danger"
                                size="sm"
                                loading={isClearing}
                                onPress={handleConfirmClear}
                                style={styles.confirmButton}
                            />
                        </View>
                    </View>
                </View>
            ) : null}

            {/* Ledger Summary + Search Filter */}
            {items.length > 0 ? (
                <View style={styles.controlsWrap}>
                    <View
                        style={[
                            styles.summaryBar,
                            {
                                backgroundColor: colors.surface,
                                borderColor: colors.border,
                            },
                        ]}
                    >
                        <View style={styles.summaryCell}>
                            <Text
                                style={[
                                    styles.summaryLabel,
                                    { color: colors.textTertiary },
                                ]}
                            >
                                SCANS
                            </Text>
                            <Text
                                style={[
                                    styles.summaryValue,
                                    { color: colors.textPrimary },
                                ]}
                            >
                                {countText}
                            </Text>
                        </View>
                        <View
                            style={[
                                styles.summaryDivider,
                                { backgroundColor: colors.border },
                            ]}
                        />
                        <View style={[styles.summaryCell, styles.summaryRight]}>
                            <Text
                                style={[
                                    styles.summaryLabel,
                                    { color: colors.textTertiary },
                                ]}
                            >
                                TRACKED TOTAL
                            </Text>
                            <Text
                                style={[
                                    styles.summaryValue,
                                    { color: colors.textPrimary },
                                ]}
                                numberOfLines={1}
                            >
                                {trackedTotal}
                            </Text>
                        </View>
                    </View>

                    <View
                        style={[
                            styles.searchBox,
                            {
                                backgroundColor: colors.surface,
                                borderColor: isSearchFocused
                                    ? colors.primary
                                    : colors.border,
                            },
                        ]}
                    >
                        <AppIcon
                            name="search"
                            size={16}
                            color={
                                isSearchFocused
                                    ? colors.primaryText
                                    : colors.textTertiary
                            }
                            style={styles.searchIcon}
                        />
                        <TextInput
                            value={searchQuery}
                            onChangeText={setSearchQuery}
                            onFocus={() => setIsSearchFocused(true)}
                            onBlur={() => setIsSearchFocused(false)}
                            placeholder="Filter by card name or set"
                            placeholderTextColor={colors.textTertiary}
                            autoCapitalize="none"
                            autoCorrect={false}
                            returnKeyType="search"
                            style={[
                                styles.searchInput,
                                { color: colors.textPrimary },
                            ]}
                            accessibilityLabel="Filter scans by card name or set"
                        />
                        {searchQuery.length > 0 ? (
                            <PressableScale
                                onPress={() => setSearchQuery('')}
                                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                                accessibilityLabel="Clear search"
                            >
                                <AppIcon
                                    name="x"
                                    size={16}
                                    color={colors.textSecondary}
                                />
                            </PressableScale>
                        ) : null}
                    </View>
                </View>
            ) : null}

            {!hasLoaded && isLoading && items.length === 0 ? (
                <View style={styles.loadingWrap}>
                    <SkeletonList count={6} />
                </View>
            ) : items.length === 0 ? (
                <View style={styles.emptyWrap}>
                    <EmptyState
                        icon="cards-outline"
                        title="No scans yet"
                        subtitle="Your scanned cards and market estimates will appear here"
                        actionLabel="Scan a Card"
                        actionVariant="primary"
                        actionIcon="camera"
                        onAction={() => navigation.navigate('Camera')}
                    />
                </View>
            ) : filteredItems.length === 0 ? (
                <View style={styles.emptyWrap}>
                    <EmptyState
                        icon="search"
                        title="No matching cards"
                        subtitle={`No scans match "${searchQuery.trim()}"`}
                        actionLabel="Clear Search"
                        actionVariant="secondary"
                        onAction={() => setSearchQuery('')}
                    />
                </View>
            ) : (
                <FlatList
                    data={filteredItems}
                    keyExtractor={(item) => item.id}
                    renderItem={({ item }) => (
                        <SwipeToDelete
                            isOpen={openId === item.id}
                            onWillOpen={() => setOpenId(item.id)}
                            onDelete={() => handleDelete(item)}
                        >
                            <HistoryItem
                                item={item}
                                colors={colors}
                                onPress={() => handleItemPress(item)}
                            />
                        </SwipeToDelete>
                    )}
                    ItemSeparatorComponent={() => <View style={styles.separator} />}
                    contentContainerStyle={styles.listContent}
                    initialNumToRender={10}
                    maxToRenderPerBatch={10}
                    windowSize={5}
                    refreshControl={
                        <RefreshControl
                            refreshing={isLoading}
                            onRefresh={handleRefresh}
                            tintColor={colors.primary}
                            colors={[colors.primary]}
                            progressBackgroundColor={colors.surface}
                        />
                    }
                    showsVerticalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                />
            )}
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    constrained: {
        maxWidth: 640,
        width: '100%',
        alignSelf: 'center',
    },
    confirmWrap: {
        maxWidth: 640,
        width: '100%',
        alignSelf: 'center',
        paddingHorizontal: SPACING.lg,
        paddingTop: SPACING.xs,
        paddingBottom: SPACING.sm,
    },
    confirmBanner: {
        borderWidth: 1,
        borderRadius: BORDER_RADIUS.md,
        padding: SPACING.md,
    },
    confirmCopy: {
        marginBottom: SPACING.sm + 2,
    },
    confirmTitle: {
        ...TYPOGRAPHY.presets.bodyStrong,
    },
    confirmSubtitle: {
        ...TYPOGRAPHY.presets.caption,
        marginTop: 2,
    },
    confirmActions: {
        flexDirection: 'row',
        gap: SPACING.sm,
    },
    confirmButton: {
        flex: 1,
    },
    controlsWrap: {
        maxWidth: 640,
        width: '100%',
        alignSelf: 'center',
        paddingHorizontal: SPACING.lg,
        paddingTop: SPACING.xs,
        paddingBottom: SPACING.sm,
        gap: SPACING.sm,
    },
    summaryBar: {
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1,
        borderRadius: BORDER_RADIUS.md,
        paddingHorizontal: SPACING.md,
        paddingVertical: SPACING.sm + 2,
    },
    summaryCell: {
        flex: 1,
    },
    summaryRight: {
        alignItems: 'flex-end',
    },
    summaryDivider: {
        width: 1,
        height: 26,
        marginHorizontal: SPACING.md,
    },
    summaryLabel: {
        ...TYPOGRAPHY.presets.microLabel,
    },
    summaryValue: {
        ...TYPOGRAPHY.presets.monoSemiBold,
        fontSize: TYPOGRAPHY.sizes.md,
        marginTop: 2,
    },
    searchBox: {
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1,
        borderRadius: BORDER_RADIUS.md,
        paddingHorizontal: SPACING.md,
        height: 44,
    },
    searchIcon: {
        marginRight: SPACING.sm,
    },
    searchInput: {
        flex: 1,
        fontFamily: TYPOGRAPHY.fontFamily.medium,
        fontSize: TYPOGRAPHY.sizes.sm + 1,
        height: '100%',
        ...Platform.select({
            web: { outlineStyle: 'none' },
            default: {},
        }),
    },
    loadingWrap: {
        maxWidth: 640,
        width: '100%',
        alignSelf: 'center',
        paddingHorizontal: SPACING.lg,
        paddingTop: SPACING.sm,
    },
    listContent: {
        maxWidth: 640,
        width: '100%',
        alignSelf: 'center',
        paddingHorizontal: SPACING.lg,
        paddingTop: SPACING.xs,
        paddingBottom: SPACING.xl,
    },
    separator: {
        height: SPACING.sm,
    },
    emptyWrap: {
        flex: 1,
        justifyContent: 'center',
        maxWidth: 640,
        width: '100%',
        alignSelf: 'center',
    },
});

export default HistoryScreen;
