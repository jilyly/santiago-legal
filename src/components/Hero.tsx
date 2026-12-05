import { Image, ImageSourcePropType, StyleSheet, View } from 'react-native';
import { colors } from '../theme';

type Props = { source?: ImageSourcePropType; height?: number };

export default function Hero({ source, height = 190 }: Props) {
  return (
    <View style={{ height, backgroundColor: colors.forest }}>
      {source ? (
        <Image
          source={source}
          style={StyleSheet.absoluteFill}
          resizeMode="cover"
          accessibilityIgnoresInvertColors
        />
      ) : null}
    </View>
  );
}