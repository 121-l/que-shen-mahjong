import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { pickDefaultOpponents, pickRandomLine } from '@shared/aiProfiles';
import {
  applyClaimResponse,
  applyDingque,
  applyDiscard,
  applySelfGang,
  applySelfHu,
  createOfflineGameState,
  pushBubble,
  sanitizeStateForSeat,
  startNewRound,
  stepAI,
} from '@shared/engine';
import type {
  ChatBubble,
  CoreSuit,
  GameRules,
  GameState,
  PendingActionOption,
  PublicGameState,
} from '@shared/types';
import { soundEngine } from './audio/soundEngine';
import { LobbyView } from './components/LobbyView';
import { OnlineRoomView } from './components/OnlineRoomView';
import { ProfileAndGuideModal } from './components/ProfileAndGuideModal';
import { PuzzleView } from './components/PuzzleView';
import { TableView } from './components/TableView';
import { resolveDefaultWsUrl, RoomClient } from './network/roomClient';
import { loadProfile, saveProfile, type PlayerProfile } from './storage/profileStore';

type Screen = 'lobby' | 'offline_table' | 'online_lobby' | 'online_table' | 'puzzles';

export const App: React.FC = () => {
  const [profile, setProfile] = useState<PlayerProfile>(() => loadProfile());
  const [screen, setScreen] = useState<Screen>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('room') ? 'online_lobby' : 'lobby';
  });
  const [initialJoinCode] = useState<string>(() => {
    const params = new URLSearchParams(window.location.search);
    return (params.get('room') || '').replace(/\D/g, '').slice(0, 6);
  });

  const [opponentIds, setOpponentIds] = useState<string[]>(() =>
    pickDefaultOpponents(loadProfile().savedRules.province).map((p) => p.id),
  );
  const [modalTab, setModalTab] = useState<'profile' | 'theme' | 'ios' | null>(null);

  // Offline game state
  const [offlineState, setOfflineState] = useState<GameState | null>(null);
  const lastRecordedRoundRef = useRef<number>(0);

  // Online room state
  const clientRef = useRef<RoomClient | null>(null);
  const [wsStatus, setWsStatus] = useState<'connecting' | 'open' | 'closed' | 'error'>('closed');
  const [onlineRoomId, setOnlineRoomId] = useState<string | null>(null);
  const [onlineSeat, setOnlineSeat] = useState<number>(0);
  const [onlineHostSeat, setOnlineHostSeat] = useState<number>(0);
  const [onlineState, setOnlineState] = useState<PublicGameState | null>(null);
  const [onlineError, setOnlineError] = useState<string | null>(null);

  // Active ephemeral chat bubbles by seat
  const [activeBubbles, setActiveBubbles] = useState<Record<number, ChatBubble>>({});
  const bubbleTimersRef = useRef<Record<number, ReturnType<typeof setTimeout>>>({});

  // Sync theme to document root
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', profile.theme);
    saveProfile(profile);
    soundEngine.setConfig(profile.savedRules.soundEnabled, profile.savedRules.enableVoiceHints);
  }, [profile]);

  // Unlock iOS Web Audio on first user interaction
  useEffect(() => {
    const unlock = () => soundEngine.unlock();
    window.addEventListener('touchstart', unlock, { once: true });
    window.addEventListener('mousedown', unlock, { once: true });
    return () => {
      window.removeEventListener('touchstart', unlock);
      window.removeEventListener('mousedown', unlock);
    };
  }, []);

  const showBubble = useCallback((b: ChatBubble) => {
    setActiveBubbles((prev) => ({ ...prev, [b.seat]: b }));
    if (bubbleTimersRef.current[b.seat]) clearTimeout(bubbleTimersRef.current[b.seat]);
    bubbleTimersRef.current[b.seat] = setTimeout(() => {
      setActiveBubbles((prev) => {
        const next = { ...prev };
        if (next[b.seat]?.id === b.id) delete next[b.seat];
        return next;
      });
    }, 3200);
  }, []);

  // Show bubbles emitted by offlineState changes
  const seenOfflineBubbleIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (!offlineState || offlineState.bubbles.length === 0) return;
    const latest = offlineState.bubbles[offlineState.bubbles.length - 1];
    if (latest.id !== seenOfflineBubbleIdRef.current) {
      seenOfflineBubbleIdRef.current = latest.id;
      showBubble(latest);
    }
  }, [offlineState, showBubble]);

  // Trigger sound/voice on offline actionEffect
  const seenEffectIdRef = useRef<string | null>(null);
  const triggerEffectSound = useCallback((effect: GameState['actionEffect'], dialect: 'yue' | 'chuan' | 'xiang' | 'mandarin') => {
    if (!effect || effect.id === seenEffectIdRef.current) return;
    seenEffectIdRef.current = effect.id;
    if (effect.kind === 'hu' || effect.kind === 'starting_hu') {
      soundEngine.playAction('hu');
      soundEngine.speak(effect.label, dialect);
    } else if (effect.kind === 'zimo') {
      soundEngine.playAction('zimo');
      soundEngine.speak('自摸！', dialect);
    } else if (effect.kind === 'gang' || effect.kind === 'rain' || effect.kind === 'wind') {
      soundEngine.playAction('gang');
      soundEngine.speak(effect.label, dialect);
    } else if (effect.kind === 'peng') {
      soundEngine.playAction('peng');
      soundEngine.speak('碰！', dialect);
    } else if (effect.kind === 'chi') {
      soundEngine.playAction('chi');
      soundEngine.speak('吃！', dialect);
    }
  }, []);

  useEffect(() => {
    if (offlineState?.actionEffect) {
      const p = offlineState.players[offlineState.actionEffect.seat];
      triggerEffectSound(offlineState.actionEffect, p?.dialect ?? 'mandarin');
    }
  }, [offlineState?.actionEffect, offlineState?.players, triggerEffectSound]);

  useEffect(() => {
    if (onlineState?.actionEffect) {
      const p = onlineState.players[onlineState.actionEffect.seat];
      triggerEffectSound(onlineState.actionEffect, p?.dialect ?? 'mandarin');
    }
  }, [onlineState?.actionEffect, onlineState?.players, triggerEffectSound]);

  // Offline AI loop scheduler
  useEffect(() => {
    if (screen !== 'offline_table' || !offlineState) return;
    const { phase, pendingClaim, currentSeat, players } = offlineState;

    const needsAi =
      (phase === 'dingque' && players.some((p) => p.isAI && p.dingque === null)) ||
      (phase === 'claim' &&
        !!pendingClaim &&
        Object.keys(pendingClaim.optionsBySeat)
          .map(Number)
          .some((s) => players[s]?.isAI && !pendingClaim.respondedSeats[s])) ||
      (phase === 'play' && !!players[currentSeat]?.isAI && !players[currentSeat]?.hasHu);

    if (!needsAi) return;

    const delay = phase === 'claim' ? 380 : phase === 'dingque' ? 320 : 620;
    const timer = setTimeout(() => {
      setOfflineState((cur) => {
        if (!cur) return cur;
        const res = stepAI(cur);
        if (res.acted && res.actionKind === 'discard') {
          soundEngine.playDiscard();
        }
        return res.state;
      });
    }, delay);

    return () => clearTimeout(timer);
  }, [screen, offlineState]);

  // Record offline round results into persistent profile
  useEffect(() => {
    if (!offlineState || offlineState.phase !== 'round_end' || !offlineState.settlement) return;
    if (lastRecordedRoundRef.current === offlineState.roundNumber) return;
    lastRecordedRoundRef.current = offlineState.roundNumber;

    const s = offlineState.settlement;
    const myDelta = s.deltaBySeat[0] ?? 0;
    const myWin = s.winners.find((w) => w.seat === 0);

    setProfile((prev) => {
      const nextCoins = Math.max(0, prev.coins + myDelta);
      const won = !!myWin;
      const newFan = myWin ? myWin.evaluation.totalFan : 0;
      const topPattern = myWin?.evaluation.patterns[0]?.name ?? prev.bestPattern;
      return {
        ...prev,
        coins: nextCoins,
        games: prev.games + 1,
        wins: prev.wins + (won ? 1 : 0),
        zimoCount: prev.zimoCount + (myWin && myWin.fromSeat === null ? 1 : 0),
        xp: prev.xp + (won ? 60 + newFan * 10 : 18),
        streak: won ? prev.streak + 1 : 0,
        bestFan: Math.max(prev.bestFan, newFan),
        bestPattern: newFan >= prev.bestFan && myWin ? topPattern : prev.bestPattern,
        history: [
          {
            id: `${Date.now()}`,
            date: new Date().toLocaleDateString('zh-CN'),
            province: offlineState.rules.province,
            delta: myDelta,
            won,
            patterns: myWin ? myWin.evaluation.patterns.map((p) => p.name) : [],
          },
          ...prev.history,
        ].slice(0, 30),
      };
    });
  }, [offlineState]);

  // Initialize WebSocket client helper
  const ensureConnected = useCallback(async (): Promise<RoomClient> => {
    if (!clientRef.current) {
      const client = new RoomClient();
      client.onStatus((s) => setWsStatus(s));
      client.onMessage((msg) => {
        if (msg.type === 'room_joined') {
          setOnlineError(null);
          setOnlineRoomId(msg.roomId);
          setOnlineSeat(msg.seat);
          setOnlineHostSeat(msg.hostSeat);
          setOnlineState(msg.state);
          if (msg.state.phase !== 'waiting') {
            setScreen('online_table');
          }
        } else if (msg.type === 'state_update') {
          setOnlineHostSeat(msg.hostSeat);
          setOnlineState(msg.state);
          if (msg.state.phase !== 'waiting') {
            setScreen('online_table');
          }
        } else if (msg.type === 'chat_bubble') {
          showBubble(msg.bubble);
        } else if (msg.type === 'error') {
          setOnlineError(msg.message);
        } else if (msg.type === 'left_room') {
          setOnlineRoomId(null);
          setOnlineState(null);
          setScreen('online_lobby');
        }
      });
      clientRef.current = client;
    }

    const client = clientRef.current;
    if (client.status !== 'open') {
      const url = resolveDefaultWsUrl(profile.serverUrl);
      await client.connect(url);
    }
    return client;
  }, [profile.serverUrl, showBubble]);

  const handleUpdateRules = (patch: Partial<GameRules>) => {
    setProfile((prev) => {
      const nextRules = { ...prev.savedRules, ...patch };
      if (patch.province && patch.province !== prev.savedRules.province) {
        setOpponentIds(pickDefaultOpponents(patch.province).map((p) => p.id));
      }
      return { ...prev, savedRules: nextRules };
    });
  };

  const handleToggleOpponent = (id: string) => {
    setOpponentIds((prev) => {
      if (prev.includes(id)) {
        return prev.length > 1 ? prev.filter((x) => x !== id) : prev;
      }
      if (prev.length >= 3) {
        return [...prev.slice(1), id];
      }
      return [...prev, id];
    });
  };

  const handleStartOffline = () => {
    soundEngine.unlock();
    soundEngine.playTileClick(1.1);
    lastRecordedRoundRef.current = 0;
    const gs = createOfflineGameState({
      playerName: profile.nickname,
      playerAvatar: profile.avatar,
      rules: profile.savedRules,
      opponentIds,
    });
    setOfflineState(gs);
    setScreen('offline_table');
  };

  const handleOfflineChat = (text: string, emoji?: string) => {
    setOfflineState((cur) => {
      if (!cur) return cur;
      const next = structuredClone(cur);
      pushBubble(next, 0, text, 'chat', emoji);
      return next;
    });
    // Playful AI reply
    setTimeout(() => {
      setOfflineState((cur) => {
        if (!cur) return cur;
        const ais = cur.players.filter((p) => p.isAI);
        if (ais.length === 0) return cur;
        const sp = ais[Math.floor(Math.random() * ais.length)];
        const next = structuredClone(cur);
        pushBubble(next, sp.seat, pickRandomLine(sp.aiProfileId, 'reactToEmoji'), 'taunt');
        return next;
      });
    }, 750);
  };

  const offlinePublicState = useMemo(
    () => (offlineState ? sanitizeStateForSeat(offlineState, 0) : null),
    [offlineState],
  );

  // Render active screen
  if (screen === 'offline_table' && offlinePublicState) {
    return (
      <TableView
        state={offlinePublicState}
        showRadar={profile.showRadar}
        onToggleRadar={() => setProfile((p) => ({ ...p, showRadar: !p.showRadar }))}
        onToggleSound={() =>
          handleUpdateRules({ soundEnabled: !profile.savedRules.soundEnabled })
        }
        onDiscard={(tile) => {
          soundEngine.playDiscard();
          setOfflineState((cur) => (cur ? applyDiscard(cur, 0, tile) : cur));
        }}
        onSelfHu={() => setOfflineState((cur) => (cur ? applySelfHu(cur, 0) : cur))}
        onSelfGang={(tile, gangType) =>
          setOfflineState((cur) => (cur ? applySelfGang(cur, 0, tile, gangType) : cur))
        }
        onClaim={(opt: PendingActionOption) =>
          setOfflineState((cur) => (cur ? applyClaimResponse(cur, 0, opt) : cur))
        }
        onDingque={(suit: CoreSuit) => {
          soundEngine.playAction('dingque');
          setOfflineState((cur) => (cur ? applyDingque(cur, 0, suit) : cur));
        }}
        onNextRound={() => {
          soundEngine.playTileClick(1.1);
          setOfflineState((cur) => (cur ? startNewRound(cur) : cur));
        }}
        onSendChat={handleOfflineChat}
        onBackToLobby={() => setScreen('lobby')}
        activeBubbles={activeBubbles}
      />
    );
  }

  if (screen === 'online_table' && onlineState) {
    return (
      <TableView
        state={onlineState}
        showRadar={profile.showRadar}
        roomBadge={`房号 ${onlineRoomId ?? ''}`}
        onToggleRadar={() => setProfile((p) => ({ ...p, showRadar: !p.showRadar }))}
        onToggleSound={() =>
          handleUpdateRules({ soundEnabled: !profile.savedRules.soundEnabled })
        }
        onDiscard={(tile) => {
          soundEngine.playDiscard();
          clientRef.current?.send({ type: 'action_discard', tile });
        }}
        onSelfHu={() => clientRef.current?.send({ type: 'action_self_hu' })}
        onSelfGang={(tile, gangType) =>
          clientRef.current?.send({ type: 'action_self_gang', tile, gangType })
        }
        onClaim={(opt) => clientRef.current?.send({ type: 'action_claim', option: opt })}
        onDingque={(suit) => {
          soundEngine.playAction('dingque');
          clientRef.current?.send({ type: 'action_dingque', suit });
        }}
        onNextRound={() => clientRef.current?.send({ type: 'next_round' })}
        onSendChat={(text, emoji) =>
          clientRef.current?.send({ type: 'send_chat', text, emoji })
        }
        onBackToLobby={() => {
          clientRef.current?.send({ type: 'leave_room' });
          setOnlineRoomId(null);
          setOnlineState(null);
          setScreen('lobby');
        }}
        activeBubbles={activeBubbles}
      />
    );
  }

  if (screen === 'online_lobby') {
    return (
      <OnlineRoomView
        status={wsStatus}
        serverUrl={profile.serverUrl}
        onServerUrlChange={(url) => setProfile((p) => ({ ...p, serverUrl: url }))}
        roomState={onlineState}
        roomId={onlineRoomId}
        mySeat={onlineSeat}
        hostSeat={onlineHostSeat}
        errorMsg={onlineError}
        initialJoinCode={initialJoinCode}
        onCreateRoom={async () => {
          setOnlineError(null);
          try {
            const client = await ensureConnected();
            client.send({
              type: 'create_room',
              clientId: profile.clientId,
              playerName: profile.nickname,
              avatar: profile.avatar,
              rules: profile.savedRules,
            });
          } catch (err) {
            setOnlineError(err instanceof Error ? err.message : '连接失败');
          }
        }}
        onJoinRoom={async (code) => {
          setOnlineError(null);
          try {
            const client = await ensureConnected();
            client.send({
              type: 'join_room',
              roomId: code,
              clientId: profile.clientId,
              playerName: profile.nickname,
              avatar: profile.avatar,
            });
          } catch (err) {
            setOnlineError(err instanceof Error ? err.message : '连接失败');
          }
        }}
        onLeaveRoom={() => {
          clientRef.current?.send({ type: 'leave_room' });
          setOnlineRoomId(null);
          setOnlineState(null);
        }}
        onFillAI={() => clientRef.current?.send({ type: 'fill_ai' })}
        onKickAI={(seat) => clientRef.current?.send({ type: 'kick_ai', seat })}
        onUpdateRules={(rules) => clientRef.current?.send({ type: 'update_rules', rules })}
        onStartGame={() => clientRef.current?.send({ type: 'start_game' })}
        onBack={() => setScreen('lobby')}
      />
    );
  }

  if (screen === 'puzzles') {
    return (
      <PuzzleView
        puzzleStars={profile.puzzleStars}
        onSolve={(puzzleId, stars, reward) => {
          setProfile((prev) => {
            const old = prev.puzzleStars[puzzleId] ?? 0;
            const gainedReward = old === 0 ? reward : 0;
            return {
              ...prev,
              coins: prev.coins + gainedReward,
              xp: prev.xp + (old === 0 ? 45 : 10),
              puzzleStars: {
                ...prev.puzzleStars,
                [puzzleId]: Math.max(old, stars),
              },
            };
          });
        }}
        onBack={() => setScreen('lobby')}
      />
    );
  }

  return (
    <>
      <LobbyView
        profile={profile}
        opponentIds={opponentIds}
        onUpdateRules={handleUpdateRules}
        onToggleOpponent={handleToggleOpponent}
        onStartOffline={handleStartOffline}
        onOpenOnline={() => {
          setOnlineError(null);
          setScreen('online_lobby');
        }}
        onOpenPuzzles={() => setScreen('puzzles')}
        onOpenProfile={(tab) => setModalTab(tab)}
      />
      {modalTab && (
        <ProfileAndGuideModal
          initialTab={modalTab}
          profile={profile}
          onUpdateProfile={(patch) => setProfile((p) => ({ ...p, ...patch }))}
          onClose={() => setModalTab(null)}
        />
      )}
    </>
  );
};
