import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { COLORS, EMOJI_PINS } from '../theme';

interface EmojiPinPickerProps {
  selected: string | null;
  onSelect: (emoji: string) => void;
  title?: string;
}

export function EmojiPinPicker({
  selected,
  onSelect,
  title = '내 재확인용 이모지 PIN 선택 (1개)'
}: EmojiPinPickerProps) {
  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.label}>{title}</Text>
        <Text style={styles.selectedLabel}>
          {selected ? `선택됨: ${selected}` : '미선택'}
        </Text>
      </View>
      <View style={styles.grid}>
        {EMOJI_PINS.map((emoji) => {
          const isSelected = selected === emoji;
          return (
            <Pressable
              key={emoji}
              onPress={() => {
                if (Platform.OS !== 'web') {
                  Haptics.selectionAsync().catch(() => {});
                }
                onSelect(emoji);
              }}
              style={[styles.cell, isSelected && styles.cellSelected]}
            >
              <Text style={styles.emoji}>{emoji}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginTop: 14,
    padding: 12,
    borderRadius: 14,
    backgroundColor: 'rgba(0, 0, 0, 0.28)',
    borderWidth: 1,
    borderColor: COLORS.subtleBorder
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10
  },
  label: {
    fontSize: 12.5,
    color: COLORS.textMuted,
    fontWeight: '600'
  },
  selectedLabel: {
    fontSize: 12.5,
    color: COLORS.goldBright,
    fontWeight: '800'
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6
  },
  cell: {
    width: '15%',
    flexGrow: 1,
    height: 44,
    borderRadius: 10,
    backgroundColor: COLORS.surface2,
    borderWidth: 1,
    borderColor: COLORS.subtleBorder,
    alignItems: 'center',
    justifyContent: 'center'
  },
  cellSelected: {
    borderColor: COLORS.goldBright,
    backgroundColor: COLORS.goldDim
  },
  emoji: {
    fontSize: 22
  }
});
