import React from 'react';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { ICON_SIZES } from '../../utils/constants';
import { useTheme } from '../../utils/theme';

const MCI_DIRECT_NAMES = new Set([
    'cards-outline',
    'qrcode-scan',
    'google',
    'pokeball',
]);

// Compatibility map from legacy Ionicons names to Feather / MaterialCommunityIcons
const LEGACY_ICON_MAP = {
    'mail-outline': { family: 'feather', name: 'mail' },
    mail: { family: 'feather', name: 'mail' },
    'lock-closed-outline': { family: 'feather', name: 'lock' },
    'lock-closed': { family: 'feather', name: 'lock' },
    'log-out-outline': { family: 'feather', name: 'log-out' },
    'log-out': { family: 'feather', name: 'log-out' },
    'trash-outline': { family: 'feather', name: 'trash-2' },
    trash: { family: 'feather', name: 'trash-2' },
    'person-circle-outline': { family: 'feather', name: 'user' },
    'person-outline': { family: 'feather', name: 'user' },
    person: { family: 'feather', name: 'user' },
    'albums-outline': { family: 'mci', name: 'cards-outline' },
    albums: { family: 'mci', name: 'cards-outline' },
    'camera-outline': { family: 'feather', name: 'camera' },
    camera: { family: 'feather', name: 'camera' },
    'home-outline': { family: 'feather', name: 'home' },
    home: { family: 'feather', name: 'home' },
    'share-outline': { family: 'feather', name: 'share' },
    share: { family: 'feather', name: 'share' },
    'chevron-back': { family: 'feather', name: 'chevron-left' },
    'arrow-back': { family: 'feather', name: 'arrow-left' },
    close: { family: 'feather', name: 'x' },
    refresh: { family: 'feather', name: 'rotate-cw' },
    'alert-circle-outline': { family: 'feather', name: 'alert-circle' },
    'alert-circle': { family: 'feather', name: 'alert-circle' },
    'checkmark-circle': { family: 'feather', name: 'check-circle' },
    checkmark: { family: 'feather', name: 'check' },
    'information-circle-outline': { family: 'feather', name: 'info' },
    'information-circle': { family: 'feather', name: 'info' },
    'ticket-outline': { family: 'feather', name: 'hash' },
    'text-outline': { family: 'feather', name: 'type' },
    'eye-outline': { family: 'feather', name: 'eye' },
    'eye-off-outline': { family: 'feather', name: 'eye-off' },
    'cube-outline': { family: 'feather', name: 'box' },
    'time-outline': { family: 'feather', name: 'clock' },
    time: { family: 'feather', name: 'clock' },
    images: { family: 'feather', name: 'image' },
    'image-outline': { family: 'feather', name: 'image' },
    flash: { family: 'feather', name: 'zap' },
    'flash-off': { family: 'feather', name: 'zap-off' },
    'logo-google': { family: 'mci', name: 'google' },
};

const resolveIcon = (rawName, explicitFamily) => {
    if (!rawName) return { family: 'feather', name: 'circle' };

    if (rawName.startsWith('mci:')) {
        return { family: 'mci', name: rawName.slice(4) };
    }
    if (rawName.startsWith('feather:')) {
        return { family: 'feather', name: rawName.slice(8) };
    }
    if (explicitFamily) {
        return { family: explicitFamily, name: rawName };
    }
    if (LEGACY_ICON_MAP[rawName]) {
        return LEGACY_ICON_MAP[rawName];
    }
    if (MCI_DIRECT_NAMES.has(rawName)) {
        return { family: 'mci', name: rawName };
    }
    return { family: 'feather', name: rawName };
};

// Unified crisp vector icon wrapper using Feather + MaterialCommunityIcons
const AppIcon = ({
    name = 'circle',
    family,
    size = ICON_SIZES.md,
    color,
    style,
    ...props
}) => {
    const { colors } = useTheme();
    const resolved = resolveIcon(name, family);
    const iconColor = color || colors.textPrimary;

    if (resolved.family === 'mci') {
        return (
            <MaterialCommunityIcons
                name={resolved.name}
                size={size}
                color={iconColor}
                style={style}
                {...props}
            />
        );
    }

    return (
        <Feather
            name={resolved.name}
            size={size}
            color={iconColor}
            style={style}
            {...props}
        />
    );
};

export default AppIcon;
