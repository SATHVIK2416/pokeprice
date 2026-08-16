import { useMemo } from 'react';
import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';

// Haptics are only available on native devices; calls are safe no-ops on web
const enabled = Platform.OS === 'ios' || Platform.OS === 'android';

const run = (fn) => {
    if (enabled) fn().catch(() => { });
};

// One-liner tactile feedback: const haptics = useHaptics(); haptics.medium();
export function useHaptics() {
    return useMemo(
        () => ({
            light: () => run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
            medium: () => run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)),
            heavy: () => run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy)),
            selection: () => run(() => Haptics.selectionAsync()),
            success: () => run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
            warning: () => run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)),
            error: () => run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)),
        }),
        []
    );
}
