import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../contexts/AuthContext';
import { AiContentPanel } from '../components/common/AiContentPanel';
import { generateTemplate, parseTemplateFile } from '../lib/contentTemplates';
import { checkDuplicateTitle, createContentSet } from '../lib/services';
import { useSubjects } from '../features/subjects/useSubjects';
import { GradePicker } from '../features/subjects/GradePicker';
import { SubjectSkillPicker } from '../features/subjects/SubjectSkillPicker';
import { NO_PICKS, picksToArrays, picksToTags, suggestFormat, type Picks } from '../features/subjects/types';
import type { ContentItem, ContentSet, SkillTemplate, Visibility } from '../types';


import { ListeningTracksPanel } from '../components/common/ListeningTracksPanel';
import { ItemPicturesPanel } from '../components/common/ItemPicturesPanel';
import { tr } from '../i18n/tr';
export function CreateContentPage() {
  const { t } = useTranslation();
  const { profile } = useAuth();
  const navigate = useNavigate();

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
  const [aiItems, setAiItems] = useState<ContentItem[]>([]);
  const [fileItems, setFileItems] = useState<ContentItem[]>([]);
  const [parseErrors, setParseErrors] = useState<string[]>([]);
  const [visibility, setVisibility] = useState<Visibility>('public');
  const [duplicate, setDuplicate] = useState<ContentSet | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  // Pasted AI content wins; the spreadsheet path is the fallback.
  const items = aiItems.length > 0 ? aiItems : fileItems;

  const handleUpload = async (file: File | undefined) => {
    if (!file) return;
    const result = await parseTemplateFile(file);
    setFileItems(result.items);
    setParseErrors(result.errors);
  };

  const handleTitleBlur = async () => {
    if (!title.trim()) return;
    const existing = await checkDuplicateTitle(title);
    setDuplicate(existing);
  };

  const handleSave = async () => {
    if (!profile || !title.trim() || items.length === 0) return;
    if (subj.ready && !tags.subjectId) { setSaveError('Choose the subject of this game first.'); return; }
    setSaving(true);
    setSaveError('');
    try {
      const id = await createContentSet({
        title: title.trim(),
        skill,
        teacherId: profile.uid,
        teacherName: profile.displayName ?? 'Teacher',
        visibility,
        items,
        ...(subj.gradeReady ? { grade } : {}),
        ...(subj.ready ? { subjectId: tags.subjectId, domainId: tags.domainId, skillId: tags.skillId, ...(subj.multi ? picksToArrays(picks, subj.subjectById(picks.subjectId)) : {}) } : {}),
      });
      navigate(`/play/${id}`);
    } catch {
      setSaveError("Couldn't save the game. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <h1 className="font-display text-3xl font-bold text-primary">{t('createGame')}</h1>

      <div className="card-surface mt-6 p-6">
        <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{tr('Step 1 · Subject and skill')}</p>
        <SubjectSkillPicker subjects={subj.allowed} canRequest value={picks} onChange={pickAndFormat} multi savesAll={subj.multi} />
        <div className="mt-4"><GradePicker value={grade} onChange={setGrade} /></div>
      </div>

      <div className="card-surface mt-4 p-6">
        <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{tr('Step 2 · Game title')}</p>

        <label className="mt-5 block">
          <span className="mb-1 block text-sm font-semibold text-primary">{tr('Game title')}</span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={handleTitleBlur}
            placeholder={tr('e.g. Animals - Beginner Vocabulary')}
            className="w-full rounded-lg border border-border px-4 py-2.5 outline-none focus:border-secondary"
          />
        </label>

        {duplicate && (
          <div className="mt-2 rounded-lg border border-secondary bg-secondary/10 p-3 text-sm">
            <p className="font-semibold text-primary">{t('similarTitleFound')}</p>
            <p className="text-muted-foreground">"{duplicate.title}" by {duplicate.teacherName} · {duplicate.items.length} items</p>
            <div className="mt-2 flex gap-2">
              <button
                onClick={() => navigate(`/play/${duplicate.id}`)}
                className="rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground"
              >
                {t('useExisting')}
              </button>
              <button onClick={() => setDuplicate(null)} className="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-primary">
                {t('createAnyway')}
              </button>
            </div>
          </div>
        )}
      </div>

      {focus?.domains?.some((d) => /listen/i.test(d)) && (
        <p className="mt-3 rounded-lg border border-secondary/40 bg-secondary/10 p-3 text-sm text-primary">
          🎧 Listening content: the AI cuts your text into short chunks, each with one question. In Monster Quest, use <b>{tr('Question Bank → From the Content Library')}</b> to turn them into listening questions that are read aloud.
        </p>
      )}
      <AiContentPanel focus={focus} grade={grade ?? undefined} skill={skill} title={title} onItemsChange={setAiItems} />
      <ListeningTracksPanel items={items} onChange={setAiItems} />
      <ItemPicturesPanel items={items} onChange={setAiItems} />

      <details className="card-surface mt-4 p-4">
        <summary className="cursor-pointer text-sm font-semibold text-primary">
          Prefer a spreadsheet? Use the template instead{fileItems.length > 0 && aiItems.length === 0 ? ` (${fileItems.length} items loaded)` : ''}
        </summary>
        <button
          onClick={() => generateTemplate(skill)}
          className="mt-3 w-full rounded-lg border border-secondary px-4 py-2.5 text-sm font-semibold text-secondary hover:bg-secondary/10"
        >
          📥 {t('downloadTemplate')}
        </button>
        <label className="mt-3 block">
          <span className="mb-1 block text-sm font-semibold text-primary">{t('uploadFilled')}</span>
          <input
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={(e) => handleUpload(e.target.files?.[0])}
            className="block w-full text-sm text-muted-foreground file:mr-3 file:rounded-lg file:border-0 file:bg-secondary file:px-4 file:py-2 file:text-sm file:font-semibold file:text-secondary-foreground"
          />
        </label>
        {parseErrors.length > 0 && (
          <ul className="mt-2 list-inside list-disc text-sm text-destructive">
            {parseErrors.map((e, i) => <li key={i}>{e}</li>)}
          </ul>
        )}
        {aiItems.length > 0 && fileItems.length > 0 && (
          <p className="mt-2 text-xs text-muted-foreground">{tr('The pasted AI content above is used. Clear it to use the spreadsheet instead.')}</p>
        )}
      </details>

      <div className="card-surface mt-4 p-6">
        <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{tr('Final step · Share and create')}</p>
        <div className="flex flex-col gap-3 sm:flex-row">
          <button
            onClick={() => setVisibility('public')}
            className={`flex-1 rounded-lg border px-4 py-2.5 text-sm font-semibold ${visibility === 'public' ? 'border-secondary bg-secondary/10 text-primary' : 'border-border text-muted-foreground'}`}
          >
            🌐 {t('visibilityPublic')}
          </button>
          <button
            onClick={() => setVisibility('private')}
            className={`flex-1 rounded-lg border px-4 py-2.5 text-sm font-semibold ${visibility === 'private' ? 'border-secondary bg-secondary/10 text-primary' : 'border-border text-muted-foreground'}`}
          >
            🔒 {t('visibilityPrivate')}
          </button>
        </div>

        <button
          onClick={handleSave}
          disabled={!title.trim() || items.length === 0 || saving}
          className="mt-5 w-full rounded-lg bg-primary py-3 font-semibold text-primary-foreground disabled:opacity-40"
        >
          {saving ? tr('Creating...') : items.length > 0 ? tr('Create content ({n} items)', { n: items.length }) : tr('Create content')}
        </button>
        {!saving && (!title.trim() || items.length === 0) && (
          <p className="mt-2 text-center text-xs text-muted-foreground">
            {!title.trim() ? 'Type a game title in Step 2. ' : ''}
            {items.length === 0 ? "Paste the AI's reply above to enable this button." : ''}
          </p>
        )}
        {saveError && <p className="mt-2 text-center text-sm text-destructive">{saveError}</p>}
      </div>
    </div>
  );
}
