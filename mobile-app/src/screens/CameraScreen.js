// Camera Screen - Matte viewfinder optics with gallery fallback on denied permissions
import React, { useState, useRef, useEffect } from 'react';
import {
    View,
    Text,
    StyleSheet,
    Alert,
    Platform,
    Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { useDispatch, useSelector } from 'react-redux';
import { setCurrentImage, setCameraReady } from '../store/scanSlice';
import { CardOverlay, ScanButton } from '../components';
import {
    ScreenHeader,
    AppButton,
    AppIcon,
    PressableScale,
    useToast,
} from '../components/ui';
import { useHaptics } from '../hooks/useHaptics';
import { SPACING, TYPOGRAPHY, BORDER_RADIUS } from '../utils/constants';
import { useTheme } from '../utils/theme';

const CameraScreen = ({ navigation }) => {
    const dispatch = useDispatch();
    const haptics = useHaptics();
    const toast = useToast();
    const { colors, isDark } = useTheme();
    const { cameraReady } = useSelector((state) => state.scan);
    const cameraRef = useRef(null);
    const [permission, requestPermission] = useCameraPermissions();
    const [isCapturing, setIsCapturing] = useState(false);
    const [torchEnabled, setTorchEnabled] = useState(false);
    const [facing, setFacing] = useState('back');

    const notifyError = (message) => {
        if (typeof toast === 'function') {
            toast(message, 'error');
        } else {
            Alert.alert('Error', message);
        }
    };

    // Request camera permission on mount
    useEffect(() => {
        if (!permission?.granted) {
            Promise.resolve(requestPermission?.()).catch(() => {});
        }
    }, []);

    const handleRequestPermission = async () => {
        try {
            const res = await requestPermission?.();
            if (res && !res.granted && res.canAskAgain === false && Platform.OS !== 'web') {
                Linking.openSettings?.().catch(() => {});
            }
        } catch (_) {
            notifyError('Unable to request camera permission.');
        }
    };

    const handleCameraReady = () => {
        dispatch(setCameraReady(true));
    };

    const handleCapture = async () => {
        if (!cameraRef.current || isCapturing || !cameraReady) return;

        haptics.medium();
        setIsCapturing(true);

        try {
            const photo = await cameraRef.current.takePictureAsync({
                quality: 0.8,
                skipProcessing: Platform.OS === 'android',
            });

            if (photo?.uri) {
                dispatch(setCurrentImage(photo.uri));
                navigation.navigate('Processing');
            }
        } catch (error) {
            if (typeof __DEV__ !== 'undefined' && __DEV__) {
                console.warn('Capture failed:', error?.message);
            }
            haptics.error();
            notifyError('Failed to capture photo. Please try again.');
        } finally {
            setIsCapturing(false);
        }
    };

    const handlePickImage = async () => {
        try {
            const result = await ImagePicker.launchImageLibraryAsync({
                mediaTypes: ['images'],
                allowsEditing: true,
                aspect: [5, 7],
                quality: 0.8,
            });

            if (!result.canceled && result.assets?.[0]?.uri) {
                dispatch(setCurrentImage(result.assets[0].uri));
                navigation.navigate('Processing');
            }
        } catch (error) {
            if (typeof __DEV__ !== 'undefined' && __DEV__) {
                console.warn('Image picker failed:', error?.message);
            }
            notifyError('Failed to pick card photo. Please try again.');
        }
    };

    const handleToggleFlash = () => {
        if (facing !== 'back') return;
        haptics.selection();
        setTorchEnabled((prev) => !prev);
    };

    const handleFlipCamera = () => {
        haptics.selection();
        setFacing((prev) => {
            const next = prev === 'back' ? 'front' : 'back';
            if (next === 'front') setTorchEnabled(false);
            return next;
        });
    };

    const handleGoBack = () => {
        navigation.goBack();
    };

    // Permission denied / undetermined fallback: always navigable + gallery import available
    if (!permission?.granted) {
        return (
            <SafeAreaView
                style={[styles.permissionContainer, { backgroundColor: colors.background }]}
                edges={['top', 'bottom']}
            >
                <StatusBar style={isDark ? 'light' : 'dark'} />
                <ScreenHeader
                    title=""
                    style={styles.permissionHeader}
                    left={{
                        icon: 'close',
                        onPress: handleGoBack,
                        accessibilityLabel: 'Close camera',
                    }}
                />

                <View style={styles.permissionBody}>
                    <View
                        style={[
                            styles.permissionIconBox,
                            {
                                backgroundColor: colors.surfaceAlt,
                                borderColor: colors.border,
                            },
                        ]}
                    >
                        <AppIcon name="camera" size={26} color={colors.textPrimary} />
                    </View>

                    <Text style={[styles.permissionTitle, { color: colors.textPrimary }]}>
                        Camera Access Required
                    </Text>
                    <Text style={[styles.permissionSubtitle, { color: colors.textSecondary }]}>
                        Allow camera access to scan cards live, or pick a card photo from your library.
                    </Text>

                    <View style={styles.permissionActions}>
                        <AppButton
                            title="Grant Permission"
                            icon="camera"
                            onPress={handleRequestPermission}
                            variant="primary"
                        />
                        <AppButton
                            title="Pick Card Photo"
                            icon="image"
                            onPress={handlePickImage}
                            variant="secondary"
                        />
                    </View>
                </View>
            </SafeAreaView>
        );
    }

    const reticleColor = colors.reticle || '#F2F0EA';
    const isBackCamera = facing === 'back';
    const flashActive = isBackCamera && torchEnabled;

    return (
        <View style={[styles.container, { backgroundColor: colors.cameraBackdrop }]}>
            <StatusBar style="light" />

            {/* Live camera feed */}
            <CameraView
                ref={cameraRef}
                style={styles.camera}
                facing={facing}
                enableTorch={flashActive}
                onCameraReady={handleCameraReady}
            />

            {/* Optical L-bracket framing overlay */}
            <CardOverlay isActive={isCapturing} />

            {/* Viewfinder HUD controls */}
            <SafeAreaView
                style={styles.controlsOverlay}
                pointerEvents="box-none"
                edges={['top', 'bottom']}
            >
                {/* Top bar: Close · Guide micro-pill · Flash */}
                <View style={styles.topControls} pointerEvents="box-none">
                    <PressableScale
                        style={styles.hudButton}
                        onPress={handleGoBack}
                        accessibilityLabel="Close camera"
                        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    >
                        <AppIcon name="close" size={20} color={reticleColor} />
                    </PressableScale>

                    <View
                        style={[
                            styles.guidePill,
                            isCapturing && { borderColor: colors.primary },
                        ]}
                        pointerEvents="none"
                    >
                        <Text
                            style={[styles.guidePillText, { color: reticleColor }]}
                            numberOfLines={1}
                        >
                            {isCapturing ? 'Capturing…' : 'Align card inside frame'}
                        </Text>
                    </View>

                    <PressableScale
                        style={[
                            styles.hudButton,
                            flashActive && {
                                backgroundColor: colors.primary,
                                borderColor: colors.primary,
                            },
                        ]}
                        onPress={handleToggleFlash}
                        disabled={!isBackCamera}
                        accessibilityLabel={flashActive ? 'Turn off flash' : 'Turn on flash'}
                        accessibilityState={{ selected: flashActive, disabled: !isBackCamera }}
                        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    >
                        <AppIcon
                            name={flashActive ? 'flash' : 'flash-off'}
                            size={19}
                            color={reticleColor}
                        />
                    </PressableScale>
                </View>

                {/* Bottom bar: Gallery · Mechanical Shutter · Flip Camera */}
                <View style={styles.bottomControls} pointerEvents="box-none">
                    <PressableScale
                        style={styles.sideHudButton}
                        onPress={handlePickImage}
                        accessibilityLabel="Pick card photo from gallery"
                        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    >
                        <AppIcon name="image" size={21} color={reticleColor} />
                    </PressableScale>

                    <ScanButton
                        onPress={handleCapture}
                        disabled={isCapturing || !cameraReady}
                        isCapturing={isCapturing}
                        size={72}
                    />

                    <PressableScale
                        style={styles.sideHudButton}
                        onPress={handleFlipCamera}
                        accessibilityLabel="Flip camera"
                        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    >
                        <AppIcon name="rotate-cw" size={20} color={reticleColor} />
                    </PressableScale>
                </View>
            </SafeAreaView>
        </View>
    );
};

const HUD_MATTE_BG = 'rgba(14, 15, 18, 0.72)';
const HUD_HAIRLINE = 'rgba(242, 240, 234, 0.18)';

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    camera: {
        ...StyleSheet.absoluteFillObject,
    },
    permissionContainer: {
        flex: 1,
    },
    permissionHeader: {
        width: '100%',
        maxWidth: 640,
        alignSelf: 'center',
    },
    permissionBody: {
        flex: 1,
        width: '100%',
        maxWidth: 640,
        alignSelf: 'center',
        justifyContent: 'center',
        alignItems: 'center',
        paddingHorizontal: SPACING.lg,
        paddingBottom: SPACING.xl,
    },
    permissionIconBox: {
        width: 64,
        height: 64,
        borderRadius: BORDER_RADIUS.lg,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: SPACING.lg,
    },
    permissionTitle: {
        ...TYPOGRAPHY.presets.h1,
        textAlign: 'center',
        marginBottom: SPACING.sm,
    },
    permissionSubtitle: {
        ...TYPOGRAPHY.presets.body,
        textAlign: 'center',
        maxWidth: 320,
    },
    permissionActions: {
        width: '100%',
        maxWidth: 340,
        marginTop: SPACING.xl,
        gap: SPACING.sm + 4,
    },
    controlsOverlay: {
        ...StyleSheet.absoluteFillObject,
        justifyContent: 'space-between',
    },
    topControls: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        width: '100%',
        maxWidth: 640,
        alignSelf: 'center',
        paddingHorizontal: SPACING.lg,
        paddingTop: Platform.OS === 'android' ? SPACING.md : SPACING.xs,
    },
    hudButton: {
        width: 42,
        height: 42,
        borderRadius: BORDER_RADIUS.md,
        borderWidth: 1,
        borderColor: HUD_HAIRLINE,
        backgroundColor: HUD_MATTE_BG,
        alignItems: 'center',
        justifyContent: 'center',
    },
    guidePill: {
        flexShrink: 1,
        marginHorizontal: SPACING.sm,
        paddingHorizontal: SPACING.sm + 4,
        paddingVertical: 6,
        borderRadius: BORDER_RADIUS.xs,
        borderWidth: 1,
        borderColor: HUD_HAIRLINE,
        backgroundColor: HUD_MATTE_BG,
    },
    guidePillText: {
        fontFamily: TYPOGRAPHY.fontFamily.monoSemiBold,
        fontSize: TYPOGRAPHY.sizes.micro,
        letterSpacing: 0.4,
        textAlign: 'center',
    },
    bottomControls: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        width: '100%',
        maxWidth: 640,
        alignSelf: 'center',
        paddingHorizontal: SPACING.xl,
        paddingBottom: Platform.OS === 'android' ? SPACING.xl : SPACING.md,
    },
    sideHudButton: {
        width: 50,
        height: 50,
        borderRadius: BORDER_RADIUS.md,
        borderWidth: 1,
        borderColor: HUD_HAIRLINE,
        backgroundColor: HUD_MATTE_BG,
        alignItems: 'center',
        justifyContent: 'center',
    },
});

export default CameraScreen;
