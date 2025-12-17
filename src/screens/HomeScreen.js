// Home Screen - Minimal version for debugging
import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const HomeScreen = ({ navigation }) => {
    const handleStartScan = () => {
        navigation.navigate('Camera');
    };

    return (
        <SafeAreaView style={styles.container}>
            <View style={styles.header}>
                <Text style={styles.appTitle}>PokéPrice</Text>
                <Text style={styles.appSubtitle}>Scan & Price Your Cards</Text>
            </View>

            <View style={styles.mainActionContainer}>
                <TouchableOpacity
                    style={styles.scanButton}
                    onPress={handleStartScan}
                    activeOpacity={0.9}
                >
                    <Text style={styles.scanButtonText}>Start Scanning</Text>
                </TouchableOpacity>
            </View>

            <View style={styles.recentSection}>
                <Text style={styles.sectionTitle}>Recent Scans</Text>
                <Text style={styles.emptyStateText}>No scans yet</Text>
            </View>
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#FAFAFA',
    },
    header: {
        paddingHorizontal: 24,
        paddingTop: 32,
        paddingBottom: 16,
    },
    appTitle: {
        fontSize: 40,
        fontWeight: '800',
        color: '#1A1A1A',
        letterSpacing: -1,
    },
    appSubtitle: {
        fontSize: 16,
        color: '#666666',
        marginTop: 4,
    },
    mainActionContainer: {
        paddingHorizontal: 24,
        paddingVertical: 32,
    },
    scanButton: {
        backgroundColor: '#FF6B35',
        borderRadius: 24,
        paddingVertical: 48,
        paddingHorizontal: 24,
        alignItems: 'center',
    },
    scanButtonText: {
        fontSize: 24,
        fontWeight: '700',
        color: '#FFFFFF',
    },
    recentSection: {
        flex: 1,
        paddingHorizontal: 24,
    },
    sectionTitle: {
        fontSize: 18,
        fontWeight: '600',
        color: '#1A1A1A',
        marginBottom: 16,
    },
    emptyStateText: {
        fontSize: 16,
        color: '#999999',
        textAlign: 'center',
        marginTop: 32,
    },
});

export default HomeScreen;
