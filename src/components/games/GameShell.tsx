import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../contexts/AuthContext';
import { useGuestProgress } from '../../contexts/GuestProgressContext';
import { getContentSet, incrementPlayCount, recordGameResult, submitLinkedGameResult } from '../../lib/services';
import { getGameDefinition } from '../../games/registry';
import type { ContentSet, GameKey, SkillTemplate } from '../../types';
import { MemoryMatchGame } from './MemoryMatchGame';
import { TypingRaceGame } from './TypingRaceGame';
import { WordBuilderGame } from './WordBuilderGame';
import { CrosswordGame } from './CrosswordGame';
import { PictureMatchGame } from './PictureMatchGame';
import { HangmanGame } from './HangmanGame';
import { CritterClashGame } from './critterClash/CritterClashGame';
import { CarArenaGame } from './carArena/CarArenaGame';
import { BlockQuestGame } from './blockQuest/BlockQuestGame';
import { WordRacerGame } from './wordRacer/WordRacerGame';
import { TreasureHuntGame } from './treasureHunt/TreasureHuntGame';
import { useAvatarState } from '../../features/avatar/avatarStore';
import { AvatarImage } from '../../features/avatar/AvatarImage';

import { registerRecordings } from '../../lib/speech';
import { tr } from '../../i18n/tr';
export interface GameProps {
  items: ContentSet['items'];
  /** The content set's skill - lets a game pick question styles that suit it. */
  skill?: SkillTemplate;
  /** `xpOverride` lets a game that scores its own XP (Critter Clash) replace the usual accuracy-based amount. */
  onFinish: (accuracyPercent: number, xpOverride?: number) => void;
  /** Round length chosen by the player (how many questions to play). Games without a chooser ignore it. */
  maxQuestions?: number;
  /** Every item of the set (before a round length trims `items`), for games that build wrong answers from the whole set. */
  allItems?: ContentSet['items'];
}

/** Round lengths a player can pick per game. `def` is the length the game has always used, so it stays the default. */
const ROUND_CHOICES: Partial<Record<GameKey, { def: number; options: number[] }>> = {
  'typing-race': { def: 10, options: [5, 10, 15, 20] },
  'word-racer': { def: 10, options: [5, 10, 15, 20] },
  'block-quest': { def: 10, options: [5, 10, 15, 20] },
  'hangman': { def: 5, options: [3, 5, 10] },
  'word-builder': { def: 8, options: [5, 8, 12] },
  'memory-match': { def: 8, options: [4, 6, 8] },
  'picture-match': { def: 8, options: [4, 6, 8] },
  'car-arena': { def: 10, options: [5, 10, 15, 20] },
};

function availableCount(gameKey: GameKey, items: ContentSet['items']): number {
  return gameKey === 'picture-match' ? items.filter((i) => !!i.imageUrl).length : items.length;
}

function roundOptions(gameKey: GameKey, items: ContentSet['items']): { def: number; options: number[] } | null {
  const c = ROUND_CHOICES[gameKey];
  if (!c) return null;
  const n = gameKey === 'picture-match' ? items.filter((i) => !!i.imageUrl).length : items.length;
  const options = c.options.filter((o) => o <= n);
  if (options.length < 2) return null;
  return { def: options.includes(c.def) ? c.def : options[options.length - 1], options };
}

function RoundChooser({ gameKey, choice, onStart }: { gameKey: GameKey; choice: { def: number; options: number[] }; onStart: (n: number) => void }) {
  const key = `lingobite:rounds:${gameKey}`;
  let saved = 0; try { saved = Number(localStorage.getItem(key)) || 0; } catch { /* storage blocked */ }
  const [n, setN] = useState(choice.options.includes(saved) ? saved : choice.def);
  return (
    <div className="card-surface mx-auto max-w-md p-6 text-center">
      <h2 className="font-display text-xl font-bold text-primary">{tr('How many questions?')}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{tr('Pick a shorter or longer round.')}</p>
      <div className="mt-4 flex flex-wrap justify-center gap-2" role="group" aria-label={tr('How many questions?')}>
        {choice.options.map((o) => (
          <button key={o} type="button" onClick={() => setN(o)} aria-pressed={n === o}
            className={`min-w-14 rounded-full px-4 py-2 text-lg font-bold ${n === o ? 'bg-primary text-primary-foreground' : 'border border-border bg-card text-primary hover:border-secondary'}`}>{o}</button>
        ))}
      </div>
      <button type="button" onClick={() => { try { localStorage.setItem(key, String(n)); } catch { /* storage blocked */ } onStart(n); }}
        className="mt-5 w-full rounded-lg bg-secondary px-4 py-3 text-lg font-semibold text-secondary-foreground hover:opacity-90">{tr('Start')}</button>
    </div>
  );
}

