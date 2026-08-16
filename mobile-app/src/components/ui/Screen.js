import React from 'react';
import { View, ScrollView, KeyboardAvoidingView, StyleSheet, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { COLORS, SPACING } from '../../utils/constants';

// Shared screen wrapper: safe-area aware, optional scroll + keyboard avoidance,
// consistent background. Fixes keyboard clipping when used with scroll + keyboardAvoid.
const Screen = ({
    children,
    scroll = false,
    padded = false,
    keyboardAvoid = false,
    edges = ['top'],
    style,
    contentContainerStyle,
    refreshControl,
    ...props
}) => {
    const body = scroll ? (
        <ScrollView
            style={styles.flex}
            contentContainerStyle={[
                padded && styles.padded,
                styles.scrollContent,
                contentContainerStyle,
            ]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            refreshControl={refreshControl}
            {...props}
        >
            {children}
        </ScrollView>
    ) : (
        <View style={[styles.flex, padded && styles.padded, style]} {...props}>
            {children}
        </View>
    );

    return (
        <SafeAreaView style={styles.container} edges={edges}>
            {keyboardAvoid ? (
                <KeyboardAvoidingView
                    style={styles.flex}
                    behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                >
                    {body}
                </KeyboardAvoidingView>
            ) : (
                body
            )}
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: COLORS.background,
    },
    flex: {
        flex: 1,
    },
    padded: {
        padding: SPACING.lg,
    },
    scrollContent: {
        flexGrow: 1,
    },
});

export default Screen;
