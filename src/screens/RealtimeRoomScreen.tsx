import React, { useEffect, useRef, useState } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { HoldToRevealCard } from '../components/HoldToRevealCard';
import { QrCodeSvg } from '../components/QrCodeSvg';
import {
  ROLES,
  ROLE_ORDER,
  RoleCounts,
  RoleId,
  formatCountsSummary,
  getRecommendedPreset,
  totalRoleCount
} from '../core/roles';
import { SetupState } from '../storage/gameStorage';
import { COLORS, RADIUS } from '../theme';

interface RealtimePlayer {
  id: string;
  name: string;
  isHost: boolean;
  connected: boolean;
  acknowledged: boolean;
  roleId: RoleId | null;
}

interface RealtimeState {
  roomCode: string;
  stage: 'lobby' | 'dealt' | 'sheriff' | 'recap';
  counts: RoleCounts;
  customCounts: boolean;
  options: { showGuide: boolean; autoRevealSheriff: boolean };
  hostPlaying: boolean;
  you: {
    id: string | null;
    name: string;
    isHost: boolean;
    roleId: RoleId | null;
    acknowledged: boolean;
  } | null;
  players: RealtimePlayer[];
}

interface RealtimeRoomScreenProps {
  setup: SetupState;
  onChangeSetup: (next: SetupState) => void;
  onBack: () => void;
  onToast: (msg: string) => void;
}

function normalizeServerHttpUrl(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `http://${trimmed}`;
}

