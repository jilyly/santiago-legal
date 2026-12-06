import { StyleProp, View, ViewStyle } from 'react-native';

export default function Dot({
  size = 10,
  style,
}: {
  size?: number;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View
      accessible
      accessibilityLabel="New"
      style={[
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: '#E53935',
          borderWidth: 1.5,
          borderColor: '#fff',
        },
        style,
      ]}
    />
  );
}