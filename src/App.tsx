import React, { useEffect, useRef, useState } from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';

function useLocalState<T>(key: string, initial: T): [T, (next: T) => void, { ready: boolean; status: 'saving' | 'saved' }] {
    const [value, setValue] = useState<T>(initial);
    const [ready, setReady] = useState(false);
    const [status, setStatus] = useState<'saving' | 'saved'>('saved');
    useEffect(() => {
        try { const raw = window.localStorage.getItem(key); if (raw) setValue(JSON.parse(raw) as T); } catch { /* storage may be blocked */ }
        setReady(true);
    }, [key]);
    const save = useCallback((next: T) => {
        setValue(next);
        setStatus('saving');
        try { window.localStorage.setItem(key, JSON.stringify(next)); setStatus('saved'); } catch { setStatus('saved'); }
    }, [key]);
    return [value, save, { ready, status }];
}
import { exportBoardPng, type ExportNote } from './export';

const KEY = 'sticky-board.v2';
const PREFS_KEY = 'sticky-prefs.v1';
const MAX_NOTES = 400;
const MAX_TEXT = 300;
const MAX_BYTES = 15000;
const COLORS = 4;

type Note = { id: string; text: string; x: number; y: number; color: number; urgent?: boolean; done?: boolean; tag?: string; due?: string; repeat?: 'weekly' | 'monthly'; created?: string };
type Link = { a: string; b: string };
type CustomTag = { id: string; name: string };
type TagOption = { id: string; name: string; dot: string; custom?: boolean };
type Board = { notes: Note[]; title?: string; links?: Link[]; tags?: CustomTag[] };
type Surface = 'calculator' | 'chart' | 'coins' | 'desk' | 'report' | 'screen' | 'city' | 'marble' | 'wood' | 'custom' | 'white' | 'black';
type Prefs = { mode: string; surface: string; custom?: string; lang?: string };
type Leaving = { kind: 'toss' | 'sweep'; delay: number };
type UndoState = { items: { note: Note; index: number }[]; links: Link[] };

const SURFACES: Surface[] = ['calculator', 'desk', 'white', 'black', 'custom'];
const SURFACE_NAMES: Record<Surface, string> = {
    calculator: 'حاسبة', chart: 'رسم', coins: 'عملات', desk: 'مكتب', report: 'تقرير', screen: 'شاشة',
    city: 'مدينة', marble: 'رخام', wood: 'خشب', custom: 'صورتك', white: 'أبيض', black: 'أسود',
};
const surfaceName = (id: Surface) => tr(SURFACE_NAMES[id]);
const EN: Record<string, string> = {
    'تحديد نوتات': 'Select notes',
    'تحديد النوتات': 'Select notes',
    'اختار نوتات': 'Pick notes',
    'الكل': 'All',
    'حذف': 'Delete',
    'تم': 'Done',
    'لون': 'Colour',
    'تغيير اللون': 'Change colour',
    'نوتة جديدة': 'New note',
    'تصدير صورة للوحة': 'Export board as image',
    'تصدير صورة للوحة (Ctrl+E)': 'Export board as image (Ctrl+E)',
    'اختصارات الكيبورد': 'Keyboard shortcuts',
    'اختصارات الكيبورد (?)': 'Keyboard shortcuts (?)',
    'الوضع الداكن': 'Dark mode',
    'الوضع الفاتح': 'Light mode',
    'فلتر النوتات': 'Filter notes',
    'وضع التركيز': 'Focus mode',
    'إظهار الكل': 'Show all',
    'كل النوتات': 'All notes',
    'مسح': 'Clear',
    'بحث': 'Search',
    'بحث في النوتات': 'Search notes',
    'ابحث في النوتات': 'Search notes',
    'تراجع': 'Undo',
    'إغلاق': 'Close',
    'تم حذف النوتة': 'Note deleted',
    'أفلت للحذف': 'Drop to delete',
    'اسحب هنا للحذف': 'Drag here to delete',
    'اللوحة فارغة. أضف أول نوتة للبدء.': 'The board is empty. Add your first note to start.',
    'لا توجد نوتات مطابقة الآن.': 'No notes match right now.',
    'جارٍ التحميل…': 'Loading…',
    'جارٍ الحفظ…': 'Saving…',
    'محفوظة على هذا الجهاز': 'Saved on this device',
    'وضع المعاينة: لا يتم الحفظ': 'Preview mode: not saved',
    '✓ تم تصدير اللوحة كصورة': '✓ Board exported as an image',
    'تعذر تصدير الصورة. جرب مرة أخرى.': 'Could not export the image. Try again.',
    '✓ صورتك بقت خلفية اللوحة': '✓ Your photo is now the board background',
    'حجم النوتات أكبر من المسموح للحفظ. احذف نوتة أو اختصر النص.': 'Notes are too big to save. Delete a note or shorten the text.',
    'حذف النوتة': 'Delete note',
    'منتهية': 'Done',
    'عاجلة': 'Urgent',
    'ربط بنوتة أخرى': 'Link to another note',
    'تحريك النوتة بالأسهم': 'Move note with the arrow keys',
    'نص النوتة': 'Note text',
    'تغيير الفلتر': 'Change filter',
    '+ فلتر': '+ Filter',
    'تعديل تاريخ الاستحقاق': 'Change due date',
    '+ تاريخ': '+ Date',
    'لون النوتة': 'Note colour',
    'فلتر النوتة': 'Note filter',
    'اسم فلتر جديد': 'New filter name',
    'اسم الفلتر': 'Filter name',
    'إضافة': 'Add',
    'تعديل اسم الفلتر': 'Rename filter',
    'تعديل الاسم': 'Rename',
    'حذف الفلتر': 'Delete filter',
    'الفلتر ده موجود بالفعل.': 'That filter already exists.',
    'وصلت للحد الأقصى من الفلاتر.': 'You reached the filter limit.',
    '✓ اتحذف الفلتر، والنوتات زي ما هي': '✓ Filter deleted, notes untouched',
    'بدون فلتر': 'No filter',
    'تاريخ الاستحقاق': 'Due date',
    'عنوان اللوحة': 'Board title',
    'خلفية اللوحة': 'Board background',
    'اختر النوتة التي تريد ربطها': 'Pick the note to link',
    'إلغاء': 'Cancel',
    'التكرار': 'Repeat',
    'تنبيهات المتصفح': 'Browser reminders',
    'بتحفظ على الجهاز ده': 'Saves on this machine',
    'مش بتحفظ هنا، استخدم احفظ نسخة': 'Not saving here, use Save a copy',
    'احفظ نسخة': 'Save a copy',
    'افتح نسخة': 'Open a copy',
    '✓ اتفتحت النسخة': '✓ Copy opened',
    'الملف مش نسخة لوحة صالحة.': 'That file is not a valid board copy.',
    'نوتة مستحقة النهاردة': 'A note is due today',
    'النهاردة': 'Today',
    'متأخر': 'Overdue',
    'بدون تكرار': 'No repeat',
    'كل أسبوع': 'Weekly',
    'كل شهر': 'Monthly',
    'تنبيهات': 'Reminders',
    'نسخ': 'Copy',
    '✓ اتنسخت القائمة': '✓ List copied',
    'حدد النص وانسخه يدوياً': 'Select the text and copy it manually',
    'الصق القائمة في محادثة واتساب مع Instinct': 'Paste the list into your WhatsApp chat with Instinct',
    'مفيش نوتات بتاريخ': 'No dated notes yet',
    'نوتة عندها تاريخ': 'dated note',
    'نوتات عندها تاريخ': 'dated notes',
    'حاسبة': 'Calculator',
    'مكتب': 'Desk',
    'أبيض': 'White',
    'أسود': 'Black',
    'صورتك': 'Your photo',
    'أصفر': 'Yellow',
    'وردي': 'Pink',
    'أزرق': 'Blue',
    'أخضر': 'Green',
    'تعديل النوتة المختارة': 'Edit the selected note',
    'حذف النوتة المختارة': 'Delete the selected note',
    'التنقل بين النوتات': 'Move between notes',
    'مع الأسهم: تحريك النوتة ٢٤ بكسل': 'With arrows: nudge the note 24px',
    'إلغاء التحديد أو إغلاق القائمة': 'Clear the selection or close the panel',
    'هذه القائمة': 'This panel',
    'مع E: تصدير اللوحة صورة': 'With E: export the board as an image',
    'اضغط على نوتة تختارها. لو الكيبورد مش شغال، اضغط في مكان فاضي على اللوحة الأول.': 'Click a note to select it. If the keyboard does nothing, click an empty spot on the board first.',
};
let LANG: 'ar' | 'en' = 'ar';
const isEN = () => LANG === 'en';
const tr = (text: string) => (isEN() ? EN[text] ?? text : text);
const DEFAULT_TITLE = 'Jimmy';
const SALAWAT = 'صلي على النبي';
const ar = (value: number) => (isEN() ? String(value) : value.toLocaleString('ar-EG'));

const SEARCH_FOLD: Array<[RegExp, string]> = [
    [/[\u064B-\u0652\u0670\u0640]/g, ''],
    [/[\u0623\u0625\u0622\u0671]/g, '\u0627'],
    [/\u0649/g, '\u064A'],
    [/\u0629/g, '\u0647'],
    [/\u0624/g, '\u0648'],
    [/\u0626/g, '\u064A'],
    [/[\u200B-\u200F\u202A-\u202E]/g, ''],
];
const normalizeSearch = (value: string) => {
    let out = (value || '').toLowerCase();
    for (const [pattern, replacement] of SEARCH_FOLD) out = out.replace(pattern, replacement);
    return out.replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
};
const searchWordsOf = (value: string) => normalizeSearch(value).split(' ').filter(Boolean);
const noteMatchesWords = (text: string, words: string[]) => {
    if (!words.length) return true;
    const hay = normalizeSearch(text);
    return words.every(word => hay.includes(word));
};
const COLOR_NAMES = ['أصفر', 'وردي', 'أزرق', 'أخضر'];
const TAGS = [
    { id: 'supplier', name: 'مورد', dot: '#2563eb' },
    { id: 'contractor', name: 'مقاول', dot: '#b45309' },
    { id: 'custody', name: 'عهدة', dot: '#7c3aed' },
    { id: 'payments', name: 'أوراق دفع', dot: '#0f766e' },
    { id: 'banks', name: 'بنوك', dot: '#0284c7' },
    { id: 'joint', name: 'حسابات مشتركة', dot: '#c2410c' },
    { id: 'odoo', name: 'أودو', dot: '#4f46e5' },
    { id: 'teams', name: 'تيمز', dot: '#5b21b6' },
    { id: 'claims', name: 'مستخلصات', dot: '#a16207' },
    { id: 'invoice', name: 'فاتورة', dot: '#be123c' },
];
const TAG_DOTS: Record<string, string> = Object.fromEntries(TAGS.map(tag => [tag.id, tag.dot]));
const LEGACY_TAGS: Record<string, string> = { engineer: 'مهندس', accrual: 'استحقاقات', approval: 'موافقة' };
const tagOf = (id?: string) => TAGS.find(item => item.id === id)
    ?? (id && LEGACY_TAGS[id] ? { id, name: LEGACY_TAGS[id], dot: '#6b7280' } : null);
