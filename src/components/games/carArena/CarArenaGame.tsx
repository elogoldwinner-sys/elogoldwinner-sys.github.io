import { useEffect, useRef, useState } from 'react';
import type { GameProps } from '../GameShell';
import { tr } from '../../../i18n/tr';

/**
 * Car Arena. The arena itself is a static page served from /car-arena/ (same origin). It is shown in an iframe and talks to
 * this wrapper with postMessage: it announces itself, receives the set's items and the round length, and reports the score
 * when the round ends. The wrapper turns that into the usual onFinish(accuracy) so results are recorded like any other game.
 */
export function CarArenaGame({ items, allItems, maxQuestions, onFinish }: GameProps) {
  const frame = useRef<HTMLIFrameElement>(null);
  const finishRef = useRef(onFinish);
  finishRef.current = onFinish;
  const sent = useRef(false);
  const timer = useRef<number | undefined>(undefined);
  const [full, setFull] = useState(false);
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');

  useEffect(() => {
    const strip = (list: GameProps['items']) => list.map((i) => ({ term: i.term, clue: i.clue, wrong: i.wrong }));
    const onMsg = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || e.source !== frame.current?.contentWindow) return;
      const d = e.data as { type?: string; correct?: number; total?: number } | null;
      if (!d || typeof d.type !== 'string') return;
      if (d.type === 'car-arena:ready') {
        frame.current?.contentWindow?.postMessage(
          { type: 'car-arena:init', items: strip(items), pool: strip(allItems ?? items), n: maxQuestions ?? items.length },
          window.location.origin,
        );
      } else if ((d.type === 'car-arena:end' || d.type === 'car-arena:finish') && !sent.current) {
        // 'end' = round over (score is final); 'finish' = player tapped Finish. Results open on Finish, or 12 s after the end card.
        const go = () => {
          if (sent.current) return;
          sent.current = true;
          const total = Number(d.total) || 0;
          finishRef.current(total > 0 ? Math.round((100 * (Number(d.correct) || 0)) / total) : 0);
        };
        if (d.type === 'car-arena:finish') go();
        else timer.current = window.setTimeout(go, 12000);
      }
    };
    window.addEventListener('message', onMsg);
    return () => { window.removeEventListener('message', onMsg); window.clearTimeout(timer.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!full) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setFull(false); };
    window.addEventListener('keydown', onKey);
    document.documentElement.classList.add('game-fs');
    return () => { window.removeEventListener('keydown', onKey); document.documentElement.classList.remove('game-fs'); };
  }, [full]);

  return (
    <div className={full ? 'fixed inset-0 z-[100] bg-black' : 'relative overflow-hidden rounded-2xl border border-border bg-black'} style={full ? undefined : { height: 'min(70vh, 560px)' }}>
      <iframe
        ref={frame}
        title="Car Arena"
        src={`${base}/car-arena/index.html?embed=1`}
        className="h-full w-full border-0"
        allow="fullscreen; autoplay"
      />
      <button
        type="button"
        onClick={() => setFull((v) => !v)}
        className="absolute bottom-2 left-2 z-10 rounded-full bg-black/55 px-3 py-1.5 text-sm font-semibold text-white"
        aria-label={full ? tr('Exit full screen') : tr('Full screen')}
      >
        {full ? `✕ ${tr('Exit full screen')}` : `⛶ ${tr('Full screen')}`}
      </button>
    </div>
  );
}