const GAME_COMPONENTS: Record<GameKey, React.ComponentType<GameProps>> = {
  'block-quest': BlockQuestGame,
  'treasure-hunt': TreasureHuntGame,
  'word-racer': WordRacerGame,
  'memory-match': MemoryMatchGame,
  'typing-race': TypingRaceGame,
  'word-builder': WordBuilderGame,
  'crossword': CrosswordGame,
  'picture-match': PictureMatchGame,
  'hangman': HangmanGame,
  'critter-clash': CritterClashGame,
  'car-arena': CarArenaGame,
};

export function GameShell() {
  const { setId, gameKey } = useParams<{ setId: string; gameKey: GameKey }>();
  const [searchParams] = useSearchParams();
  const ref = searchParams.get('ref');
  const { t } = useTranslation();
  const { profile, isGuest } = useAuth();
  const { addXP, xp: guestXP } = useGuestProgress();
  const avatar = useAvatarState();

  const [set, setSet] = useState<ContentSet | null>(null);
  const [loading, setLoading] = useState(true);
  const [finished, setFinished] = useState(false);
  const [accuracy, setAccuracy] = useState(0);
  const [xpEarned, setXpEarned] = useState(0);
  const startRef = useRef<number>(Date.now());
  const countedRef = useRef(false);
  const [rounds, setRounds] = useState<number | null>(null);
  const [roundKey, setRoundKey] = useState(0);
  // Full screen: a fixed overlay (works on iPhone too). Critter Clash and Word Racer have their own full screen.
  const [fs, setFs] = useState(false);
  useEffect(() => {
    if (!fs) return;
    document.documentElement.classList.add('game-fs');
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setFs(false); };
    window.addEventListener('keydown', onKey);
    return () => { document.documentElement.classList.remove('game-fs'); window.removeEventListener('keydown', onKey); };
  }, [fs]);

  useEffect(() => {
    if (!setId) return;
    getContentSet(setId).then((s) => {
      setSet(s);
      registerRecordings(s?.items ?? []);
      setLoading(false);
      if (s && !countedRef.current) {
        countedRef.current = true;
        incrementPlayCount(s.id);
      }
      startRef.current = Date.now();
    });
  }, [setId]);

  const opts = useMemo(() => (set && gameKey ? roundOptions(gameKey, set.items) : null), [set, gameKey]);
  // A teacher can fix the round length in the link (?n=10). It is capped to the set size and the game's own maximum;
  // anything else (missing, not a number, a game without a chooser) falls back to the game's usual length.
  const preset = useMemo(() => {
    const n = Number(searchParams.get('n'));
    if (!opts || !gameKey || !Number.isInteger(n) || n < 1) return null;
    const cap = Math.max(...ROUND_CHOICES[gameKey]!.options);
    return Math.max(opts.options[0], Math.min(n, cap, availableCount(gameKey, set!.items)));
  }, [opts, gameKey, set, searchParams]);
  const choice = opts && !ref && preset == null ? opts : null;
  const effectiveRounds = rounds ?? preset;
  const playItems = useMemo(() => {
    if (!set) return [];
    if (!opts || effectiveRounds == null) return set.items;
    const pool = gameKey === 'picture-match' ? set.items.filter((i) => !!i.imageUrl) : set.items;
    const rest = gameKey === 'picture-match' ? set.items.filter((i) => !i.imageUrl) : [];
    const shuffled = [...pool].sort(() => Math.random() - 0.5);
    return [...shuffled.slice(0, effectiveRounds), ...rest];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [set, opts, effectiveRounds, roundKey, gameKey]);

  if (loading) return <p className="p-8 text-center text-muted-foreground">{tr('Loading game...')}</p>;
  if (!set || !gameKey || !GAME_COMPONENTS[gameKey]) {
    return <p className="p-8 text-center text-muted-foreground">{tr('This game isn\'t available.')}</p>;
  }

  const GameComponent = GAME_COMPONENTS[gameKey];
  const gameDef = getGameDefinition(gameKey);

  const handleFinish = async (accuracyPercent: number, xpOverride?: number) => {
    const durationSeconds = Math.round((Date.now() - startRef.current) / 1000);
    const earned = xpOverride ?? Math.round((accuracyPercent / 100) * 50 + 10);
    setAccuracy(accuracyPercent);
    setXpEarned(earned);
    setFinished(true);

    if (window.location.hostname.endsWith('github.io')) {
      // Preview site (github.io): record nothing, so tests never write to the real data.
    } else if (ref) {
      // A LingoTrace-assigned link — score it without needing any Play
      // account (even if one happens to be signed in on this browser), and
      // relay it to LingoTrace. See patch_guest_game_results.sql.
      await submitLinkedGameResult({
        contentSetId: set.id,
        gameKey,
        ref,
        xpEarned: earned,
        accuracy: accuracyPercent,
        durationSeconds,
      });
    } else if (profile) {
      await recordGameResult({
        contentSetId: set.id,
        contentSetTitle: set.title,
        gameKey,
        studentId: profile.uid,
        studentName: profile.displayName ?? 'Player',
        xpEarned: earned,
        accuracy: accuracyPercent,
        durationSeconds,
      });
    } else if (isGuest) {
      addXP(earned);
    }
  };

  if (finished) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <div className="card-surface p-8">
          {avatar.gender ? (
            <AvatarImage gender={avatar.gender} look={avatar.looks[avatar.gender]} view="body" size={112} className="mx-auto" />
          ) : (
            <span className="text-4xl">🎉</span>
          )}
          <h2 className="mt-3 font-display text-2xl font-bold text-primary">{tr('Nice work!')}</h2>
          <p className="mt-1 text-muted-foreground">{set.title} · {tr(gameDef.name)}</p>
          <div className="mt-6 grid grid-cols-2 gap-4">
            <div>
              <p className="text-sm text-muted-foreground">{tr('Accuracy')}</p>
              <p className="font-display text-2xl font-bold text-secondary">{accuracy}%</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">{tr('XP earned')}</p>
              <p className="font-display text-2xl font-bold text-primary">+{xpEarned}</p>
            </div>
          </div>
          {isGuest && <p className="mt-4 text-xs text-muted-foreground">{t('guestNoticeSave')} (session XP: {guestXP})</p>}
          <div className="mt-6 flex justify-center gap-3">
            <button onClick={() => { setFinished(false); setRounds(null); setRoundKey((k) => k + 1); startRef.current = Date.now(); }} className="rounded-lg bg-secondary px-4 py-2 text-sm font-semibold text-secondary-foreground">
              {tr('Play again')}
            </button>
            <Link to="/library" className="rounded-lg border border-border px-4 py-2 text-sm font-semibold text-primary">
              {tr('Back to library')}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const ownFullscreen = gameKey === 'critter-clash' || gameKey === 'word-racer' || gameKey === 'car-arena';
  return (
    <div className={fs ? 'fixed inset-0 z-[100] overflow-y-auto bg-background' : undefined} data-fullscreen={fs ? 'on' : undefined}>
    <div className="mx-auto max-w-3xl px-4 py-8">
      <div className="mb-3 flex items-center justify-between gap-2">
      <Link
        to={`/play/${set.id}${(() => { const q = new URLSearchParams(); if (ref) q.set('ref', ref); const n = searchParams.get('n'); if (n) q.set('n', n); const s = q.toString(); return s ? `?${s}` : ''; })()}`}
        className="inline-flex items-center gap-1 rounded-full border border-border bg-white/80 px-3 py-1.5 text-sm font-semibold text-primary shadow-sm hover:border-secondary"
        data-testid="back-to-games"
      >
        <span aria-hidden="true" className="rtl:rotate-180">‹</span> {tr('Back to games')}
      </Link>
      {!ownFullscreen && (
        <button type="button" onClick={() => setFs((v) => !v)} className="inline-flex items-center gap-1 rounded-full border border-border bg-white/80 px-3 py-1.5 text-sm font-semibold text-primary shadow-sm hover:border-secondary" data-testid="game-fullscreen">
          {fs ? `✕ ${tr('Exit full screen')}` : `⛶ ${tr('Full screen')}`}
        </button>
      )}
      </div>
      <p className="text-sm uppercase tracking-wide text-secondary">{tr(gameDef.name)}</p>
      <h1 className="font-display text-2xl font-bold text-primary">{set.title}</h1>
      <div className="mt-6 ltr-always">
        {choice && rounds == null ? (
          <RoundChooser gameKey={gameKey} choice={choice} onStart={(n) => { setRounds(n); startRef.current = Date.now(); }} />
        ) : (
          <GameComponent key={roundKey} items={playItems} allItems={set.items} skill={set.skill} maxQuestions={opts ? effectiveRounds ?? undefined : undefined} onFinish={handleFinish} />
        )}
      </div>
    </div>
    </div>
  );
}
