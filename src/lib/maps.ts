import { Linking, Platform } from 'react-native';

export function openInMaps(name: string, lat: number, lng: number) {
  const label = encodeURIComponent(name);
  const url =
    Platform.OS === 'ios'
      ? `http://maps.apple.com/?ll=${lat},${lng}&q=${label}`
      : `geo:${lat},${lng}?q=${lat},${lng}(${label})`;
  Linking.openURL(url).catch(() => {});
}