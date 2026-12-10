import { useMemo, useState } from 'react';
import type { ContentItem } from '../../types';
import { uploadToCloudinary } from '../../lib/cloudinary';
import { isArabicText } from '../../lib/arabicText';
import { pictureOnlyDefault } from '../../lib/pictureQuestions';
import { tr } from '../../i18n/tr';

const MAX_MB = 5;

function buildImageScript(items: ContentItem[], arabic: boolean): string {
  const list = items.map((it, i) => `${i + 1}. ${it.term}`).join('\n');
  return arabic
    ? [
        'أنشئ رسمة واحدة بسيطة بأسلوب flat لكل كلمة مرقّمة أدناه، للعبة لطلاب المرحلة الابتدائية.',
        '• الأسلوب: رسوم كرتونية مسطّحة ملوّنة مناسبة للأطفال، بنفس الأسلوب في كل الصور.',
        '• معزولة على خلفية بيضاء سادة: بدون مشهد وبدون عناصر خلفية (PNG بخلفية شفافة إن كانت الأداة تدعم ذلك).',
        '• بدون أي نص أو حروف أو أرقام داخل الصور.',
        '• يجب أن توضّح كل صورة معنى كلمتها بمفردها من غير الكلمة المكتوبة.',
        '• صورة مربعة (1:1) لكل رقم. احفظ كل ملف باسم رقمه: 01 و02 و03 …',
        '',
        'الكلمات:',
        list,
      ].join('\n')
    : [
        'Create one simple flat-style illustration for each numbered word below, for an elementary school game.',
        '• Style: flat, colorful, kid-friendly cartoon illustration, the SAME style in every image.',
        '• Isolated on a plain white background: no scene, no background elements (transparent PNG if the tool supports it).',
        '• No text, letters or numbers inside any image.',
        '• Each image must show the meaning of its word clearly on its own, without the written word.',
        '• One square (1:1) image per number. Save each file with the number as its name: 01, 02, 03 …',
        '',
        'Words:',
        list,
      ].join('\n');
}

