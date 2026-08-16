// History Screen - All past scans with pull-to-refresh and swipe-to-delete
import React, { useEffect, useState } from 'react';
import { View, StyleSheet, FlatList, RefreshControl, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { loadHistory, deleteScan, clearHistory } from '../store/historySlice';
import { HistoryItem } from '../components';
import { ScreenHeader, SkeletonList, EmptyState, SwipeToDelete, useToast } from '../components/ui';
import { useHaptics } from '../hooks/useHaptics';
import { COLORS, SPACING } from '../utils/constants';

const HistoryScreen = ({ navigation }) => {
    const dispatch = useDispatch();
    const haptics = useHaptics();
    const toast = useToast();
    const { items, isLoading } = useSelector((state) => state.history);
    const [openId, setOpenId] = useState(null);

    useEffect(() => {
        dispatch(loadHistory());
    }, [dispatch]);

    const handleItemPress = (item) => {
        navigation.navigate('Results', { scanResult: item });
    };

    const handleRefresh = () => {
        dispatch(loadHistory());
    };

    const handleDelete = async (item) => {
        setOpenId(null);
        haptics.warning();
        const result = await dispatch(deleteScan(item.id));
        if (deleteScan.rejected.match(result)) {
            toast('Could not delete scan', 'error');
        } else {
            toast('Scan deleted', 'success');
        }
    };

    const handleClearHistory = () => {
        Alert.alert(
            'Clear History',
            'Are you sure you want to clear all scan history? This cannot be undone.',
            [
                { text: 'Cancel', style: 'cancel' },
                {
                    text: 'Clear',
                    style: 'destructive',
                    onPress: async () => {
                        haptics.warning();
                        const result = await dispatch(clearHistory());
                        if (clearHistory.rejected.match(result)) {
                            toast('Could not clear history', 'error');
                        } else {
                            toast('History cleared', 'success');
                        }
                    },
                },
            ]
        );
    };

    return (
        <SafeAreaView style={styles.container} edges={['top']}>
            <ScreenHeader
                title="History"
                right={
                    items.length > 0
                        ? {
                              icon: 'trash-outline',
                              color: COLORS.error,
                              onPress: handleClearHistory,
                              accessibilityLabel: 'Clear all scans',
                          }
                        : null
                }
            />

            {isLoading && items.length === 0 ? (
                <SkeletonList count={6} />
            ) : items.length === 0 ? (
                <View style={styles.emptyWrap}>
                    <EmptyState
                        icon="albums-outline"
                        title="No scans yet"
                        subtitle="Your scanned cards will appear here"
                        actionLabel="Scan a Card"
                        onAction={() => navigation.navigate('Camera')}
                    />
                </View>
            ) : (
                <FlatList
                    data={items}
                    keyExtractor={(item) => item.id}
                    renderItem={({ item }) => (
                        <SwipeToDelete
                            isOpen={openId === item.id}
                            onWillOpen={() => setOpenId(item.id)}
                            onDelete={() => handleDelete(item)}
                        >
                            <HistoryItem
                                item={item}
                                onPress={() => handleItemPress(item)}
                            />
                        </SwipeToDelete>
                    )}
                    contentContainerStyle={styles.listContent}
                    refreshControl={
                        <RefreshControl
                            refreshing={isLoading}
                            onRefresh={handleRefresh}
                            tintColor={COLORS.primary}
                            colors={[COLORS.primary]}
                        />
                    }
                    showsVerticalScrollIndicator={false}
                />
            )}
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: COLORS.background,
    },
    listContent: {
        paddingHorizontal: SPACING.lg,
        paddingTop: SPACING.sm,
        paddingBottom: SPACING.xl,
    },
    emptyWrap: {
        flex: 1,
        justifyContent: 'center',
    },
});

export default HistoryScreen;
