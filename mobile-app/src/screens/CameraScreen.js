// Camera Screen - Live camera preview with capture functionality
import React, { useState, useRef, useEffect } from 'react';
import {
    View,
    StyleSheet,
    TouchableOpacity,
    Alert,
    Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { useDispatch, useSelector } from 'react-redux';
import { Ionicons } from '@expo/vector-icons';
import { setCurrentImage, setCameraReady } from '../store/scanSlice';
import { CardOverlay, ScanButton } from '../components';
import { EmptyState } from '../components/ui';
import { useHaptics } from '../hooks/useHaptics';
import { COLORS, SPACING } from '../utils/constants';

const CameraScreen = ({ navigation }) => {
    const dispatch = useDispatch();
    const haptics = useHaptics();
    const { cameraReady } = useSelector((state) => state.scan);
    const cameraRef = useRef(null);
    const [permission, requestPermission] = useCameraPermissions();
    const [isCapturing, setIsCapturing] = useState(false);
    const [torchEnabled, setTorchEnabled] = useState(false);

    // Request permission on mount
    useEffect(() => {
        if (!permission?.granted) {
            requestPermission();
        }
    }, []);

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

            dispatch(setCurrentImage(photo.uri));
            navigation.navigate('Processing');
        } catch (error) {
            console.error('Capture error:', error);
            haptics.error();
            Alert.alert('Error', 'Failed to capture photo. Please try again.');
        } finally {
            setIsCapturing(false);
        }
    };

    const handlePickImage = async () => {
        try {
            const result = await ImagePicker.launchImageLibraryAsync({
                mediaTypes: ['images'],
                allowsEditing: true,
                aspect: [2.5, 3.5], // Card aspect ratio
                quality: 0.8,
            });

            if (!result.canceled && result.assets?.[0]) {
                dispatch(setCurrentImage(result.assets[0].uri));
                navigation.navigate('Processing');
            }
        } catch (error) {
            console.error('Image picker error:', error);
            Alert.alert('Error', 'Failed to pick image. Please try again.');
        }
    };

    const handleToggleFlash = () => {
        haptics.selection();
        setTorchEnabled(!torchEnabled);
    };

    const handleGoBack = () => {
        navigation.goBack();
    };

    // Permission not granted
    if (!permission?.granted) {
        return (
            <SafeAreaView style={styles.permissionContainer} edges={['top', 'bottom']}>
                <EmptyState
                    icon="camera-outline"
                    title="Camera Access Required"
                    subtitle="We need camera access to scan your Pokémon cards"
                    actionLabel="Grant Permission"
                    onAction={requestPermission}
                />
            </SafeAreaView>
        );
    }

    return (
        <View style={styles.container}>
            <StatusBar style="light" />

            {/* Camera preview */}
            <CameraView
                ref={cameraRef}
                style={styles.camera}
                facing="back"
                enableTorch={torchEnabled}
                onCameraReady={handleCameraReady}
            />

            {/* Card alignment overlay */}
            <CardOverlay />

            {/* Controls overlay: top bar + bottom bar */}
            <SafeAreaView
                style={styles.controlsOverlay}
                pointerEvents="box-none"
                edges={['top', 'bottom']}
            >
                {/* Top controls */}
                <View style={styles.topControls} pointerEvents="box-none">
                    <TouchableOpacity
                        style={styles.controlButton}
                        onPress={handleGoBack}
                        accessibilityLabel="Close camera"
                        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    >
                        <Ionicons name="close" size={26} color={COLORS.textInverse} />
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={[styles.controlButton, torchEnabled && styles.controlButtonActive]}
                        onPress={handleToggleFlash}
                        accessibilityLabel={torchEnabled ? 'Turn off flash' : 'Turn on flash'}
                        accessibilityState={{ expanded: torchEnabled }}
                        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    >
                        <Ionicons
                            name={torchEnabled ? 'flash' : 'flash-off'}
                            size={22}
                            color={COLORS.textInverse}
                        />
                    </TouchableOpacity>
                </View>

                {/* Bottom controls */}
                <View style={styles.bottomControls} pointerEvents="box-none">
                    {/* Gallery button */}
                    <TouchableOpacity
                        style={styles.sideButton}
                        onPress={handlePickImage}
                        accessibilityLabel="Pick image from gallery"
                        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    >
                        <Ionicons name="images" size={24} color={COLORS.textInverse} />
                    </TouchableOpacity>

                    {/* Capture button */}
                    <ScanButton
                        onPress={handleCapture}
                        disabled={isCapturing || !cameraReady}
                        size={72}
                    />

                    {/* Spacer for symmetry */}
                    <View style={styles.sideButtonSpacer} pointerEvents="none" />
                </View>
            </SafeAreaView>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#000',
    },
    camera: {
        ...StyleSheet.absoluteFillObject,
    },
    permissionContainer: {
        flex: 1,
        backgroundColor: COLORS.background,
        justifyContent: 'center',
        padding: SPACING.lg,
    },
    controlsOverlay: {
        ...StyleSheet.absoluteFillObject,
        justifyContent: 'space-between',
    },
    topControls: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: SPACING.lg,
        paddingTop: Platform.OS === 'android' ? SPACING.md : SPACING.xs,
    },
    controlButton: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: 'rgba(0, 0, 0, 0.45)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    controlButtonActive: {
        backgroundColor: COLORS.primary,
    },
    bottomControls: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: SPACING.xxl,
        paddingBottom: Platform.OS === 'android' ? SPACING.xl : SPACING.md,
    },
    sideButton: {
        width: 56,
        height: 56,
        borderRadius: 28,
        backgroundColor: 'rgba(0, 0, 0, 0.45)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    sideButtonSpacer: {
        width: 56,
        height: 56,
    },
});

export default CameraScreen;

