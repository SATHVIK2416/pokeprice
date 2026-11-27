import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { HomeScreen, HistoryScreen, ProfileScreen } from '../screens';
import { AppIcon, PressableScale } from '../components/ui';
import { useHaptics } from '../hooks/useHaptics';
import { BORDER_RADIUS, TYPOGRAPHY } from '../utils/constants';
import { useTheme } from '../utils/theme';

const Tab = createBottomTabNavigator();

const TABS = {
    home: { name: 'HomeTab', label: 'Home', icon: 'home' },
    history: { name: 'HistoryTab', label: 'History', icon: 'clock' },
    profile: { name: 'ProfileTab', label: 'Profile', icon: 'user' },
};

const TabButton = ({ tab, active, colors, onPress }) => {
    const tint = active ? colors.primaryText : colors.textTertiary;

    return (
        <PressableScale
            onPress={onPress}
            containerStyle={styles.tabButtonContainer}
            style={styles.tabButton}
            accessibilityLabel={tab.label}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
        >
            <View
                style={[
                    styles.activeIndicator,
                    { backgroundColor: active ? colors.primaryText : 'transparent' },
                ]}
            />
            <AppIcon name={tab.icon} size={20} color={tint} />
            <Text
                style={[
                    styles.tabLabel,
                    {
                        color: tint,
                        fontFamily: active
                            ? TYPOGRAPHY.fontFamily.bold
                            : TYPOGRAPHY.fontFamily.semibold,
                    },
                ]}
                numberOfLines={1}
            >
                {tab.label}
            </Text>
        </PressableScale>
    );
};

// Custom tab bar: Home · History · [Scan Trigger] · Profile
const MainTabBar = ({ state, navigation }) => {
    const haptics = useHaptics();
    const { colors } = useTheme();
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
        <SafeAreaView
            style={[
                styles.bar,
                {
                    backgroundColor: colors.surface,
                    borderTopColor: colors.border,
                },
            ]}
            edges={['bottom']}
        >
            <View style={styles.row}>
                <TabButton
                    tab={TABS.home}
                    active={activeRoute === TABS.home.name}
                    colors={colors}
                    onPress={() => select(TABS.home)}
                />
                <TabButton
                    tab={TABS.history}
                    active={activeRoute === TABS.history.name}
                    colors={colors}
                    onPress={() => select(TABS.history)}
                />
                <View style={styles.scanSlot}>
                    <PressableScale
                        onPress={openScanner}
                        scaleTo={0.94}
                        style={[
                            styles.scanFrame,
                            {
                                borderColor: colors.borderStrong,
                                backgroundColor: colors.surfaceAlt,
                            },
                        ]}
                        accessibilityLabel="Scan a card"
                        accessibilityRole="button"
                    >
                        <View
                            style={[
                                styles.scanButton,
                                { backgroundColor: colors.primary },
                            ]}
                        >
                            <AppIcon name="camera" size={20} color={colors.textInverse} />
                        </View>
                    </PressableScale>
                </View>
                <TabButton
                    tab={TABS.profile}
                    active={activeRoute === TABS.profile.name}
                    colors={colors}
                    onPress={() => select(TABS.profile)}
                />
            </View>
        </SafeAreaView>
    );
};

export default function MainTabs() {
    const { colors } = useTheme();

    return (
        <Tab.Navigator
            screenOptions={{
                headerShown: false,
                sceneStyle: { backgroundColor: colors.background },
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
        borderTopWidth: 1,
    },
    row: {
        flexDirection: 'row',
        alignItems: 'center',
        height: 62,
        maxWidth: 640,
        width: '100%',
        alignSelf: 'center',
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
    activeIndicator: {
        position: 'absolute',
        top: 0,
        width: 24,
        height: 2,
        borderRadius: BORDER_RADIUS.xs,
    },
    tabLabel: {
        fontSize: 11,
        letterSpacing: 0.1,
        marginTop: 3,
    },
    scanSlot: {
        flex: 1,
        height: '100%',
        alignItems: 'center',
        justifyContent: 'center',
    },
    scanFrame: {
        width: 48,
        height: 48,
        borderRadius: BORDER_RADIUS.round,
        borderWidth: 1,
        padding: 3,
        alignItems: 'center',
        justifyContent: 'center',
    },
    scanButton: {
        width: '100%',
        height: '100%',
        borderRadius: BORDER_RADIUS.round,
        alignItems: 'center',
        justifyContent: 'center',
    },
});
