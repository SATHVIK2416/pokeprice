import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { HomeScreen, HistoryScreen, ProfileScreen } from '../screens';
import { PressableScale } from '../components/ui';
import { useHaptics } from '../hooks/useHaptics';
import { COLORS, SPACING, SHADOWS } from '../utils/constants';

const Tab = createBottomTabNavigator();

const TABS = {
    home: { name: 'HomeTab', label: 'Home', icon: 'home-outline', iconActive: 'home' },
    history: { name: 'HistoryTab', label: 'History', icon: 'time-outline', iconActive: 'time' },
    profile: { name: 'ProfileTab', label: 'Profile', icon: 'person-outline', iconActive: 'person' },
};

const TabButton = ({ tab, active, onPress }) => (
    <PressableScale
        onPress={onPress}
        containerStyle={styles.tabButtonContainer}
        style={styles.tabButton}
        accessibilityLabel={tab.label}
        accessibilityRole="tab"
        accessibilityState={{ selected: active }}
    >
        <Ionicons
            name={active ? tab.iconActive : tab.icon}
            size={22}
            color={active ? COLORS.primary : COLORS.textTertiary}
        />
        <Text style={[styles.tabLabel, active && styles.tabLabelActive]}>{tab.label}</Text>
    </PressableScale>
);

// Custom tab bar: Home · History · [Scan FAB] · Profile
const MainTabBar = ({ state, navigation }) => {
    const haptics = useHaptics();
    const activeRoute = state.routes[state.index].name;

    const select = (tab) => {
        haptics.selection();
        navigation.navigate(tab.name);
    };

    const openScanner = () => {
        haptics.light();
        // Camera lives in the root stack above the tabs; navigate bubbles up to it
        navigation.navigate('Camera');
    };

    return (
        <SafeAreaView style={styles.bar} edges={['bottom']}>
            <View style={styles.row}>
                <TabButton tab={TABS.home} active={activeRoute === TABS.home.name} onPress={() => select(TABS.home)} />
                <TabButton tab={TABS.history} active={activeRoute === TABS.history.name} onPress={() => select(TABS.history)} />
                <View style={styles.fabSlot}>
                    <PressableScale
                        onPress={openScanner}
                        scaleTo={0.9}
                        style={styles.fabOuter}
                        accessibilityLabel="Scan a card"
                    >
                        <LinearGradient
                            colors={[COLORS.gradientStart, COLORS.gradientEnd]}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 1 }}
                            style={styles.fab}
                        >
                            <Ionicons name="camera" size={26} color={COLORS.textInverse} />
                        </LinearGradient>
                    </PressableScale>
                </View>
                <TabButton tab={TABS.profile} active={activeRoute === TABS.profile.name} onPress={() => select(TABS.profile)} />
            </View>
        </SafeAreaView>
    );
};

export default function MainTabs() {
    return (
        <Tab.Navigator
            screenOptions={{
                headerShown: false,
            }}
            tabBar={(props) => <MainTabBar {...props} />}
        >
            <Tab.Screen name="HomeTab" component={HomeScreen} />
            <Tab.Screen name="HistoryTab" component={HistoryScreen} />
            <Tab.Screen name="ProfileTab" component={ProfileScreen} />
        </Tab.Navigator>
    );
}

const styles = StyleSheet.create({
    bar: {
        backgroundColor: COLORS.surface,
        borderTopWidth: 1,
        borderTopColor: COLORS.border,
    },
    row: {
        flexDirection: 'row',
        alignItems: 'center',
        height: 60,
    },
    tabButtonContainer: {
        flex: 1,
        height: '100%',
        justifyContent: 'center',
        alignItems: 'center',
    },
    tabButton: {
        flex: 1,
        width: '100%',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 6,
    },
    tabLabel: {
        fontSize: 11,
        fontWeight: '600',
        color: COLORS.textTertiary,
        marginTop: 2,
    },
    tabLabelActive: {
        color: COLORS.primary,
        fontWeight: '700',
    },
    fabSlot: {
        flex: 1,
        height: '100%',
        alignItems: 'center',
        justifyContent: 'center',
    },
    fabOuter: {
        width: 54,
        height: 54,
        borderRadius: 27,
        marginTop: -14,
        borderWidth: 3,
        borderColor: COLORS.surface,
        backgroundColor: COLORS.surface,
        ...SHADOWS.md,
    },
    fab: {
        width: '100%',
        height: '100%',
        borderRadius: 27,
        alignItems: 'center',
        justifyContent: 'center',
    },
});
