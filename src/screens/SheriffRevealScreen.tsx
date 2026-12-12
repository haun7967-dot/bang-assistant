import React, { useEffect } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { RoleIcon } from '../components/RoleIcon';
import { ROLES, ROLE_ORDER } from '../core/roles';
import { ActiveGame } from '../storage/gameStorage';
import { COLORS, RADIUS } from '../theme';

interface SheriffRevealScreenProps {
  game: ActiveGame;
  onContinue: () => void;
}

export function SheriffRevealScreen({ game, onContinue }: SheriffRevealScreenProps) {
  const sheriffs = game.players.filter((p) => p.roleId === 'sheriff');
  const sheriffNames = sheriffs.map((p) => p.name).join(', ');

  useEffect(() => {
    if (Platform.OS !== 'web') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
  }, []);

  return (
    <View style={styles.root}>
      <View style={styles.topbar}>
        <Text style={styles.topTitle}>⭐ 보안관 공개</Text>
        <View style={styles.topBadge}>
          <Text style={styles.topBadgeText}>방 #{game.code}</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <View style={styles.spotlight}>
          <RoleIcon roleId="sheriff" color={COLORS.sheriff} size={84} />
          <Text style={styles.kicker}>THE SHERIFF OF THIS TOWN</Text>
          <Text style={styles.sheriffName}>{sheriffNames}</Text>
          <Text style={styles.desc}>
            보안관은 정체를 공개하고{' '}
            <Text style={{ color: COLORS.text, fontWeight: '800' }}>생명력(총알) +1</Text>을 받은
            상태로 첫 번째 턴을 시작합니다!
          </Text>

          <View style={styles.summaryRow}>
            {ROLE_ORDER.map((id) => (
              <View key={id} style={styles.summaryCell}>
                <Text style={styles.summaryLabel}>{ROLES[id].name}</Text>
                <Text style={[styles.summaryVal, { color: ROLES[id].color }]}>
                  {game.counts[id]}
                </Text>
              </View>
            ))}
          </View>
        </View>

        <Pressable style={styles.primaryBtn} onPress={onContinue}>
          <Text style={styles.primaryBtnText}>🎮 게임 진행 대시보드로 이동</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  topbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 12
  },
  topTitle: {
    color: COLORS.goldBright,
    fontSize: 17,
    fontWeight: '800'
  },
  topBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surface2,
    borderWidth: 1,
    borderColor: COLORS.border
  },
  topBadgeText: {
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: '700'
  },
  body: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 36
  },
  spotlight: {
    backgroundColor: '#251c14',
    borderRadius: RADIUS.lg,
    borderWidth: 1.5,
    borderColor: COLORS.borderStrong,
    paddingHorizontal: 20,
    paddingVertical: 28,
    alignItems: 'center'
  },
  kicker: {
    marginTop: 10,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 2.2,
    color: COLORS.gold
  },
  sheriffName: {
    marginTop: 8,
    marginBottom: 10,
    fontSize: 34,
    fontWeight: '900',
    color: COLORS.goldBright,
    textAlign: 'center'
  },
  desc: {
    fontSize: 14.5,
    lineHeight: 22,
    color: COLORS.textMuted,
    textAlign: 'center',
    maxWidth: 300,
    marginBottom: 18
  },
  summaryRow: {
    flexDirection: 'row',
    gap: 8,
    width: '100%'
  },
  summaryCell: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.3)',
    borderWidth: 1,
    borderColor: COLORS.subtleBorder,
    alignItems: 'center'
  },
  summaryLabel: {
    fontSize: 11.5,
    color: COLORS.textMuted,
    marginBottom: 3
  },
  summaryVal: {
    fontSize: 19,
    fontWeight: '900'
  },
  primaryBtn: {
    marginTop: 18,
    minHeight: 54,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.gold,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18
  },
  primaryBtnText: {
    color: '#1a120a',
    fontSize: 16,
    fontWeight: '900'
  }
});
