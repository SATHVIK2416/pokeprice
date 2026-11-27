// Processing Screen - Card slab scan hairline, pipeline stages, and actionable recovery
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
    View,
    Text,
    Image,
    StyleSheet,
    Animated,
    Easing,
    useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useDispatch, useSelector } from 'react-redux';
import { useAuth } from '@clerk/clerk-expo';
import { performScan, cancelActiveScan } from '../store/scanSlice';
import { ProgressIndicator } from '../components';
import { ScreenHeader, AppButton, AppIcon } from '../components/ui';
import { useHaptics } from '../hooks/useHaptics';
import {
    CARD_ASPECT_RATIO,
    TYPOGRAPHY,
    SPACING,
    BORDER_RADIUS,
} from '../utils/constants';
import { useTheme } from '../utils/theme';

const PIPELINE_STAGES = [
    'Isolating card frame…',
    'Matching artwork & set code…',
    'Fetching market comps…',
];

const ProcessingScreen = ({ navigation }) => {
    const dispatch = useDispatch();
    const haptics = useHaptics();
    const { userId } = useAuth();
    const { colors, isDark } = useTheme();
    const { width, height } = useWindowDimensions();
    const { currentImage, status, uploadProgress, error, result } = useSelector(
        (state) => state.scan
    );

    const [stageIndex, setStageIndex] = useState(0);

    const { previewWidth, previewHeight } = useMemo(() => {
        const maxFromHeight = Math.max(140, (height - 380) * CARD_ASPECT_RATIO);
        const w = Math.min(width * 0.52, maxFromHeight, 224);
        return {
            previewWidth: w,
            previewHeight: w / CARD_ASPECT_RATIO,
        };
    }, [width, height]);

    const scanLineAnim = useRef(new Animated.Value(0)).current;
    const hasSignalledError = useRef(false);

    // Start scan when screen mounts with an image ready
    useEffect(() => {
        if (currentImage && status === 'idle') {
            dispatch(performScan({ imageUri: currentImage, userId: userId || undefined }));
        }
    }, [currentImage, status, dispatch, userId]);

    // Abort active upload if the user leaves mid-scan (no background upload)
    useEffect(() => {
        return () => {
            dispatch(cancelActiveScan());
        };
    }, [dispatch]);

    // Navigate to results when scan completes
    useEffect(() => {
        if (status === 'success' && result) {
            haptics.success();
            navigation.replace('Results', { scanResult: result });
        }
    }, [status, result, navigation, haptics]);

    // Tactile feedback the first time an error appears
    useEffect(() => {
        if (status === 'error' && !hasSignalledError.current) {
            hasSignalledError.current = true;
            haptics.error();
        }
        if (status !== 'error') {
            hasSignalledError.current = false;
        }
    }, [status, haptics]);

    // Track real pipeline stages across upload and server inference
    useEffect(() => {
        if (status === 'preprocessing' || status === 'idle') {
            setStageIndex(0);
            return undefined;
        }
        if (status === 'uploading') {
            if (uploadProgress < 100) {
                setStageIndex(0);
                return undefined;
            }
            setStageIndex(1);
            const timer = setTimeout(() => {
                setStageIndex(2);
            }, 1100);
            return () => clearTimeout(timer);
        }
        return undefined;
    }, [status, uploadProgress]);

    // Clean 1.5px horizontal scan hairline sweep
    useEffect(() => {
        if (status !== 'error') {
            const loop = Animated.loop(
                Animated.sequence([
                    Animated.timing(scanLineAnim, {
                        toValue: 1,
                        duration: 1700,
                        easing: Easing.inOut(Easing.quad),
                        useNativeDriver: true,
                    }),
                    Animated.timing(scanLineAnim, {
                        toValue: 0,
                        duration: 1700,
                        easing: Easing.inOut(Easing.quad),
                        useNativeDriver: true,
                    }),
                ])
            );
            loop.start();
            return () => loop.stop();
        }
        scanLineAnim.setValue(0);
        return undefined;
    }, [status, scanLineAnim]);

    const handleCancel = () => {
        dispatch(cancelActiveScan());
        navigation.goBack();
    };

    const handleRetry = () => {
        if (currentImage) {
            setStageIndex(0);
            dispatch(performScan({ imageUri: currentImage, userId: userId || undefined }));
        }
    };

    const translateY = scanLineAnim.interpolate({
        inputRange: [0, 1],
        outputRange: [0, Math.max(0, previewHeight - 2)],
    });

    const activeStatusLabel = PIPELINE_STAGES[stageIndex] || PIPELINE_STAGES[0];
    const progressValue = status === 'uploading' ? uploadProgress : 0;

    return (
        <SafeAreaView
            style={[styles.container, { backgroundColor: colors.background }]}
            edges={['top', 'bottom']}
        >
            <StatusBar style={isDark ? 'light' : 'dark'} />
            <View style={[styles.headerOuter, { borderBottomColor: colors.border }]}>
                <ScreenHeader
                    title="Scanning"
                    style={styles.headerInner}
                    right={{
                        icon: 'close',
                        onPress: handleCancel,
                        accessibilityLabel: 'Cancel scan',
                    }}
                />
            </View>

            <View style={styles.content}>
                {/* 1px-bordered surfaceAlt card preview mat */}
                {currentImage ? (
                    <View
                        style={[
                            styles.previewMat,
                            {
                                backgroundColor: colors.surfaceAlt,
                                borderColor: colors.border,
                            },
                        ]}
                    >
                        <View
                            style={[
                                styles.previewFrame,
                                {
                                    width: previewWidth,
                                    height: previewHeight,
                                    backgroundColor: colors.surface,
                                    borderColor: colors.borderStrong,
                                },
                            ]}
                        >
                            <Image
                                source={{ uri: currentImage }}
                                style={styles.previewImage}
                                resizeMode="cover"
                            />
                            {status !== 'error' ? (
                                <Animated.View
                                    style={[
                                        styles.scanHairline,
                                        {
                                            backgroundColor: colors.primary,
                                            transform: [{ translateY }],
                                        },
                                    ]}
                                />
                            ) : null}
                        </View>
                    </View>
                ) : null}

                {/* Pipeline telemetry or actionable error recovery */}
                <View style={styles.statusSection}>
                    {status === 'error' ? (
                        <View
                            style={[
                                styles.errorCard,
                                {
                                    backgroundColor: colors.surface,
                                    borderColor: colors.border,
                                },
                            ]}
                        >
                            <View
                                style={[
                                    styles.errorIconBox,
                                    { backgroundColor: colors.errorSubtle },
                                ]}
                            >
                                <AppIcon
                                    name="alert-circle"
                                    size={20}
                                    color={colors.error}
                                />
                            </View>
                            <Text style={[styles.errorTitle, { color: colors.textPrimary }]}>
                                Scan couldn&apos;t complete
                            </Text>
                            <Text style={[styles.errorText, { color: colors.textSecondary }]}>
                                {error || 'Unable to match this photo to a card record.'}
                            </Text>

                            <View
                                style={[
                                    styles.tipBox,
                                    {
                                        backgroundColor: colors.surfaceAlt,
                                        borderColor: colors.border,
                                    },
                                ]}
                            >
                                <Text style={[styles.tipText, { color: colors.textSecondary }]}>
                                    Use even lighting on a matte surface with the full card visible
                                </Text>
                            </View>

                            <View style={styles.errorActions}>
                                <AppButton
                                    title="Try Again"
                                    icon="refresh"
                                    onPress={handleRetry}
                                    size="md"
                                />
                                <AppButton
                                    title="Retake Photo"
                                    icon="camera"
                                    variant="secondary"
                                    onPress={handleCancel}
                                    size="md"
                                />
                            </View>
                        </View>
                    ) : (
                        <View style={styles.progressBlock}>
                            <ProgressIndicator
                                progress={progressValue}
                                status={activeStatusLabel}
                            />

                            <View style={styles.stageList}>
                                {PIPELINE_STAGES.map((label, idx) => {
                                    const isDone = idx < stageIndex;
                                    const isCurrent = idx === stageIndex;
                                    return (
                                        <View key={label} style={styles.stageRow}>
                                            <View style={styles.stageMarker}>
                                                {isDone ? (
                                                    <AppIcon
                                                        name="check"
                                                        size={13}
                                                        color={colors.success}
                                                    />
                                                ) : (
                                                    <View
                                                        style={[
                                                            styles.stageDot,
                                                            {
                                                                backgroundColor: isCurrent
                                                                    ? colors.primary
                                                                    : colors.borderStrong,
                                                            },
                                                        ]}
                                                    />
                                                )}
                                            </View>
                                            <Text
                                                style={[
                                                    styles.stageLabel,
                                                    {
                                                        color:
                                                            isDone || isCurrent
                                                                ? colors.textPrimary
                                                                : colors.textTertiary,
                                                    },
                                                ]}
                                            >
                                                {label}
                                            </Text>
                                        </View>
                                    );
                                })}
                            </View>
                        </View>
                    )}
                </View>
            </View>

            <View style={styles.footer}>
                <Text style={[styles.footerText, { color: colors.textTertiary }]}>
                    {status === 'error'
                        ? 'Check lighting and framing before retrying'
                        : 'ConvNeXt visual match · OCR verification · market lookup'}
                </Text>
            </View>
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    headerOuter: {
        width: '100%',
        borderBottomWidth: 1,
    },
    headerInner: {
        width: '100%',
        maxWidth: 640,
        alignSelf: 'center',
    },
    content: {
        flex: 1,
        width: '100%',
        maxWidth: 640,
        alignSelf: 'center',
        paddingHorizontal: SPACING.lg,
        justifyContent: 'center',
        alignItems: 'center',
    },
    previewMat: {
        padding: SPACING.sm,
        borderRadius: BORDER_RADIUS.lg,
        borderWidth: 1,
        marginBottom: SPACING.xl,
    },
    previewFrame: {
        borderRadius: BORDER_RADIUS.sm,
        borderWidth: 1,
        overflow: 'hidden',
        position: 'relative',
    },
    previewImage: {
        width: '100%',
        height: '100%',
    },
    scanHairline: {
        position: 'absolute',
        left: 0,
        right: 0,
        height: 1.5,
    },
    statusSection: {
        width: '100%',
        alignItems: 'center',
    },
    progressBlock: {
        width: '100%',
        alignItems: 'center',
    },
    stageList: {
        width: '100%',
        maxWidth: 320,
        marginTop: SPACING.md + 4,
        gap: SPACING.xs + 2,
    },
    stageRow: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    stageMarker: {
        width: 18,
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: SPACING.sm,
    },
    stageDot: {
        width: 6,
        height: 6,
        borderRadius: BORDER_RADIUS.round,
    },
    stageLabel: {
        ...TYPOGRAPHY.presets.caption,
    },
    errorCard: {
        width: '100%',
        maxWidth: 340,
        borderRadius: BORDER_RADIUS.lg,
        borderWidth: 1,
        padding: SPACING.lg,
        alignItems: 'center',
    },
    errorIconBox: {
        width: 40,
        height: 40,
        borderRadius: BORDER_RADIUS.md,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: SPACING.sm + 4,
    },
    errorTitle: {
        ...TYPOGRAPHY.presets.h2,
        textAlign: 'center',
        marginBottom: SPACING.xs,
    },
    errorText: {
        ...TYPOGRAPHY.presets.caption,
        textAlign: 'center',
        marginBottom: SPACING.md,
    },
    tipBox: {
        width: '100%',
        borderRadius: BORDER_RADIUS.sm,
        borderWidth: 1,
        paddingVertical: SPACING.sm,
        paddingHorizontal: SPACING.sm + 4,
        marginBottom: SPACING.md,
    },
    tipText: {
        ...TYPOGRAPHY.presets.caption,
        textAlign: 'center',
    },
    errorActions: {
        width: '100%',
        gap: SPACING.sm,
    },
    footer: {
        width: '100%',
        maxWidth: 640,
        alignSelf: 'center',
        paddingHorizontal: SPACING.lg,
        paddingBottom: SPACING.md,
        alignItems: 'center',
    },
    footerText: {
        ...TYPOGRAPHY.presets.caption,
        textAlign: 'center',
    },
});

export default ProcessingScreen;
