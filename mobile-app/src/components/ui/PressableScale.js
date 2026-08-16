import React, { useRef } from 'react';
import { Pressable, Animated, StyleSheet } from 'react-native';
import { MOTION } from '../../utils/constants';

// Standard tappable with a uniform scale-down spring so every press in the app feels the same
const PressableScale = ({
    children,
    onPress,
    onLongPress,
    disabled = false,
    scaleTo = MOTION.pressScale,
    style,
    containerStyle,
    ...props
}) => {
    const scale = useRef(new Animated.Value(1)).current;

    const handlePressIn = () => {
        Animated.spring(scale, {
            toValue: scaleTo,
            ...MOTION.spring,
        }).start();
    };

    const handlePressOut = () => {
        Animated.spring(scale, {
            toValue: 1,
            ...MOTION.spring,
        }).start();
    };

    const flatStyle = StyleSheet.flatten(style);
    const hasFlex = flatStyle && (flatStyle.flex !== undefined || flatStyle.flexGrow !== undefined);

    return (
        <Pressable
            onPress={onPress}
            onLongPress={onLongPress}
            onPressIn={handlePressIn}
            onPressOut={handlePressOut}
            disabled={disabled}
            accessibilityRole="button"
            style={({ pressed }) => [
                hasFlex && { flex: flatStyle.flex, flexGrow: flatStyle.flexGrow },
                containerStyle,
            ]}
            {...props}
        >
            <Animated.View
                style={[
                    style,
                    hasFlex && { width: '100%' },
                    { transform: [{ scale }] },
                    disabled && styles.disabled,
                ]}
            >
                {children}
            </Animated.View>
        </Pressable>
    );
};

const styles = StyleSheet.create({
    disabled: {
        opacity: 0.55,
    },
});

export default PressableScale;
