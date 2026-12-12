import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  Platform,
  StyleSheet,
  Text,
  View
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { buildPeekUrl } from './src/core/crypto';
import {
  ROLE_ORDER,
  RoleId,
  generateGameCode,
  shuffleCrypto,
  totalRoleCount
} from './src/core/roles';
import {
  ActiveGame,
  DistributeMode,
  SetupState,
  createDefaultSetup,
  loadActiveGame,
  loadSetup,
  saveActiveGame,
  saveSetup
} from './src/storage/gameStorage';
import { HomeScreen } from './src/screens/HomeScreen';
import { SetupScreen } from './src/screens/SetupScreen';
import { PassDistributeScreen } from './src/screens/PassDistributeScreen';
import { QrDistributeScreen } from './src/screens/QrDistributeScreen';
import { SheriffRevealScreen } from './src/screens/SheriffRevealScreen';
import { InGameScreen } from './src/screens/InGameScreen';
import { RecapScreen } from './src/screens/RecapScreen';
import { RealtimeRoomScreen } from './src/screens/RealtimeRoomScreen';
import { COLORS, RADIUS } from './src/theme';

type ScreenName =
  | 'home'
  | 'realtime'
  | 'setup'
  | 'distribute-pass'
  | 'distribute-qr'
  | 'sheriff'
  | 'ingame'
  | 'recap';