const CUSTOM_DOT = '#64748b';
const MAX_TAG_NAME = 24;
const MAX_CUSTOM_TAGS = 24;
const freshTagId = () => `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 4)}`;
const TOP_DESKTOP = 150;
const TOP_MOBILE = 210;

const pad = (value: number) => String(value).padStart(2, '0');
const dateKey = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const todayKey = () => dateKey(new Date());
const dueDiff = (due: string) => {
    const target = new Date(`${due}T00:00:00`);
    const now = new Date(`${todayKey()}T00:00:00`);
    return Math.round((target.getTime() - now.getTime()) / 86400000);
};
const dueState = (due: string) => {
    const diff = dueDiff(due);
    if (Number.isNaN(diff)) return 'calm';
    return diff < 0 ? 'late' : diff <= 2 ? 'soon' : 'calm';
};
const addMonthClamped = (date: Date) => {
    const day = date.getDate();
    date.setDate(1);
    date.setMonth(date.getMonth() + 1);
    const last = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
    date.setDate(Math.min(day, last));
};

const nextOccurrence = (from: string, repeat: 'weekly' | 'monthly', today: string) => {
    const date = new Date(`${from}T00:00:00`);
    const now = new Date(`${today}T00:00:00`);
    if (Number.isNaN(date.getTime())) return today;
    let guard = 0;
    while (date.getTime() < now.getTime() && guard < 800) {
        if (repeat === 'weekly') date.setDate(date.getDate() + 7);
        else addMonthClamped(date);
        guard += 1;
    }
    return dateKey(date);
};

const dueLabel = (due: string) => {
    const parsed = new Date(`${due}T00:00:00`);
    if (Number.isNaN(parsed.getTime())) return '';
    const text = parsed.toLocaleDateString(isEN() ? 'en-GB' : 'ar-EG', { day: 'numeric', month: 'short' });
    return dueDiff(due) < 0 ? `${isEN() ? 'Late' : 'متأخر'} · ${text}` : text;
};

const clamp = (value: number, low: number, high: number) => Math.min(Math.max(value, low), Math.max(low, high));

const noteWidth = (canvasWidth: number) => (canvasWidth < 600 ? Math.floor((canvasWidth - 32) / 2) : 240);
const edgeGap = (canvasWidth: number) => (canvasWidth < 600 ? 12 : 6);
const BASE_HEIGHT = (canvasWidth: number) => (canvasWidth < 600 ? 680 : 760);

const tilt = (id: string) => {
    let hash = 0;
    for (let i = 0; i < id.length; i += 1) hash = (hash * 31 + id.charCodeAt(i)) % 997;
    return ((hash % 61) - 30) / 10;
};

function isNote(value: unknown): value is Note {
    const note = value as Note | null;
    return !!note && typeof note.id === 'string' && typeof note.text === 'string'
        && typeof note.x === 'number' && typeof note.y === 'number' && typeof note.color === 'number';
}

function countText(count: number) {
    if (isEN()) return count === 1 ? '1 note' : `${count} notes`;
    if (count === 0) return 'لا توجد نوتات';
    if (count === 1) return 'نوتة واحدة';
    if (count === 2) return 'نوتتان';
    if (count <= 10) return `${ar(count)} نوتات`;
    return `${ar(count)} نوتة`;
}

type Box = { x: number; y: number; w: number; h: number };

const pairKey = (link: Link) => [link.a, link.b].sort().join('~');
const samePair = (one: Link, other: Link) => pairKey(one) === pairKey(other);

function edgePoint(box: Box, tx: number, ty: number) {
    const cx = box.x + box.w / 2;
    const cy = box.y + box.h / 2;
    const dx = tx - cx;
    const dy = ty - cy;
    if (!dx && !dy) return { x: cx, y: cy };
    const halfW = box.w / 2 + 7;
    const halfH = box.h / 2 + 7;
    const scale = 1 / Math.max(Math.abs(dx) / halfW, Math.abs(dy) / halfH);
    return { x: cx + dx * scale, y: cy + dy * scale };
}

function LinkLayer({ links, boxes, hot, visible, compact }: { links: Link[]; boxes: Record<string, Box>; hot: string | null; visible: Set<string>; compact: boolean }) {
    return <svg className="wall-links" aria-hidden="true">
        {links.map(link => {
            const one = boxes[link.a];
            const other = boxes[link.b];
            if (!one || !other) return null;
            const ax = one.x + one.w / 2;
            const ay = one.y + one.h / 2;
            const bx = other.x + other.w / 2;
            const by = other.y + other.h / 2;
            const dist = Math.hypot(bx - ax, by - ay);
            if (dist < 1) return null;
            const bow = compact ? Math.min(42, Math.max(10, dist * 0.1)) : Math.min(110, Math.max(18, dist * 0.18));
            let nx = -(by - ay) / dist;
            let ny = (bx - ax) / dist;
            if (ny > 0) { nx = -nx; ny = -ny; }
            const cx = (ax + bx) / 2 + nx * bow;
            const cy = (ay + by) / 2 + ny * bow;
            const start = edgePoint(one, cx, cy);
            const end = edgePoint(other, cx, cy);
            const isHot = hot === link.a || hot === link.b;
            const hidden = !visible.has(link.a) || !visible.has(link.b);
            return <g key={pairKey(link)} data-hot={isHot ? 'true' : 'false'} data-dim={hidden ? 'true' : 'false'}>
                <path className="link-line" d={`M${start.x} ${start.y} Q${cx} ${cy} ${end.x} ${end.y}`} />
                <circle className="link-dot" cx={start.x} cy={start.y} r="2.9" />
                <circle className="link-dot" cx={end.x} cy={end.y} r="2.9" />
            </g>;
        })}
    </svg>;
}

type Handlers = {
    onText: (id: string, text: string) => void;
    onDelete: (id: string) => void;
    onDropEmpty: (id: string) => void;
    onColor: (id: string, color: number) => void;
    onUrgent: (id: string) => void;
    onDone: (id: string) => void;
    onStartDrag: (event: React.PointerEvent<HTMLElement>, note: Note) => void;
    onMoveDrag: (event: React.PointerEvent<HTMLElement>) => void;
    onEndDrag: (event: React.PointerEvent<HTMLElement>) => void;
    onNudge: (id: string, dx: number, dy: number) => void;
    onLink: (id: string) => void;
    onPick: (id: string) => void;
    onHover: (id: string | null) => void;
    onMeasure: (id: string, height: number) => void;
    onTag: (id: string, tag: string | null) => void;
    onDue: (id: string, due: string | null) => void;
    onRepeat: (id: string, repeat: 'weekly' | 'monthly' | null) => void;
    onPanel: (id: string, panel: 'tag' | 'due' | null) => void;
    onSelect: (id: string) => void;
    onPickToggle: (id: string) => void;
};

const stop = (event: React.SyntheticEvent) => event.stopPropagation();

