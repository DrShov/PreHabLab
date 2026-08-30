import { Image, type ImageStyle, type StyleProp } from 'react-native';

const logoSource = require('../../assets/brand/prehablab-logo.png');
const logoAspectRatio = 512 / 330;

interface BrandLogoProps {
  width?: number;
  style?: StyleProp<ImageStyle>;
}

export function BrandLogo({ width = 180, style }: BrandLogoProps) {
  const resolvedWidth = Math.max(width, 120);

  return (
    <Image
      accessible
      accessibilityLabel="ПреабЛаб — Загружаем здоровье"
      resizeMode="contain"
      source={logoSource}
      style={[{ height: resolvedWidth / logoAspectRatio, width: resolvedWidth }, style]}
    />
  );
}
