import React, { useEffect, useRef } from 'react';
import { View, Animated, PanResponder, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, BORDER_RADIUS, SPACING } from '../../utils/constants';
import PressableScale from './PressableScale';

const ACTION_WIDTH = 76;

// Swipe-left-to-reveal delete row. Parent controls which row is open via
// isOpen/onWillOpen so only one row is open at a time.
const SwipeToDelete = ({ children, onDelete, isOpen, onWillOpen }) => {
    const translateX = useRef(new Animated.Value(0)).current;
    const dragStartValue = useRef(0);

    const snapTo = (value) => {
        Animated.spring(translateX, {
            toValue: value,
            tension: 300,
            friction: 25,
            useNativeDriver: true,
        }).start();
    };

    useEffect(() => {
        if (!isOpen) snapTo(0);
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
        <View style={styles.container}>
            <View style={styles.action}>
                <PressableScale
                    onPress={handleDelete}
                    style={styles.deleteButton}
                    accessibilityLabel="Delete scan"
                >
                    <Ionicons name="trash-outline" size={22} color={COLORS.textInverse} />
                </PressableScale>
            </View>
            <Animated.View
                style={[styles.content, { transform: [{ translateX }] }]}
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
        marginBottom: SPACING.sm,
    },
    action: {
        ...StyleSheet.absoluteFillObject,
        alignItems: 'flex-end',
    },
    deleteButton: {
        width: ACTION_WIDTH,
        height: '100%',
        backgroundColor: COLORS.error,
        borderRadius: BORDER_RADIUS.md,
        alignItems: 'center',
        justifyContent: 'center',
    },
    content: {
        backgroundColor: COLORS.background,
    },
});

export default SwipeToDelete;
