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
import { EmojiPinPicker } from '../components/EmojiPinPicker';
import { HoldToRevealCard } from '../components/HoldToRevealCard';
import { QrCodeSvg } from '../components/QrCodeSvg';
import { ROLES, ROLE_ORDER } from '../core/roles';
import { ActiveGame, PlayerRecord } from '../storage/gameStorage';
import { COLORS, RADIUS } from '../theme';

interface InGameScreenProps {
  game: ActiveGame;
  onGoHome: () => void;
  onEndGame: () => void;
  onToast: (msg: string) => void;
}

type ModalState =
  | null
  | { type: 'qr'; player: PlayerRecord }
  | { type: 'pin'; player: PlayerRecord }
  | { type: 'hold'; player: PlayerRecord }
  | { type: 'confirm-end' };

export function InGameScreen({ game, onGoHome, onEndGame, onToast }: InGameScreenProps) {
  const [modal, setModal] = useState<ModalState>(null);

  const sheriffs = game.players.filter((p) => p.roleId === 'sheriff');
  const sheriffNames = sheriffs.map((p) => p.name).join(', ');

  const handlePlayerTap = (player: PlayerRecord) => {
    if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
    if (game.mode === 'qr') {
      setModal({ type: 'qr', player });
    } else if (player.pin) {
      setModal({ type: 'pin', player });
    } else {
      setModal({ type: 'hold', player });
    }
  };

  const handleVerifyPin = (emoji: string) => {
    if (modal?.type !== 'pin') return;
    if (emoji === modal.player.pin) {
      setModal({ type: 'hold', player: modal.player });
    } else {
      if (Platform.OS !== 'web') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      }
      onToast('이모지 PIN이 일치하지 않습니다.');
    }
  };

  const handleCopyLink = async (player: PlayerRecord) => {
    await Clipboard.setStringAsync(player.peekUrl);
    onToast(`${player.name}님의 암호화 링크를 복사했습니다.`);
  };

  const handleShareLink = async (player: PlayerRecord) => {
    try {
      await Share.share({
        message: `[Bang! 역할 카드] ${player.name}님만 열어보세요!\n${player.peekUrl}`
      });
    } catch {
      // Dismissed
    }
  };

  return (
    <View style={styles.root}>
      <View style={styles.topbar}>
        <Pressable style={styles.topBtn} onPress={onGoHome}>
          <Text style={styles.topBtnText}>← 홈</Text>
        </Pressable>
        <Text style={styles.topTitle}>🎮 게임 진행 중</Text>
        <View style={styles.topBadge}>
          <Text style={styles.topBadgeText}>#{game.code}</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        {/* Game Summary */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardLabel}>이번 판 정보 ({game.players.length}인)</Text>
            <View style={styles.goldPill}>
              <Text style={styles.goldPillText}>⭐ 보안관: {sheriffNames}</Text>
            </View>
          </View>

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

        {/* Re-peek Grid */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardLabel}>역할 깜빡했나요? 다시 확인</Text>
            <View style={styles.mutedPill}>
              <Text style={styles.mutedPillText}>
                {game.mode === 'qr'
                  ? 'QR 재스캔'
                  : game.options.enablePin
                    ? '이모지 PIN 보호'
                    : '꾹 눌러 확인'}
              </Text>
            </View>
          </View>
          <Text style={styles.helperText}>
            {game.mode === 'qr'
              ? '본인 이름을 눌러 개인 QR을 다시 띄우거나 링크를 공유할 수 있습니다.'
              : '본인 이름을 눌러 다른 사람 몰래 역할을 다시 확인할 수 있습니다.'}
          </Text>

          <View style={styles.playerGrid}>
            {game.players.map((p) => {
              const showSheriffBadge = p.roleId === 'sheriff' && game.options.autoRevealSheriff;
              return (
                <Pressable
                  key={p.id}
                  style={({ pressed }) => [styles.playerTile, pressed && styles.pressed]}
                  onPress={() => handlePlayerTap(p)}
                >
                  <Text style={styles.playerTileName} numberOfLines={1}>
                    {p.name}
                  </Text>
                  <Text style={showSheriffBadge ? styles.sheriffTag : styles.peekHint}>
                    {showSheriffBadge ? '⭐ 보안관' : '확인 →'}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* End Game Card */}
        <View style={styles.card}>
          <Text style={[styles.helperText, { textAlign: 'center', marginBottom: 12 }]}>
            게임이 끝났다면 모든 플레이어의 정체를 한 번에 공개하고 다음 판을 준비하세요.
          </Text>
          <Pressable
            style={styles.dangerBtn}
            onPress={() => setModal({ type: 'confirm-end' })}
          >
            <Text style={styles.dangerBtnText}>🏁 게임 종료 · 전체 역할 공개</Text>
          </Pressable>
        </View>
      </ScrollView>

      {/* Modals */}
      <Modal
        visible={modal !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setModal(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            {modal?.type === 'qr' ? (
              <>
                <View style={styles.modalHead}>
                  <Text style={styles.modalTitle}>📱 {modal.player.name}님 개인 QR</Text>
                  <Pressable style={styles.topBtn} onPress={() => setModal(null)}>
                    <Text style={styles.topBtnText}>닫기</Text>
                  </Pressable>
                </View>
                <View style={{ marginVertical: 12 }}>
                  <QrCodeSvg value={modal.player.peekUrl} size={220} />
                </View>
                <View style={styles.modalBtnRow}>
                  <Pressable
                    style={styles.secondaryBtn}
                    onPress={() => handleCopyLink(modal.player)}
                  >
                    <Text style={styles.secondaryBtnText}>🔗 복사</Text>
                  </Pressable>
                  <Pressable
                    style={styles.secondaryBtn}
                    onPress={() => handleShareLink(modal.player)}
                  >
                    <Text style={styles.secondaryBtnText}>📤 공유</Text>
                  </Pressable>
                </View>
                <Pressable
                  style={[styles.primaryBtn, { marginTop: 8 }]}
                  onPress={() => setModal({ type: 'hold', player: modal.player })}
                >
                  <Text style={styles.primaryBtnText}>👁️ 여기서 꾹 눌러 보기</Text>
                </Pressable>
              </>
            ) : null}

            {modal?.type === 'pin' ? (
              <>
                <View style={styles.modalHead}>
                  <Text style={styles.modalTitle}>🔐 {modal.player.name}님 본인 확인</Text>
                  <Pressable style={styles.topBtn} onPress={() => setModal(null)}>
                    <Text style={styles.topBtnText}>닫기</Text>
                  </Pressable>
                </View>
                <Text style={styles.helperText}>
                  역할을 뽑을 때 선택했던 나만의 이모지 PIN을 눌러주세요.
                </Text>
                <EmojiPinPicker
                  selected={null}
                  onSelect={handleVerifyPin}
                  title="내 이모지 PIN 터치"
                />
              </>
            ) : null}

            {modal?.type === 'hold' ? (
              <>
                <View style={styles.modalHead}>
                  <Text style={styles.modalTitle}>🔒 {modal.player.name}님 역할 재확인</Text>
                  <Pressable style={styles.topBtn} onPress={() => setModal(null)}>
                    <Text style={styles.topBtnText}>닫기</Text>
                  </Pressable>
                </View>
                <HoldToRevealCard
                  playerName={modal.player.name}
                  roleId={modal.player.roleId}
                  showGuide={game.options.showGuide}
                />
              </>
            ) : null}

            {modal?.type === 'confirm-end' ? (
              <>
                <View style={styles.modalHead}>
                  <Text style={styles.modalTitle}>🏁 정말 게임을 종료할까요?</Text>
                  <Pressable style={styles.topBtn} onPress={() => setModal(null)}>
                    <Text style={styles.topBtnText}>닫기</Text>
                  </Pressable>
                </View>
                <Text style={[styles.helperText, { fontSize: 14, marginBottom: 16 }]}>
                  확인을 누르면 모든 플레이어({game.players.length}명)의 역할이 화면에 즉시 공개됩니다.
                  아직 게임 중이라면 취소를 눌러주세요!
                </Text>
                <View style={styles.modalBtnRow}>
                  <Pressable style={styles.secondaryBtn} onPress={() => setModal(null)}>
                    <Text style={styles.secondaryBtnText}>취소</Text>
                  </Pressable>
                  <Pressable
                    style={[styles.dangerBtn, { flex: 1 }]}
                    onPress={() => {
                      setModal(null);
                      onEndGame();
                    }}
                  >
                    <Text style={styles.dangerBtnText}>전체 역할 공개</Text>
                  </Pressable>
                </View>
              </>
            ) : null}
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
  body: {
    paddingHorizontal: 16,
    paddingBottom: 38
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    marginBottom: 14
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 10
  },
  cardLabel: {
    color: COLORS.goldBright,
    fontSize: 13.5,
    fontWeight: '800'
  },
  goldPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.goldDim,
    borderWidth: 1,
    borderColor: COLORS.borderStrong
  },
  goldPillText: {
    color: COLORS.goldBright,
    fontSize: 11.5,
    fontWeight: '800'
  },
  mutedPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: COLORS.subtleBorder
  },
  mutedPillText: {
    color: COLORS.textMuted,
    fontSize: 11.5,
    fontWeight: '700'
  },
  summaryRow: {
    flexDirection: 'row',
    gap: 8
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
  helperText: {
    fontSize: 12.5,
    lineHeight: 19,
    color: COLORS.textMuted,
    marginBottom: 10
  },
  playerGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8
  },
  playerTile: {
    width: '48.5%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.26)',
    borderWidth: 1,
    borderColor: COLORS.border
  },
  pressed: {
    opacity: 0.85
  },
  playerTileName: {
    flex: 1,
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '700',
    marginRight: 6
  },
  sheriffTag: {
    color: COLORS.goldBright,
    fontSize: 11,
    fontWeight: '800'
  },
  peekHint: {
    color: COLORS.textDim,
    fontSize: 12
  },
  dangerBtn: {
    minHeight: 50,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.dangerBg,
    borderWidth: 1,
    borderColor: COLORS.dangerBorder,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16
  },
  dangerBtnText: {
    color: COLORS.dangerText,
    fontSize: 15,
    fontWeight: '800'
  },
  primaryBtn: {
    minHeight: 48,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.gold,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16
  },
  primaryBtnText: {
    color: '#1a120a',
    fontSize: 15,
    fontWeight: '900'
  },
  secondaryBtn: {
    flex: 1,
    minHeight: 46,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surface2,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14
  },
  secondaryBtnText: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '700'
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
    marginBottom: 10
  },
  modalTitle: {
    color: COLORS.goldBright,
    fontSize: 15.5,
    fontWeight: '800'
  },
  modalBtnRow: {
    flexDirection: 'row',
    gap: 10
  }
});