function StickyNote({ note, width, left, top, layer, dragging, leaving, editable, autoFocus, linkSource, linked, pick, panel, dimmed, selected, picking, picked, tag, tagOptions, handlers }: {
    note: Note; width: number; left: number; top: number; layer: number;
    dragging: boolean; leaving: Leaving | null; editable: boolean; autoFocus: boolean;
    linkSource: boolean; linked: boolean; pick: 'target' | 'linked' | null;
    panel: 'tag' | 'due' | null; dimmed: boolean; selected: boolean; picking: boolean; picked: boolean;
    tag: TagOption | null; tagOptions: TagOption[]; handlers: Handlers;
}) {
    const field = useRef<HTMLTextAreaElement | null>(null);
    const card = useRef<HTMLDivElement | null>(null);
    const tagPanel = useRef<HTMLDivElement | null>(null);
    const live = useRef(handlers);
    live.current = handlers;

    useEffect(() => {
        const element = card.current;
        if (!element) return;
        const report = () => live.current.onMeasure(note.id, element.offsetHeight);
        report();
        if (typeof ResizeObserver === 'undefined') return;
        const observer = new ResizeObserver(report);
        observer.observe(element);
        return () => observer.disconnect();
    }, [note.id]);

    useEffect(() => {
        if (!autoFocus) return;
        const element = field.current;
        if (!element) return;
        element.focus();
        element.setSelectionRange(element.value.length, element.value.length);
    }, [autoFocus]);

    useEffect(() => {
        const element = field.current;
        if (!element) return;
        element.style.height = 'auto';
        element.style.height = `${Math.max(element.scrollHeight, 64)}px`;
    }, [note.text, width]);

    const keys: Record<string, [number, number]> = {
        ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
    };

    useEffect(() => {
        if (panel !== 'tag') return;
        const box = tagPanel.current;
        if (!box) return;
        const current = box.querySelector<HTMLElement>('.note-tagopt[data-on="true"]');
        if (!current) return;
        const top = current.offsetTop - (box.clientHeight - current.offsetHeight) / 2;
        box.scrollTop = Math.max(0, Math.min(top, box.scrollHeight - box.clientHeight));
    }, [panel, note.tag]);

    return <div
        ref={card}
        className="note-card"
        data-id={note.id}
        data-color={note.color}
        data-selected={selected ? 'true' : undefined}
        data-picked={picked ? 'true' : undefined}
        data-picking={picking ? 'true' : undefined}
        data-link-source={linkSource ? 'true' : undefined}
        data-dim={dimmed ? 'true' : undefined}
        data-dragging={dragging}
        data-urgent={!!note.urgent}
        data-done={!!note.done}
        data-leaving={leaving ? leaving.kind : undefined}
        onPointerEnter={() => handlers.onHover(note.id)}
        onPointerLeave={() => handlers.onHover(null)}
        onPointerDown={event => handlers.onStartDrag(event, note)}
        onPointerMove={handlers.onMoveDrag}
        onPointerUp={handlers.onEndDrag}
        onPointerCancel={handlers.onEndDrag}
        style={{
            width, left, top, zIndex: 10 + layer + (note.urgent ? 200 : 0) + (dragging ? 500 : 0) + (panel ? 600 : 0),
            '--tilt': `${tilt(note.id)}deg`,
            '--delay': `${leaving ? leaving.delay : 0}ms`,
        } as React.CSSProperties}
    >
        {picking
            ? <span className="note-select-dot" aria-hidden="true">{picked ? '\u2713' : ''}</span>
            : null}
        <div
            className="note-handle"
            role="group"
            aria-label={tr('تحريك النوتة بالأسهم')}
            tabIndex={0}
            onFocus={() => handlers.onSelect(note.id)}
            onKeyDown={event => {
                const step = keys[event.key];
                if (!step) return;
                event.preventDefault();
                event.stopPropagation();
                const size = event.shiftKey ? 24 : 8;
                handlers.onNudge(note.id, step[0] * size, step[1] * size);
            }}
        >
            <span className="note-grip" aria-hidden="true">
                <i /><i /><i /><i /><i /><i />
            </span>
            <button type="button" className="note-btn note-del" aria-label={tr('حذف النوتة')} title={tr('حذف')}
                onPointerDown={stop} onClick={() => handlers.onDelete(note.id)}>×</button>
            <button type="button" className="note-btn note-check" aria-label={tr('منتهية')} aria-pressed={!!note.done} title={tr('منتهية')}
                onPointerDown={stop} onClick={() => handlers.onDone(note.id)}>✓</button>
            <button type="button" className="note-btn note-flag" aria-label={tr('عاجلة')} aria-pressed={!!note.urgent} title={tr('عاجلة')}
                onPointerDown={stop} onClick={() => handlers.onUrgent(note.id)}>!</button>
            <button type="button" className="note-btn note-link" aria-label={tr('ربط بنوتة أخرى')} aria-pressed={linked}
                title={linked ? 'مرتبطة بنوتة أخرى' : 'ربط بنوتة أخرى'}
                onPointerDown={stop} onClick={() => handlers.onLink(note.id)}>
                <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                    <circle cx="6.5" cy="17.5" r="2.3" /><circle cx="17.5" cy="6.5" r="2.3" /><path d="M8.3 15.7 15.7 8.3" />
                </svg>
            </button>
        </div>
        <textarea
            ref={field}
            className="note-text"
            dir="auto"
            rows={3}
            value={note.text}
            maxLength={MAX_TEXT}
            readOnly={!editable}
            placeholder="اكتب ملاحظتك…"
            aria-label={tr('نص النوتة')}
            onChange={event => handlers.onText(note.id, event.target.value)}
            onBlur={() => { if (!note.text.trim()) handlers.onDropEmpty(note.id); }}
            onKeyDown={event => { if (event.key === 'Escape') event.currentTarget.blur(); }}
        />
        <div className="note-meta">
            {tag
                ? <button type="button" className="note-chip note-chip-tag" data-tag={tag.id}
                    onPointerDown={stop} onClick={() => handlers.onPanel(note.id, 'tag')} title={tr('تغيير الفلتر')}>
                    <i aria-hidden="true" style={tag.custom ? { background: tag.dot } : undefined} />
                    <span className="note-chip-name">{tag.name}</span>
                </button>
                : <button type="button" className="note-chip note-chip-add"
                    onPointerDown={stop} onClick={() => handlers.onPanel(note.id, 'tag')}>{tr('+ فلتر')}</button>}
            {note.due
                ? <button type="button" className="note-chip note-chip-due" data-state={dueState(note.due)}
                    onPointerDown={stop} onClick={() => handlers.onPanel(note.id, 'due')} title={tr('تعديل تاريخ الاستحقاق')}>
                    <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                        <rect x="3.5" y="5" width="17" height="15" rx="2.5" /><path d="M8 3v4M16 3v4M3.5 10h17" />
                    </svg>
                    {dueLabel(note.due)}
                </button>
                : <button type="button" className="note-chip note-chip-add"
                    onPointerDown={stop} onClick={() => handlers.onPanel(note.id, 'due')}>{tr('+ تاريخ')}</button>}
            {note.repeat
                ? <span className="note-chip note-chip-repeat" title={tr(note.repeat === 'weekly' ? 'كل أسبوع' : 'كل شهر')}>↻</span>
                : null}
            <div className="note-swatches" role="group" aria-label={tr('لون النوتة')} onPointerDown={stop}>
                {Array.from({ length: COLORS }, (_, index) => <button
                    key={index}
                    type="button"
                    className="note-swatch"
                    data-color={index}
                    data-on={note.color === index}
                    aria-label={tr(COLOR_NAMES[index])}
                    onMouseDown={event => event.preventDefault()}
                    onClick={() => handlers.onColor(note.id, index)}
                />)}
            </div>
        </div>
        {panel === 'tag'
            ? <div className="note-panel note-panel-tag" role="group" aria-label={tr('فلتر النوتة')} onPointerDown={stop} ref={tagPanel}>
                {tagOptions.map(item => <button key={item.id} type="button" className="note-tagopt" data-tag={item.id}
                    data-on={note.tag === item.id}
                    onClick={() => handlers.onTag(note.id, note.tag === item.id ? null : item.id)}>
                    <i aria-hidden="true" style={item.custom ? { background: item.dot } : undefined} />{item.name}
                </button>)}
                <button type="button" className="note-tagopt note-tagopt-clear" onClick={() => handlers.onTag(note.id, null)}>بدون فلتر</button>
            </div>
            : null}
        {panel === 'due'
            ? <div className="note-panel note-panel-due" onPointerDown={stop}>
                <input type="date" className="note-date" value={note.due ?? ''} aria-label={tr('تاريخ الاستحقاق')}
                    onChange={event => handlers.onDue(note.id, event.target.value || null)} />
                <button type="button" className="note-panel-clear" onClick={() => handlers.onDue(note.id, null)}>مسح</button>
                <div className="note-repeat-opts" role="group" aria-label={tr('التكرار')}>
                    {([[null, 'بدون تكرار'], ['weekly', 'كل أسبوع'], ['monthly', 'كل شهر']] as [('weekly' | 'monthly' | null), string][]).map(([value, label]) =>
                        <button key={label} type="button" className="note-repeat-opt" data-on={(note.repeat ?? null) === value}
                            onClick={() => handlers.onRepeat(note.id, value)}>{tr(label)}</button>)}
                </div>
            </div>
            : null}
        {pick
            ? <button type="button" className="note-pick" data-state={pick} onClick={() => handlers.onPick(note.id)}>
                <span>{pick === 'linked' ? 'إزالة الربط' : 'اربط هنا'}</span>
            </button>
            : null}
    </div>;
}

function SurfaceIcon() {
    return <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="3.4" y="4.4" width="17.2" height="15.2" rx="2.6" />
        <circle cx="8.6" cy="9.6" r="1.6" />
        <path d="M4.2 16.6l4.4-4.1 3.5 3.2 3-2.5 4.7 4.4" />
    </svg>;
}

