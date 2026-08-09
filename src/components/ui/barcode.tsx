import React from 'react';
import { View, StyleSheet } from 'react-native';
import Svg, { Rect } from 'react-native-svg';

// Code128-B Patterns (subset for alphanumeric rendering)
const CODE128_PATTERNS: Record<string, string> = {
  '0': '211214', '1': '211412', '2': '214112', '3': '112214', '4': '112412',
  '5': '114212', '6': '121124', '7': '121421', '8': '141122', '9': '141221',
  'A': '111323', 'B': '131123', 'C': '131321', 'D': '112313', 'E': '132113',
  'F': '132311', 'G': '211313', 'H': '231113', 'I': '231311', 'J': '112133',
  'K': '112331', 'L': '132131', 'M': '113123', 'N': '113321', 'O': '133121',
  'P': '313121', 'Q': '211331', 'R': '231131', 'S': '312113', 'T': '312311',
  'U': '332111', 'V': '314111', 'W': '221411', 'X': '431111', 'Y': '111224',
  'Z': '111422', '-': '121142', '_': '121241', ':': '114221', ';': '124112',
  ' ': '211133', '.': '114122',
};

const START_CODE_B = '211214';
const STOP_CODE = '2331112';

interface BarcodeProps {
  value: string;
  height?: number;
  barWidth?: number;
  color?: string;
}

export function Barcode({ value, height = 80, barWidth = 2.5, color = '#000000' }: BarcodeProps) {
  const sanitizedValue = (value || 'QUEST-12345').toUpperCase();

  // Generate sequence of widths (alternating bar / space)
  let patternSequence = START_CODE_B;

  for (let i = 0; i < sanitizedValue.length; i++) {
    const char = sanitizedValue[i];
    patternSequence += CODE128_PATTERNS[char] || CODE128_PATTERNS['0'];
  }

  patternSequence += STOP_CODE;

  // Calculate total width
  let totalWidth = 0;
  for (let i = 0; i < patternSequence.length; i++) {
    totalWidth += parseInt(patternSequence[i], 10) * barWidth;
  }

  // Generate SVG Rect elements for bars
  let currentX = 0;
  const rects = [];

  for (let i = 0; i < patternSequence.length; i++) {
    const width = parseInt(patternSequence[i], 10) * barWidth;
    const isBar = i % 2 === 0;

    if (isBar) {
      rects.push(
        <Rect
          key={`bar-${i}`}
          x={currentX}
          y={0}
          width={width}
          height={height}
          fill={color}
        />
      );
    }
    currentX += width;
  }

  return (
    <View style={styles.container}>
      <Svg width={totalWidth} height={height} viewBox={`0 0 ${totalWidth} ${height}`}>
        {rects}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    maxWidth: 320,
    alignSelf: 'center',
    overflow: 'hidden',
  },
});
