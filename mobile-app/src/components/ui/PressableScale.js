import React, { useRef } from 'react';
import { Pressable, Animated, StyleSheet } from 'react-native';
import { MOTION } from '../../utils/constants';

// Standard tappable with crisp mechanical press scale (0.98)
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

    const flatStyle = StyleSheet.flatten(style) || {};
    const flatContainerStyle = StyleSheet.flatten(containerStyle);
    const {
        flex,
        flexGrow,
        flexShrink,
        flexBasis,
        alignSelf,
        ...innerStyle
    } = flatStyle;

    const hasFlex =
        (flex !== undefined && flex !== 0) ||
        (flexGrow !== undefined && flexGrow > 0) ||
        flexBasis !== undefined;

    const outerLayoutStyle = {};
    if (flex !== undefined) outerLayoutStyle.flex = flex;
    if (flexGrow !== undefined) outerLayoutStyle.flexGrow = flexGrow;
    if (flexShrink !== undefined) outerLayoutStyle.flexShrink = flexShrink;
    if (flexBasis !== undefined) outerLayoutStyle.flexBasis = flexBasis;
    if (alignSelf !== undefined) outerLayoutStyle.alignSelf = alignSelf;
    const hasOuterLayout = Object.keys(outerLayoutStyle).length > 0;

    const shouldFillWidth = hasFlex || alignSelf === 'stretch';
    const shouldFillHeight =
        hasFlex &&
        flatStyle.height === undefined &&
        flatContainerStyle?.height !== undefined;

    return (
        <Pressable
            onPress={onPress}
            onLongPress={onLongPress}
            onPressIn={handlePressIn}
            onPressOut={handlePressOut}
            disabled={disabled}
            accessibilityRole="button"
            style={[
                hasOuterLayout && outerLayoutStyle,
                containerStyle,
            ]}
            {...props}
        >
            <Animated.View
                style={[
                    innerStyle,
                    shouldFillWidth && styles.fullWidth,
                    shouldFillHeight && styles.fullHeight,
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
    fullWidth: {
        width: '100%',
    },
    fullHeight: {
        height: '100%',
    },
    disabled: {
        opacity: 0.55,
    },
});

export default PressableScale;
