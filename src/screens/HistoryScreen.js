// History Screen - Displays all past scans
import React, { useEffect } from 'react';
import {
    View,
    Text,
    StyleSheet,
    FlatList,
    TouchableOpacity,
    Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';
import { Ionicons } from '@expo/vector-icons';
import { loadHistory, clearHistory } from '../store/historySlice';
import { HistoryItem } from '../components';
import { COLORS, TYPOGRAPHY, SPACING } from '../utils/constants';

const HistoryScreen = ({ navigation }) => {
    const dispatch = useDispatch();
    const { items, isLoading } = useSelector((state) => state.history);

    useEffect(() => {
        dispatch(loadHistory());
    }, [dispatch]);

    const handleItemPress = (item) => {
        navigation.navigate('Results', { scanResult: item });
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
                    onPress: () => dispatch(clearHistory()),
                },
            ]
        );
    };

    const handleGoBack = () => {
        navigation.goBack();
    };

    return (
        <SafeAreaView style={styles.container}>
            {/* Header */}
            <View style={styles.header}>
                <TouchableOpacity style={styles.headerButton} onPress={handleGoBack}>
                    <Ionicons name="arrow-back" size={24} color={COLORS.textPrimary} />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>Scan History</Text>
                {items.length > 0 ? (
                    <TouchableOpacity style={styles.headerButton} onPress={handleClearHistory}>
                        <Ionicons name="trash-outline" size={22} color={COLORS.error} />
                    </TouchableOpacity>
                ) : (
                    <View style={styles.headerButton} />
                )}
            </View>

            {/* Content */}
            {items.length > 0 ? (
                <FlatList
                    data={items}
                    keyExtractor={(item) => item.id}
                    renderItem={({ item }) => (
                        <HistoryItem item={item} onPress={() => handleItemPress(item)} />
                    )}
                    contentContainerStyle={styles.listContent}
                    showsVerticalScrollIndicator={false}
                />
            ) : (
                <View style={styles.emptyContainer}>
                    <Ionicons name="albums-outline" size={64} color={COLORS.textTertiary} />
                    <Text style={styles.emptyTitle}>No History Yet</Text>
                    <Text style={styles.emptyText}>
                        Your scanned cards will appear here
                    </Text>
                    <TouchableOpacity
                        style={styles.scanButton}
                        onPress={() => navigation.navigate('Camera')}
                    >
                        <Ionicons name="camera" size={20} color={COLORS.textInverse} />
                        <Text style={styles.scanButtonText}>Start Scanning</Text>
                    </TouchableOpacity>
                </View>
            )}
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
    listContent: {
        paddingHorizontal: SPACING.lg,
        paddingTop: SPACING.sm,
        paddingBottom: SPACING.xl,
    },
    emptyContainer: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        padding: SPACING.xl,
    },
    emptyTitle: {
        fontSize: TYPOGRAPHY.sizes.lg,
        fontWeight: '600',
        color: COLORS.textSecondary,
        marginTop: SPACING.lg,
    },
    emptyText: {
        fontSize: TYPOGRAPHY.sizes.md,
        color: COLORS.textTertiary,
        marginTop: SPACING.xs,
        marginBottom: SPACING.xl,
        textAlign: 'center',
    },
    scanButton: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: COLORS.primary,
        paddingHorizontal: SPACING.xl,
        paddingVertical: SPACING.md,
        borderRadius: 999,
        gap: SPACING.sm,
    },
    scanButtonText: {
        fontSize: TYPOGRAPHY.sizes.md,
        fontWeight: '600',
        color: COLORS.textInverse,
    },
});

export default HistoryScreen;
