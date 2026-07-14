// Home Screen - Landing page with navigation options
import React, { useEffect, useRef } from 'react';
import {
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    FlatList,
    Dimensions,
    Image,
    Animated,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useDispatch, useSelector } from 'react-redux';
import { Ionicons } from '@expo/vector-icons';
import { useAuth, useUser } from '@clerk/clerk-expo';
import { loadHistory } from '../store/historySlice';
import { HistoryItem } from '../components';
import { COLORS, TYPOGRAPHY, SPACING, BORDER_RADIUS, SHADOWS } from '../utils/constants';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const HomeScreen = ({ navigation }) => {
    const dispatch = useDispatch();
    const { items: historyItems, isLoading } = useSelector((state) => state.history);
    const { isGuest } = useSelector((state) => state.auth);
    const { isSignedIn } = useAuth();
    const { user } = useUser();
    const isAuthenticated = isSignedIn;

    const scanScaleAnim = useRef(new Animated.Value(1)).current;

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

    const handleProfilePress = () => {
        if (isAuthenticated) {
            navigation.navigate('Profile');
        } else {
            navigation.navigate('Login');
        }
    };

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

    return (
        <SafeAreaView style={styles.container}>
            {/* Header */}
            <View style={styles.header}>
                <View style={styles.headerRow}>
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                        <Image source={require('../../assets/icon.png')} style={{ width: 36, height: 36, marginRight: 8, borderRadius: 8 }} resizeMode="contain" />
                        <Text style={styles.appTitle}>PokéPrice</Text>
                    </View>
                    <TouchableOpacity onPress={handleProfilePress} style={styles.profileButton}>
                        <Ionicons
                            name={isAuthenticated ? "person-circle" : "person-circle-outline"}
                            size={32}
                            color={isAuthenticated ? COLORS.primary : COLORS.textSecondary}
                        />
                    </TouchableOpacity>
                </View>
                <Text style={styles.appSubtitle}>
                    {isAuthenticated ? `Welcome, ${user?.firstName || user?.username || 'Trainer'}!` : 'Scan & Price Your Cards'}
                </Text>
            </View>

            {/* Main action button */}
            <View style={styles.mainActionContainer}>
                <TouchableOpacity
                    onPress={handleStartScan}
                    onPressIn={handleScanPressIn}
                    onPressOut={handleScanPressOut}
                    activeOpacity={0.95}
                >
                    <Animated.View style={{ transform: [{ scale: scanScaleAnim }] }}>
                        <LinearGradient
                            colors={[COLORS.primary, COLORS.accent]}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 1 }}
                            style={styles.scanButton}
                        >
                            <View style={styles.scanButtonInner}>
                                <Ionicons name="camera" size={48} color={COLORS.textInverse} />
                                <Text style={styles.scanButtonText}>Start Scanning</Text>
                                <Text style={styles.scanButtonSubtext}>
                                    Capture or upload a Pokémon card
                                </Text>
                            </View>
                        </LinearGradient>
                    </Animated.View>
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
    headerRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    appTitle: {
        fontSize: TYPOGRAPHY.sizes.display,
        fontWeight: '800',
        color: COLORS.textPrimary,
        letterSpacing: -1,
    },
    profileButton: {
        padding: SPACING.xs,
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
