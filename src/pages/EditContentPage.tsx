import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { AiContentPanel } from '../components/common/AiContentPanel';
import { generateTemplate, parseTemplateFile } from '../lib/contentTemplates';
import { getContentSet, updateContentSet } from '../lib/services';
import { useSubjects } from '../features/subjects/useSubjects';
import { GradePicker } from '../features/subjects/GradePicker';
import { SubjectSkillPicker } from '../features/subjects/SubjectSkillPicker';
import { NO_PICKS, picksToArrays, picksToTags, rowToPicks, suggestFormat, type Picks } from '../features/subjects/types';
import type { ContentItem, ContentSet, SkillTemplate, Visibility } from '../types';


import { ListeningTracksPanel } from '../components/common/ListeningTracksPanel';
import { ItemPicturesPanel } from '../components/common/ItemPicturesPanel';
import { tr } from '../i18n/tr';
export function EditContentPage() {
  const { setId } = useParams<{ setId: string }>();
  const { profile } = useAuth();
  const navigate = useNavigate();

  const [original, setOriginal] = useState<ContentSet | null>(null);
  const [loading, setLoading] = useState(true);
  const [notAllowed, setNotAllowed] = useState(false);

  const subj = useSubjects();
  const [picks, setPicks] = useState<Picks>(NO_PICKS);
  const [grade, setGrade] = useState<number | null>(null);
  const pickAndFormat = (p: Picks) => { setPicks(p); const f = suggestFormat(p, subj.subjectById(p.subjectId)); if (f) setSkill(f); };
  const tags = useMemo(() => picksToTags(picks, subj.subjectById(picks.subjectId)), [picks, subj]);
  const focus = useMemo(() => {
    const s = subj.subjectById(picks.subjectId); if (!s) return undefined;
    const skills = s.domains.flatMap((x) => x.skills).filter((x) => picks.skillIds.includes(x.id)).map((x) => ({ name: x.name, hint: x.description }));
    return { subject: s.name, language: s.language ?? 'en', domains: s.domains.filter((x) => picks.domainIds.includes(x.id)).map((x) => x.name), skills };
  }, [subj, picks]);
  const [skill, setSkill] = useState<SkillTemplate>('vocabulary');
  const [title, setTitle] = useState('');
  const [visibility, setVisibility] = useState<Visibility>('public');
  const [aiItems, setAiItems] = useState<ContentItem[]>([]);
  const [fileItems, setFileItems] = useState<ContentItem[] | null>(null);
  const [parseErrors, setParseErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  // Pasted AI content wins; an uploaded spreadsheet is the fallback.
  const replacementItems: ContentItem[] | null = aiItems.length > 0 ? aiItems : fileItems;

  useEffect(() => {
    if (!setId || !profile) return;
    getContentSet(setId).then((set) => {
      if (!set) { setLoading(false); return; }
      if (set.teacherId !== profile.uid && profile.role !== 'admin') {
        setNotAllowed(true);
        setLoading(false);
        return;
      }
      setOriginal(set);
      setSkill(set.skill);
      setGrade(set.grade ?? null);
      setPicks(rowToPicks({ subjectId: set.subjectId ?? null, domainId: set.domainId, skillId: set.skillId, domainIds: set.domainIds, skillIds: set.skillIds }));
      setTitle(set.title);
      setVisibility(set.visibility);
      setLoading(false);
    });
  }, [setId, profile]);

  const handleUpload = async (file: File | undefined) => {
    if (!file) return;
    const result = await parseTemplateFile(file);
    setFileItems(result.items);
    setParseErrors(result.errors);
  };

  const handleSave = async () => {
    if (!original || !title.trim()) return;
    setSaving(true);
    await updateContentSet(original.id, {
      title: title.trim(),
      skill,
      visibility,
      ...(subj.gradeReady ? { grade } : {}),
      ...(subj.ready && tags.subjectId ? { subjectId: tags.subjectId, domainId: tags.domainId, skillId: tags.skillId, ...(subj.multi ? picksToArrays(picks, subj.subjectById(picks.subjectId)) : {}) } : {}),
      ...(replacementItems ? { items: replacementItems } : {}),
    });
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  if (loading) return <p className="p-8 text-center text-muted-foreground">{tr('Loading...')}</p>;
  if (notAllowed) return <p className="p-8 text-center text-muted-foreground">{tr('You don\'t have permission to edit this game.')}</p>;
  if (!original) return <p className="p-8 text-center text-muted-foreground">{tr('Game not found.')}</p>;

  const activeItems = replacementItems ?? original.items;

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <h1 className="font-display text-3xl font-bold text-primary">{tr('Edit game')}</h1>

      <div className="card-surface mt-6 p-6">
        <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{tr('Subject and skill')}</p>
        <SubjectSkillPicker subjects={subj.allowed} canRequest value={picks} onChange={pickAndFormat} multi savesAll={subj.multi} />
        <div className="mt-4"><GradePicker value={grade} onChange={setGrade} /></div>
      </div>

      <div className="card-surface mt-4 p-6">

        <label className="mt-5 block">
          <span className="mb-1 block text-sm font-semibold text-primary">{tr('Game title')}</span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full rounded-lg border border-border px-4 py-2.5 outline-none focus:border-secondary"
          />
        </label>

        <div className="mt-5 rounded-lg border border-border p-3">
          <p className="mb-2 text-sm font-semibold text-primary">
            {replacementItems ? `New content (${activeItems.length} items) - replaces the old content when you save` : `Content (${activeItems.length} items)`}
          </p>
          <div className="max-h-32 overflow-y-auto text-sm">
            {activeItems.map((it) => (
              <p key={it.id} className="border-b border-border/50 py-1 text-muted-foreground last:border-0">
                <b className="text-primary">{it.term}</b> — {it.clue}
              </p>
            ))}
          </div>
        </div>
      </div>

      {focus?.domains?.some((d) => /listen/i.test(d)) && (
        <p className="mt-3 rounded-lg border border-secondary/40 bg-secondary/10 p-3 text-sm text-primary">
          🎧 Listening content: the AI cuts your text into short chunks, each with one question. In Monster Quest, use <b>{tr('Question Bank → From the Content Library')}</b> to turn them into listening questions that are read aloud.
        </p>
      )}
      <AiContentPanel focus={focus} grade={grade ?? undefined} skill={skill} title={title} onItemsChange={setAiItems} />
      <ListeningTracksPanel items={activeItems} onChange={setAiItems} />
      <ItemPicturesPanel items={activeItems} onChange={setAiItems} />

      <details className="card-surface mt-4 p-4">
        <summary className="cursor-pointer text-sm font-semibold text-primary">{tr('Prefer a spreadsheet? Edit content offline')}</summary>
        <button
          onClick={() => generateTemplate(skill)}
          className="mt-3 w-full rounded-lg border border-secondary px-4 py-2 text-sm font-semibold text-secondary hover:bg-secondary/10"
        >
          📥 Download template to edit content offline
        </button>
        <label className="mt-2 block">
          <span className="mb-1 block text-xs text-muted-foreground">{tr('Upload to replace all content above:')}</span>
          <input
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={(e) => handleUpload(e.target.files?.[0])}
            className="block w-full text-sm text-muted-foreground file:mr-3 file:rounded-lg file:border-0 file:bg-secondary file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-secondary-foreground"
          />
        </label>
        {parseErrors.length > 0 && (
          <ul className="mt-2 list-inside list-disc text-xs text-destructive">
            {parseErrors.map((e, i) => <li key={i}>{e}</li>)}
          </ul>
        )}
      </details>

      <div className="card-surface mt-4 p-6">
        <div className="flex flex-col gap-3 sm:flex-row">
          <button
            onClick={() => setVisibility('public')}
            className={`flex-1 rounded-lg border px-4 py-2.5 text-sm font-semibold ${visibility === 'public' ? 'border-secondary bg-secondary/10 text-primary' : 'border-border text-muted-foreground'}`}
          >
            🌐 Public - anyone can use
          </button>
          <button
            onClick={() => setVisibility('private')}
            className={`flex-1 rounded-lg border px-4 py-2.5 text-sm font-semibold ${visibility === 'private' ? 'border-secondary bg-secondary/10 text-primary' : 'border-border text-muted-foreground'}`}
          >
            🔒 Private - only you
          </button>
        </div>

        <div className="mt-6 flex gap-3">
          <button
            onClick={handleSave}
            disabled={!title.trim() || saving}
            className="flex-1 rounded-lg bg-primary py-3 font-semibold text-primary-foreground disabled:opacity-40"
          >
            {saving ? 'Saving...' : saved ? '✓ Saved' : 'Save changes'}
          </button>
          <button
            onClick={() => navigate(-1)}
            className="rounded-lg border border-border px-5 py-3 font-semibold text-primary hover:border-secondary"
          >
            {tr('Back')}
          </button>
        </div>
      </div>
    </div>
  );
}
