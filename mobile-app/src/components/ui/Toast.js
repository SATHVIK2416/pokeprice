import React, {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useRef,
    useState,
} from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, TYPOGRAPHY, SPACING, BORDER_RADIUS, SHADOWS } from '../../utils/constants';

const ToastContext = createContext(null);

// useToast() returns show(message, type) - type: 'success' | 'error' | 'info'
export const useToast = () => useContext(ToastContext);

const TYPE_STYLES = {
    success: { icon: 'checkmark-circle', color: COLORS.success },
    error: { icon: 'alert-circle', color: COLORS.error },
    info: { icon: 'information-circle', color: COLORS.info },
};

export const ToastProvider = ({ children }) => {
    const [toast, setToast] = useState(null);
    const anim = useRef(new Animated.Value(0)).current;
    const hideTimer = useRef(null);

    const hide = useCallback(() => {
        Animated.timing(anim, {
            toValue: 0,
            duration: 250,
            useNativeDriver: true,
        }).start(() => setToast(null));
    }, [anim]);

    const show = useCallback(
        (message, type = 'info', duration = 2500) => {
            if (hideTimer.current) clearTimeout(hideTimer.current);
            setToast({ message, type });
            Animated.spring(anim, {
                toValue: 1,
                tension: 200,
                friction: 20,
                useNativeDriver: true,
            }).start();
            hideTimer.current = setTimeout(hide, duration);
        },
        [anim, hide]
    );

    useEffect(() => () => hideTimer.current && clearTimeout(hideTimer.current), []);

    const typeStyle = toast ? TYPE_STYLES[toast.type] || TYPE_STYLES.info : null;

    return (
        <ToastContext.Provider value={show}>
            {children}
            {toast && typeStyle && (
                <View style={styles.overlay} pointerEvents="box-none">
                    <Animated.View
                        style={[
                            styles.toast,
                            {
                                opacity: anim,
                                transform: [
                                    {
                                        translateY: anim.interpolate({
                                            inputRange: [0, 1],
                                            outputRange: [-24, 0],
                                        }),
                                    },
                                ],
                            },
                        ]}
                    >
                        <Ionicons
                            name={typeStyle.icon}
                            size={20}
                            color={typeStyle.color}
                            style={styles.icon}
                        />
                        <Text style={styles.message}>{toast.message}</Text>
                    </Animated.View>
                </View>
            )}
        </ToastContext.Provider>
    );
};

const styles = StyleSheet.create({
    overlay: {
        ...StyleSheet.absoluteFillObject,
        alignItems: 'center',
        justifyContent: 'flex-start',
        paddingTop: SPACING.xl,
    },
    toast: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: COLORS.surface,
        borderRadius: BORDER_RADIUS.round,
        paddingHorizontal: SPACING.lg,
        paddingVertical: SPACING.sm + 2,
        marginHorizontal: SPACING.lg,
        ...SHADOWS.lg,
    },
    icon: {
        marginRight: SPACING.sm,
    },
    message: {
        fontSize: TYPOGRAPHY.sizes.sm,
        fontWeight: '600',
        color: COLORS.textPrimary,
    },
});

export default ToastProvider;
