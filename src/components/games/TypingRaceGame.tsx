import { useEffect, useMemo, useState } from 'react';
import type { GameProps } from './GameShell';
import { ListenButton } from '../common/ListenButton';

import { tr } from '../../i18n/tr';
import { sameAnswer } from '../../lib/arabicText';
const TIME_PER_QUESTION = 25;

/** Lenient check for young learners: ignores case, a leading a/an/the, trailing punctuation, accepts "a / b" alternatives and one slip of the keyboard on longer words. */
function typedMatch(input: string, term: string): boolean {
  const clean = (x: string) => x.trim().toLowerCase().replace(/^(a|an|the)\s+/, '').replace(/[.!?,;:]+$/, '').trim();
  const typed = clean(input);
  if (!typed) return false;
  return term.split(/\s*[\/|]\s*/).some((alt) => {
    if (sameAnswer(typed, alt) || sameAnswer(typed, clean(alt))) return true;
    const t = clean(alt);
    if (!/^[a-z' -]+$/.test(t) || t.length < 6 || Math.abs(t.length - typed.length) > 1) return false;
    return editDistanceOne(typed, t);
  });
}

function editDistanceOne(a: string, b: string): boolean {
  if (a === b) return true;
  if (a.length === b.length) {
    let diff = 0;
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i] && ++diff > 1) return false;
    return diff === 1;
  }
  const [s, l] = a.length < b.length ? [a, b] : [b, a];
  let i = 0;
  while (i < s.length && s[i] === l[i]) i++;
  return s.slice(i) === l.slice(i + 1);
}

export function TypingRaceGame({ items, onFinish, maxQuestions }: GameProps) {
  const questions = useMemo(() => [...items].sort(() => Math.random() - 0.5).slice(0, Math.min(maxQuestions ?? 10, items.length)), [items]);
  const [index, setIndex] = useState(0);
  const [input, setInput] = useState('');
  const [correctCount, setCorrectCount] = useState(0);
  const [timeLeft, setTimeLeft] = useState(TIME_PER_QUESTION);
  const [feedback, setFeedback] = useState<'correct' | 'wrong' | null>(null);

  const current = questions[index];

  useEffect(() => {
    if (feedback) return;
    if (timeLeft <= 0) {
      advance(false);
      return;
    }
    const timer = setTimeout(() => setTimeLeft((t) => t - 1), 1000);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeLeft, feedback]);

  function advance(wasCorrect: boolean) {
    if (wasCorrect) setCorrectCount((c) => c + 1);
    setFeedback(wasCorrect ? 'correct' : 'wrong');
    setTimeout(() => {
      if (index + 1 >= questions.length) {
        const accuracy = Math.round(((wasCorrect ? correctCount + 1 : correctCount) / questions.length) * 100);
        onFinish(accuracy);
      } else {
        setIndex((i) => i + 1);
        setInput('');
        setTimeLeft(TIME_PER_QUESTION);
        setFeedback(null);
      }
    }, 600);
  }

  const submit = () => {
    if (feedback) return;
    const isCorrect = typedMatch(input, current.term);
    advance(isCorrect);
  };

  return (
    <div className="card-surface p-6">
      <div className="mb-4 flex items-center justify-between text-sm text-muted-foreground">
        <span>{tr('Question {i} / {n}', { i: index + 1, n: questions.length })}</span>
        <span className={timeLeft <= 4 ? 'font-bold text-destructive' : ''}>⏱ {timeLeft}s</span>
      </div>
      <div className="mb-4 h-1.5 w-full overflow-hidden rounded-full bg-muted">
        <div className="h-full bg-secondary transition-all" style={{ width: `${(timeLeft / TIME_PER_QUESTION) * 100}%` }} />
      </div>

      {current.imageUrl && (
        <img src={current.imageUrl} alt="" className="mx-auto mb-3 h-32 w-auto max-w-full rounded-lg object-contain" />
      )}
      {current.audio && <div className="mb-3"><ListenButton text={current.audio} /></div>}
      <p dir="auto" className="font-display text-xl text-primary">{current.clue}</p>

      <input
        autoFocus
        dir="auto"
        value={input}
        onChange={(e) => setInput(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && submit()}
        placeholder={tr('Type the answer...')}
        className={`mt-4 w-full rounded-lg border px-4 py-3 text-lg outline-none ${
          feedback === 'correct' ? 'border-success bg-success/10' : feedback === 'wrong' ? 'border-destructive bg-destructive/10 animate-shake' : 'border-border'
        }`}
        disabled={!!feedback}
      />
      {feedback === 'correct' && (
        <p className="mt-2 text-sm font-semibold text-success">✓ {tr('Correct')}</p>
      )}
      {feedback === 'wrong' && (
        <p className="mt-2 text-sm text-destructive">{tr('Correct answer:')} {current.term.split(/\s*[\/|]\s*/)[0]}</p>
      )}

      <button
        onClick={submit}
        disabled={!!feedback || !input}
        className="mt-4 w-full rounded-lg bg-primary py-3 font-semibold text-primary-foreground disabled:opacity-40"
      >
        {tr('Submit')}
      </button>
    </div>
  );
}
