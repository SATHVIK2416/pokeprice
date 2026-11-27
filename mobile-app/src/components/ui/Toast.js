import React, {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useRef,
    useState,
} from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TYPOGRAPHY, SPACING, BORDER_RADIUS, MOTION } from '../../utils/constants';
import { useTheme } from '../../utils/theme';
import AppIcon from './AppIcon';

const ToastContext = createContext(null);

// useToast() returns show(message, type) - type: 'success' | 'error' | 'info'
export const useToast = () => useContext(ToastContext);

export const ToastProvider = ({ children }) => {
    const { colors } = useTheme();
    const insets = useSafeAreaInsets();
    const [toast, setToast] = useState(null);
    const anim = useRef(new Animated.Value(0)).current;
    const hideTimer = useRef(null);

    const hide = useCallback(() => {
        Animated.timing(anim, {
            toValue: 0,
            duration: MOTION.duration.normal,
            useNativeDriver: true,
        }).start(() => setToast(null));
    }, [anim]);

    const show = useCallback(
        (message, type = 'info', duration = 2500) => {
            if (hideTimer.current) clearTimeout(hideTimer.current);
            setToast({ message, type });
            Animated.spring(anim, {
                toValue: 1,
                ...MOTION.springGentle,
            }).start();
            hideTimer.current = setTimeout(hide, duration);
        },
        [anim, hide]
    );

    useEffect(() => () => hideTimer.current && clearTimeout(hideTimer.current), []);

    const typeMeta = toast
        ? {
              success: { icon: 'check-circle', color: colors.success },
              error: { icon: 'alert-circle', color: colors.error },
              info: { icon: 'info', color: colors.info },
          }[toast.type] || { icon: 'info', color: colors.info }
        : null;

    const topPadding = Math.max(insets?.top || 0, SPACING.sm) + SPACING.sm;

    return (
        <ToastContext.Provider value={show}>
            {children}
            {toast && typeMeta ? (
                <View style={[styles.overlay, { paddingTop: topPadding }]} pointerEvents="box-none">
                    <Animated.View
                        style={[
                            styles.toast,
                            {
                                backgroundColor: colors.surface,
                                borderColor: colors.borderStrong,
                                opacity: anim,
                                transform: [
                                    {
                                        translateY: anim.interpolate({
                                            inputRange: [0, 1],
                                            outputRange: [-18, 0],
                                        }),
                                    },
                                ],
                            },
                        ]}
                    >
                        <AppIcon
                            name={typeMeta.icon}
                            size={18}
                            color={typeMeta.color}
                            style={styles.icon}
                        />
                        <Text style={[styles.message, { color: colors.textPrimary }]} numberOfLines={2}>
                            {toast.message}
                        </Text>
                    </Animated.View>
                </View>
            ) : null}
        </ToastContext.Provider>
    );
};

const styles = StyleSheet.create({
    overlay: {
        ...StyleSheet.absoluteFillObject,
        alignItems: 'center',
        justifyContent: 'flex-start',
        zIndex: 1000,
    },
    toast: {
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1,
        borderRadius: BORDER_RADIUS.md,
        paddingHorizontal: SPACING.md,
        paddingVertical: SPACING.sm + 3,
        marginHorizontal: SPACING.lg,
        maxWidth: 420,
    },
    icon: {
        marginRight: SPACING.sm,
    },
    message: {
        fontFamily: TYPOGRAPHY.fontFamily.semibold,
        fontSize: TYPOGRAPHY.sizes.sm,
        flexShrink: 1,
    },
});

export default ToastProvider;
