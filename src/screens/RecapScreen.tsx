import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ROLES, formatCountsSummary } from '../core/roles';
import { ActiveGame } from '../storage/gameStorage';
import { COLORS, RADIUS } from '../theme';

interface RecapScreenProps {
  game: ActiveGame;
  onRematch: () => void;
  onEditSetup: () => void;
  onGoHome: () => void;
}

export function RecapScreen({ game, onRematch, onEditSetup, onGoHome }: RecapScreenProps) {
  const groups = [
    {
      title: '⭐ 법 집행 진영 (보안관 & 부관)',
      color: COLORS.sheriff,
      players: game.players.filter((p) => p.roleId === 'sheriff' || p.roleId === 'deputy')
    },
    {
      title: '🔥 무법자 진영',
      color: COLORS.outlaw,
      players: game.players.filter((p) => p.roleId === 'outlaw')
    },
    {
      title: '🃏 배신자 (단독 승리)',
      color: COLORS.renegade,
      players: game.players.filter((p) => p.roleId === 'renegade')
    }
  ].filter((g) => g.players.length > 0);

  return (
    <View style={styles.root}>
      <View style={styles.topbar}>
        <Pressable style={styles.topBtn} onPress={onGoHome}>
          <Text style={styles.topBtnText}>← 홈</Text>
        </Pressable>
        <Text style={styles.topTitle}>🏆 전체 역할 공개</Text>
        <View style={styles.topBadge}>
          <Text style={styles.topBadgeText}>{game.players.length}명</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <View style={styles.card}>
          <View style={styles.cardHead}>
            <Text style={styles.cardLabel}>게임 결과 리캡 (#{game.code})</Text>
            <View style={styles.successPill}>
              <Text style={styles.successPillText}>종료됨</Text>
            </View>
          </View>
          <Text style={styles.summaryText}>{formatCountsSummary(game.counts)}</Text>

          {groups.map((g) => (
            <View key={g.title} style={styles.group}>
              <View style={styles.groupHead}>
                <Text style={[styles.groupTitle, { color: g.color }]}>{g.title}</Text>
                <Text style={[styles.groupCount, { color: g.color }]}>{g.players.length}명</Text>
              </View>

              {g.players.map((p) => {
                const role = ROLES[p.roleId];
                return (
                  <View
                    key={p.id}
                    style={[styles.recapRow, { borderLeftColor: role.color }]}
                  >
                    <Text style={styles.playerName}>{p.name}</Text>
                    <View style={[styles.roleBadge, { backgroundColor: `${role.color}28` }]}>
                      <Text style={[styles.roleBadgeText, { color: role.color }]}>
                        {role.name}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </View>
          ))}
        </View>

        <Pressable style={styles.primaryBtn} onPress={onRematch}>
          <Text style={styles.primaryBtnText}>🔄 같은 멤버로 바로 다시 뽑기</Text>
        </Pressable>

        <Pressable style={styles.secondaryBtn} onPress={onEditSetup}>
          <Text style={styles.secondaryBtnText}>⚙️ 인원 · 설정 바꾸기</Text>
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
    paddingHorizontal: 16,
    paddingVertical: 10
  },
  topBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border
  },
  topBtnText: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '700'
  },
  topTitle: {
    color: COLORS.goldBright,
    fontSize: 16.5,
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
    paddingBottom: 40
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    marginBottom: 14
  },
  cardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4
  },
  cardLabel: {
    color: COLORS.goldBright,
    fontSize: 14,
    fontWeight: '800'
  },
  successPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.successBg,
    borderWidth: 1,
    borderColor: COLORS.successBorder
  },
  successPillText: {
    color: COLORS.successText,
    fontSize: 11.5,
    fontWeight: '800'
  },
  summaryText: {
    fontSize: 12.5,
    color: COLORS.textMuted,
    marginBottom: 6
  },
  group: {
    marginTop: 14
  },
  groupHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8
  },
  groupTitle: {
    fontSize: 13,
    fontWeight: '800'
  },
  groupCount: {
    fontSize: 13,
    fontWeight: '800'
  },
  recapRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.28)',
    borderLeftWidth: 4,
    marginBottom: 8
  },
  playerName: {
    color: COLORS.text,
    fontSize: 15.5,
    fontWeight: '800'
  },
  roleBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.pill
  },
  roleBadgeText: {
    fontSize: 12.5,
    fontWeight: '800'
  },
  primaryBtn: {
    minHeight: 52,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.gold,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10
  },
  primaryBtnText: {
    color: '#1a120a',
    fontSize: 15.5,
    fontWeight: '900'
  },
  secondaryBtn: {
    minHeight: 50,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surface2,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center'
  },
  secondaryBtnText: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: '800'
  }
});