export default function App() {
  const [setup, setSetup] = useState<SetupState>(() => createDefaultSetup());
  const [activeGame, setActiveGame] = useState<ActiveGame | null>(null);
  const [screen, setScreen] = useState<ScreenName>('home');
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let mounted = true;
    Promise.all([loadSetup(), loadActiveGame()]).then(([savedSetup, savedGame]) => {
      if (!mounted) return;
      setSetup(savedSetup);
      setActiveGame(savedGame);
    });
    return () => {
      mounted = false;
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToastMsg(null), 2400);
  }, []);

  const updateSetup = useCallback((next: SetupState) => {
    setSetup(next);
    saveSetup(next);
  }, []);

  const persistGame = useCallback((next: ActiveGame | null) => {
    setActiveGame(next);
    saveActiveGame(next);
  }, []);

  const startNewGameFromSetup = useCallback(
    (source: SetupState) => {
      const sum = totalRoleCount(source.counts);
      if (sum !== source.playerCount) {
        showToast(`역할 총합(${sum}명)을 참가 인원(${source.playerCount}명)에 맞춰주세요.`);
        return;
      }
      if (source.counts.sheriff < 1) {
        showToast('보안관은 최소 1명 이상이어야 합니다.');
        return;
      }

      const deck: RoleId[] = [];
      for (const roleId of ROLE_ORDER) {
        for (let i = 0; i < source.counts[roleId]; i++) {
          deck.push(roleId);
        }
      }
      const shuffled = shuffleCrypto(deck);
      const code = generateGameCode();

      const players = source.names.slice(0, source.playerCount).map((rawName, idx) => {
        const name = rawName.trim() || `${idx + 1}번`;
        const roleId = shuffled[idx];
        const peekUrl = buildPeekUrl(source.webPeekBaseUrl, {
          roleId,
          playerName: name,
          gameCode: code,
          counts: source.counts,
          showGuide: source.options.showGuide
        });
        return {
          id: idx,
          name,
          roleId,
          pin: null,
          seen: false,
          peekUrl
        };
      });

      const game: ActiveGame = {
        code,
        mode: source.mode,
        createdAt: Date.now(),
        counts: { ...source.counts },
        options: { ...source.options },
        webPeekBaseUrl: source.webPeekBaseUrl,
        players,
        currentIndex: 0,
        stage: 'distributing'
      };

      saveSetup(source);
      persistGame(game);
      setScreen(source.mode === 'qr' ? 'distribute-qr' : 'distribute-pass');
    },
    [persistGame, showToast]
  );

  const finishDistribution = useCallback(
    (game: ActiveGame) => {
      if (game.options.autoRevealSheriff) {
        const next: ActiveGame = { ...game, stage: 'sheriff' };
        persistGame(next);
        setScreen('sheriff');
      } else {
        const next: ActiveGame = { ...game, stage: 'ingame' };
        persistGame(next);
        setScreen('ingame');
      }
    },
    [persistGame]
  );

  const handleSelectMode = (mode: DistributeMode) => {
    const next = { ...setup, mode };
    updateSetup(next);
    setScreen('setup');
  };

  const handleResumeGame = () => {
    if (!activeGame) return;
    if (activeGame.stage === 'distributing') {
      setScreen(activeGame.mode === 'qr' ? 'distribute-qr' : 'distribute-pass');
    } else if (activeGame.stage === 'sheriff') {
      setScreen('sheriff');
    } else if (activeGame.stage === 'recap') {
      setScreen('recap');
    } else {
      setScreen('ingame');
    }
  };

  const confirmAbortToSetup = () => {
    if (Platform.OS === 'web') {
      persistGame(null);
      setScreen('setup');
      return;
    }
    Alert.alert(
      '설정 화면으로 돌아갈까요?',
      '현재 진행 중인 역할 분배가 초기화됩니다.',
      [
        { text: '계속 진행', style: 'cancel' },
        {
          text: '설정으로 이동',
          style: 'destructive',
          onPress: () => {
            persistGame(null);
            setScreen('setup');
          }
        }
      ]
    );
  };

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <StatusBar style="light" />
        <View style={styles.shell}>
          {screen === 'home' ? (
            <HomeScreen
              activeGame={activeGame}
              onResumeGame={handleResumeGame}
              onOpenRealtimeRoom={() => setScreen('realtime')}
              onSelectMode={handleSelectMode}
            />
          ) : null}

          {screen === 'realtime' ? (
            <RealtimeRoomScreen
              setup={setup}
              onChangeSetup={updateSetup}
              onBack={() => setScreen('home')}
              onToast={showToast}
            />
          ) : null}

          {screen === 'setup' ? (
            <SetupScreen
              setup={setup}
              onChangeSetup={updateSetup}
              onBack={() => setScreen('home')}
              onStartGame={() => startNewGameFromSetup(setup)}
              onToast={showToast}
            />
          ) : null}

          {screen === 'distribute-pass' && activeGame ? (
            <PassDistributeScreen
              game={activeGame}
              onCompletePlayer={(idx, pin) => {
                const updatedPlayers = activeGame.players.map((p, i) =>
                  i === idx ? { ...p, seen: true, pin } : p
                );
                if (idx >= updatedPlayers.length - 1) {
                  finishDistribution({ ...activeGame, players: updatedPlayers });
                } else {
                  persistGame({
                    ...activeGame,
                    players: updatedPlayers,
                    currentIndex: idx + 1
                  });
                }
              }}
              onRequestAbort={confirmAbortToSetup}
            />
          ) : null}

          {screen === 'distribute-qr' && activeGame ? (
            <QrDistributeScreen
              game={activeGame}
              onSelectIndex={(index) => persistGame({ ...activeGame, currentIndex: index })}
              onMarkSeenAndNext={(idx) => {
                const updatedPlayers = activeGame.players.map((p, i) =>
                  i === idx ? { ...p, seen: true } : p
                );
                const nextGame: ActiveGame = { ...activeGame, players: updatedPlayers };
                if (idx < updatedPlayers.length - 1) {
                  persistGame({ ...nextGame, currentIndex: idx + 1 });
                } else {
                  const firstUnseen = updatedPlayers.findIndex((p) => !p.seen);
                  if (firstUnseen !== -1) {
                    persistGame({ ...nextGame, currentIndex: firstUnseen });
                    showToast(`아직 확인하지 않은 ${updatedPlayers[firstUnseen].name}님 차례로 이동합니다.`);
                  } else {
                    finishDistribution(nextGame);
                  }
                }
              }}
              onFinishAll={() => finishDistribution(activeGame)}
              onRequestAbort={confirmAbortToSetup}
              onToast={showToast}
            />
          ) : null}

          {screen === 'sheriff' && activeGame ? (
            <SheriffRevealScreen
              game={activeGame}
              onContinue={() => {
                persistGame({ ...activeGame, stage: 'ingame' });
                setScreen('ingame');
              }}
            />
          ) : null}

          {screen === 'ingame' && activeGame ? (
            <InGameScreen
              game={activeGame}
              onGoHome={() => setScreen('home')}
              onEndGame={() => {
                persistGame({ ...activeGame, stage: 'recap' });
                setScreen('recap');
              }}
              onToast={showToast}
            />
          ) : null}

          {screen === 'recap' && activeGame ? (
            <RecapScreen
              game={activeGame}
              onRematch={() => {
                const nextSetup: SetupState = {
                  ...setup,
                  playerCount: activeGame.players.length,
                  names: activeGame.players.map((p) => p.name),
                  counts: { ...activeGame.counts },
                  mode: activeGame.mode,
                  options: { ...activeGame.options },
                  webPeekBaseUrl: activeGame.webPeekBaseUrl
                };
                setSetup(nextSetup);
                startNewGameFromSetup(nextSetup);
                showToast('새로운 역할을 무작위로 배정했습니다!');
              }}
              onEditSetup={() => {
                persistGame(null);
                setScreen('setup');
              }}
              onGoHome={() => {
                persistGame(null);
                setScreen('home');
              }}
            />
          ) : null}

          {toastMsg ? (
            <View pointerEvents="none" style={styles.toastWrap}>
              <View style={styles.toast}>
                <Text style={styles.toastText}>{toastMsg}</Text>
              </View>
            </View>
          ) : null}
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.bg
  },
  shell: {
    flex: 1,
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
    backgroundColor: COLORS.bg
  },
  toastWrap: {
    position: 'absolute',
    left: 18,
    right: 18,
    bottom: 22,
    alignItems: 'center'
  },
  toast: {
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: RADIUS.md,
    backgroundColor: 'rgba(34, 26, 20, 0.96)',
    borderWidth: 1,
    borderColor: COLORS.borderStrong
  },
  toastText: {
    color: COLORS.text,
    fontSize: 13.5,
    fontWeight: '700',
    textAlign: 'center'
  }
});