/** Lets a teacher attach a picture to items, so games can ask picture questions (like Car Arena) and Picture Match unlocks. */
export function ItemPicturesPanel({ items, onChange }: { items: ContentItem[]; onChange: (items: ContentItem[]) => void }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState('');
  const [copied, setCopied] = useState(false);
  const arabic = useMemo(() => items.some((i) => isArabicText(i.term)), [items]);
  if (items.length === 0) return null;
  const done = items.filter((i) => i.imageUrl).length;

  const setUrl = (id: string, url: string | undefined) =>
    onChange(items.map((it) => (it.id === id ? { ...it, imageUrl: url } : it)));

  const uploadOne = async (id: string, file: File) => {
    setMsg('');
    if (file.size > MAX_MB * 1024 * 1024) return setMsg(tr('That file is larger than {n} MB.', { n: MAX_MB }));
    setBusy(id);
    try { setUrl(id, await uploadToCloudinary(file, 'image')); }
    catch (e) { setMsg(e instanceof Error ? e.message : tr('Upload failed')); }
    setBusy(null);
  };

  const uploadMany = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setMsg('');
    const sorted = [...files].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    if (sorted.length !== items.length) setMsg(tr('You chose {f} files for {n} items. They are matched in file-name order.', { f: sorted.length, n: items.length }));
    setBusy('all');
    const next = [...items];
    try {
      for (let k = 0; k < Math.min(sorted.length, items.length); k++) {
        if (sorted[k].size > MAX_MB * 1024 * 1024) { setMsg(tr('That file is larger than {n} MB.', { n: MAX_MB })); continue; }
        const url = await uploadToCloudinary(sorted[k], 'image');
        const idx = next.findIndex((it) => it.id === items[k].id);
        if (idx >= 0) next[idx] = { ...next[idx], imageUrl: url };
        onChange([...next]);
      }
    } catch (e) { setMsg(e instanceof Error ? e.message : tr('Upload failed')); }
    setBusy(null);
  };

  const script = buildImageScript(items, arabic);
  const copy = async () => { try { await navigator.clipboard.writeText(script); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* ignore */ } };

  return (
    <div className="card-surface mt-4 p-4">
      <h3 className="font-display text-lg font-semibold text-primary">🖼️ {tr('Item pictures (optional - picture questions)')}</h3>
      <p className="mt-1 text-sm text-muted-foreground">
        {tr('With a picture on an item, the games show it on the question card (like Car Arena), and Picture Match unlocks when 4 or more items have a picture. Make one image per item with an AI image tool and upload them here.')}
      </p>

      <details className="mt-3 rounded-lg border border-border p-3">
        <summary className="cursor-pointer text-sm font-semibold text-primary">{tr('Step 1 · Copy this prompt into your AI image tool')}</summary>
        <p className="mt-2 text-xs text-muted-foreground">
          {tr('Use a tool that can generate and download images, for example Gemini, Bing Image Creator, or Leonardo.ai (their free tiers are enough).')}
        </p>
        <textarea readOnly value={script} dir="auto" rows={8} className="mt-2 w-full rounded-lg border border-border bg-muted/40 p-2 text-xs" />
        <button type="button" onClick={copy} className="mt-2 rounded-lg bg-secondary px-3 py-1.5 text-sm font-semibold text-secondary-foreground">
          {copied ? tr('Copied') : tr('Copy this prompt')}
        </button>
      </details>

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <label className="cursor-pointer rounded-lg bg-primary px-3 py-1.5 text-sm font-semibold text-primary-foreground">
          {busy === 'all' ? tr('Uploading...') : tr('Step 2 · Upload all files at once')}
          <input type="file" accept="image/*" multiple hidden disabled={!!busy} onChange={(e) => { void uploadMany(e.target.files); e.target.value = ''; }} />
        </label>
        <span className="text-xs text-muted-foreground">{tr('Name the files 01, 02, 03… so they match the numbers. {d} of {n} items have a picture.', { d: done, n: items.length })}</span>
      </div>
      {msg && <p className="mt-2 text-sm text-destructive">{msg}</p>}

      <ol className="mt-3 space-y-2">
        {items.map((it, i) => (
          <li key={it.id} className="rounded-lg border border-border p-2 text-sm">
            <div className="flex items-start gap-2">
              <span className="font-bold text-secondary">{i + 1}.</span>
              <p dir="auto" className="flex-1 text-primary">{it.term}</p>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {it.imageUrl && <img src={it.imageUrl} alt="" className="h-16 w-16 rounded-lg border border-border object-contain" />}
              <label className="cursor-pointer rounded-md border border-border px-2 py-1 text-xs font-semibold text-primary hover:border-secondary">
                {busy === it.id ? tr('Uploading...') : it.imageUrl ? tr('Replace') : tr('Upload')}
                <input type="file" accept="image/*" hidden disabled={!!busy} onChange={(e) => { const f = e.target.files?.[0]; if (f) void uploadOne(it.id, f); e.target.value = ''; }} />
              </label>
              {it.imageUrl && <button type="button" onClick={() => setUrl(it.id, undefined)} className="rounded-md border border-border px-2 py-1 text-xs font-semibold text-muted-foreground">{tr('Remove')}</button>}
              {it.imageUrl && (
                <label className="flex cursor-pointer items-center gap-1 text-xs font-semibold text-muted-foreground" title={tr('Checked: the picture alone is the question. Unchecked: the picture shows above the question text.')}>
                  <input
                    type="checkbox"
                    checked={it.pictureOnly ?? pictureOnlyDefault(it)}
                    onChange={(e) => onChange(items.map((x) => (x.id === it.id ? { ...x, pictureOnly: e.target.checked } : x)))}
                  />
                  {tr('Picture is the question (no text)')}
                </label>
              )}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
