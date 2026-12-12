import React, { useState } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { HoldToRevealCard } from '../components/HoldToRevealCard';
import { QrCodeSvg } from '../components/QrCodeSvg';
import { ActiveGame } from '../storage/gameStorage';
import { COLORS, RADIUS } from '../theme';

interface QrDistributeScreenProps {
  game: ActiveGame;
  onSelectIndex: (index: number) => void;
  onMarkSeenAndNext: (index: number) => void;
  onFinishAll: () => void;
  onRequestAbort: () => void;
  onToast: (msg: string) => void;
}

export function QrDistributeScreen({
  game,
  onSelectIndex,
  onMarkSeenAndNext,
  onFinishAll,
  onRequestAbort,
  onToast
}: QrDistributeScreenProps) {
  const [previewOpen, setPreviewOpen] = useState(false);

  const total = game.players.length;
  const idx = game.currentIndex;
  const player = game.players[idx];
  const seenCount = game.players.filter((p) => p.seen).length;
  const allSeen = seenCount === total;
  const hasCustomUrl = Boolean(game.webPeekBaseUrl.trim());

  const handleCopy = async () => {
    await Clipboard.setStringAsync(player.peekUrl);
    if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
    onToast(`${player.name}님의 암호화 역할 링크를 복사했습니다.`);
  };

  const handleShare = async () => {
    try {
      await Share.share({
        message: `[Bang! 역할 카드] ${player.name}님만 열어보세요!\n${player.peekUrl}`
      });
    } catch {
      // User dismissed share sheet
    }
  };

  return (
    <View style={styles.root}>
      <View style={styles.topbar}>
        <Pressable style={styles.topBtn} onPress={onRequestAbort}>
          <Text style={styles.topBtnText}>← 설정</Text>
        </Pressable>
        <Text style={styles.topTitle}>개인별 암호화 QR</Text>
        <View style={styles.topBadge}>
          <Text style={styles.topBadgeText}>
            {seenCount} / {total} 완료
          </Text>
        </View>
      </View>

      {/* Player Tabs */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.tabsRow}
        style={styles.tabsScroll}
      >
        {game.players.map((p, i) => {
          const active = i === idx;
          return (
            <Pressable
              key={p.id}
              style={[styles.tabBtn, active && styles.tabActive, p.seen && styles.tabDone]}
              onPress={() => {
                if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
                onSelectIndex(i);
              }}
            >
              <Text
                style={[
                  styles.tabText,
                  p.seen && styles.tabTextDone,
                  active && styles.tabTextActive
                ]}
              >
                {p.seen ? '✓ ' : `${i + 1}. `}
                {p.name}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <View style={styles.card}>
          <Text style={styles.kicker}>{idx + 1}번째 플레이어 전용 QR</Text>
          <Text style={styles.playerName}>{player.name}</Text>
          <Text style={styles.subText}>
            {player.name}님만 본인 폰 카메라로 스캔하세요.{'\n'}
            방장 화면에는 역할이 노출되지 않습니다.
          </Text>

          <View style={{ marginVertical: 14 }}>
            <QrCodeSvg value={player.peekUrl} size={228} />
          </View>

          <View style={styles.actionRow}>
            <Pressable style={styles.secondaryBtn} onPress={handleCopy}>
              <Text style={styles.secondaryBtnText}>🔗 링크 복사</Text>
            </Pressable>
            <Pressable style={styles.secondaryBtn} onPress={handleShare}>
              <Text style={styles.secondaryBtnText}>📤 공유 전송</Text>
            </Pressable>
          </View>

          <Pressable
            style={[styles.secondaryBtn, { width: '100%', marginBottom: 10 }]}
            onPress={() => setPreviewOpen(true)}
          >
            <Text style={styles.secondaryBtnText}>👁️ 스캔 화면 미리보기 (여기서 확인)</Text>
          </Pressable>

          <Pressable
            style={styles.primaryBtn}
            onPress={() => {
              if (Platform.OS !== 'web') {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
              }
              onMarkSeenAndNext(idx);
            }}
          >
            <Text style={styles.primaryBtnText}>
              {idx < total - 1
                ? `✅ 스캔 완료 · 다음 (${game.players[idx + 1].name}) →`
                : '✅ 마지막 스캔 완료 · 게임 시작'}
            </Text>
          </Pressable>

          {allSeen ? (
            <Pressable
              style={[styles.secondaryBtn, { width: '100%', marginTop: 8 }]}
              onPress={onFinishAll}
            >
              <Text style={styles.secondaryBtnText}>🚀 전원 확인 완료 — 게임 화면으로 이동</Text>
            </Pressable>
          ) : null}

          {!hasCustomUrl ? (
            <View style={styles.callout}>
              <Text style={styles.calloutTitle}>💡 게스트용 웹 주소 안내</Text>
              <Text style={styles.calloutBody}>
                설정 화면에서 아직 웹 수신 주소를 입력하지 않아 예시 주소로 QR이 생성되었습니다.
                실제 모임에서 다른 사람 카메라로 스캔하려면 프로젝트의 web-peek 폴더를 무료 배포(GitHub Pages/Netlify)한 주소를 설정에 입력해주세요!
              </Text>
            </View>
          ) : null}
        </View>
      </ScrollView>

      {/* In-App Preview Modal */}
      <Modal
        visible={previewOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setPreviewOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHead}>
              <Text style={styles.modalTitle}>📱 {player.name}님 스캔 화면 미리보기</Text>
              <Pressable style={styles.topBtn} onPress={() => setPreviewOpen(false)}>
                <Text style={styles.topBtnText}>닫기</Text>
              </Pressable>
            </View>
            <HoldToRevealCard
              playerName={player.name}
              roleId={player.roleId}
              showGuide={game.options.showGuide}
              buttonLabel="👆 꾹 눌러서 역할 확인 (미리보기)"
            />
          </View>
        </View>
      </Modal>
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
  tabsScroll: {
    flexGrow: 0
  },
  tabsRow: {
    paddingHorizontal: 16,
    paddingBottom: 10,
    gap: 6
  },
  tabBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border
  },
  tabDone: {
    borderColor: COLORS.successBorder
  },
  tabActive: {
    backgroundColor: COLORS.goldDim,
    borderColor: COLORS.goldBright
  },
  tabText: {
    color: COLORS.textMuted,
    fontSize: 12.5,
    fontWeight: '700'
  },
  tabTextDone: {
    color: COLORS.successText
  },
  tabTextActive: {
    color: COLORS.goldBright
  },
  body: {
    paddingHorizontal: 16,
    paddingBottom: 38
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 18,
    alignItems: 'center'
  },
  kicker: {
    fontSize: 12.5,
    fontWeight: '800',
    color: COLORS.gold,
    marginBottom: 4
  },
  playerName: {
    fontSize: 28,
    fontWeight: '900',
    color: COLORS.goldBright
  },
  subText: {
    marginTop: 6,
    fontSize: 13,
    lineHeight: 19,
    color: COLORS.textMuted,
    textAlign: 'center'
  },
  actionRow: {
    flexDirection: 'row',
    gap: 8,
    width: '100%',
    marginBottom: 8
  },
  secondaryBtn: {
    flex: 1,
    minHeight: 42,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surface2,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12
  },
  secondaryBtnText: {
    color: COLORS.text,
    fontSize: 13.5,
    fontWeight: '700'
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
  callout: {
    width: '100%',
    marginTop: 14,
    padding: 12,
    borderRadius: 12,
    backgroundColor: 'rgba(220, 166, 62, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(220, 166, 62, 0.3)'
  },
  calloutTitle: {
    color: COLORS.goldBright,
    fontSize: 12.5,
    fontWeight: '800',
    marginBottom: 4
  },
  calloutBody: {
    color: COLORS.textMuted,
    fontSize: 12,
    lineHeight: 18
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(8, 6, 4, 0.8)',
    justifyContent: 'center',
    padding: 16
  },
  modalSheet: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    padding: 16
  },
  modalHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12
  },
  modalTitle: {
    color: COLORS.goldBright,
    fontSize: 15.5,
    fontWeight: '800'
  }
});
