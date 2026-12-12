import React, { useState } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View
} from 'react-native';
import * as Haptics from 'expo-haptics';
import {
  ROLES,
  ROLE_ORDER,
  RoleId,
  getRecommendedPreset,
  totalRoleCount
} from '../core/roles';
import { SetupState } from '../storage/gameStorage';
import { COLORS, RADIUS } from '../theme';

interface SetupScreenProps {
  setup: SetupState;
  onChangeSetup: (next: SetupState) => void;
  onBack: () => void;
  onStartGame: () => void;
  onToast: (msg: string) => void;
}

const QUICK_COUNTS = [7, 8, 9, 10, 11, 12];

export function SetupScreen({
  setup,
  onChangeSetup,
  onBack,
  onStartGame,
  onToast
}: SetupScreenProps) {
  const [bulkModalOpen, setBulkModalOpen] = useState(false);
  const [bulkText, setBulkText] = useState('');

  const preset = getRecommendedPreset(setup.playerCount);
  const sum = totalRoleCount(setup.counts);
  const diff = setup.playerCount - sum;
  const isValid = diff === 0 && setup.counts.sheriff >= 1;

  const hapticTap = () => {
    if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
  };

  const setPlayerCount = (count: number) => {
    hapticTap();
    const clamped = Math.max(4, Math.min(16, count));
    const p = getRecommendedPreset(clamped);
    const nextNames = setup.names.slice(0, clamped);
    while (nextNames.length < clamped) nextNames.push(`${nextNames.length + 1}번`);
    onChangeSetup({
      ...setup,
      playerCount: clamped,
      counts: {
        sheriff: p.sheriff,
        deputy: p.deputy,
        outlaw: p.outlaw,
        renegade: p.renegade
      },
      names: nextNames
    });
  };

  const adjustRole = (roleId: RoleId, delta: number) => {
    hapticTap();
    const min = roleId === 'sheriff' ? 1 : 0;
    const nextVal = Math.max(min, Math.min(12, setup.counts[roleId] + delta));
    onChangeSetup({
      ...setup,
      counts: { ...setup.counts, [roleId]: nextVal }
    });
  };

  const resetPreset = () => {
    hapticTap();
    const p = getRecommendedPreset(setup.playerCount);
    onChangeSetup({
      ...setup,
      counts: {
        sheriff: p.sheriff,
        deputy: p.deputy,
        outlaw: p.outlaw,
        renegade: p.renegade
      }
    });
    onToast(`${setup.playerCount}인 추천 밸런스로 복원했습니다.`);
  };

  const updateName = (index: number, value: string) => {
    const next = [...setup.names];
    next[index] = value;
    onChangeSetup({ ...setup, names: next });
  };

  const resetNames = () => {
    hapticTap();
    onChangeSetup({
      ...setup,
      names: Array.from({ length: setup.playerCount }, (_, i) => `${i + 1}번`)
    });
  };

  const openBulkModal = () => {
    setBulkText(setup.names.slice(0, setup.playerCount).join('\n'));
    setBulkModalOpen(true);
  };

  const applyBulkNames = () => {
    const parsed = bulkText
      .split(/[\n,]+/)
      .map((s) => s.replace(/^\d+[.)]\s*/, '').trim())
      .filter(Boolean)
      .slice(0, 16);

    if (parsed.length < 4) {
      onToast('최소 4명 이상의 이름을 입력해주세요.');
      return;
    }

    const p = getRecommendedPreset(parsed.length);
    onChangeSetup({
      ...setup,
      playerCount: parsed.length,
      names: parsed,
      counts: {
        sheriff: p.sheriff,
        deputy: p.deputy,
        outlaw: p.outlaw,
        renegade: p.renegade
      }
    });
    setBulkModalOpen(false);
    onToast(`${parsed.length}명 명단을 적용했습니다.`);
  };

  return (
    <View style={styles.root}>
      <View style={styles.topbar}>
        <Pressable style={styles.backBtn} onPress={onBack}>
          <Text style={styles.backBtnText}>← 홈</Text>
        </Pressable>
        <Text style={styles.topTitle}>게임 세팅</Text>
        <View style={styles.topBadge}>
          <Text style={styles.topBadgeText}>{setup.playerCount}명</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Mode Switcher */}
        <View style={styles.segmented}>
          <Pressable
            style={[styles.segBtn, setup.mode === 'qr' && styles.segBtnActive]}
            onPress={() => {
              hapticTap();
              onChangeSetup({ ...setup, mode: 'qr' });
            }}
          >
            <Text style={[styles.segText, setup.mode === 'qr' && styles.segTextActive]}>
              📱 개인별 QR 스캔
            </Text>
          </Pressable>
          <Pressable
            style={[styles.segBtn, setup.mode === 'pass' && styles.segBtnActive]}
            onPress={() => {
              hapticTap();
              onChangeSetup({ ...setup, mode: 'pass' });
            }}
          >
            <Text style={[styles.segText, setup.mode === 'pass' && styles.segTextActive]}>
              🤝 폰 1대 돌리기
            </Text>
          </Pressable>
        </View>

        {/* Player Count Card */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardLabel}>참가 인원</Text>
            <View style={[styles.pill, preset.official ? styles.pillMuted : styles.pillGold]}>
              <Text style={preset.official ? styles.pillMutedText : styles.pillGoldText}>
                {preset.label}
              </Text>
            </View>
          </View>

          <View style={styles.countHero}>
            <Pressable
              style={[styles.stepperBtn, setup.playerCount <= 4 && styles.disabledBtn]}
              disabled={setup.playerCount <= 4}
              onPress={() => setPlayerCount(setup.playerCount - 1)}
            >
              <Text style={styles.stepperBtnText}>−</Text>
            </Pressable>
            <View style={styles.countCenter}>
              <Text style={styles.countValue}>{setup.playerCount}명</Text>
              <Text style={styles.countSub}>4명 ~ 16명까지 지원</Text>
            </View>
            <Pressable
              style={[styles.stepperBtn, setup.playerCount >= 16 && styles.disabledBtn]}
              disabled={setup.playerCount >= 16}
              onPress={() => setPlayerCount(setup.playerCount + 1)}
            >
              <Text style={styles.stepperBtnText}>+</Text>
            </Pressable>
          </View>

          <View style={styles.quickChips}>
            {QUICK_COUNTS.map((c) => {
              const active = setup.playerCount === c;
              return (
                <Pressable
                  key={c}
                  style={[styles.chipBtn, active && styles.chipBtnActive]}
                  onPress={() => setPlayerCount(c)}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>{c}인</Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Role Balance Card */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardLabel}>역할 구성</Text>
            <Pressable style={styles.smallActionBtn} onPress={resetPreset}>
              <Text style={styles.smallActionText}>추천 밸런스 복원</Text>
            </Pressable>
          </View>

          {ROLE_ORDER.map((roleId) => {
            const role = ROLES[roleId];
            const val = setup.counts[roleId];
            const min = roleId === 'sheriff' ? 1 : 0;
            return (
              <View key={roleId} style={styles.roleRow}>
                <View style={styles.roleInfo}>
                  <View style={[styles.roleDot, { backgroundColor: role.color }]} />
                  <View>
                    <Text style={styles.roleName}>{role.name}</Text>
                    <Text style={styles.roleTeam}>{role.team}</Text>
                  </View>
                </View>
                <View style={styles.miniStepper}>
                  <Pressable
                    style={[styles.miniBtn, val <= min && styles.disabledBtn]}
                    disabled={val <= min}
                    onPress={() => adjustRole(roleId, -1)}
                  >
                    <Text style={styles.miniBtnText}>−</Text>
                  </Pressable>
                  <Text style={styles.miniVal}>{val}</Text>
                  <Pressable
                    style={[styles.miniBtn, val >= 12 && styles.disabledBtn]}
                    disabled={val >= 12}
                    onPress={() => adjustRole(roleId, 1)}
                  >
                    <Text style={styles.miniBtnText}>+</Text>
                  </Pressable>
                </View>
              </View>
            );
          })}

          <View style={[styles.balanceBar, isValid ? styles.balanceOk : styles.balanceWarn]}>
            <Text style={isValid ? styles.balanceOkText : styles.balanceWarnText}>
              {isValid
                ? `✓ 역할 합계 ${sum}명 (준비 완료)`
                : diff > 0
                  ? `역할을 ${diff}명 더 추가해주세요`
                  : `역할이 ${Math.abs(diff)}명 초과되었습니다`}
            </Text>
            <Text style={[styles.balanceCount, isValid ? styles.balanceOkText : styles.balanceWarnText]}>
              {sum} / {setup.playerCount}
            </Text>
          </View>
        </View>

        {/* Player Names Card */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardLabel}>플레이어 이름</Text>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              <Pressable style={styles.smallActionBtn} onPress={openBulkModal}>
                <Text style={styles.smallActionText}>📋 명단 붙여넣기</Text>
              </Pressable>
              <Pressable style={styles.smallActionBtn} onPress={resetNames}>
                <Text style={styles.smallActionText}>초기화</Text>
              </Pressable>
            </View>
          </View>

          <View style={styles.namesGrid}>
            {setup.names.slice(0, setup.playerCount).map((name, idx) => (
              <View key={idx} style={styles.nameFieldWrap}>
                <Text style={styles.nameIndex}>{idx + 1}</Text>
                <TextInput
                  style={styles.nameInput}
                  value={name}
                  onChangeText={(txt) => updateName(idx, txt)}
                  placeholder={`${idx + 1}번`}
                  placeholderTextColor={COLORS.textDim}
                  maxLength={16}
                />
              </View>
            ))}
          </View>
          <Text style={styles.helperText}>
            카톡 참석자 명단을 그대로 붙여넣으면 인원수와 이름이 자동 입력됩니다.
          </Text>
        </View>

        {/* QR Web Receiver URL Setting (QR mode only) */}
        {setup.mode === 'qr' ? (
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Text style={styles.cardLabel}>게스트용 웹 QR 주소 (선택)</Text>
              <View style={styles.pillMuted}>
                <Text style={styles.pillMutedText}>앱 미설치자용</Text>
              </View>
            </View>
            <TextInput
              style={styles.urlInput}
              value={setup.webPeekBaseUrl}
              onChangeText={(txt) => onChangeSetup({ ...setup, webPeekBaseUrl: txt })}
              placeholder="예: https://username.github.io/bang-peek/"
              placeholderTextColor={COLORS.textDim}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
            />
            <Text style={styles.helperText}>
              프로젝트의 web-peek 폴더를 GitHub Pages나 Netlify Drop에 올려 주소를 한 번만 입력해두면, 다른 참가자들이 카메라로 QR을 찍어 바로 역할을 볼 수 있습니다.
            </Text>
          </View>
        ) : null}

        {/* Options Card */}
        <View style={styles.card}>
          <Text style={[styles.cardLabel, { marginBottom: 12 }]}>진행 옵션</Text>

          <View style={styles.optionRow}>
            <View style={styles.optionTextWrap}>
              <Text style={styles.optionTitle}>초보자 가이드 표시</Text>
              <Text style={styles.optionDesc}>역할 카드에 승리 조건과 한 줄 전략 팁 표시</Text>
            </View>
            <Switch
              value={setup.options.showGuide}
              onValueChange={(v) =>
                onChangeSetup({ ...setup, options: { ...setup.options, showGuide: v } })
              }
              trackColor={{ false: '#3b3026', true: COLORS.gold }}
              thumbColor={setup.options.showGuide ? '#1a120a' : '#e6dccb'}
            />
          </View>

          <View style={styles.optionRow}>
            <View style={styles.optionTextWrap}>
              <Text style={styles.optionTitle}>분배 완료 후 보안관 자동 공개</Text>
              <Text style={styles.optionDesc}>전원 확인 후 보안관 이름과 체력 +1 안내 표시</Text>
            </View>
            <Switch
              value={setup.options.autoRevealSheriff}
              onValueChange={(v) =>
                onChangeSetup({ ...setup, options: { ...setup.options, autoRevealSheriff: v } })
              }
              trackColor={{ false: '#3b3026', true: COLORS.gold }}
              thumbColor={setup.options.autoRevealSheriff ? '#1a120a' : '#e6dccb'}
            />
          </View>

          {setup.mode === 'pass' ? (
            <View style={[styles.optionRow, { marginBottom: 0 }]}>
              <View style={styles.optionTextWrap}>
                <Text style={styles.optionTitle}>간편 이모지 PIN 설정</Text>
                <Text style={styles.optionDesc}>게임 중 까먹었을 때 내 이모지로 안전하게 재확인</Text>
              </View>
              <Switch
                value={setup.options.enablePin}
                onValueChange={(v) =>
                  onChangeSetup({ ...setup, options: { ...setup.options, enablePin: v } })
                }
                trackColor={{ false: '#3b3026', true: COLORS.gold }}
                thumbColor={setup.options.enablePin ? '#1a120a' : '#e6dccb'}
              />
            </View>
          ) : null}
        </View>

        <Pressable
          style={[styles.primaryBtn, !isValid && styles.disabledBtn]}
          disabled={!isValid}
          onPress={() => {
            if (Platform.OS !== 'web') {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
            }
            onStartGame();
          }}
        >
          <Text style={styles.primaryBtnText}>🃏 {setup.playerCount}명 역할 뽑기 시작</Text>
        </Pressable>
      </ScrollView>

      {/* Bulk Paste Modal */}
      <Modal
        visible={bulkModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setBulkModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHead}>
              <Text style={styles.modalTitle}>📋 플레이어 명단 붙여넣기</Text>
              <Pressable style={styles.smallActionBtn} onPress={() => setBulkModalOpen(false)}>
                <Text style={styles.smallActionText}>닫기</Text>
              </Pressable>
            </View>
            <Text style={styles.helperText}>
              줄바꿈 또는 쉼표(,)로 구분해 입력하세요. 4~16명 입력 시 인원수와 추천 밸런스가 자동 설정됩니다.
            </Text>
            <TextInput
              style={styles.bulkTextarea}
              multiline
              numberOfLines={7}
              value={bulkText}
              onChangeText={setBulkText}
              placeholder={'철수\n영희\n민수\n지영...'}
              placeholderTextColor={COLORS.textDim}
              textAlignVertical="top"
            />
            <View style={styles.modalBtnRow}>
              <Pressable
                style={[styles.secondaryBtn, { flex: 1 }]}
                onPress={() => setBulkModalOpen(false)}
              >
                <Text style={styles.secondaryBtnText}>취소</Text>
              </Pressable>
              <Pressable
                style={[styles.primaryBtn, { flex: 1, marginTop: 0 }]}
                onPress={applyBulkNames}
              >
                <Text style={styles.primaryBtnText}>적용하기</Text>
              </Pressable>
            </View>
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
  backBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border
  },
  backBtnText: {
    color: COLORS.text,
    fontWeight: '700',
    fontSize: 13.5
  },
  topTitle: {
    color: COLORS.goldBright,
    fontWeight: '800',
    fontSize: 16.5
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
  scrollContent: {
    paddingHorizontal: 16,
    paddingBottom: 42
  },
  segmented: {
    flexDirection: 'row',
    gap: 6,
    padding: 5,
    borderRadius: 14,
    backgroundColor: 'rgba(0,0,0,0.34)',
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 14
  },
  segBtn: {
    flex: 1,
    minHeight: 40,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center'
  },
  segBtnActive: {
    backgroundColor: COLORS.goldDim,
    borderWidth: 1,
    borderColor: COLORS.borderStrong
  },
  segText: {
    color: COLORS.textMuted,
    fontSize: 13.5,
    fontWeight: '700'
  },
  segTextActive: {
    color: COLORS.goldBright
  },
  card: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.lg,
    padding: 16,
    marginBottom: 14
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 12
  },
  cardLabel: {
    fontSize: 13.5,
    fontWeight: '800',
    color: COLORS.goldBright
  },
  pill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
    borderWidth: 1
  },
  pillGold: {
    backgroundColor: COLORS.goldDim,
    borderColor: COLORS.borderStrong
  },
  pillGoldText: {
    color: COLORS.goldBright,
    fontSize: 11.5,
    fontWeight: '800'
  },
  pillMuted: {
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderColor: COLORS.subtleBorder,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
    borderWidth: 1
  },
  pillMutedText: {
    color: COLORS.textMuted,
    fontSize: 11.5,
    fontWeight: '700'
  },
  countHero: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12
  },
  stepperBtn: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: COLORS.surface2,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    alignItems: 'center',
    justifyContent: 'center'
  },
  stepperBtnText: {
    color: COLORS.goldBright,
    fontSize: 24,
    fontWeight: '700'
  },
  countCenter: {
    alignItems: 'center'
  },
  countValue: {
    fontSize: 32,
    fontWeight: '900',
    color: COLORS.text
  },
  countSub: {
    fontSize: 12,
    color: COLORS.textMuted
  },
  quickChips: {
    flexDirection: 'row',
    gap: 6
  },
  chipBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: 'rgba(0,0,0,0.28)',
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center'
  },
  chipBtnActive: {
    backgroundColor: COLORS.goldDim,
    borderColor: COLORS.gold
  },
  chipText: {
    color: COLORS.textMuted,
    fontSize: 12.5,
    fontWeight: '700'
  },
  chipTextActive: {
    color: COLORS.goldBright
  },
  smallActionBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: COLORS.surface2,
    borderWidth: 1,
    borderColor: COLORS.border
  },
  smallActionText: {
    color: COLORS.text,
    fontSize: 11.5,
    fontWeight: '700'
  },
  roleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.24)',
    borderWidth: 1,
    borderColor: COLORS.subtleBorder,
    marginBottom: 8
  },
  roleInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10
  },
  roleDot: {
    width: 11,
    height: 11,
    borderRadius: 6
  },
  roleName: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: '800'
  },
  roleTeam: {
    color: COLORS.textDim,
    fontSize: 11.5
  },
  miniStepper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8
  },
  miniBtn: {
    width: 34,
    height: 34,
    borderRadius: 9,
    backgroundColor: COLORS.surface2,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center'
  },
  miniBtnText: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: '700'
  },
  miniVal: {
    minWidth: 24,
    textAlign: 'center',
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '800'
  },
  balanceBar: {
    marginTop: 4,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  balanceOk: {
    backgroundColor: COLORS.successBg,
    borderColor: COLORS.successBorder
  },
  balanceWarn: {
    backgroundColor: COLORS.dangerBg,
    borderColor: COLORS.dangerBorder
  },
  balanceOkText: {
    color: COLORS.successText,
    fontSize: 12.5,
    fontWeight: '700'
  },
  balanceWarnText: {
    color: COLORS.dangerText,
    fontSize: 12.5,
    fontWeight: '700'
  },
  balanceCount: {
    fontWeight: '900'
  },
  namesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8
  },
  nameFieldWrap: {
    width: '48.5%',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.28)',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.subtleBorder,
    paddingHorizontal: 10,
    minHeight: 42
  },
  nameIndex: {
    width: 22,
    color: COLORS.textDim,
    fontSize: 12,
    fontWeight: '800'
  },
  nameInput: {
    flex: 1,
    color: COLORS.text,
    fontSize: 14,
    paddingVertical: 8
  },
  urlInput: {
    backgroundColor: 'rgba(0,0,0,0.32)',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: COLORS.text,
    fontSize: 13.5
  },
  helperText: {
    marginTop: 8,
    fontSize: 12,
    lineHeight: 18,
    color: COLORS.textMuted
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 14
  },
  optionTextWrap: {
    flex: 1
  },
  optionTitle: {
    color: COLORS.text,
    fontSize: 14.5,
    fontWeight: '700'
  },
  optionDesc: {
    marginTop: 2,
    color: COLORS.textMuted,
    fontSize: 12
  },
  primaryBtn: {
    minHeight: 52,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.gold,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
    marginTop: 4
  },
  primaryBtnText: {
    color: '#1a120a',
    fontSize: 16,
    fontWeight: '900'
  },
  secondaryBtn: {
    minHeight: 52,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surface2,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16
  },
  secondaryBtnText: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: '800'
  },
  disabledBtn: {
    opacity: 0.38
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(8, 6, 4, 0.78)',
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
  modalHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8
  },
  modalTitle: {
    color: COLORS.goldBright,
    fontSize: 16.5,
    fontWeight: '800'
  },
  bulkTextarea: {
    marginTop: 12,
    minHeight: 150,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: 'rgba(0,0,0,0.34)',
    color: COLORS.text,
    padding: 12,
    fontSize: 14.5
  },
  modalBtnRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14
  }
});
