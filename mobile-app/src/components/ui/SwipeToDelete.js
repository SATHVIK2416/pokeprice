import React, { useEffect, useRef } from 'react';
import { View, Animated, PanResponder, StyleSheet } from 'react-native';
import { BORDER_RADIUS } from '../../utils/constants';
import { useTheme } from '../../utils/theme';
import AppIcon from './AppIcon';
import PressableScale from './PressableScale';

const ACTION_WIDTH = 76;

// Swipe-left-to-reveal delete row. Parent controls which row is open via
// isOpen/onWillOpen so only one row is open at a time.
// Spacing between rows belongs on the list separator or row itself (no double marginBottom).
const SwipeToDelete = ({ children, onDelete, isOpen, onWillOpen, style }) => {
    const { colors } = useTheme();
    const translateX = useRef(new Animated.Value(0)).current;
    const dragStartValue = useRef(0);

    const snapTo = (value) => {
        Animated.spring(translateX, {
            toValue: value,
            tension: 340,
            friction: 26,
            useNativeDriver: true,
        }).start();
    };

    useEffect(() => {
        if (!isOpen) snapTo(0);
        else snapTo(-ACTION_WIDTH);
    }, [isOpen]);

    const panResponder = useRef(
        PanResponder.create({
            onMoveShouldSetPanResponder: (_, gesture) =>
                Math.abs(gesture.dx) > 8 && Math.abs(gesture.dy) < 12,
            onPanResponderGrant: () => {
                translateX.stopAnimation((v) => {
                    dragStartValue.current = v;
                });
            },
            onPanResponderMove: (_, gesture) => {
                const next = Math.min(
                    0,
                    Math.max(-ACTION_WIDTH - 24, dragStartValue.current + gesture.dx)
                );
                translateX.setValue(next);
            },
            onPanResponderRelease: (_, gesture) => {
                const opened = dragStartValue.current < -ACTION_WIDTH / 2;
                const shouldOpen =
                    dragStartValue.current + gesture.dx < -ACTION_WIDTH / 2 ||
                    (!opened && gesture.vx < -0.5);
                if (shouldOpen) {
                    snapTo(-ACTION_WIDTH);
                    onWillOpen && onWillOpen();
                } else {
                    snapTo(0);
                }
            },
        })
    ).current;

    const handleDelete = () => {
        snapTo(0);
        onDelete && onDelete();
    };

    return (
        <View style={[styles.container, style]}>
            <View style={styles.action}>
                <PressableScale
                    onPress={handleDelete}
                    style={[styles.deleteButton, { backgroundColor: colors.error }]}
                    accessibilityLabel="Delete scan"
                >
                    <AppIcon name="trash-2" size={20} color={colors.textInverse} />
                </PressableScale>
            </View>
            <Animated.View
                style={[
                    styles.content,
                    { backgroundColor: colors.background, transform: [{ translateX }] },
                ]}
                {...panResponder.panHandlers}
            >
                {children}
            </Animated.View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        position: 'relative',
        borderRadius: BORDER_RADIUS.md,
        overflow: 'hidden',
    },
    action: {
        ...StyleSheet.absoluteFillObject,
        alignItems: 'flex-end',
    },
    deleteButton: {
        width: ACTION_WIDTH,
        height: '100%',
        borderRadius: BORDER_RADIUS.md,
        alignItems: 'center',
        justifyContent: 'center',
    },
    content: {
        width: '100%',
    },
});

export default SwipeToDelete;
