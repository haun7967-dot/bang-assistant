import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  PanResponder,
  Platform,
  StyleSheet,
  Text,
  View
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { ROLES, RoleId } from '../core/roles';
import { COLORS, RADIUS } from '../theme';
import { RoleIcon } from './RoleIcon';

interface HoldToRevealCardProps {
  playerName: string;
  roleId: RoleId;
  showGuide: boolean;
  holdDurationMs?: number;
  buttonLabel?: string;
  onFirstReveal?: () => void;
}

export function HoldToRevealCard({
  playerName,
  roleId,
  showGuide,
  holdDurationMs = 180,
  buttonLabel = '👆 여기 또는 카드를 꾹 눌러 확인',
  onFirstReveal
}: HoldToRevealCardProps) {
  const role = ROLES[roleId];
  const [revealed, setRevealed] = useState(false);
  const [holding, setHolding] = useState(false);

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const revealedOnceRef = useRef(false);
  const onFirstRevealRef = useRef(onFirstReveal);
  onFirstRevealRef.current = onFirstReveal;

  const progressAnim = useRef(new Animated.Value(0)).current;
  const revealFadeAnim = useRef(new Animated.Value(0)).current;
  const [barWidth, setBarWidth] = useState(320);

  useEffect(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    revealedOnceRef.current = false;
    setRevealed(false);
    setHolding(false);
    progressAnim.setValue(0);
    revealFadeAnim.setValue(0);
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [playerName, roleId, progressAnim, revealFadeAnim]);

  const startHold = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setHolding(true);
    if (Platform.OS !== 'web') {
      Haptics.selectionAsync().catch(() => {});
    }

    progressAnim.stopAnimation();
    Animated.timing(progressAnim, {
      toValue: 1,
      duration: holdDurationMs,
      useNativeDriver: true
    }).start();

    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      setRevealed(true);
      revealFadeAnim.setValue(0);
      Animated.timing(revealFadeAnim, {
        toValue: 1,
        duration: 130,
        useNativeDriver: true
      }).start();

      if (Platform.OS !== 'web') {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
      }
      if (!revealedOnceRef.current) {
        revealedOnceRef.current = true;
        onFirstRevealRef.current?.();
      }
    }, holdDurationMs);
  };

  const endHold = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setHolding(false);
    setRevealed(false);
    progressAnim.stopAnimation();
    revealFadeAnim.stopAnimation();
    revealFadeAnim.setValue(0);
    Animated.timing(progressAnim, {
      toValue: 0,
      duration: 90,
      useNativeDriver: true
    }).start();
  };

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onStartShouldSetPanResponderCapture: () => true,
        onMoveShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponderCapture: () => true,
        // Never allow parent ScrollView to steal the touch while holding
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: () => {
          startHold();
        },
        onPanResponderRelease: () => {
          endHold();
        },
        onPanResponderTerminate: () => {
          endHold();
        }
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [holdDurationMs, playerName, roleId]
  );

  // Fixed height prevents ANY layout shift when toggling hidden <-> revealed
  const stageHeight = showGuide ? 326 : 244;

  return (
    <View {...panResponder.panHandlers}>
      <View
        style={[
          styles.stage,
          { height: stageHeight },
          holding && !revealed && styles.stageHolding,
          revealed && {
            borderColor: role.color,
            backgroundColor: '#231912'
          }
        ]}
      >
        {revealed ? (
          <Animated.View style={[styles.revealedInner, { opacity: revealFadeAnim }]}>
            <RoleIcon roleId={roleId} color={role.color} size={62} />
            <Text style={[styles.roleEn, { color: role.color }]}>{role.enName}</Text>
            <Text style={styles.roleName}>{role.name}</Text>
            <View
              style={[
                styles.roleBadge,
                { borderColor: role.color, backgroundColor: `${role.color}26` }
              ]}
            >
              <Text style={styles.roleBadgeText}>{role.badge}</Text>
            </View>
            <Text style={styles.roleGoal}>{role.goal}</Text>
            {showGuide ? (
              <View style={styles.tipBox}>
                <Text style={styles.tipText} numberOfLines={4}>
                  💡 {role.tip}
                </Text>
              </View>
            ) : null}
          </Animated.View>
        ) : (
          <View style={styles.hiddenInner}>
            <View style={[styles.lockCircle, holding && styles.lockCircleHolding]}>
              <Text style={styles.lockEmoji}>{holding ? '🔓' : '🔒'}</Text>
            </View>
            <Text style={styles.hiddenTitle}>{playerName}님의 비밀 역할</Text>
            <Text style={styles.hiddenSub}>
              주변 사람이 보지 않을 때 카드나 아래 버튼을{'\n'}
              <Text style={styles.hiddenHighlight}>꾹 누르고 있으면</Text> 역할이 표시됩니다.{'\n'}
              손을 떼면 즉시 가려집니다.
            </Text>
          </View>
        )}
      </View>

      <View
        onLayout={(e) => {
          const w = Math.round(e.nativeEvent.layout.width);
          if (w > 0 && Math.abs(w - barWidth) > 1) setBarWidth(w);
        }}
        style={[
          styles.holdButton,
          holding && styles.holdButtonActive,
          revealed && { borderColor: role.color }
        ]}
      >
        <Animated.View
          style={[
            styles.holdFill,
            {
              backgroundColor: revealed
                ? `${role.color}40`
                : 'rgba(220, 166, 62, 0.38)',
              transform: [
                {
                  translateX: progressAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [-barWidth / 2, 0]
                  })
                },
                { scaleX: progressAnim }
              ]
            }
          ]}
        />
        <Text style={styles.holdButtonText}>
          {revealed
            ? '🔓 확인 중... (손을 떼면 바로 가려집니다)'
            : holding
              ? '⏳ 여는 중...'
              : buttonLabel}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stage: {
    borderRadius: RADIUS.lg,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    backgroundColor: '#19130f',
    paddingHorizontal: 18,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden'
  },
  stageHolding: {
    borderColor: COLORS.borderStrong,
    backgroundColor: '#1e1610'
  },
  hiddenInner: {
    alignItems: 'center'
  },
  lockCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: COLORS.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14
  },
  lockCircleHolding: {
    borderColor: COLORS.goldBright,
    backgroundColor: COLORS.goldDim
  },
  lockEmoji: {
    fontSize: 28
  },
  hiddenTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.text,
    marginBottom: 8
  },
  hiddenSub: {
    fontSize: 13.5,
    lineHeight: 20,
    color: COLORS.textMuted,
    textAlign: 'center',
    maxWidth: 270
  },
  hiddenHighlight: {
    color: COLORS.goldBright,
    fontWeight: '800'
  },
  revealedInner: {
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%'
  },
  roleEn: {
    marginTop: 6,
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 2.8
  },
  roleName: {
    marginTop: 1,
    fontSize: 30,
    fontWeight: '900',
    color: COLORS.text
  },
  roleBadge: {
    marginTop: 6,
    marginBottom: 8,
    paddingHorizontal: 11,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
    borderWidth: 1
  },
  roleBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.text
  },
  roleGoal: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.text,
    textAlign: 'center',
    lineHeight: 20
  },
  tipBox: {
    marginTop: 10,
    width: '100%',
    paddingHorizontal: 11,
    paddingVertical: 9,
    borderRadius: 11,
    backgroundColor: 'rgba(0,0,0,0.32)'
  },
  tipText: {
    fontSize: 12.2,
    lineHeight: 17.5,
    color: COLORS.textMuted
  },
  holdButton: {
    marginTop: 12,
    height: 60,
    borderRadius: RADIUS.md,
    borderWidth: 1.5,
    borderColor: COLORS.borderStrong,
    backgroundColor: '#281e16',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16
  },
  holdButtonActive: {
    borderColor: COLORS.goldBright
  },
  holdFill: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0
  },
  holdButtonText: {
    fontSize: 15.5,
    fontWeight: '800',
    color: COLORS.goldBright
  }
});
