// Home Screen - Landing tab with scan CTA and recent scans
import React, { useEffect } from 'react';
import { View, Text, StyleSheet, FlatList, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useDispatch, useSelector } from 'react-redux';
import { Ionicons } from '@expo/vector-icons';
import { useAuth, useUser } from '@clerk/clerk-expo';
import { loadHistory } from '../store/historySlice';
import { HistoryItem } from '../components';
import { PressableScale, SkeletonList, EmptyState } from '../components/ui';
import { useHaptics } from '../hooks/useHaptics';
import { COLORS, TYPOGRAPHY, SPACING, BORDER_RADIUS, SHADOWS } from '../utils/constants';

const HomeScreen = ({ navigation }) => {
    const dispatch = useDispatch();
    const haptics = useHaptics();
    const { items: historyItems, isLoading } = useSelector((state) => state.history);
    const { isSignedIn } = useAuth();
    const { user } = useUser();

    useEffect(() => {
        dispatch(loadHistory());
    }, [dispatch]);

    const recentScans = historyItems.slice(0, 3);
    const welcomeName = isSignedIn
        ? user?.firstName || user?.username || 'Trainer'
        : 'Trainer';

    const handleStartScan = () => {
        haptics.light();
        navigation.navigate('Camera');
    };

    const handleHistoryItemPress = (item) => {
        navigation.navigate('Results', { scanResult: item });
    };

    return (
        <SafeAreaView style={styles.container} edges={['top']}>
            {/* Header */}
            <View style={styles.header}>
                <View style={styles.headerRow}>
                    <Image
                        source={require('../../assets/icon.png')}
                        style={styles.logo}
                        resizeMode="contain"
                    />
                    <Text style={styles.appTitle}>PokéPrice</Text>
                </View>
                <Text style={styles.appSubtitle}>
                    {isSignedIn ? `Welcome back, ${welcomeName}!` : 'Scan & price your cards'}
                </Text>
            </View>

            {/* Scan CTA */}
            <View style={styles.ctaWrap}>
                <PressableScale
                    onPress={handleStartScan}
                    style={styles.ctaScale}
                    accessibilityLabel="Start scanning a card"
                >
                    <LinearGradient
                        colors={[COLORS.gradientStart, COLORS.gradientEnd]}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                        style={styles.cta}
                    >
                        <View style={styles.ctaTextWrap}>
                            <Text style={styles.ctaTitle}>Start Scanning</Text>
                            <Text style={styles.ctaSubtitle}>
                                Point your camera at any Pokémon card
                            </Text>
                        </View>
                        <View style={styles.ctaIcon}>
                            <Ionicons name="camera" size={28} color={COLORS.textInverse} />
                        </View>
                    </LinearGradient>
                </PressableScale>
            </View>

            {/* Recent scans */}
            <View style={styles.recentSection}>
                <Text style={styles.sectionTitle}>Recent Scans</Text>
                {isLoading && historyItems.length === 0 ? (
                    <SkeletonList count={3} />
                ) : recentScans.length > 0 ? (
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
                        showsVerticalScrollIndicator={false}
                    />
                ) : (
                    <EmptyState
                        icon="albums-outline"
                        title="No scans yet"
                        subtitle="Your recent scans will appear here"
                        actionLabel="Scan a Card"
                        onAction={handleStartScan}
                    />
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
        paddingTop: SPACING.lg,
        paddingBottom: SPACING.md,
    },
    headerRow: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    logo: {
        width: 32,
        height: 32,
        marginRight: SPACING.sm,
        borderRadius: 8,
    },
    appTitle: {
        fontSize: TYPOGRAPHY.sizes.xxl,
        fontWeight: '800',
        color: COLORS.textPrimary,
        letterSpacing: -0.8,
    },
    appSubtitle: {
        fontSize: TYPOGRAPHY.sizes.md,
        color: COLORS.textSecondary,
        marginTop: SPACING.xs,
    },
    ctaWrap: {
        paddingHorizontal: SPACING.lg,
        marginBottom: SPACING.xl,
    },
    ctaScale: {
        borderRadius: BORDER_RADIUS.lg,
        ...SHADOWS.lg,
    },
    cta: {
        borderRadius: BORDER_RADIUS.lg,
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: SPACING.xl,
        paddingHorizontal: SPACING.lg,
        overflow: 'hidden',
    },
    ctaTextWrap: {
        flex: 1,
    },
    ctaTitle: {
        fontSize: TYPOGRAPHY.sizes.xl,
        fontWeight: '800',
        color: COLORS.textInverse,
        letterSpacing: -0.3,
    },
    ctaSubtitle: {
        fontSize: TYPOGRAPHY.sizes.sm,
        color: COLORS.textInverse,
        opacity: 0.85,
        marginTop: SPACING.xs,
    },
    ctaIcon: {
        width: 56,
        height: 56,
        borderRadius: 28,
        backgroundColor: 'rgba(255, 255, 255, 0.22)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    recentSection: {
        flex: 1,
        paddingHorizontal: SPACING.lg,
    },
    sectionTitle: {
        fontSize: TYPOGRAPHY.sizes.md,
        fontWeight: '700',
        color: COLORS.textPrimary,
        marginBottom: SPACING.md,
    },
});

export default HomeScreen;
