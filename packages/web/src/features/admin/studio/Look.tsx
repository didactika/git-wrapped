import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { BADGE_SHAPES, MAX_IMAGES, MAX_IMAGES_BYTES, RULE_COLORS, checkImage } from '@git-wrapped/core';
import { ICON_CATALOG, ICON_CATEGORIES, type IconCategory } from '../../badges/catalog';
import { imageOf } from '../../badges/medal';
import { TINTS } from '../../badges/shapes';
import { BADGE_ICONS, EMBLEMS, setExtra, type ArchetypeDraft, type BadgeDraft, type RuleDraft } from './rules';
import { FULL, drawCrop, openPicture, pictureOf } from './picture';
import type { Crop, SourceProblem } from './picture.types';
import { IC } from '../../../story/shared/util';
import { figureSvg } from '../../../story/shared/figures';
import { useApp } from '../../../app/ctx';
import { PickGrid } from '../../../ui/choices';
import { markup } from '../../../ui/markup';
import { BadgeIcon, Icon } from '../../../ui/icons';
import { SearchBox } from '../../../ui/inputs';
import { Alert, Button, ChipGroup } from '../../../ui/kit';
import { Mark } from './Mark';
import { Block, useT } from './kit';
import { fold } from '../../../utils/text';

function Icons({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const t = useT();
  const { locale } = useApp();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<IconCategory | 'all'>('all');
  const known = useMemo(() => new Map(ICON_CATALOG.map((i) => [i.id, i])), []);
  // The words of both languages are searched whatever the language of the page.
  const shown = BADGE_ICONS.filter((id) => IC[id]).filter((id) => {
    const e = known.get(id);
    if (cat !== 'all' && e?.category !== cat) return false;
    return !q.trim() || fold(`${id} ${e?.name.join(' ') ?? ''} ${e?.en ?? ''} ${e?.es ?? ''}`).includes(fold(q.trim()));
  });
  const word = (id: string) => {
    const e = known.get(id);
    return e?.name[locale.startsWith('es') ? 1 : 0] ?? id;
  };
  return (
    <Block
      title={t('adm.rule.icon')}
      side={
        <span class="ed-chosen">
          <BadgeIcon shapes={IC[value] ?? ''} size={18} />
          <span>{word(value)}</span>
        </span>
      }
    >
      <SearchBox label={t('adm.ed.iconSearch')} value={q} onInput={setQ} clearLabel={t('ui.clear')} />
      <ChipGroup
        label={t('adm.ed.iconCat')}
        value={cat}
        onChange={setCat}
        options={[
          { value: 'all', label: t('adm.filter.all') },
          ...ICON_CATEGORIES.map((c) => ({ value: c, label: t(`adm.ed.cat.${c}`) })),
        ]}
      />
      {shown.length ? (
        <PickGrid
          class="is-icons"
          label={t('adm.rule.icon')}
          value={value}
          onChange={onChange}
          options={shown.map((id) => ({
            value: id,
            label: word(id),
            content: <BadgeIcon shapes={IC[id] as string} size={22} />,
          }))}
        />
      ) : (
        <p class="ed-none muted">{t('adm.ed.iconNone')}</p>
      )}
    </Block>
  );
}

/** Choose a file (or drop it), place the square over it and use it. */
function Picture({
  d,
  images,
  onUse,
  onRemove,
}: {
  d: RuleDraft;
  images: Record<string, string>;
  onUse: (id: string, data?: string) => void;
  onRemove: () => void;
}) {
  const t = useT();
  const current = String(d.extra?.image ?? '');
  const [source, setSource] = useState<ImageBitmap | null>(null);
  const [crop, setCrop] = useState<Crop>(FULL);
  const [problem, setProblem] = useState<SourceProblem | 'heavy' | 'full' | null>(null);
  const [over, setOver] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const drag = useRef<{ x: number; y: number; crop: Crop } | null>(null);
  const count = Object.keys(images).length;
  const bytes = Object.values(images).reduce((n, u) => {
    const c = checkImage(u);
    return n + (c.ok ? c.bytes : 0);
  }, 0);
  const full = count >= MAX_IMAGES;
  useEffect(() => {
    if (source && canvas.current) drawCrop(canvas.current, source, crop, 320);
  }, [source, crop]);
  useEffect(() => () => source?.close(), [source]);
  const open = async (file: File | undefined) => {
    if (!file) return;
    setProblem(null);
    const r = await openPicture(file);
    if (!r.ok) {
      setProblem(r.problem);
      return;
    }
    setCrop(FULL);
    setSource(r.image);
  };
  const use = () => {
    if (!source) return;
    const uri = pictureOf(source, crop);
    const c = uri ? checkImage(uri) : null;
    if (!uri || !c?.ok) {
      setProblem('heavy');
      return;
    }
    if (bytes + c.bytes > MAX_IMAGES_BYTES) {
      setProblem('full');
      return;
    }
    onUse(`img-${Math.random().toString(36).slice(2, 8)}`, uri);
    setSource(null);
  };
  /** How far a move of one screen pixel takes the square, in the share of what is left out. */
  const move = (dx: number, dy: number, from: Crop) => {
    if (!source || !canvas.current) return;
    const side = Math.min(source.width, source.height) / from.zoom;
    const px = side / canvas.current.clientWidth;
    const at = (v: number, d2: number, total: number) =>
      total - side < 1 ? 0.5 : Math.min(1, Math.max(0, v - (d2 * px) / (total - side)));
    setCrop({ zoom: from.zoom, x: at(from.x, dx, source.width), y: at(from.y, dy, source.height) });
  };
  const saved = Object.keys(images).filter((id) => imageOf(images, id));
  return (
    <Block
      title={t('adm.ed.image')}
      hint={t('adm.ed.imageHint')}
      side={
        <span class="muted small">
          {t('adm.ed.imagesLeft', { n: Math.max(0, MAX_IMAGES - count), max: MAX_IMAGES })}
        </span>
      }
    >
      {problem && <Alert tone="danger">{t(`adm.ed.imageErr.${problem}`)}</Alert>}
      {source ? (
        <div class="crop">
          <canvas
            ref={canvas}
            class="crop-view"
            tabIndex={0}
            role="application"
            aria-label={t('adm.ed.cropMove')}
            onPointerDown={(e) => {
              drag.current = { x: e.clientX, y: e.clientY, crop };
              (e.target as HTMLElement).setPointerCapture(e.pointerId);
            }}
            onPointerMove={(e) => {
              if (drag.current) move(e.clientX - drag.current.x, e.clientY - drag.current.y, drag.current.crop);
            }}
            onPointerUp={() => {
              drag.current = null;
            }}
            onPointerCancel={() => {
              drag.current = null;
            }}
            onKeyDown={(e) => {
              const s = 12;
              const k: Record<string, [number, number]> = {
                ArrowLeft: [s, 0],
                ArrowRight: [-s, 0],
                ArrowUp: [0, s],
                ArrowDown: [0, -s],
              };
              const m = k[e.key];
              if (m) {
                e.preventDefault();
                move(m[0], m[1], crop);
              }
            }}
          />
          <div class="crop-side">
            <label class="range-field">
              <span>{t('adm.ed.zoom')}</span>
              <input
                type="range"
                min="1"
                max="4"
                step="0.05"
                value={crop.zoom}
                onInput={(e) => setCrop({ ...crop, zoom: Number((e.target as HTMLInputElement).value) })}
              />
            </label>
            <p class="form-hint">{t('adm.ed.cropHint')}</p>
            <div class="ed-actions">
              <Button variant="primary" icon="check" onClick={use}>
                {t('adm.ed.useImage')}
              </Button>
              <Button variant="link" onClick={() => setSource(null)}>
                {t('adm.cancel')}
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <div
          class={`drop${over ? ' is-over' : ''}${full ? ' is-off' : ''}`}
          onDragOver={(e) => {
            e.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setOver(false);
            if (!full) void open(e.dataTransfer?.files?.[0]);
          }}
        >
          <Icon name="upload" size={22} />
          <span class="muted">{t(full ? 'adm.ed.imagesFull' : 'adm.ed.drop')}</span>
          <Button variant="outline" disabled={full} onClick={() => input.current?.click()}>
            {t('adm.studio.chooseFile')}
          </Button>
          <input
            ref={input}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif,image/avif,image/bmp"
            class="sr"
            tabIndex={-1}
            aria-label={t('adm.ed.image')}
            onChange={(e) => {
              const el = e.target as HTMLInputElement;
              void open(el.files?.[0]);
              el.value = '';
            }}
          />
        </div>
      )}
      {saved.length > 0 && (
        <div class="ed-saved">
          <span class="form-label">{t('adm.ed.reuse')}</span>
          <div class="thumbs">
            {saved.map((id, i) => (
              <button
                type="button"
                key={id}
                class="thumb"
                aria-pressed={current === id}
                aria-label={t('adm.ed.imageN', { n: i + 1 })}
                onClick={() => (current === id ? onRemove() : onUse(id))}
              >
                <img src={images[id]} alt="" />
              </button>
            ))}
          </div>
        </div>
      )}
      {current && (
        <div class="ed-actions">
          <Button size="sm" variant="outline" icon="trash" onClick={onRemove}>
            {t(d.kind === 'badge' ? 'adm.ed.useIcon' : 'adm.ed.useFigure')}
          </Button>
        </div>
      )}
    </Block>
  );
}

const Swatch = ({ color }: { color: string | null }) =>
  color ? (
    <span class="color-swatch" style={{ '--tint': TINTS[color as keyof typeof TINTS].fill } as never} />
  ) : (
    <span class="color-swatch is-auto">A</span>
  );

export function Look({
  d,
  images,
  set,
  setImage,
}: {
  d: RuleDraft;
  images: Record<string, string>;
  set: (next: RuleDraft) => void;
  setImage: (id: string | undefined, data?: string) => void;
}) {
  const t = useT();
  const picture = <Picture d={d} images={images} onUse={setImage} onRemove={() => setImage(undefined)} />;
  if (d.kind === 'badge') {
    const b = d as BadgeDraft;
    const shape = String(b.extra?.shape ?? 'design');
    const color = String(b.extra?.color ?? 'auto');
    return (
      <>
        {!b.extra?.image && <Icons value={b.icon} onChange={(icon) => set({ ...b, icon })} />}
        <Block title={t('adm.ed.shape')} side={<span class="ed-chosen">{t(`adm.ed.shape.${shape}`)}</span>}>
          <PickGrid
            class="is-samples"
            label={t('adm.ed.shape')}
            value={shape}
            onChange={(v) => set(setExtra(b, 'shape', v === 'design' ? undefined : v))}
            options={['design', ...BADGE_SHAPES].map((s) => ({
              value: s,
              label: t(`adm.ed.shape.${s}`),
              content:
                s === 'design' ? (
                  <span class="color-swatch is-auto">A</span>
                ) : (
                  <Mark d={{ ...b, extra: { ...b.extra, shape: s } }} images={images} />
                ),
            }))}
          />
        </Block>
        <Block title={t('adm.rule.color')} side={<span class="ed-chosen">{t(`adm.ed.color.${color}`)}</span>}>
          <PickGrid
            class="is-colors"
            label={t('adm.rule.color')}
            value={color}
            onChange={(v) => set(setExtra(b, 'color', v === 'auto' ? undefined : v))}
            options={['auto', ...RULE_COLORS].map((c) => ({
              value: c,
              label: t(`adm.ed.color.${c}`),
              content: <Swatch color={c === 'auto' ? null : c} />,
            }))}
          />
        </Block>
        {picture}
      </>
    );
  }
  const a = d as ArchetypeDraft;
  return (
    <>
      {!a.extra?.image && (
        <Block title={t('adm.ed.figure')} side={<span class="ed-chosen">{t(`adm.emblem.${a.emblem}`)}</span>}>
          <PickGrid
            class="is-figures"
            label={t('adm.ed.figure')}
            value={a.emblem}
            onChange={(emblem) => set({ ...a, emblem })}
            options={EMBLEMS.map((x) => ({
              value: x,
              label: t(`adm.emblem.${x}`),
              content: (
                <span class="on fig figure-sample" aria-hidden="true">
                  {markup(figureSvg(x, x))}
                </span>
              ),
            }))}
          />
        </Block>
      )}
      <Block title={t('adm.rule.color')} side={<span class="ed-chosen">{t(`adm.ed.color.${a.color}`)}</span>}>
        <PickGrid
          class="is-colors"
          label={t('adm.rule.color')}
          value={a.color}
          onChange={(c) => set({ ...a, color: c })}
          options={RULE_COLORS.map((c) => ({ value: c, label: t(`adm.ed.color.${c}`), content: <Swatch color={c} /> }))}
        />
      </Block>
      {picture}
    </>
  );
}
