// Home Screen - Landing page with navigation options
import React, { useEffect } from 'react';
import {
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    SafeAreaView,
    StatusBar,
    FlatList,
    Dimensions,
} from 'react-native';
import { useDispatch, useSelector } from 'react-redux';
import { Ionicons } from '@expo/vector-icons';
import { loadHistory } from '../store/historySlice';
import { HistoryItem } from '../components';
import { COLORS, TYPOGRAPHY, SPACING, BORDER_RADIUS, SHADOWS } from '../utils/constants';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const HomeScreen = ({ navigation }) => {
    const dispatch = useDispatch();
    const { items: historyItems, isLoading } = useSelector((state) => state.history);

    useEffect(() => {
        dispatch(loadHistory());
    }, [dispatch]);

    const recentScans = historyItems.slice(0, 3);

    const handleStartScan = () => {
        navigation.navigate('Camera');
    };

    const handleViewHistory = () => {
        navigation.navigate('History');
    };

    const handleHistoryItemPress = (item) => {
        navigation.navigate('Results', { scanResult: item });
    };

    return (
        <SafeAreaView style={styles.container}>
            <StatusBar barStyle="dark-content" backgroundColor={COLORS.background} />

            {/* Header */}
            <View style={styles.header}>
                <Text style={styles.appTitle}>PokéPrice</Text>
                <Text style={styles.appSubtitle}>Scan & Price Your Cards</Text>
            </View>

            {/* Main action button */}
            <View style={styles.mainActionContainer}>
                <TouchableOpacity
                    style={styles.scanButton}
                    onPress={handleStartScan}
                    activeOpacity={0.9}
                >
                    <View style={styles.scanButtonInner}>
                        <Ionicons name="camera" size={48} color={COLORS.textInverse} />
                        <Text style={styles.scanButtonText}>Start Scanning</Text>
                        <Text style={styles.scanButtonSubtext}>
                            Capture or upload a Pokémon card
                        </Text>
                    </View>
                </TouchableOpacity>
            </View>

            {/* Recent scans */}
            <View style={styles.recentSection}>
                <View style={styles.sectionHeader}>
                    <Text style={styles.sectionTitle}>Recent Scans</Text>
                    {historyItems.length > 0 && (
                        <TouchableOpacity onPress={handleViewHistory}>
                            <Text style={styles.viewAllText}>View All</Text>
                        </TouchableOpacity>
                    )}
                </View>

                {recentScans.length > 0 ? (
                    <FlatList
                        data={recentScans}
                        keyExtractor={(item) => item.id}
                        renderItem={({ item }) => (
                            <HistoryItem
                                item={item}
                                onPress={() => handleHistoryItemPress(item)}
                            />
                        )}
                        scrollEnabled={false}
                    />
                ) : (
                    <View style={styles.emptyState}>
                        <Ionicons name="albums-outline" size={48} color={COLORS.textTertiary} />
                        <Text style={styles.emptyStateText}>No scans yet</Text>
                        <Text style={styles.emptyStateSubtext}>
                            Scan your first card to get started
                        </Text>
                    </View>
                )}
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
        paddingHorizontal: SPACING.lg,
        paddingTop: SPACING.xl,
        paddingBottom: SPACING.md,
    },
    appTitle: {
        fontSize: TYPOGRAPHY.sizes.display,
        fontWeight: '800',
        color: COLORS.textPrimary,
        letterSpacing: -1,
    },
    appSubtitle: {
        fontSize: TYPOGRAPHY.sizes.md,
        color: COLORS.textSecondary,
        marginTop: SPACING.xs,
    },
    mainActionContainer: {
        paddingHorizontal: SPACING.lg,
        paddingVertical: SPACING.xl,
    },
    scanButton: {
        backgroundColor: COLORS.primary,
        borderRadius: BORDER_RADIUS.xl,
        overflow: 'hidden',
        ...SHADOWS.lg,
    },
    scanButtonInner: {
        paddingVertical: SPACING.xxl,
        paddingHorizontal: SPACING.lg,
        alignItems: 'center',
    },
    scanButtonText: {
        fontSize: TYPOGRAPHY.sizes.xl,
        fontWeight: '700',
        color: COLORS.textInverse,
        marginTop: SPACING.md,
    },
    scanButtonSubtext: {
        fontSize: TYPOGRAPHY.sizes.sm,
        color: COLORS.textInverse,
        opacity: 0.8,
        marginTop: SPACING.xs,
    },
    recentSection: {
        flex: 1,
        paddingHorizontal: SPACING.lg,
    },
    sectionHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: SPACING.md,
    },
    sectionTitle: {
        fontSize: TYPOGRAPHY.sizes.lg,
        fontWeight: '600',
        color: COLORS.textPrimary,
    },
    viewAllText: {
        fontSize: TYPOGRAPHY.sizes.sm,
        fontWeight: '600',
        color: COLORS.primary,
    },
    emptyState: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: SPACING.xxl,
    },
    emptyStateText: {
        fontSize: TYPOGRAPHY.sizes.md,
        fontWeight: '600',
        color: COLORS.textSecondary,
        marginTop: SPACING.md,
    },
    emptyStateSubtext: {
        fontSize: TYPOGRAPHY.sizes.sm,
        color: COLORS.textTertiary,
        marginTop: SPACING.xs,
    },
});

export default HomeScreen;