function toWebSocketUrl(httpUrl: string): string {
  const clean = normalizeServerHttpUrl(httpUrl);
  if (clean.startsWith('https://')) return clean.replace(/^https:\/\//i, 'wss://') + '/ws';
  return clean.replace(/^http:\/\//i, 'ws://') + '/ws';
}

export function RealtimeRoomScreen({
  setup,
  onChangeSetup,
  onBack,
  onToast
}: RealtimeRoomScreenProps) {
  const [serverUrl, setServerUrl] = useState(setup.realtimeServerUrl);
  const [hostName, setHostName] = useState(setup.realtimeHostName);
  const [hostPlaying, setHostPlaying] = useState(setup.realtimeHostPlaying);

  const [connecting, setConnecting] = useState(false);
  const [connected, setConnected] = useState(false);
  const [errorText, setErrorText] = useState('');
  const [roomState, setRoomState] = useState<RealtimeState | null>(null);
  const [showJoinQr, setShowJoinQr] = useState(false);
  const [confirmEndOpen, setConfirmEndOpen] = useState(false);

  const wsRef = useRef<WebSocket | null>(null);
  const hostTokenRef = useRef<string | null>(null);
  const roomCodeRef = useRef<string | null>(null);
  const pingRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const reconnectRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const manualCloseRef = useRef(false);

  const cleanupSocket = () => {
    if (pingRef.current) clearInterval(pingRef.current);
    if (reconnectRef.current) clearTimeout(reconnectRef.current);
    pingRef.current = null;
    reconnectRef.current = null;
    if (wsRef.current) {
      try {
        wsRef.current.close();
      } catch {}
      wsRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      manualCloseRef.current = true;
      cleanupSocket();
    };
  }, []);

  const sendMsg = (payload: Record<string, unknown>) => {
    if (wsRef.current && wsRef.current.readyState === 1) {
      wsRef.current.send(JSON.stringify(payload));
    }
  };

  const openConnection = async (reconnectMode: boolean) => {
    const httpUrl = normalizeServerHttpUrl(serverUrl);
    if (!httpUrl) {
      setErrorText('실시간 서버 주소를 입력해주세요.');
      return;
    }

    onChangeSetup({
      ...setup,
      realtimeServerUrl: httpUrl,
      realtimeHostName: hostName.trim() || '방장',
      realtimeHostPlaying: hostPlaying
    });

    manualCloseRef.current = false;
    cleanupSocket();
    setErrorText('');
    setConnecting(true);

    // Wake up Render free-tier instance cleanly over HTTP before WebSocket upgrade
    if (!reconnectMode && /^https?:\/\//i.test(httpUrl)) {
      try {
        await fetch(`${httpUrl}/health`);
      } catch {
        // Proceed to WebSocket attempt even if health ping fails
      }
      if (manualCloseRef.current) return;
    }

    const wsUrl = toWebSocketUrl(httpUrl);
    const socket = new WebSocket(wsUrl);
    wsRef.current = socket;

    socket.onopen = () => {
      setConnected(true);
      setConnecting(false);
      if (reconnectMode && roomCodeRef.current && hostTokenRef.current) {
        socket.send(
          JSON.stringify({
            type: 'host_reconnect',
            roomCode: roomCodeRef.current,
            hostToken: hostTokenRef.current
          })
        );
      } else {
        socket.send(
          JSON.stringify({
            type: 'host_create',
            hostName: hostName.trim() || '방장',
            hostPlaying,
            showGuide: setup.options.showGuide,
            autoRevealSheriff: setup.options.autoRevealSheriff
          })
        );
      }

      pingRef.current = setInterval(() => {
        if (socket.readyState === 1) {
          socket.send(JSON.stringify({ type: 'ping' }));
        }
      }, 20000);
    };

    socket.onmessage = (event) => {
      let msg: any;
      try {
        msg = JSON.parse(String(event.data));
      } catch {
        return;
      }

      if (msg.type === 'room_created') {
        roomCodeRef.current = msg.roomCode;
        hostTokenRef.current = msg.hostToken;
        return;
      }

      if (msg.type === 'state') {
        setRoomState(msg as RealtimeState);
        return;
      }

      if (msg.type === 'error') {
        onToast(msg.message || '오류가 발생했습니다.');
        if (msg.code === 'ROOM_NOT_FOUND') {
          roomCodeRef.current = null;
          hostTokenRef.current = null;
          setRoomState(null);
        }
      }
    };

    socket.onerror = () => {
      // Handled in onclose
    };

    socket.onclose = () => {
      setConnected(false);
      setConnecting(false);
      if (pingRef.current) {
        clearInterval(pingRef.current);
        pingRef.current = null;
      }
      if (manualCloseRef.current) return;

      if (roomCodeRef.current && hostTokenRef.current) {
        reconnectRef.current = setTimeout(() => {
          openConnection(true);
        }, 2500);
      } else {
        setErrorText(
          `서버(${httpUrl})에 연결할 수 없습니다.\nPC에서 실시간 서버가 켜져 있는지, 같은 Wi-Fi인지 또는 배포된 https 주소인지 확인해주세요.`
        );
      }
    };
  };

  const leaveRoom = () => {
    manualCloseRef.current = true;
    cleanupSocket();
    roomCodeRef.current = null;
    hostTokenRef.current = null;
    setRoomState(null);
    setConnected(false);
    setShowJoinQr(false);
  };

  const normalizedHttp = normalizeServerHttpUrl(serverUrl);
  const joinUrl = roomState ? `${normalizedHttp}/room/${roomState.roomCode}` : '';

  const shareInviteToKakao = async () => {
    if (!roomState) return;
    const message =
      `🤠 [Bang! 역할 뽑기 방 열림 - #${roomState.roomCode}]\n` +
      `아래 링크 눌러서 닉네임만 입력하면 각자 폰으로 비밀 역할이 바로 도착해요!\n` +
      `${joinUrl}`;
    try {
      await Share.share({ message });
    } catch {
      // Dismissed
    }
  };

  const copyInviteLink = async () => {
    if (!joinUrl) return;
    await Clipboard.setStringAsync(joinUrl);
    if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
    onToast('단톡방 공유용 초대 링크를 복사했습니다!');
  };

  /* =========================
     VIEW 1: CONNECT / CREATE ROOM
     ========================= */
  if (!roomState) {
    return (
      <View style={styles.root}>
        <View style={styles.topbar}>
          <Pressable
            style={styles.topBtn}
            onPress={() => {
              leaveRoom();
              onBack();
            }}
          >
            <Text style={styles.topBtnText}>← 홈</Text>
          </Pressable>
          <Text style={styles.topTitle}>🚀 단톡방 실시간 방</Text>
          <View style={styles.topBadge}>
            <Text style={styles.topBadgeText}>1링크 공유</Text>
          </View>
        </View>

        <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
          <View style={styles.card}>
            <Text style={styles.cardLabel}>어떻게 동작하나요?</Text>
            <Text style={styles.descText}>
              1. 방을 만들면 초대 링크가 딱 1개 생성됩니다.{'\n'}
              2. 모임 단톡방에 링크를 1번만 공유하세요.{'\n'}
              3. 참가자들이 눌러서 닉네임만 입력하면, 방장이 버튼 하나로 전원에게 각자 역할을 동시 전송합니다!
            </Text>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardLabel}>방장 설정</Text>

            <View style={styles.optionRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.optionTitle}>방장도 게임에 함께 참가</Text>
                <Text style={styles.optionSub}>
                  켜두면 방장 본인 역할만 이 앱에서 꾹 눌러 확인하며 스포일러 없이 같이 플레이합니다.
                </Text>
              </View>
              <Switch
                value={hostPlaying}
                onValueChange={setHostPlaying}
                trackColor={{ false: '#3b3026', true: COLORS.gold }}
                thumbColor={hostPlaying ? '#1a120a' : '#e6dccb'}
              />
            </View>

            {hostPlaying ? (
              <View style={{ marginTop: 10 }}>
                <Text style={styles.fieldLabel}>방장 닉네임</Text>
                <TextInput
                  style={styles.input}
                  value={hostName}
                  onChangeText={setHostName}
                  placeholder="예: 방장"
                  placeholderTextColor={COLORS.textDim}
                  maxLength={16}
                />
              </View>
            ) : null}

            <Text style={[styles.fieldLabel, { marginTop: 12 }]}>실시간 서버 주소</Text>
            <TextInput
              style={styles.input}
              value={serverUrl}
              onChangeText={setServerUrl}
              placeholder="https://bang-assistant-realtime.onrender.com"
              placeholderTextColor={COLORS.textDim}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
            />
            <Text style={styles.helperText}>
              기본 클라우드 서버가 설정되어 있어 와이파이 없이 5G에서도 바로 작동합니다. (오랜만에 처음 연결할 때는 무료 서버가 깨어나는 데 15~30초 정도 걸릴 수 있어요.)
            </Text>

            {errorText ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{errorText}</Text>
              </View>
            ) : null}

            <Pressable
              style={[styles.primaryBtn, { marginTop: 16 }, connecting && styles.disabledBtn]}
              disabled={connecting}
              onPress={() => openConnection(false)}
            >
              <Text style={styles.primaryBtnText}>
                {connecting ? '서버 깨우는 중... (최대 30초)' : '🚀 실시간 방 만들기'}
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </View>
    );
  }

  /* =========================
     VIEW 2: LIVE LOBBY
     ========================= */
  if (roomState.stage === 'lobby') {
    const joinedCount = roomState.players.length;
    const sum = totalRoleCount(roomState.counts);
    const canDeal = joinedCount >= 4 && sum === joinedCount && roomState.counts.sheriff >= 1;
    const presetInfo = getRecommendedPreset(Math.max(4, joinedCount));

    const adjustCount = (roleId: RoleId, delta: number) => {
      if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
      const min = roleId === 'sheriff' ? 1 : 0;
      const nextCounts = {
        ...roomState.counts,
        [roleId]: Math.max(min, Math.min(12, roomState.counts[roleId] + delta))
      };
      sendMsg({ type: 'host_update_settings', counts: nextCounts, customCounts: true });
    };

    return (
      <View style={styles.root}>
        <View style={styles.topbar}>
          <Pressable style={styles.topBtn} onPress={leaveRoom}>
            <Text style={styles.topBtnText}>← 방 나가기</Text>
          </Pressable>
          <Text style={styles.topTitle}>방 #{roomState.roomCode}</Text>
          <View style={[styles.topBadge, connected ? styles.badgeLive : styles.badgeWarn]}>
            <Text style={connected ? styles.badgeLiveText : styles.badgeWarnText}>
              {connected ? '● 실시간' : '재연결...'}
            </Text>
          </View>
        </View>

        <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
          {/* Invite Link Card */}
          <View style={[styles.card, styles.featuredCard]}>
            <View style={styles.cardHeader}>
              <Text style={styles.cardLabel}>1. 단톡방에 초대 링크 공유</Text>
              <View style={styles.goldPill}>
                <Text style={styles.goldPillText}>코드 {roomState.roomCode}</Text>
              </View>
            </View>
            <Text style={styles.urlPreview} numberOfLines={1}>
              {joinUrl}
            </Text>

            <Pressable style={styles.primaryBtn} onPress={shareInviteToKakao}>
              <Text style={styles.primaryBtnText}>💬 단톡방에 초대 링크 공유</Text>
            </Pressable>

            <View style={styles.actionRow}>
              <Pressable style={styles.secondaryBtn} onPress={copyInviteLink}>
                <Text style={styles.secondaryBtnText}>🔗 링크 복사</Text>
              </Pressable>
              <Pressable
                style={styles.secondaryBtn}
                onPress={() => setShowJoinQr((v) => !v)}
              >
                <Text style={styles.secondaryBtnText}>
                  {showJoinQr ? '📱 QR 닫기' : '📱 입장 QR 보기'}
                </Text>
              </Pressable>
            </View>

            {showJoinQr ? (
              <View style={{ marginTop: 14, alignItems: 'center' }}>
                <QrCodeSvg value={joinUrl} size={200} />
                <Text style={styles.helperText}>카톡 열기 귀찮은 옆 사람은 이 QR을 찍어 바로 입장!</Text>
              </View>
            ) : null}
          </View>

          {/* Live Joined Players */}
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Text style={styles.cardLabel}>2. 실시간 입장 현황</Text>
              <View style={styles.goldPill}>
                <Text style={styles.goldPillText}>{joinedCount}명 입장</Text>
              </View>
            </View>

            {roomState.players.length === 0 ? (
              <Text style={styles.helperText}>아직 입장한 참가자가 없습니다. 위 링크를 공유해주세요!</Text>
            ) : (
              <View style={styles.playerList}>
                {roomState.players.map((p, i) => (
                  <View key={p.id} style={styles.playerRow}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <View
                        style={[
                          styles.connDot,
                          { backgroundColor: p.connected ? COLORS.success : COLORS.textDim }
                        ]}
                      />
                      <Text style={styles.playerRowName}>
                        {i + 1}. {p.name} {p.isHost ? '👑' : ''}
                      </Text>
                    </View>
                    {!p.isHost ? (
                      <Pressable
                        style={styles.kickBtn}
                        onPress={() => sendMsg({ type: 'host_kick', playerId: p.id })}
                      >
                        <Text style={styles.kickBtnText}>제외</Text>
                      </Pressable>
                    ) : (
                      <Text style={styles.hostTag}>방장</Text>
                    )}
                  </View>
                ))}
              </View>
            )}
          </View>

          {/* Role Balance */}
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Text style={styles.cardLabel}>3. 역할 구성 ({joinedCount >= 4 ? presetInfo.label : '4명 이상 필요'})</Text>
              {roomState.customCounts ? (
                <Pressable
                  style={styles.smallBtn}
                  onPress={() => sendMsg({ type: 'host_update_settings', customCounts: false })}
                >
                  <Text style={styles.smallBtnText}>자동 추천</Text>
                </Pressable>
              ) : null}
            </View>

            {ROLE_ORDER.map((roleId) => {
              const role = ROLES[roleId];
              const val = roomState.counts[roleId];
              const min = roleId === 'sheriff' ? 1 : 0;
              return (
                <View key={roleId} style={styles.roleRow}>
                  <View style={styles.roleInfo}>
                    <View style={[styles.roleDot, { backgroundColor: role.color }]} />
                    <Text style={styles.roleName}>{role.name}</Text>
                  </View>
                  <View style={styles.miniStepper}>
                    <Pressable
                      style={[styles.miniBtn, val <= min && styles.disabledBtn]}
                      disabled={val <= min}
                      onPress={() => adjustCount(roleId, -1)}
                    >
                      <Text style={styles.miniBtnText}>−</Text>
                    </Pressable>
                    <Text style={styles.miniVal}>{val}</Text>
                    <Pressable
                      style={styles.miniBtn}
                      onPress={() => adjustCount(roleId, 1)}
                    >
                      <Text style={styles.miniBtnText}>+</Text>
                    </Pressable>
                  </View>
                </View>
              );
            })}

            <View style={[styles.balanceBar, canDeal ? styles.balanceOk : styles.balanceWarn]}>
              <Text style={canDeal ? styles.balanceOkText : styles.balanceWarnText}>
                {joinedCount < 4
                  ? `최소 4명 이상 입장해야 시작할 수 있어요 (현재 ${joinedCount}명)`
                  : sum === joinedCount
                    ? `✓ ${joinedCount}명 역할 구성 완료!`
                    : `역할 합계(${sum}명)를 입장 인원(${joinedCount}명)에 맞춰주세요`}
              </Text>
            </View>
          </View>

          <Pressable
            style={[styles.primaryBtn, !canDeal && styles.disabledBtn]}
            disabled={!canDeal}
            onPress={() => {
              if (Platform.OS !== 'web') {
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
              }
              sendMsg({ type: 'host_deal' });
            }}
          >
            <Text style={styles.primaryBtnText}>
              🃏 {joinedCount}명 전원에게 역할 동시 분배
            </Text>
          </Pressable>
        </ScrollView>
      </View>
    );
  }

  /* =========================
     VIEW 3: DEALT / SHERIFF REVEALED (IN-GAME)
     ========================= */
  if (roomState.stage === 'dealt' || roomState.stage === 'sheriff') {
    const ackCount = roomState.players.filter((p) => p.acknowledged).length;
    const total = roomState.players.length;
    const sheriffs = roomState.players.filter((p) => p.roleId === 'sheriff');
    const sheriffNames = sheriffs.map((p) => p.name).join(', ');

    return (
      <View style={styles.root}>
        <View style={styles.topbar}>
          <Pressable style={styles.topBtn} onPress={onBack}>
            <Text style={styles.topBtnText}>← 홈</Text>
          </Pressable>
          <Text style={styles.topTitle}>🎮 실시간 진행 (#{roomState.roomCode})</Text>
          <View style={[styles.topBadge, styles.badgeLive]}>
            <Text style={styles.badgeLiveText}>
              확인 {ackCount}/{total}
            </Text>
          </View>
        </View>

        <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
          {roomState.stage === 'sheriff' && sheriffNames ? (
            <View style={styles.sheriffBanner}>
              <Text style={styles.sheriffKicker}>⭐ 전원 화면에 보안관 공개 완료 (생명력 +1)</Text>
              <Text style={styles.sheriffNameText}>{sheriffNames}</Text>
            </View>
          ) : null}

          {/* Host's own secret card (spoiler-free!) */}
          {roomState.you && roomState.you.roleId ? (
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <Text style={styles.cardLabel}>내 비밀 역할 카드 (방장)</Text>
                <View style={styles.goldPill}>
                  <Text style={styles.goldPillText}>스포일러 방지</Text>
                </View>
              </View>
              <HoldToRevealCard
                playerName={roomState.you.name}
                roleId={roomState.you.roleId}
                showGuide={roomState.options.showGuide}
                onFirstReveal={() => sendMsg({ type: 'player_ack' })}
              />
            </View>
          ) : null}

          {/* Real-time player confirmation board */}
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Text style={styles.cardLabel}>참가자 역할 확인 현황</Text>
              <Text style={styles.helperInline}>
                {ackCount} / {total}명 확인
              </Text>
            </View>

            <View style={styles.ackGrid}>
              {roomState.players.map((p) => (
                <View
                  key={p.id}
                  style={[styles.ackTile, p.acknowledged && styles.ackTileDone]}
                >
                  <Text style={styles.ackName} numberOfLines={1}>
                    {p.name}
                  </Text>
                  <Text style={p.acknowledged ? styles.ackOk : styles.ackWait}>
                    {p.acknowledged ? '✓ 확인됨' : '대기 중'}
                  </Text>
                </View>
              ))}
            </View>

            <View style={styles.summaryRow}>
              {ROLE_ORDER.map((id) => (
                <View key={id} style={styles.summaryCell}>
                  <Text style={styles.summaryLabel}>{ROLES[id].name}</Text>
                  <Text style={[styles.summaryVal, { color: ROLES[id].color }]}>
                    {roomState.counts[id]}
                  </Text>
                </View>
              ))}
            </View>
          </View>

          {/* Host Actions */}
          {roomState.stage === 'dealt' ? (
            <Pressable
              style={[styles.primaryBtn, { marginBottom: 10 }]}
              onPress={() => {
                if (Platform.OS !== 'web') {
                  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
                }
                sendMsg({ type: 'host_reveal_sheriff' });
              }}
            >
              <Text style={styles.primaryBtnText}>⭐ 전원 폰에 보안관 공개하기</Text>
            </Pressable>
          ) : null}

          <Pressable
            style={styles.dangerBtn}
            onPress={() => setConfirmEndOpen(true)}
          >
            <Text style={styles.dangerBtnText}>🏁 게임 종료 · 전원 폰에 전체 역할 공개</Text>
          </Pressable>
        </ScrollView>

        {/* Confirm End Modal */}
        <Modal
          visible={confirmEndOpen}
          transparent
          animationType="fade"
          onRequestClose={() => setConfirmEndOpen(false)}
        >
          <View style={styles.modalBackdrop}>
            <View style={styles.modalSheet}>
              <Text style={styles.modalTitle}>🏁 정말 게임을 종료할까요?</Text>
              <Text style={[styles.descText, { marginVertical: 12 }]}>
                확인을 누르면 참가자 전원({total}명)의 스마트폰 화면에 모든 플레이어의 역할이 즉시 공개됩니다!
              </Text>
              <View style={styles.actionRow}>
                <Pressable
                  style={styles.secondaryBtn}
                  onPress={() => setConfirmEndOpen(false)}
                >
                  <Text style={styles.secondaryBtnText}>취소</Text>
                </Pressable>
                <Pressable
                  style={[styles.dangerBtn, { flex: 1 }]}
                  onPress={() => {
                    setConfirmEndOpen(false);
                    sendMsg({ type: 'host_end_game' });
                  }}
                >
                  <Text style={styles.dangerBtnText}>전체 공개</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </Modal>
      </View>
    );
  }

  /* =========================
     VIEW 4: END-GAME RECAP
     ========================= */
  const groups = [
    {
      title: '⭐ 법 집행 진영 (보안관 & 부관)',
      color: COLORS.sheriff,
      players: roomState.players.filter((p) => p.roleId === 'sheriff' || p.roleId === 'deputy')
    },
    {
      title: '🔥 무법자 진영',
      color: COLORS.outlaw,
      players: roomState.players.filter((p) => p.roleId === 'outlaw')
    },
    {
      title: '🃏 배신자 (단독 승리)',
      color: COLORS.renegade,
      players: roomState.players.filter((p) => p.roleId === 'renegade')
    }
  ].filter((g) => g.players.length > 0);

  return (
    <View style={styles.root}>
      <View style={styles.topbar}>
        <Pressable style={styles.topBtn} onPress={leaveRoom}>
          <Text style={styles.topBtnText}>방 닫기</Text>
        </Pressable>
        <Text style={styles.topTitle}>🏆 전체 역할 공개</Text>
        <View style={styles.topBadge}>
          <Text style={styles.topBadgeText}>#{roomState.roomCode}</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <View style={styles.card}>
          <Text style={styles.cardLabel}>전원 화면에 결과가 공개되었습니다</Text>
          <Text style={styles.helperText}>{formatCountsSummary(roomState.counts)}</Text>

          {groups.map((g) => (
            <View key={g.title} style={{ marginTop: 14 }}>
              <View style={styles.cardHeader}>
                <Text style={[styles.groupTitle, { color: g.color }]}>{g.title}</Text>
                <Text style={[styles.groupTitle, { color: g.color }]}>{g.players.length}명</Text>
              </View>
              {g.players.map((p) => {
                const role = ROLES[p.roleId!];
                return (
                  <View key={p.id} style={[styles.recapRow, { borderLeftColor: role.color }]}>
                    <Text style={styles.recapName}>
                      {p.name} {p.isHost ? '👑' : ''}
                    </Text>
                    <View style={[styles.recapBadge, { backgroundColor: `${role.color}28` }]}>
                      <Text style={[styles.recapBadgeText, { color: role.color }]}>
                        {role.name}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </View>
          ))}
        </View>

        <Pressable
          style={styles.primaryBtn}
          onPress={() => {
            if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
            sendMsg({ type: 'host_next_round' });
          }}
        >
          <Text style={styles.primaryBtnText}>🔄 같은 방에서 바로 다음 판 준비</Text>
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
  topBtnText: { color: COLORS.text, fontSize: 13, fontWeight: '700' },
  topTitle: { color: COLORS.goldBright, fontSize: 16, fontWeight: '800' },
  topBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.surface2,
    borderWidth: 1,
    borderColor: COLORS.border
  },
  topBadgeText: { color: COLORS.textMuted, fontSize: 12, fontWeight: '700' },
  badgeLive: { backgroundColor: COLORS.successBg, borderColor: COLORS.successBorder },
  badgeLiveText: { color: COLORS.successText, fontSize: 11.5, fontWeight: '800' },
  badgeWarn: { backgroundColor: COLORS.dangerBg, borderColor: COLORS.dangerBorder },
  badgeWarnText: { color: COLORS.dangerText, fontSize: 11.5, fontWeight: '800' },
  body: { paddingHorizontal: 16, paddingBottom: 40 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    marginBottom: 14
  },
  featuredCard: {
    borderColor: COLORS.borderStrong,
    backgroundColor: '#251c14'
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
    gap: 8
  },
  cardLabel: { color: COLORS.goldBright, fontSize: 14, fontWeight: '800' },
  descText: { color: COLORS.textMuted, fontSize: 13.5, lineHeight: 21 },
  fieldLabel: { color: COLORS.text, fontSize: 13, fontWeight: '700', marginBottom: 6 },
  input: {
    backgroundColor: 'rgba(0,0,0,0.34)',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
    color: COLORS.text,
    fontSize: 14
  },
  helperText: { marginTop: 8, fontSize: 12, lineHeight: 18, color: COLORS.textMuted },
  helperInline: { fontSize: 12.5, fontWeight: '700', color: COLORS.textMuted },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12
  },
  optionTitle: { color: COLORS.text, fontSize: 14.5, fontWeight: '700' },
  optionSub: { color: COLORS.textMuted, fontSize: 12, marginTop: 2, lineHeight: 17 },
  errorBox: {
    marginTop: 12,
    padding: 12,
    borderRadius: 12,
    backgroundColor: COLORS.dangerBg,
    borderWidth: 1,
    borderColor: COLORS.dangerBorder
  },
  errorText: { color: COLORS.dangerText, fontSize: 12.5, lineHeight: 18, fontWeight: '700' },
  goldPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
    backgroundColor: COLORS.goldDim,
    borderWidth: 1,
    borderColor: COLORS.borderStrong
  },
  goldPillText: { color: COLORS.goldBright, fontSize: 11.5, fontWeight: '800' },
  urlPreview: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: 'rgba(0,0,0,0.34)',
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 10
  },
  actionRow: { flexDirection: 'row', gap: 8, marginTop: 8 },
  primaryBtn: {
    minHeight: 52,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.gold,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16
  },
  primaryBtnText: { color: '#1a120a', fontSize: 15.5, fontWeight: '900' },
  secondaryBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surface2,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12
  },
  secondaryBtnText: { color: COLORS.text, fontSize: 13.5, fontWeight: '700' },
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
  dangerBtnText: { color: COLORS.dangerText, fontSize: 15, fontWeight: '800' },
  disabledBtn: { opacity: 0.4 },
  playerList: { gap: 8 },
  playerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.26)',
    borderWidth: 1,
    borderColor: COLORS.subtleBorder
  },
  connDot: { width: 8, height: 8, borderRadius: 4 },
  playerRowName: { color: COLORS.text, fontSize: 14.5, fontWeight: '700' },
  hostTag: { color: COLORS.gold, fontSize: 12, fontWeight: '800' },
  kickBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: COLORS.dangerBg,
    borderWidth: 1,
    borderColor: COLORS.dangerBorder
  },
  kickBtnText: { color: COLORS.dangerText, fontSize: 11.5, fontWeight: '800' },
  smallBtn: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: COLORS.surface2,
    borderWidth: 1,
    borderColor: COLORS.border
  },
  smallBtnText: { color: COLORS.text, fontSize: 11.5, fontWeight: '700' },
  roleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.24)',
    marginBottom: 7
  },
  roleInfo: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  roleDot: { width: 10, height: 10, borderRadius: 5 },
  roleName: { color: COLORS.text, fontSize: 14.5, fontWeight: '800' },
  miniStepper: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  miniBtn: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: COLORS.surface2,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center'
  },
  miniBtnText: { color: COLORS.text, fontSize: 17, fontWeight: '700' },
  miniVal: { minWidth: 22, textAlign: 'center', color: COLORS.text, fontSize: 15.5, fontWeight: '800' },
  balanceBar: {
    marginTop: 4,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1
  },
  balanceOk: { backgroundColor: COLORS.successBg, borderColor: COLORS.successBorder },
  balanceWarn: { backgroundColor: COLORS.dangerBg, borderColor: COLORS.dangerBorder },
  balanceOkText: { color: COLORS.successText, fontSize: 12.5, fontWeight: '700' },
  balanceWarnText: { color: COLORS.dangerText, fontSize: 12.5, fontWeight: '700' },
  sheriffBanner: {
    padding: 16,
    borderRadius: RADIUS.lg,
    backgroundColor: '#281f14',
    borderWidth: 1.5,
    borderColor: COLORS.borderStrong,
    alignItems: 'center',
    marginBottom: 14
  },
  sheriffKicker: { color: COLORS.gold, fontSize: 12, fontWeight: '800' },
  sheriffNameText: { marginTop: 4, color: COLORS.goldBright, fontSize: 26, fontWeight: '900' },
  ackGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  ackTile: {
    width: '48.5%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 11,
    paddingVertical: 10,
    borderRadius: 11,
    backgroundColor: 'rgba(0,0,0,0.26)',
    borderWidth: 1,
    borderColor: COLORS.subtleBorder
  },
  ackTileDone: {
    borderColor: COLORS.successBorder,
    backgroundColor: COLORS.successBg
  },
  ackName: { flex: 1, color: COLORS.text, fontSize: 13.5, fontWeight: '700', marginRight: 6 },
  ackOk: { color: COLORS.successText, fontSize: 11.5, fontWeight: '800' },
  ackWait: { color: COLORS.textDim, fontSize: 11.5, fontWeight: '700' },
  summaryRow: { flexDirection: 'row', gap: 8 },
  summaryCell: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 11,
    backgroundColor: 'rgba(0,0,0,0.3)',
    alignItems: 'center'
  },
  summaryLabel: { fontSize: 11, color: COLORS.textMuted, marginBottom: 2 },
  summaryVal: { fontSize: 18, fontWeight: '900' },
  groupTitle: { fontSize: 13, fontWeight: '800' },
  recapRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 13,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.28)',
    borderLeftWidth: 4,
    marginBottom: 7
  },
  recapName: { color: COLORS.text, fontSize: 15, fontWeight: '800' },
  recapBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: RADIUS.pill },
  recapBadgeText: { fontSize: 12, fontWeight: '800' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(8, 6, 4, 0.8)',
    justifyContent: 'center',
    padding: 18
  },
  modalSheet: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    padding: 18
  },
  modalTitle: { color: COLORS.goldBright, fontSize: 16.5, fontWeight: '800' }
});