export function App() {
    const [stored, setStored, saved] = useLocalState(KEY, { notes: [] } as Board);
    const [prefsStored, setPrefsStored, prefsSaved] = useLocalState(PREFS_KEY, { mode: 'day', surface: 'chart' } as Prefs);
    const [mode, setMode] = useState<'day' | 'night'>('day');
    const [surface, setSurface] = useState<Surface>('calculator');
    const [customPhoto, setCustomPhoto] = useState<string | null>(null);
    const [title, setTitle] = useState(DEFAULT_TITLE);
    const [prefsReady, setPrefsReady] = useState(false);
    const [notes, setNotes] = useState<Note[]>([]);
    const [links, setLinks] = useState<Link[]>([]);
    const [linkingFrom, setLinkingFrom] = useState<string | null>(null);
    const [hotId, setHotId] = useState<string | null>(null);
    const [heights, setHeights] = useState<Record<string, number>>({});
    const [filterTags, setFilterTags] = useState<string[]>([]);
    const [customTags, setCustomTags] = useState<CustomTag[]>([]);
    const [tagDraft, setTagDraft] = useState('');
    const [tagEdit, setTagEdit] = useState<{ id: string; name: string } | null>(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [searchOpen, setSearchOpen] = useState(false);
    const searchInput = useRef<HTMLInputElement | null>(null);
    const [lang, setLang] = useState<'ar' | 'en'>('ar');
    const [focusMode, setFocusMode] = useState(false);
    const [filterOpen, setFilterOpen] = useState(false);
    const [surfaceOpen, setSurfaceOpen] = useState(false);
    const [panel, setPanel] = useState<{ id: string; kind: 'tag' | 'due' } | null>(null);
    const [hydrated, setHydrated] = useState(false);
    const [notice, setNotice] = useState('');
    const [undo, setUndo] = useState<UndoState | null>(null);
    const [draggingId, setDraggingId] = useState<string | null>(null);
    const [overTrash, setOverTrash] = useState(false);
    const [leaving, setLeaving] = useState<Record<string, Leaving>>({});
    const [focusId, setFocusId] = useState<string | null>(null);
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [picking, setPicking] = useState(false);
    const [picked, setPicked] = useState<string[]>([]);
    const [helpOpen, setHelpOpen] = useState(false);
    const [storageOk, setStorageOk] = useState<boolean | null>(null);
    const boardInput = useRef<HTMLInputElement | null>(null);
    const [notifyPerm, setNotifyPerm] = useState<'unsupported' | 'default' | 'granted' | 'denied'>('default');
    const [exporting, setExporting] = useState(false);
    const [size, setSize] = useState({ w: 0, h: 0 });
    const [needed, setNeeded] = useState(0);
    const [headFloor, setHeadFloor] = useState(0);
    const canvas = useRef<HTMLDivElement | null>(null);
    const notesRef = useRef<Note[]>([]);
    const linksRef = useRef<Link[]>([]);
    const drag = useRef<{ id: string; px: number; py: number; ox: number; oy: number; moved: boolean; fromText: boolean; group: { id: string; ox: number; oy: number }[] | null } | null>(null);
    notesRef.current = notes;
    linksRef.current = links;
    const selectedRef = useRef<string | null>(null);
    selectedRef.current = selectedId;
    const pickedRef = useRef<string[]>([]);
    pickedRef.current = picked;
    const pickingRef = useRef(false);
    pickingRef.current = picking;

    useEffect(() => {
        const element = canvas.current;
        if (!element || typeof ResizeObserver === 'undefined') return;
        const observer = new ResizeObserver(entries => {
            const box = entries[0].contentRect;
            setSize({ w: box.width, h: box.height });
        });
        observer.observe(element);
        return () => observer.disconnect();
    }, []);

    useEffect(() => {
        if (!prefsSaved.ready || prefsReady) return;
        const loadedMode = prefsStored?.mode === 'night' ? 'night' : 'day';
        const storedSurface = prefsStored?.surface === 'plain' ? 'white' : prefsStored?.surface;
        const loadedSurface = SURFACES.includes(storedSurface as Surface) ? (storedSurface as Surface) : 'calculator';
        const loadedCustom = typeof prefsStored?.custom === 'string' && prefsStored.custom.startsWith('data:image') ? prefsStored.custom : null;
        prefsRef.current = { mode: loadedMode, surface: loadedSurface, custom: loadedCustom, lang: prefsStored?.lang === 'en' ? 'en' : 'ar' };
        setLang(prefsStored?.lang === 'en' ? 'en' : 'ar');
        setMode(loadedMode);
        setSurface(loadedSurface);
        setCustomPhoto(loadedCustom);
        setPrefsReady(true);
    }, [prefsSaved.ready, prefsReady, prefsStored]);

    useEffect(() => {
        const color = mode === 'night' ? '#0f1218' : '#f4f5f7';
        document.body.style.background = color;
        document.documentElement.style.colorScheme = mode === 'night' ? 'dark' : 'light';
    }, [mode]);

    const prefsRef = useRef<{ mode: 'day' | 'night'; surface: Surface; custom: string | null; lang: 'ar' | 'en' }>({ mode: 'day', surface: 'calculator', custom: null, lang: 'ar' });
    const changePrefs = (patch: Partial<{ mode: 'day' | 'night'; surface: Surface; custom: string | null; lang: 'ar' | 'en' }>) => {
        const next = { ...prefsRef.current, ...patch };
        prefsRef.current = next;
        setMode(next.mode);
        setSurface(next.surface);
        if (next.lang) { setLang(next.lang); LANG = next.lang; }
        setCustomPhoto(next.custom);
        setPrefsStored({ mode: next.mode, surface: next.surface, custom: next.custom ?? undefined });
    };
    const toggleMode = () => changePrefs({ mode: prefsRef.current.mode === 'night' ? 'day' : 'night' });
    const fileInput = useRef<HTMLInputElement | null>(null);
    const pickPhoto = (file: File | null) => {
        if (!file) return;
        if (!file.type.startsWith('image/')) {
            setNotice('اختار صورة JPG أو PNG.');
            return;
        }
        const reader = new FileReader();
        reader.onload = () => {
            const image = new Image();
            image.onload = () => {
                const max = 1600;
                const factor = Math.min(1, max / Math.max(image.width, image.height));
                const board = document.createElement('canvas');
                board.width = Math.max(1, Math.round(image.width * factor));
                board.height = Math.max(1, Math.round(image.height * factor));
                const brush = board.getContext('2d');
                if (!brush) return;
                brush.drawImage(image, 0, 0, board.width, board.height);
                changePrefs({ surface: 'custom', custom: board.toDataURL('image/jpeg', 0.82) });
                setSurfaceOpen(false);
                setNotice(tr('✓ صورتك بقت خلفية اللوحة'));
            };
            image.onerror = () => setNotice('تعذر قراءة الصورة. جرب صورة تانية.');
            image.src = String(reader.result);
        };
        reader.onerror = () => setNotice('تعذر قراءة الملف.');
        reader.readAsDataURL(file);
    };

    const customTagList: TagOption[] = customTags.map(item => ({ id: item.id, name: item.name, dot: CUSTOM_DOT, custom: true }));
    const allTags: TagOption[] = [...TAGS.map(item => ({ id: item.id, name: item.name, dot: item.dot, custom: false })), ...customTagList];
    const tagById = (id?: string) => allTags.find(item => item.id === id) ?? tagOf(id);

    useEffect(() => {
        if (!saved.ready || hydrated) return;
        const loaded = Array.isArray(stored?.notes) ? stored.notes.filter(isNote) : [];
        setNotes(loaded.map(note => ({ ...note, color: note.color % COLORS })));
        if (typeof stored?.title === 'string' && stored.title.trim()) setTitle(stored.title.slice(0, 40));
        const ids = new Set(loaded.map(note => note.id));
        const loadedLinks = Array.isArray(stored?.links) ? stored.links : [];
        const clean: Link[] = [];
        loadedLinks.forEach(link => {
            if (!link || typeof link.a !== 'string' || typeof link.b !== 'string') return;
            if (link.a === link.b || !ids.has(link.a) || !ids.has(link.b)) return;
            if (clean.some(item => samePair(item, link))) return;
            clean.push({ a: link.a, b: link.b });
        });
        setLinks(clean);
        const loadedTags = Array.isArray(stored?.tags)
            ? stored.tags.filter(item => !!item && typeof item.id === 'string' && typeof item.name === 'string').slice(0, MAX_CUSTOM_TAGS)
            : [];
        setCustomTags(loadedTags.map(item => ({ id: item.id, name: item.name.slice(0, MAX_TAG_NAME) })));
        setHydrated(true);
    }, [saved.ready, hydrated, stored]);

    useEffect(() => {
        if (!hydrated) return;
        const timer = setTimeout(() => {
            const payload = JSON.stringify({ notes, title, links, tags: customTags });
            const bytes = typeof TextEncoder === 'undefined' ? payload.length : new TextEncoder().encode(payload).length;
            if (bytes > MAX_BYTES) {
                setNotice(tr('حجم النوتات أكبر من المسموح للحفظ. احذف نوتة أو اختصر النص.'));
                return;
            }
            setNotice('');
            setStored({ notes, title, links, tags: customTags });
        }, 500);
        return () => clearTimeout(timer);
    }, [notes, title, links, customTags, hydrated, setStored]);

    useEffect(() => {
        if (!undo) return;
        const timer = setTimeout(() => setUndo(null), 10000);
        return () => clearTimeout(timer);
    }, [undo]);

    useEffect(() => {
        if (!notice.startsWith('✓')) return;
        const timer = setTimeout(() => setNotice(''), 3500);
        return () => clearTimeout(timer);
    }, [notice]);

    useEffect(() => {
        if (!linkingFrom && !panel && !filterOpen && !surfaceOpen) return;
        const onKey = (event: KeyboardEvent) => {
            if (event.key !== 'Escape') return;
            setLinkingFrom(null);
            setPanel(null);
            setFilterOpen(false);
            setSurfaceOpen(false);
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [linkingFrom, panel, filterOpen, surfaceOpen]);

    const width = size.w || 320;
    const columnWidth = noteWidth(width);
    const height = Math.max(BASE_HEIGHT(width), needed);
    const maxX = (width - columnWidth - edgeGap(width)) / width;

    const noteBoxes = (list: Note[], boardWidth: number, columns: number, sizes: Record<string, number>, floor: number, skipId?: string | null) => {
        const edge = edgeGap(boardWidth);
        const limit = (boardWidth - columns - edge) / boardWidth;
        const narrow = boardWidth < 600;
        const minY = Math.max(8, floor);
        const items = list.map(note => ({
            id: note.id,
            x: clamp(note.x, edge / boardWidth, limit) * boardWidth,
            y: Math.max(minY, note.y),
            h: sizes[note.id] ?? 132,
            lifted: note.y < minY,
        }));
        // Two notes must never sit on top of each other: a note that would cover another is moved below it.
        const shares = (one: { x: number }, other: { x: number }) => one.x < other.x + columns - 6 && one.x + columns > other.x + 6;
        const hits = (one: { h: number }, y: number, other: { y: number; h: number }) => y + one.h > other.y + 6 && y < other.y + other.h - 6;
        if (narrow) {
            const placed: typeof items = [];
            items.forEach(item => {
                for (let guard = 0; guard <= placed.length; guard += 1) {
                    let moved = false;
                    placed.forEach(box => {
                        if (!shares(item, box) || !hits(item, item.y, box)) return;
                        item.y = box.y + box.h + 14;
                        moved = true;
                    });
                    if (!moved) break;
                }
                placed.push(item);
            });
        } else {
            items.forEach(item => {
                if (item.id === skipId) return;
                for (let guard = 0; guard <= items.length + 1; guard += 1) {
                    let moved = false;
                    items.forEach(other => {
                        if (other === item || other.id === skipId) return;
                        if (!shares(item, other) || !hits(item, item.y, other)) return;
                        item.y = other.y + other.h + 14;
                        moved = true;
                    });
                    if (!moved) break;
                }
            });
        }
        const map: Record<string, Box> = {};
        items.forEach(item => { map[item.id] = { x: item.x, y: item.y, w: columns, h: item.h }; });
        return map;
    };

    useEffect(() => {
        const head = canvas.current?.querySelector<HTMLElement>('.wall-head');
        if (!head || typeof ResizeObserver === 'undefined') return;
        const report = () => setHeadFloor(head.offsetTop + head.offsetHeight + 12);
        report();
        const observer = new ResizeObserver(report);
        observer.observe(head);
        return () => observer.disconnect();
    }, []);

    useEffect(() => {
        const element = canvas.current;
        if (!element) return;
        let bottom = 0;
        element.querySelectorAll<HTMLElement>('.note-card').forEach(card => {
            bottom = Math.max(bottom, card.offsetTop + card.offsetHeight);
        });
        const next = bottom > 0 ? bottom + 24 : 0;
        setNeeded(current => (current === next ? current : next));
    }, [notes, width, heights, headFloor]);

    const placeNote = () => {
        const gap = 8;
        const columns = Math.max(1, Math.floor((width - gap) / (columnWidth + gap)));
        const boxes = Array.from(canvas.current?.querySelectorAll<HTMLElement>('.note-card') ?? []).map(card => ({
            left: card.offsetLeft, top: card.offsetTop, bottom: card.offsetTop + card.offsetHeight,
        }));
        let best = { x: 0, y: Infinity };
        for (let column = 0; column < columns; column += 1) {
            const left = width - edgeGap(width) - columnWidth - column * (columnWidth + gap);
            const bottom = boxes
                .filter(box => Math.abs(box.left - left) < columnWidth * 0.9)
                .reduce((max, box) => Math.max(max, box.bottom), 0);
            const y = bottom > 0 ? bottom + 18 : Math.max(minTop() + (boxes.length === 0 && width < 600 ? 26 : 0), width < 600 ? TOP_MOBILE : TOP_DESKTOP);
            if (y < best.y - 0.5) best = { x: left / width, y };
        }
        return best;
    };

    const addNote = () => {
        if (!saved.ready) return;
        if (notes.length >= MAX_NOTES) {
            setNotice(`الحد الأقصى ${ar(MAX_NOTES)} نوتة. احذف نوتة لإضافة أخرى.`);
            return;
        }
        const spot = placeNote();
        const id = `n${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
        const last = notes[notes.length - 1];
        const note: Note = {
            id,
            created: todayKey(),
            text: '',
            x: clamp(spot.x, 4 / width, maxX),
            y: Math.max(14, spot.y),
            color: last ? (last.color + 1) % COLORS : 0,
        };
        setNotice('');
        setNotes([...notes, note]);
        setFocusId(id);
        setSelectedId(id);
        const settle = (tries: number) => {
            window.requestAnimationFrame(() => {
                const head = canvas.current?.querySelector<HTMLElement>('.wall-head');
                if (!head) return;
                const floor = head.offsetTop + head.offsetHeight + 10;
                const target = notesRef.current.find(item => item.id === id);
                if (!target) return;
                if (target.y < floor - 1) {
                    setNotes(list => list.map(item => (item.id === id ? { ...item, y: floor } : item)));
                } else if (tries > 0) {
                    settle(tries - 1);
                }
            });
        };
        settle(2);
    };

    const setNoteText = (id: string, text: string) => {
        setNotes(current => current.map(note => (note.id === id ? { ...note, text: text.slice(0, MAX_TEXT) } : note)));
    };

    const patchNote = (id: string, patch: Partial<Note>) => {
        setNotes(current => current.map(note => {
            if (note.id !== id) return note;
            const next = { ...note, ...patch };
            if (!next.urgent) delete next.urgent;
            if (!next.done) delete next.done;
            return next;
        }));
    };

    const removeNotes = (ids: string[], originals?: Record<string, Note>) => {
        const current = notesRef.current;
        const items = ids
            .map(id => ({ id, index: current.findIndex(note => note.id === id) }))
            .filter(item => item.index >= 0)
            .map(item => ({ note: originals?.[item.id] ?? current[item.index], index: item.index }));
        if (!items.length) return;
        const gone = new Set(items.map(item => item.note.id));
        const cut = linksRef.current.filter(link => gone.has(link.a) || gone.has(link.b));
        setUndo({ items, links: cut });
        setLinks(current => current.filter(link => !gone.has(link.a) && !gone.has(link.b)));
        if (linkingFrom && gone.has(linkingFrom)) setLinkingFrom(null);
        setNotes(list => list.filter(note => !gone.has(note.id)));
        setLeaving(map => {
            const next = { ...map };
            gone.forEach(id => { delete next[id]; });
            return next;
        });
    };

    const togglePick = (id: string) => {
        setPicked(current => (current.includes(id) ? current.filter(item => item !== id) : [...current, id]));
    };

    const pickAll = () => {
        setPicked(notesRef.current.filter(matches).filter(note => noteMatchesWords(note.text, searchWords)).map(note => note.id));
    };

    const pickNone = () => setPicked([]);

    const leavePicking = () => {
        setPicking(false);
        setPicked([]);
    };

    const recolorPicked = (color: number) => {
        const ids = pickedRef.current;
        if (!ids.length) return;
        const set = new Set(ids);
        setNotes(list => list.map(note => (set.has(note.id) ? { ...note, color } : note)));
        setNotice(`\u2713 ${countText(ids.length)} \u0627\u062a\u063a\u064a\u0651\u0631 \u0644\u0648\u0646\u0647\u0645`);
    };

    const deletePicked = () => {
        const ids = [...pickedRef.current];
        if (!ids.length) return;
        const delays: Record<string, Leaving> = {};
        ids.forEach((id, index) => { delays[id] = { kind: 'sweep', delay: index * 55 }; });
        setLeaving(map => ({ ...map, ...delays }));
        setTimeout(() => {
            removeNotes(ids);
            setNotice(`\u2713 ${countText(ids.length)} \u0627\u062a\u0645\u0633\u062d\u0648\u0627`);
        }, 420 + ids.length * 55);
        leavePicking();
    };

    const tossNote = (id: string, originals?: Record<string, Note>) => {
        setLeaving(map => ({ ...map, [id]: { kind: 'toss', delay: 0 } }));
        setTimeout(() => removeNotes([id], originals), 320);
    };

    const dropEmpty = (id: string) => {
        const note = notesRef.current.find(item => item.id === id);
        if (drag.current && drag.current.id === id) return;
        if (note && !note.text.trim()) {
            setNotes(list => list.filter(item => item.id !== id));
            setLinks(current => current.filter(link => link.a !== id && link.b !== id));
        }
    };

    const clearDone = () => {
        const ids = notes.filter(note => note.done).map(note => note.id);
        if (!ids.length) return;
        const delays: Record<string, Leaving> = {};
        ids.forEach((id, index) => { delays[id] = { kind: 'sweep', delay: index * 70 }; });
        setLeaving(map => ({ ...map, ...delays }));
        setTimeout(() => {
            removeNotes(ids);
            setNotice('✓ تمت إزالة النوتات المنتهية');
        }, 520 + ids.length * 70);
    };

    const restore = () => {
        if (!undo) return;
        setNotes(current => {
            const restored = [...current];
            [...undo.items].sort((a, b) => a.index - b.index).forEach(item => {
                restored.splice(Math.min(item.index, restored.length), 0, item.note);
            });
            return restored;
        });
        setLinks(current => {
            const seen = new Set(current.map(pairKey));
            const next = current.slice();
            undo.links.forEach(link => {
                if (seen.has(pairKey(link))) return;
                seen.add(pairKey(link));
                next.push(link);
            });
            return next;
        });
        setUndo(null);
    };

    const bringToFront = (id: string) => {
        setNotes(current => {
            const index = current.findIndex(note => note.id === id);
            if (index < 0 || index === current.length - 1) return current;
            const next = current.slice();
            const [moved] = next.splice(index, 1);
            next.push(moved);
            return next;
        });
    };

    const startDrag = (event: React.PointerEvent<HTMLElement>, note: Note) => {
        if (!saved.ready) return;
        if (event.pointerType === 'mouse' && event.button !== 0) return;
        setSelectedId(note.id);
        const target = event.target as HTMLElement;
        if (target.closest('button, input, .note-panel, .note-swatch, .note-pick')) return;
        const fromText = !!target.closest('textarea');
        const group = pickedRef.current.length > 1 && pickedRef.current.includes(note.id)
            ? pickedRef.current
                .map(id => { const item = notesRef.current.find(entry => entry.id === id); return item ? { id, ox: item.x, oy: item.y } : null; })
                .filter((item): item is { id: string; ox: number; oy: number } => !!item)
            : null;
        drag.current = { id: note.id, px: event.clientX, py: event.clientY, ox: note.x, oy: note.y, moved: false, fromText, group };
        if (!fromText) {
            try { event.currentTarget.setPointerCapture(event.pointerId); } catch { /* capture is optional */ }
        }
    };

    const minTop = () => Math.max(8, headFloor);

    const inTrash = (event: React.PointerEvent<HTMLElement>) => {
        const box = canvas.current?.getBoundingClientRect();
        if (!box) return false;
        const px = event.clientX - box.left;
        const py = event.clientY - box.top;
        return py < 74 && Math.abs(px - box.width / 2) < 110;
    };

    const moveDrag = (event: React.PointerEvent<HTMLElement>) => {
        const state = drag.current;
        if (!state) return;
        const dx = event.clientX - state.px;
        const dy = event.clientY - state.py;
        if (!state.moved) {
            const limit = state.fromText ? 9 : 5;
            if (Math.abs(dx) < limit && Math.abs(dy) < limit) return;
            if (state.fromText) {
                const field = (event.target as HTMLElement).closest('textarea');
                if (field) field.blur();
                try { event.currentTarget.setPointerCapture(event.pointerId); } catch { /* capture is optional */ }
            }
            state.moved = true;
            setDraggingId(state.id);
        }
        if (event.cancelable) event.preventDefault();
        setOverTrash(inTrash(event));
        const floor = minTop();
        const group = state.group;
        setNotes(current => current.map(note => {
            if (group && group.length > 1) {
                const item = group.find(entry => entry.id === note.id);
                if (!item) return note;
                return { ...note, x: clamp(item.ox + dx / width, 4 / width, maxX), y: Math.max(floor, item.oy + dy) };
            }
            if (note.id !== state.id) return note;
            return { ...note, x: clamp(state.ox + dx / width, 4 / width, maxX), y: Math.max(floor, state.oy + dy) };
        }));
    };

    const endDrag = (event: React.PointerEvent<HTMLElement>) => {
        const state = drag.current;
        if (!state) return;
        try { event.currentTarget.releasePointerCapture(event.pointerId); } catch { /* already released */ }
        const dropped = !pickingRef.current && state.moved && inTrash(event);
        drag.current = null;
        setDraggingId(null);
        setOverTrash(false);
        if (pickingRef.current && !state.moved) {
            togglePick(state.id);
            return;
        }
        if (state.moved) bringToFront(state.id);
        if (dropped) {
            const original = notesRef.current.find(note => note.id === state.id);
            if (original) tossNote(state.id, { [state.id]: { ...original, x: state.ox, y: state.oy } });
        }
    };

    const nudge = (id: string, dx: number, dy: number) => {
        const floor = minTop();
        setNotes(current => current.map(note => (note.id === id
            ? {
                ...note,
                x: clamp(note.x + dx / width, 4 / width, maxX),
                y: Math.max(floor, note.y + dy),
            }
            : note)));
    };

    const toggleLink = (one: string, other: string) => {
        if (one === other) return;
        const candidate: Link = { a: one, b: other };
        setLinks(current => (current.some(link => samePair(link, candidate))
            ? current.filter(link => !samePair(link, candidate))
            : [...current, candidate]));
        setLinkingFrom(null);
    };

    const startLink = (id: string) => {
        if (!saved.ready) return;
        setNotice('');
        setLinkingFrom(current => (current === id ? null : id));
    };

    const pickLink = (id: string) => {
        if (!linkingFrom) return;
        toggleLink(linkingFrom, id);
    };

    const setTag = (id: string, tag: string | null) => {
        setNotes(current => current.map(note => {
            if (note.id !== id) return note;
            const next = { ...note };
            if (tag) next.tag = tag; else delete next.tag;
            return next;
        }));
        setPanel(null);
    };

    const addCustomTag = () => {
        const name = tagDraft.replace(/\s+/g, ' ').trim().slice(0, MAX_TAG_NAME);
        setTagDraft('');
        if (!name) return;
        if (allTags.some(item => item.name.trim() === name)) {
            setNotice(tr('الفلتر ده موجود بالفعل.'));
            return;
        }
        if (customTags.length >= MAX_CUSTOM_TAGS) {
            setNotice(tr('وصلت للحد الأقصى من الفلاتر.'));
            return;
        }
        setCustomTags(list => [...list, { id: freshTagId(), name }]);
    };

    const renameCustomTag = (id: string, raw: string) => {
        const name = raw.replace(/\s+/g, ' ').trim().slice(0, MAX_TAG_NAME);
        setTagEdit(null);
        if (!name) return;
        setCustomTags(list => list.map(item => (item.id === id ? { ...item, name } : item)));
    };

    const removeCustomTag = (id: string) => {
        setCustomTags(list => list.filter(item => item.id !== id));
        setFilterTags(current => current.filter(item => item !== id));
        setTagEdit(current => (current && current.id === id ? null : current));
        setNotice(tr('✓ اتحذف الفلتر، والنوتات زي ما هي'));
    };

    const setDue = (id: string, due: string | null) => {
        setNotes(current => current.map(note => {
            if (note.id !== id) return note;
            const next = { ...note };
            if (due) next.due = due; else delete next.due;
            return next;
        }));
    };

    const setRepeat = (id: string, repeat: 'weekly' | 'monthly' | null) => {
        setNotes(current => current.map(note => {
            if (note.id !== id) return note;
            const next = { ...note };
            if (!repeat) { delete next.repeat; return next; }
            next.repeat = repeat;
            const anchor = next.due ?? next.created ?? todayKey();
            next.due = nextOccurrence(anchor, repeat, todayKey());
            return next;
        }));
    };

    const togglePanel = (id: string, kind: 'tag' | 'due' | null) => {
        if (!saved.ready || !kind) { setPanel(null); return; }
        setPanel(current => (current && current.id === id && current.kind === kind ? null : { id, kind }));
    };

    const focusNote = (id: string) => {
        const card = canvas.current?.querySelector<HTMLElement>(`.note-card[data-id="${id}"]`);
        const field = card?.querySelector('textarea');
        setSelectedId(id);
        if (!card || !field) return;
        card.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        field.focus();
        field.setSelectionRange(field.value.length, field.value.length);
    };

    const selectNote = (id: string) => {
        setSelectedId(id);
        const card = canvas.current?.querySelector<HTMLElement>(`.note-card[data-id="${id}"]`);
        if (card) card.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    };

    const moveSelection = (dx: number, dy: number) => {
        const list = notesRef.current;
        if (!list.length) return;
        const map = noteBoxes(list, width, columnWidth, heights, headFloor);
        const current = selectedId && map[selectedId] ? selectedId : null;
        if (!current) { selectNote(list[0].id); return; }
        const from = map[current];
        const fx = from.x + from.w / 2;
        const fy = from.y + from.h / 2;
        let best: { id: string; score: number } | null = null;
        list.forEach(note => {
            if (note.id === current) return;
            const box = map[note.id];
            const cx = box.x + box.w / 2;
            const cy = box.y + box.h / 2;
            const along = (cx - fx) * dx + (cy - fy) * dy;
            if (along <= 8) return;
            const across = Math.abs((cx - fx) * dy - (cy - fy) * dx);
            const score = along + across * 1.6;
            if (!best || score < best.score) best = { id: note.id, score };
        });
        if (best) selectNote(best.id);
    };

    const runExport = () => {
        const list = notesRef.current;
        if (!list.length) { setNotice('أضف نوتة واحدة على الأقل قبل التصدير.'); return; }
        const boardWidth = size.w || 320;
        const columns = noteWidth(boardWidth);
        const map = noteBoxes(list, boardWidth, columns, heights, headFloor);
        const head = canvas.current?.querySelector<HTMLElement>('.wall-head');
        const headBottom = head ? head.offsetTop + head.offsetHeight + 20 : 160;
        const lowest = list.reduce((max, note) => Math.max(max, (map[note.id]?.y ?? 0) + (map[note.id]?.h ?? 0)), 0);
        const items: ExportNote[] = list.map(note => {
            const tag = tagById(note.tag);
            return {
                id: note.id,
                text: note.text,
                color: note.color,
                urgent: !!note.urgent,
                done: !!note.done,
                tagName: tag?.name,
                tagDot: tag ? tag.dot : undefined,
                dueText: note.due ? `${note.repeat ? '↻ ' : ''}${dueLabel(note.due)}` : undefined,
                dueTone: note.due ? (dueState(note.due) as 'late' | 'soon' | 'calm') : undefined,
            };
        });
        const doneTotal = list.filter(note => note.done).length;
        const lateTotal = list.filter(note => note.due && dueState(note.due) === 'late' && !note.done).length;
        const parts = [today, countText(list.length)];
        parts.push(isEN() ? `${doneTotal}/${list.length} done` : `${ar(doneTotal)} من ${ar(list.length)} منتهية`);
        if (lateTotal) parts.push(isEN() ? `${lateTotal} overdue` : `${ar(lateTotal)} متأخرة`);
        const photoEl = canvas.current?.querySelector<HTMLElement>('.wall-photo');
        const background = photoEl ? getComputedStyle(photoEl).backgroundImage : 'none';
        const found = /url\("?([^")]+)"?\)/.exec(background);
        const photo = found && found[1] && found[1] !== 'none' ? found[1] : null;
        const solid = surface === 'white' ? '#f7f8fa' : surface === 'black' ? '#0b0d11' : null;
        const veilEl = canvas.current?.querySelector<HTMLElement>('.wall-veil');
        const veilRaw = veilEl ? parseFloat(getComputedStyle(veilEl).getPropertyValue('--veil')) : 0.42;
        const veil = Number.isFinite(veilRaw) ? veilRaw : 0.42;
        setExporting(true);
        exportBoardPng({
            width: boardWidth,
            headBottom,
            bottom: Math.max(headBottom + 100, lowest + 28),
            title,
            sub: parts.join('   ·   '),
            photo,
            solid,
            veil,
            mode,
            notes: items,
            links: linksRef.current,
            boxes: map,
            fileName: `sticky-board-${todayKey()}.png`,
        }).then(() => setNotice(tr('✓ تم تصدير اللوحة كصورة'))).catch(() => setNotice(tr('تعذر تصدير الصورة. جرب مرة أخرى.'))).finally(() => setExporting(false));
    };

    const shortcuts = useRef<{
        add: () => void;
        remove: (id: string) => void;
        edit: (id: string) => void;
        move: (dx: number, dy: number) => void;
        nudge: (id: string, dx: number, dy: number) => void;
        save: () => void;
        selected: () => string | null;
        toggleHelp: () => void;
        closeHelp: () => void;
    } | null>(null);
    shortcuts.current = {
        add: addNote,
        remove: id => { tossNote(id); setSelectedId(null); },
        edit: focusNote,
        move: moveSelection,
        nudge,
        save: runExport,
        selected: () => selectedRef.current,
        toggleHelp: () => setHelpOpen(value => !value),
        closeHelp: () => setHelpOpen(false),
    };

    useEffect(() => {
        const onKey = (event: KeyboardEvent) => {
            const keysNow = shortcuts.current;
            if (!keysNow) return;
            const target = event.target as HTMLElement | null;
            const typing = !!target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
            if ((event.metaKey || event.ctrlKey) && (event.key === 'e' || event.key === 'E')) {
                event.preventDefault();
                keysNow.save();
                return;
            }
            if (typing) return;
            if (event.key === 'Escape') {
                keysNow.closeHelp();
                setSelectedId(null);
                if (pickingRef.current) { setPicking(false); setPicked([]); }
                return;
            }
            if (event.key === '?') {
                event.preventDefault();
                keysNow.toggleHelp();
                return;
            }
            const steps: Record<string, [number, number]> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
            const step = steps[event.key];
            if (step) {
                if (event.shiftKey) {
                    if (target?.closest('.note-handle')) return;
                    const id = keysNow.selected();
                    if (!id) return;
                    event.preventDefault();
                    keysNow.nudge(id, step[0] * 24, step[1] * 24);
                    return;
                }
                event.preventDefault();
                keysNow.move(step[0], step[1]);
                return;
            }
            if (event.key === 'n' || event.key === 'N') {
                event.preventDefault();
                keysNow.add();
                return;
            }
            if (event.key === 'Enter' || event.key === 'e' || event.key === 'E') {
                const id = keysNow.selected();
                if (!id) return;
                event.preventDefault();
                keysNow.edit(id);
                return;
            }
            if (event.key === 'Delete' || event.key === 'Backspace') {
                const id = keysNow.selected();
                if (!id) return;
                event.preventDefault();
                keysNow.remove(id);
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, []);

    const measure = (id: string, value: number) => {
        setHeights(current => (Math.abs((current[id] ?? 0) - value) < 0.5 ? current : { ...current, [id]: value }));
    };

    useEffect(() => {
        try {
            window.localStorage.setItem('sticky-selftest', '1');
            const ok = window.localStorage.getItem('sticky-selftest') === '1';
            window.localStorage.removeItem('sticky-selftest');
            setStorageOk(ok);
        } catch { setStorageOk(false); }
    }, []);

    const rolled = useRef(false);
    useEffect(() => {
        if (typeof window === 'undefined' || !('Notification' in window)) { setNotifyPerm('unsupported'); return; }
        setNotifyPerm(Notification.permission === 'granted' ? 'granted' : Notification.permission === 'denied' ? 'denied' : 'default');
        const timer = window.setInterval(() => {
            if (Notification.permission !== 'granted') return;
            const today = todayKey();
            if (notifiedDay.current === today) return;
            notifiedDay.current = today;
            notes.filter(note => note.due === today && !note.done).forEach(note => {
                try { new Notification(tr('نوتة مستحقة النهاردة'), { body: note.text.replace(/\s+/g, ' ').trim().slice(0, 120) }); } catch { /* ignore */ }
            });
        }, 60000);
        return () => window.clearInterval(timer);
    }, [notes]);

    const askNotify = async () => {
        if (typeof window === 'undefined' || !('Notification' in window)) return;
        try { setNotifyPerm((await Notification.requestPermission()) === 'granted' ? 'granted' : 'denied'); } catch { setNotifyPerm('denied'); }
    };
    const notifiedDay = useRef<string>(todayKey());
    useEffect(() => {
        if (!saved.ready || rolled.current) return;
        rolled.current = true;
        const today = todayKey();
        let changed = false;
        const next = notes.map(note => {
            if (!note.repeat) return note;
            if (!note.due) {
                changed = true;
                return { ...note, due: nextOccurrence(note.created ?? today, note.repeat, today) };
            }
            if (note.due >= today) return note;
            changed = true;
            return { ...note, done: false, due: nextOccurrence(note.due, note.repeat, today) };
        });
        if (changed) setNotes(next);
    }, [saved.ready, notes]);

    const isLate = (note: Note) => !!note.due && dueState(note.due) === 'late' && !note.done;
    const overdue = notes.filter(isLate);
    const matches = (note: Note) => (filterTags.length === 0 || (!!note.tag && filterTags.includes(note.tag)))
        && (!focusMode || isLate(note) || (!!note.urgent && !note.done));
    const searchWords = searchWordsOf(searchQuery);
    const searching = searchWords.length > 0;
    const searchHits = searching ? notes.filter(note => matches(note) && noteMatchesWords(note.text, searchWords)) : [];
    const shownNotes = searching ? searchHits : notes;
    const visibleIds = new Set((searching ? searchHits : notes.filter(matches)).map(note => note.id));
    const hiddenByView = !searching && notes.length > 0 && visibleIds.size === 0;
    const searchEmpty = searching && searchHits.length === 0;
    const searchCount = isEN() ? `${searchHits.length} of ${notes.length}` : `${ar(searchHits.length)} من ${ar(notes.length)}`;
    const clearSearch = () => setSearchQuery('');
    const doneCount = notes.filter(note => note.done).length;
    const allDone = notes.length > 0 && doneCount === notes.length;

    const pickedCount = notes.filter(note => picked.includes(note.id)).length;
    const status = !saved.ready ? tr('جارٍ التحميل…')
        : saved.status === 'saving' ? tr('جارٍ الحفظ…')
            : saved.status === 'saved' ? tr('محفوظة على هذا الجهاز')
                : saved.status === 'memory' ? tr('وضع المعاينة: لا يتم الحفظ')
                    : saved.status === 'invalid' ? 'تعذر الحفظ'
                        : saved.status === 'unsaved' ? 'تغييرات غير محفوظة'
                            : 'الحفظ غير مؤكد';

    const handlers: Handlers = {
        onText: setNoteText,
        onDelete: id => tossNote(id),
        onDropEmpty: dropEmpty,
        onColor: (id, color) => patchNote(id, { color }),
        onUrgent: id => patchNote(id, { urgent: !notesRef.current.find(note => note.id === id)?.urgent }),
        onDone: id => patchNote(id, { done: !notesRef.current.find(note => note.id === id)?.done }),
        onStartDrag: startDrag,
        onMoveDrag: moveDrag,
        onEndDrag: endDrag,
        onNudge: nudge,
        onLink: startLink,
        onPick: pickLink,
        onHover: setHotId,
        onMeasure: measure,
        onTag: setTag,
        onDue: setDue,
        onRepeat: setRepeat,
        onPanel: togglePanel,
        onSelect: setSelectedId,
        onPickToggle: togglePick,
    };

    const modeLabel = mode === 'night' ? tr('الوضع الفاتح') : tr('الوضع الداكن');
    const today = new Date().toLocaleDateString(isEN() ? 'en-GB' : 'ar-EG', { weekday: 'long', day: 'numeric', month: 'long' });
    const progress = notes.length ? Math.round((doneCount / notes.length) * 100) : 0;

    const boxes = noteBoxes(notes, width, columnWidth, heights, headFloor, draggingId);
    const linkedIds = new Set<string>();
    links.forEach(link => { linkedIds.add(link.a); linkedIds.add(link.b); });
    const linkedPair = (id: string) => !!linkingFrom && links.some(link => samePair(link, { a: linkingFrom, b: id }));

    const saveBoardFile = () => {
        const payload = { app: 'jimmy-board', v: 1, board: { notes, title, links: linksRef.current, tags: customTags }, prefs: prefsRef.current };
        const blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `jimmy-board-${todayKey()}.json`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 3000);
    };
    const openBoardFile = (file: File | null) => {
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
            try {
                const parsed = JSON.parse(String(reader.result)) as { board?: Board; prefs?: Prefs };
                if (parsed.board && Array.isArray(parsed.board.notes)) {
                    setNotes(parsed.board.notes);
                    if (typeof parsed.board.title === 'string') setTitle(parsed.board.title);
                    if (Array.isArray(parsed.board.links)) linksRef.current = parsed.board.links;
                    if (Array.isArray(parsed.board.tags)) {
                        setCustomTags(parsed.board.tags
                            .filter(item => !!item && typeof item.id === 'string' && typeof item.name === 'string')
                            .slice(0, MAX_CUSTOM_TAGS)
                            .map(item => ({ id: item.id, name: item.name.slice(0, MAX_TAG_NAME) })));
                    }
                }
                if (parsed.prefs) changePrefs({
                    mode: parsed.prefs.mode === 'night' ? 'night' : 'day',
                    surface: (SURFACES.includes(parsed.prefs.surface as Surface) ? parsed.prefs.surface : 'calculator') as Surface,
                    custom: typeof parsed.prefs.custom === 'string' ? parsed.prefs.custom : null,
                    lang: parsed.prefs.lang === 'en' ? 'en' : 'ar',
                });
                setNotice(tr('✓ اتفتحت النسخة'));
            } catch { setNotice(tr('الملف مش نسخة لوحة صالحة.')); }
        };
        reader.readAsText(file);
    };
    const oneLine = (text: string) => text.replace(/\s+/g, ' ').trim();
    const datedNotes = notes
        .filter(note => !!note.due && !note.done)
        .slice()
        .sort((a, b) => (String(a.due) < String(b.due) ? -1 : String(a.due) > String(b.due) ? 1 : 0));
    const dueToday = notes.filter(note => !!note.due && !note.done && note.due === todayKey()).length;
    LANG = lang;
    return <div className="wall" lang={lang} dir={lang === 'en' ? 'ltr' : 'rtl'} data-mode={mode} data-surface={surface} data-dragging={draggingId ? 'true' : 'false'}>
        <div className="wall-surface" ref={canvas} style={{ height }}
            onPointerDown={() => {
                if (panel) setPanel(null);
                if (filterOpen) setFilterOpen(false);
                if (surfaceOpen) setSurfaceOpen(false);
            }}>
            <div className="wall-photo" data-surface={surface}
                style={surface === 'custom' && customPhoto ? { backgroundImage: `url(${customPhoto})` } : undefined}
                aria-hidden="true" />
            <div className="wall-veil" aria-hidden="true" />
            <header className="wall-head">
                <div className="wall-titleblock">
                    <input
                        className="wall-title"
                        dir="auto"
                        value={title}
                        maxLength={40}
                        readOnly={!saved.ready}
                        aria-label={tr('عنوان اللوحة')}
                        onChange={event => setTitle(event.target.value)}
                        onBlur={() => { if (!title.trim()) setTitle(DEFAULT_TITLE); }}
                        onKeyDown={event => { if (event.key === 'Enter') event.currentTarget.blur(); }}
                    />
                    <div className="wall-sub">
                        <span>{today}</span>
                        <span className="wall-dot" aria-hidden="true" />
                        <span>{countText(notes.length)}</span>
                        {notes.length > 0
                            ? <>
                                <span className="wall-dot" aria-hidden="true" />
                                <span>{isEN() ? `${doneCount}/${notes.length} done` : `${ar(doneCount)} من ${ar(notes.length)} منتهية`}</span>
                                <span className="wall-progress" aria-hidden="true"><i style={{ width: `${progress}%` }} /></span>
                            </>
                            : null}
                        <span className="wall-dot" aria-hidden="true" />
                        <span className={storageOk ? 'wall-store-ok' : 'wall-store-bad'}>
                            {storageOk === null ? '…' : storageOk ? tr('بتحفظ على الجهاز ده') : tr('مش بتحفظ هنا، استخدم احفظ نسخة')}
                        </span>
                        {(dueToday > 0 || overdue.length > 0)
                            ? <>
                                <span className="wall-dot" aria-hidden="true" />
                                <span className="wall-today">{`${tr('النهاردة')}: ${ar(dueToday)} · ${tr('متأخر')}: ${ar(overdue.length)}`}</span>
                            </>
                            : null}
                        {overdue.length > 0
                            ? <>
                                <span className="wall-dot" aria-hidden="true" />
                                <span className="wall-late">{isEN() ? `${overdue.length} overdue` : `${ar(overdue.length)} متأخرة`}</span>
                            </>
                            : null}
                    </div>
                </div>
                <span className="wall-salawat">{SALAWAT}</span>
                <div className="wall-actions">
                    {picking
                        ? <div className="wall-select" role="group" aria-label={tr('تحديد النوتات')} onPointerDown={stop}>
                            <span className="wall-select-count">{pickedCount
                                ? (isEN() ? `${pickedCount} selected` : `${ar(pickedCount)} محددة`)
                                : tr('اختار نوتات')}</span>
                            <button type="button" className="wall-select-btn" onClick={pickAll} disabled={!notes.length}>{tr('الكل')}</button>
                            <button type="button" className="wall-select-btn" onClick={pickNone} disabled={!pickedCount}>{tr('إلغاء')}</button>
                            <div className="wall-select-colors" role="group" aria-label={tr('تغيير اللون')}>
                                {Array.from({ length: COLORS }, (_, index) => <button key={index} type="button" className="select-dot"
                                    data-color={index} aria-label={`${tr('لون')} ${COLOR_NAMES[index]}`} disabled={!pickedCount}
                                    onClick={() => recolorPicked(index)} />)}
                            </div>
                            <button type="button" className="wall-select-btn wall-select-del" onClick={deletePicked} disabled={!pickedCount}>{tr('حذف')}</button>
                            <button type="button" className="wall-select-btn wall-select-done" onClick={leavePicking}>{tr('تم')}</button>
                        </div>
                        : <>
                    <button type="button" className="wall-add" onClick={addNote}>
                        <span aria-hidden="true" className="wall-add-plus">+</span>
                        {tr('نوتة جديدة')}
                    </button>
                    <div className="wall-tools">
                        {notifyPerm !== 'unsupported' && notifyPerm !== 'granted'
                            ? <button type="button" className="wall-tool" aria-label={tr('تنبيهات المتصفح')} title={tr('تنبيهات المتصفح')}
                                onPointerDown={stop} onClick={() => { void askNotify(); }}>
                                <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                    <path d="M6.5 9.5a5.5 5.5 0 0 1 11 0c0 4.2 1.5 5.5 1.5 5.5H5s1.5-1.3 1.5-5.5z" /><path d="M10 18a2 2 0 0 0 4 0" />
                                </svg>
                            </button>
                            : null}
                        <button type="button" className="wall-tool wall-pick-btn" aria-label={tr('تحديد نوتات')} title={tr('تحديد نوتات')}
                            aria-pressed={picking} onPointerDown={stop} onClick={() => setPicking(true)}>
                            <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                <rect x="3.4" y="3.4" width="17.2" height="17.2" rx="4" /><path d="M8.2 12.2l2.6 2.6 5-5.4" />
                            </svg>
                        </button>
                        <button type="button" className="wall-tool wall-alerts-btn" aria-label={tr('احفظ نسخة')} title={tr('احفظ نسخة')}
                            onPointerDown={stop} onClick={saveBoardFile}>{tr('احفظ نسخة')}</button>
                        <button type="button" className="wall-tool wall-alerts-btn" aria-label={tr('افتح نسخة')} title={tr('افتح نسخة')}
                            onPointerDown={stop} onClick={() => boardInput.current?.click()}>{tr('افتح نسخة')}</button>
                        <input ref={boardInput} type="file" accept="application/json,.json" className="wall-file" aria-hidden="true" tabIndex={-1}
                            onChange={event => { openBoardFile(event.target.files?.[0] ?? null); event.currentTarget.value = ''; }} />
                        <button type="button" className="wall-tool wall-lang"
                            aria-label={isEN() ? 'Switch to Arabic' : 'التبديل إلى الإنجليزية'}
                            title={isEN() ? 'Switch to Arabic' : 'التبديل إلى الإنجليزية'}
                            onPointerDown={stop}
                            onClick={() => changePrefs({ lang: lang === 'en' ? 'ar' : 'en' })}>
                            {isEN() ? 'ع' : 'EN'}
                        </button>
                        <button type="button" className="wall-tool" aria-label={tr('تصدير صورة للوحة')}
                            title={tr('تصدير صورة للوحة (Ctrl+E)')} aria-pressed={exporting} disabled={exporting} onClick={runExport}>
                            <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                <rect x="3.6" y="4.4" width="16.8" height="15.2" rx="2.6" /><circle cx="8.6" cy="9.4" r="1.6" /><path d="M4.4 16.4l4.3-4 3.4 3.1 2.9-2.4 4.6 4.3" />
                            </svg>
                        </button>
                        <button type="button" className="wall-tool" aria-label={tr('اختصارات الكيبورد')}
                            title={tr('اختصارات الكيبورد (?)')} aria-pressed={helpOpen} onClick={() => setHelpOpen(value => !value)}>
                            <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                <rect x="2.8" y="6.4" width="18.4" height="11.2" rx="2.4" />
                                <path d="M6.2 10.2h.9M9.8 10.2h.9M13.4 10.2h.9M17 10.2h.9M6.2 13.8h.9M9.8 13.8h6.4" />
                            </svg>
                        </button>
                        <button type="button" className="wall-tool" aria-label={modeLabel} title={modeLabel}
                            aria-pressed={mode === 'night'} onClick={toggleMode}>
                            {mode === 'night'
                                ? <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4.2" /><path d="M12 2.5v2.4M12 19.1v2.4M2.5 12h2.4M19.1 12h2.4M5.3 5.3l1.7 1.7M17 17l1.7 1.7M18.7 5.3L17 7M7 17l-1.7 1.7" /></svg>
                                : <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20.5 14.3A8.5 8.5 0 0 1 9.7 3.5a8.5 8.5 0 1 0 10.8 10.8z" /></svg>}
                        </button>
                        <button type="button" className="wall-tool" aria-label={`${isEN() ? 'Background' : 'الخلفية'}: ${surfaceName(surface)}`}
                            title={`${isEN() ? 'Background' : 'الخلفية'}: ${surfaceName(surface)}`} aria-expanded={surfaceOpen}
                            onPointerDown={stop}
                            onClick={() => { setSurfaceOpen(open => !open); setFilterOpen(false); setSearchOpen(false); }}>
                            <SurfaceIcon />
                        </button>
                        <button type="button" className="wall-tool wall-search-btn" aria-label={tr('بحث')} title={tr('بحث')}
                            aria-pressed={searching} aria-expanded={searchOpen}
                            onPointerDown={stop}
                            onClick={() => { setSearchOpen(open => !open); setFilterOpen(false); setSurfaceOpen(false); setFocusId(null); }}>
                            <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                <circle cx="10.6" cy="10.6" r="6.3" /><path d="M15.3 15.3l4.3 4.3" />
                            </svg>
                        </button>
                        <button type="button" className="wall-tool" aria-label={tr('فلتر النوتات')} title={tr('فلتر النوتات')}
                            aria-pressed={filterTags.length > 0} aria-expanded={filterOpen}
                            onPointerDown={stop}
                            onClick={() => { setFilterOpen(open => !open); setSurfaceOpen(false); setSearchOpen(false); }}>
                            <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                <path d="M3.6 5.6h16.8l-6.6 7.7V20l-3.6-2.1v-4.6z" />
                            </svg>
                        </button>
                        <button type="button" className="wall-tool" aria-label={tr('وضع التركيز')} title={tr('وضع التركيز')}
                            aria-pressed={focusMode} onClick={() => setFocusMode(value => !value)}>
                            <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
                                <circle cx="12" cy="12" r="7.4" /><circle cx="12" cy="12" r="2.4" fill="currentColor" stroke="none" />
                            </svg>
                        </button>
                    </div>
                    {filterOpen
                        ? <div className="wall-filter wall-filter-tags" role="group" aria-label={tr('فلتر النوتات')} onPointerDown={stop}>
                            <button type="button" data-on={filterTags.length === 0}
                                onClick={() => { setFilterTags([]); setFilterOpen(false); }}>
                                <span>{tr('كل النوتات')}</span><b>{ar(notes.length)}</b>
                            </button>
                            {allTags.map(tag => {
                                const count = notes.filter(note => note.tag === tag.id).length;
                                const on = filterTags.includes(tag.id);
                                const pick = <button key={tag.id} type="button" className="wall-tagpick" data-tag={tag.id} data-on={on}
                                    disabled={!count && !on}
                                    onClick={() => setFilterTags(current => current.includes(tag.id)
                                        ? current.filter(id => id !== tag.id)
                                        : [...current, tag.id])}>
                                    <i aria-hidden="true" style={tag.custom ? { background: tag.dot } : undefined} /><span>{tag.name}</span><b>{ar(count)}</b>
                                </button>;
                                if (!tag.custom) return pick;
                                if (tagEdit && tagEdit.id === tag.id) {
                                    return <input key={tag.id} type="text" className="wall-tag-rename" value={tagEdit.name} autoFocus
                                        maxLength={MAX_TAG_NAME} aria-label={tr('اسم الفلتر')}
                                        onChange={event => setTagEdit({ id: tag.id, name: event.target.value })}
                                        onKeyDown={event => {
                                            if (event.key === 'Enter') { event.preventDefault(); event.stopPropagation(); renameCustomTag(tag.id, tagEdit.name); }
                                            if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); setTagEdit(null); }
                                        }}
                                        onBlur={() => renameCustomTag(tag.id, tagEdit.name)} />;
                                }
                                return <div key={tag.id} className="wall-tagrow">
                                    {pick}
                                    <button type="button" className="wall-tag-edit" aria-label={tr('تعديل اسم الفلتر')} title={tr('تعديل الاسم')}
                                        onClick={() => setTagEdit({ id: tag.id, name: tag.name })}>
                                        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                            <path d="M4 20h4L19 9a2.6 2.6 0 0 0-3.7-3.7L4 16.6V20Z" />
                                        </svg>
                                    </button>
                                    <button type="button" className="wall-tag-del" aria-label={tr('حذف الفلتر')} title={tr('حذف الفلتر')}
                                        onClick={() => removeCustomTag(tag.id)}>×</button>
                                </div>;
                            })}
                            <div className="wall-tagadd">
                                <input type="text" className="wall-tag-input" value={tagDraft} maxLength={MAX_TAG_NAME}
                                    aria-label={tr('اسم فلتر جديد')} placeholder={tr('اسم فلتر جديد')}
                                    onChange={event => setTagDraft(event.target.value)}
                                    onKeyDown={event => {
                                        if (event.key === 'Enter') { event.preventDefault(); event.stopPropagation(); addCustomTag(); }
                                        if (event.key === 'Escape') { event.stopPropagation(); setTagDraft(''); }
                                    }} />
                                <button type="button" className="wall-tag-add" disabled={!tagDraft.trim()}
                                    onClick={addCustomTag}>{tr('إضافة')}</button>
                            </div>
                        </div>
                        : null}
                    {searchOpen
                        ? <div className="wall-filter wall-search" role="search" aria-label={tr('بحث في النوتات')} onPointerDown={stop}>
                            <input ref={searchInput} type="search" className="wall-search-input" value={searchQuery}
                                aria-label={tr('ابحث في النوتات')} placeholder={tr('ابحث في النوتات')} autoFocus
                                onChange={event => { setFocusId(null); setSearchQuery(event.target.value); }}
                                onKeyDown={event => {
                                    if (event.key === 'Escape') { event.stopPropagation(); setSearchQuery(''); setSearchOpen(false); }
                                }} />
                            {searching ? <span className="wall-search-count" aria-live="polite">{searchCount}</span> : null}
                            {searchQuery
                                ? <button type="button" className="wall-search-clear"
                                    onClick={() => { setSearchQuery(''); searchInput.current?.focus(); }}>{tr('مسح')}</button>
                                : null}
                        </div>
                        : null}
                    {surfaceOpen
                        ? <div className="wall-filter wall-surfaces" role="group" aria-label={tr('خلفية اللوحة')} onPointerDown={stop}>
                            {SURFACES.map(item => <button key={item} type="button" data-on={surface === item}
                                onClick={() => {
                                    if (item === 'custom') {
                                        fileInput.current?.click();
                                        return;
                                    }
                                    if (item === 'black') changePrefs({ surface: 'black', mode: 'night' });
                                    else if (item === 'white') changePrefs({ surface: 'white', mode: 'day' });
                                    else changePrefs({ surface: item });
                                    setSurfaceOpen(false);
                                }}>
                                <i className="surface-dot" data-surface={item} aria-hidden="true"
                                    style={item === 'custom' && customPhoto ? { backgroundImage: `url(${customPhoto})` } : undefined} /><span>{surfaceName(item)}</span>
                            </button>)}
                        </div>
                        : null}
                        </>
                    }
                    <input ref={fileInput} type="file" accept="image/*" className="wall-file" aria-hidden="true" tabIndex={-1}
                        onChange={event => { pickPhoto(event.target.files?.[0] ?? null); event.currentTarget.value = ''; }} />
                </div>

                <div className="wall-status">
                    {linkingFrom
                        ? <span className="wall-chip wall-chip-link" role="status">
                            اختر النوتة التي تريد ربطها
                            <button type="button" onClick={() => setLinkingFrom(null)}>إلغاء</button>
                        </span>
                        : null}
                    {focusMode
                        ? <span className="wall-chip wall-chip-mode">
                            {tr('وضع التركيز')}
                            <button type="button" onClick={() => setFocusMode(false)}>إظهار الكل</button>
                        </span>
                        : null}
                    {searching && !searchOpen
                        ? <span className="wall-chip wall-chip-mode wall-chip-search">
                            {`${isEN() ? 'Search' : 'بحث'}: «${searchQuery.trim()}» · ${searchCount}`}
                            <button type="button" onClick={clearSearch}>{tr('مسح')}</button>
                        </span>
                        : null}
                    {filterTags.length > 0
                        ? <span className="wall-chip wall-chip-mode">
                            {`${isEN() ? 'Filter' : 'الفلتر'}: ${filterTags.map(id => tagOf(id)?.name ?? '').join(isEN() ? ', ' : '، ')}`}
                            <button type="button" onClick={() => setFilterTags([])}>مسح</button>
                        </span>
                        : null}
                    {doneCount > 0
                        ? <button type="button" className="wall-chip wall-chip-action" onClick={clearDone}>{`${isEN() ? 'Remove done' : 'إزالة المنتهية'} (${ar(doneCount)})`}</button>
                        : null}
                    {undo
                        ? <span className="wall-chip wall-chip-undo">
                            {tr('تم حذف النوتة')}
                            <button type="button" onClick={restore}>تراجع</button>
                        </span>
                        : linkingFrom
                            ? null
                            : <span className="wall-chip wall-chip-quiet" aria-live="polite">
                                {notice || (allDone ? 'تم إنجاز كل المهام' : status)}
                            </span>}
                </div>
            </header>

            {helpOpen
                ? <div className="wall-help" role="dialog" aria-label={tr('اختصارات الكيبورد')} onPointerDown={stop} onClick={() => setHelpOpen(false)}>
                    <div className="wall-help-card" onClick={event => event.stopPropagation()}>
                        <div className="wall-help-head">
                            <h2>{tr('اختصارات الكيبورد')}</h2>
                            <button type="button" onClick={() => setHelpOpen(false)}>إغلاق</button>
                        </div>
                        <ul>
                            <li><kbd>N</kbd><span>{tr('نوتة جديدة')}</span></li>
                            <li><kbd>Enter</kbd><span>{tr('تعديل النوتة المختارة')}</span></li>
                            <li><kbd>Delete</kbd><span>{tr('حذف النوتة المختارة')}</span></li>
                            <li><kbd>←</kbd><kbd>↑</kbd><kbd>→</kbd><kbd>↓</kbd><span>{tr('التنقل بين النوتات')}</span></li>
                            <li><kbd>Shift</kbd><span>{tr('مع الأسهم: تحريك النوتة ٢٤ بكسل')}</span></li>
                            <li><kbd>Esc</kbd><span>{tr('إلغاء التحديد أو إغلاق القائمة')}</span></li>
                            <li><kbd>?</kbd><span>{tr('هذه القائمة')}</span></li>
                            <li><kbd>Ctrl</kbd><span>{tr('مع E: تصدير اللوحة صورة')}</span></li>
                        </ul>
                        <p>{tr('اضغط على نوتة تختارها. لو الكيبورد مش شغال، اضغط في مكان فاضي على اللوحة الأول.')}</p>
                    </div>
                </div>
                : null}

            <div className="wall-trash" data-over={overTrash} aria-hidden="true">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" /></svg>
                {tr(overTrash ? 'أفلت للحذف' : 'اسحب هنا للحذف')}
            </div>

            {links.length ? <LinkLayer links={links} boxes={boxes} hot={hotId} visible={visibleIds} compact={width < 600} /> : null}

            {hydrated && notes.length === 0
                ? <p className="note-empty">{tr('اللوحة فارغة. أضف أول نوتة للبدء.')}</p>
                : null}
            {hydrated && hiddenByView
                ? <p className="note-empty">{tr('لا توجد نوتات مطابقة الآن.')}</p>
                : null}
            {hydrated && searchEmpty
                ? <p className="note-empty">{isEN() ? `No notes match «${searchQuery.trim()}».` : `مفيش نوتات فيها «${searchQuery.trim()}».`}</p>
                : null}
            {shownNotes.map((note, index) => <StickyNote
                key={note.id}
                note={note}
                width={columnWidth}
                left={boxes[note.id]?.x ?? clamp(note.x, 4 / width, maxX) * width}
                top={boxes[note.id]?.y ?? Math.max(8, note.y)}
                layer={index + 1}
                dragging={draggingId === note.id}
                leaving={leaving[note.id] ?? null}
                editable={saved.ready && !picking}
                autoFocus={focusId === note.id}
                linkSource={linkingFrom === note.id}
                linked={linkedIds.has(note.id)}
                pick={linkingFrom && linkingFrom !== note.id ? (linkedPair(note.id) ? 'linked' : 'target') : null}
                panel={panel && panel.id === note.id ? panel.kind : null}
                dimmed={!visibleIds.has(note.id)}
                selected={selectedId === note.id}
                picking={picking}
                picked={picked.includes(note.id)}
                tag={tagById(note.tag)}
                tagOptions={allTags}
                handlers={handlers}
            />)}
        </div>
    </div>;
    }
