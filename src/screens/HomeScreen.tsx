import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { RoleIcon } from '../components/RoleIcon';
import { ActiveGame, DistributeMode } from '../storage/gameStorage';
import { COLORS, RADIUS } from '../theme';

interface HomeScreenProps {
  activeGame: ActiveGame | null;
  onResumeGame: () => void;
  onOpenRealtimeRoom: () => void;
  onSelectMode: (mode: DistributeMode) => void;
}

export function HomeScreen({
  activeGame,
  onResumeGame,
  onOpenRealtimeRoom,
  onSelectMode
}: HomeScreenProps) {
  return (
    <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
      <View style={styles.hero}>
        <View style={styles.emblemBox}>
          <RoleIcon roleId="sheriff" color={COLORS.goldBright} size={42} />
        </View>
        <Text style={styles.kicker}>WILD WEST ROLE DEALER</Text>
        <Text style={styles.title}>BANG! Assistant</Text>
        <Text style={styles.subtitle}>
          8명 넘는 대인원 뱅 모임에서도 빠르고 안전하게 역할을 뽑아보세요.
        </Text>
      </View>

      {activeGame ? (
        <View style={styles.resumeBanner}>
          <View style={styles.resumeInfo}>
            <Text style={styles.resumeTitle}>진행 중인 게임 (#{activeGame.code})</Text>
            <Text style={styles.resumeSub}>
              {activeGame.players.length}명 · {activeGame.mode === 'qr' ? '개인 QR 모드' : '폰 1대 돌리기'}
            </Text>
          </View>
          <Pressable style={styles.resumeBtn} onPress={onResumeGame}>
            <Text style={styles.resumeBtnText}>이어하기</Text>
          </Pressable>
        </View>
      ) : null}

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>역할 분배 방식 선택</Text>
        <View style={styles.mutedPill}>
          <Text style={styles.mutedPillText}>4~16명 지원</Text>
        </View>
      </View>

      {/* #1 Featured: KakaoTalk 1-Link Realtime Room */}
      <Pressable
        style={({ pressed }) => [styles.modeCard, styles.featuredCard, pressed && styles.pressed]}
        onPress={onOpenRealtimeRoom}
      >
        <View style={styles.modeHead}>
          <Text style={styles.modeTitle}>🚀 단톡방 1링크 실시간 방</Text>
          <View style={styles.goldPill}>
            <Text style={styles.goldPillText}>최고 추천</Text>
          </View>
        </View>
        <Text style={styles.modeDesc}>
          단톡방에 링크 딱 1개만 공유하세요! 전원 닉네임 입장 후 버튼 한 번으로 각자 폰에 역할이 동시에 도착합니다.
        </Text>
        <View style={styles.tagRow}>
          <Text style={styles.tag}>💬 단톡방 1번 공유</Text>
          <Text style={styles.tag}>⚡ 10초 동시 분배</Text>
          <Text style={styles.tag}>🔒 완벽 보안</Text>
        </View>
      </Pressable>

      {/* #2 Pass-and-Play */}
      <Pressable
        style={({ pressed }) => [styles.modeCard, pressed && styles.pressed]}
        onPress={() => onSelectMode('pass')}
      >
        <View style={styles.modeHead}>
          <Text style={styles.modeTitle}>🤝 폰 1대 돌려보기</Text>
          <View style={styles.mutedPill}>
            <Text style={styles.mutedPillText}>완전 오프라인</Text>
          </View>
        </View>
        <Text style={styles.modeDesc}>
          인터넷이 없거나 폰을 꺼내기 번거로울 때, 방장 폰 1대를 돌리며 꾹 눌러서 역할을 확인합니다.
        </Text>
        <View style={styles.tagRow}>
          <Text style={styles.tag}>✋ 손 떼면 즉시 가림</Text>
          <Text style={styles.tag}>🤠 이모지 PIN</Text>
          <Text style={styles.tag}>📳 햅틱 진동</Text>
        </View>
      </Pressable>

      {/* #3 Serverless Personal QR */}
      <Pressable
        style={({ pressed }) => [styles.modeCard, pressed && styles.pressed]}
        onPress={() => onSelectMode('qr')}
      >
        <View style={styles.modeHead}>
          <Text style={styles.modeTitle}>📱 개인별 암호화 QR 스캔</Text>
          <View style={styles.mutedPill}>
            <Text style={styles.mutedPillText}>무서버</Text>
          </View>
        </View>
        <Text style={styles.modeDesc}>
          실시간 서버 없이도 방장 폰의 개인 QR을 카메라로 찍어 각자 브라우저에서 역할을 확인합니다.
        </Text>
        <View style={styles.tagRow}>
          <Text style={styles.tag}>⚡ 폰 돌리기 불필요</Text>
          <Text style={styles.tag}>👀 탭 유지 재확인</Text>
        </View>
      </Pressable>

      <Text style={styles.footer}>
        방장만 앱 설치 · 다른 참가자는 앱 설치 없이 바로 참여할 수 있습니다.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 40
  },
  hero: {
    alignItems: 'center',
    paddingVertical: 12,
    marginBottom: 10
  },
  emblemBox: {
    width: 68,
    height: 68,
    borderRadius: 20,
    backgroundColor: 'rgba(220, 166, 62, 0.16)',
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12
  },
  kicker: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 2.6,
    color: COLORS.gold,
    marginBottom: 4
  },
  title: {
    fontSize: 28,
    fontWeight: '900',
    color: COLORS.text,
    letterSpacing: 0.5
  },
  subtitle: {
    marginTop: 6,
    fontSize: 13.5,
    lineHeight: 20,
    color: COLORS.textMuted,
    textAlign: 'center',
    maxWidth: 310
  },
  resumeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    padding: 14,
    borderRadius: RADIUS.md,
    backgroundColor: 'rgba(220, 166, 62, 0.16)',
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    marginBottom: 16
  },
  resumeInfo: { flex: 1 },
  resumeTitle: { fontSize: 15, fontWeight: '800', color: COLORS.goldBright },
  resumeSub: { marginTop: 2, fontSize: 12.5, color: COLORS.textMuted },
  resumeBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.gold
  },
  resumeBtnText: { fontSize: 13.5, fontWeight: '800', color: '#1a120a' },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    paddingHorizontal: 2
  },
  sectionTitle: { fontSize: 13.5, fontWeight: '800', color: COLORS.goldBright },
  modeCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: RADIUS.lg,
    padding: 16,
    marginBottom: 12
  },
  featuredCard: {
    borderColor: COLORS.borderStrong,
    backgroundColor: '#251c14'
  },
  pressed: { opacity: 0.9, transform: [{ scale: 0.99 }] },
  modeHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 7
  },
  modeTitle: { fontSize: 16.5, fontWeight: '800', color: COLORS.text },
  goldPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.goldDim,
    borderWidth: 1,
    borderColor: COLORS.borderStrong
  },
  goldPillText: { fontSize: 11.5, fontWeight: '800', color: COLORS.goldBright },
  mutedPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: COLORS.subtleBorder
  },
  mutedPillText: { fontSize: 11.5, fontWeight: '700', color: COLORS.textMuted },
  modeDesc: {
    fontSize: 13,
    lineHeight: 19,
    color: COLORS.textMuted,
    marginBottom: 9
  },
  tagRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  tag: {
    fontSize: 11.5,
    color: COLORS.textMuted,
    backgroundColor: 'rgba(0,0,0,0.3)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    overflow: 'hidden'
  },
  footer: {
    marginTop: 10,
    textAlign: 'center',
    fontSize: 12,
    color: COLORS.textDim
  }
});
