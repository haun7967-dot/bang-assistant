import React, { useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { EmojiPinPicker } from '../components/EmojiPinPicker';
import { HoldToRevealCard } from '../components/HoldToRevealCard';
import { ActiveGame } from '../storage/gameStorage';
import { COLORS, RADIUS } from '../theme';

interface PassDistributeScreenProps {
  game: ActiveGame;
  onCompletePlayer: (playerIndex: number, pin: string | null) => void;
  onRequestAbort: () => void;
}

export function PassDistributeScreen({
  game,
  onCompletePlayer,
  onRequestAbort
}: PassDistributeScreenProps) {
  const total = game.players.length;
  const idx = game.currentIndex;
  const player = game.players[idx];
  const isLast = idx === total - 1;
  const needPin = game.options.enablePin;

  const [phase, setPhase] = useState<'curtain' | 'peek'>('curtain');
  const [hasPeeked, setHasPeeked] = useState(false);
  const [selectedPin, setSelectedPin] = useState<string | null>(null);

  useEffect(() => {
    setPhase('curtain');
    setHasPeeked(false);
    setSelectedPin(player?.pin || null);
  }, [idx, player?.pin]);

  const progressPct = Math.round((idx / total) * 100);
  const canProceed = hasPeeked && (!needPin || Boolean(selectedPin));

  if (phase === 'curtain') {
    return (
      <View style={styles.root}>
        <View style={styles.topbar}>
          <Pressable style={styles.topBtn} onPress={onRequestAbort}>
            <Text style={styles.topBtnText}>← 설정</Text>
          </Pressable>
          <Text style={styles.topTitle}>폰 1대 돌리기</Text>
          <View style={styles.topBadge}>
            <Text style={styles.topBadgeText}>
              {idx + 1} / {total}
            </Text>
          </View>
        </View>

        <View style={styles.body}>
          <View style={styles.progressWrap}>
            <View style={styles.progressMeta}>
              <Text style={styles.progressLabel}>역할 분배 진행률</Text>
              <Text style={styles.progressLabel}>
                {idx} / {total}명 완료
              </Text>
            </View>
            <View style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: `${progressPct}%` }]} />
            </View>
          </View>

          <View style={styles.curtainCard}>
            <Text style={styles.turnKicker}>{idx + 1}번째 차례</Text>
            <Text style={styles.playerNameBig}>{player.name}</Text>
            <Text style={styles.curtainSub}>
              다른 사람이 화면을 보지 못하게 한 뒤{'\n'}
              <Text style={{ color: COLORS.text, fontWeight: '800' }}>{player.name}</Text>님께 폰을 넘겨주세요.
            </Text>

            <Pressable
              style={styles.primaryBtn}
              onPress={() => {
                if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
                setPhase('peek');
              }}
            >
              <Text style={styles.primaryBtnText}>본인 맞습니다 · 역할 확인하기</Text>
            </Pressable>
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <View style={styles.topbar}>
        <Pressable style={styles.topBtn} onPress={() => setPhase('curtain')}>
          <Text style={styles.topBtnText}>← 가리기</Text>
        </Pressable>
        <Text style={styles.topTitle}>{player.name}</Text>
        <View style={styles.topBadge}>
          <Text style={styles.topBadgeText}>
            {idx + 1} / {total}
          </Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollBody} showsVerticalScrollIndicator={false}>
        <View style={styles.card}>
          <HoldToRevealCard
            playerName={player.name}
            roleId={player.roleId}
            showGuide={game.options.showGuide}
            onFirstReveal={() => setHasPeeked(true)}
          />

          {needPin ? (
            <EmojiPinPicker selected={selectedPin} onSelect={setSelectedPin} />
          ) : null}

          <Pressable
            style={[styles.primaryBtn, { marginTop: 16 }, !canProceed && styles.disabledBtn]}
            disabled={!canProceed}
            onPress={() => {
              if (Platform.OS !== 'web') {
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
              }
              onCompletePlayer(idx, needPin ? selectedPin : null);
            }}
          >
            <Text style={styles.primaryBtnText}>
              {isLast
                ? '✅ 마지막 확인 완료 · 게임 시작'
                : `다음 사람(${game.players[idx + 1].name})에게 넘기기 →`}
            </Text>
          </Pressable>

          {!canProceed ? (
            <Text style={styles.hintText}>
              {!hasPeeked
                ? '역할을 한 번 이상 꾹 눌러 확인해야 다음으로 넘어갈 수 있습니다.'
                : '게임 중 재확인을 위한 나만의 이모지를 1개 선택해주세요.'}
            </Text>
          ) : null}
        </View>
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
    fontSize: 13.5,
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
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 6
  },
  scrollBody: {
    paddingHorizontal: 16,
    paddingBottom: 36
  },
  progressWrap: {
    marginBottom: 16
  },
  progressMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6
  },
  progressLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.textMuted
  },
  progressTrack: {
    height: 8,
    borderRadius: 99,
    backgroundColor: 'rgba(255,255,255,0.08)',
    overflow: 'hidden'
  },
  progressFill: {
    height: '100%',
    borderRadius: 99,
    backgroundColor: COLORS.gold
  },
  curtainCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 20,
    paddingVertical: 32,
    alignItems: 'center'
  },
  turnKicker: {
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 1.4,
    color: COLORS.gold
  },
  playerNameBig: {
    marginTop: 10,
    marginBottom: 10,
    fontSize: 32,
    fontWeight: '900',
    color: COLORS.text
  },
  curtainSub: {
    fontSize: 14.5,
    lineHeight: 22,
    color: COLORS.textMuted,
    textAlign: 'center',
    marginBottom: 24
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16
  },
  primaryBtn: {
    width: '100%',
    minHeight: 52,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.gold,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16
  },
  primaryBtnText: {
    color: '#1a120a',
    fontSize: 15.5,
    fontWeight: '900'
  },
  disabledBtn: {
    opacity: 0.4
  },
  hintText: {
    marginTop: 10,
    textAlign: 'center',
    fontSize: 12.5,
    color: COLORS.textMuted
  }
});
