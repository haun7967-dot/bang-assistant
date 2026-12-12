import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { buildQrSvgPath } from '../core/qrcode';
import { COLORS } from '../theme';

interface QrCodeSvgProps {
  value: string;
  size?: number;
}

export function QrCodeSvg({ value, size = 232 }: QrCodeSvgProps) {
  const { dim, path } = useMemo(() => buildQrSvgPath(value, 4), [value]);

  return (
    <View style={[styles.frame, { width: size + 24, height: size + 24 }]}>
      <Svg width={size} height={size} viewBox={`0 0 ${dim} ${dim}`}>
        <Rect width={dim} height={dim} fill={COLORS.qrLight} rx={1.5} />
        <Path d={path} fill={COLORS.qrDark} />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    backgroundColor: COLORS.qrLight,
    borderRadius: 20,
    padding: 12,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.45,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8
  }
});
