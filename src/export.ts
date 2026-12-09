type Box = { x: number; y: number; w: number; h: number };

export type ExportNote = {
    id: string;
    text: string;
    color: number;
    urgent: boolean;
    done: boolean;
    tagName?: string;
    tagDot?: string;
    dueText?: string;
    dueTone?: 'late' | 'soon' | 'calm';
};

const SALAWAT = 'صلي على النبي';

export type ExportInput = {
    width: number;
    headBottom: number;
    bottom: number;
    title: string;
    sub: string;
    photo: string | null;
    solid?: string | null;
    veil: number;
    mode: 'day' | 'night';
    notes: ExportNote[];
    links: { a: string; b: string }[];
    boxes: Record<string, Box>;
    fileName: string;
};

const FONT = '"IBM Plex Sans Arabic", "Segoe UI", "Geeza Pro", Tahoma, Arial, sans-serif';
const NOTE_FILL = ['#fbefb0', '#f7d6de', '#d3e5f7', '#d6ecd2'];

const VEIL_TOP_DAY = 0.34;

function shade(hex: string, mode: 'day' | 'night') {
    const value = hex.replace('#', '');
    let r = parseInt(value.slice(0, 2), 16);
    let g = parseInt(value.slice(2, 4), 16);
    let b = parseInt(value.slice(4, 6), 16);
    if (mode === 'night') {
        const gray = 0.299 * r + 0.587 * g + 0.114 * b;
        r = (gray + (r - gray) * 0.88) * 0.88;
        g = (gray + (g - gray) * 0.88) * 0.88;
        b = (gray + (b - gray) * 0.88) * 0.88;
    }
    const to = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
    return `#${to(r)}${to(g)}${to(b)}`;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, radii: [number, number, number, number]) {
    const [tl, tr, br, bl] = radii;
    ctx.beginPath();
    ctx.moveTo(x + tl, y);
    ctx.lineTo(x + w - tr, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + tr);
    ctx.lineTo(x + w, y + h - br);
    ctx.quadraticCurveTo(x + w, y + h, x + w - br, y + h);
    ctx.lineTo(x + bl, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - bl);
    ctx.lineTo(x, y + tl);
    ctx.quadraticCurveTo(x, y, x + tl, y);
    ctx.closePath();
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number) {
    const words = text.split(/\s+/).filter(Boolean);
    const lines: string[] = [];
    let current = '';
    const push = () => { if (current) { lines.push(current); current = ''; } };
    words.forEach(word => {
        const next = current ? `${current} ${word}` : word;
        if (ctx.measureText(next).width <= maxWidth || !current) {
            current = next;
            return;
        }
        push();
        if (lines.length >= maxLines) return;
        current = word;
    });
    push();
    if (lines.length > maxLines) lines.length = maxLines;
    if (lines.length === maxLines) {
        const last = lines[maxLines - 1];
        let trimmed = last;
        while (trimmed.length > 1 && ctx.measureText(`${trimmed}…`).width > maxWidth) trimmed = trimmed.slice(0, -1);
        if (trimmed !== last) lines[maxLines - 1] = `${trimmed}…`;
    }
    return lines;
}

function loadImage(src: string) {
    return new Promise<HTMLImageElement | null>(resolve => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => resolve(null);
        image.src = src;
    });
}

function paintSurface(ctx: CanvasRenderingContext2D, w: number, h: number, photo: HTMLImageElement | null, mode: 'day' | 'night', veil: number, solid?: string | null) {
    const night = mode === 'night';
    if (solid) {
        ctx.fillStyle = solid;
        ctx.fillRect(0, 0, w, h);
        return;
    }
    if (photo && photo.naturalWidth) {
        const scale = Math.max(w / photo.naturalWidth, h / photo.naturalHeight);
        const dw = photo.naturalWidth * scale;
        const dh = photo.naturalHeight * scale;
        ctx.drawImage(photo, (w - dw) / 2, (h - dh) / 2, dw, dh);
    } else {
        const base = ctx.createLinearGradient(0, 0, w * 0.4, h);
        if (night) {
            base.addColorStop(0, '#12151c');
            base.addColorStop(0.6, '#0e1117');
            base.addColorStop(1, '#0b0e13');
        } else {
            base.addColorStop(0, '#f8f9fb');
            base.addColorStop(0.6, '#eef1f5');
            base.addColorStop(1, '#e9edf3');
        }
        ctx.fillStyle = base;
        ctx.fillRect(0, 0, w, h);
    }
    const gradient = ctx.createLinearGradient(0, 0, 0, h);
    const clamp = (value: number) => Math.max(0, Math.min(0.95, value));
    if (night) {
        gradient.addColorStop(0, 'rgba(9, 11, 16, 0.88)');
        gradient.addColorStop(0.18, `rgba(9, 11, 16, ${clamp(veil + 0.22 + 0.06)})`);
        gradient.addColorStop(1, `rgba(9, 11, 16, ${clamp(veil + 0.22)})`);
    } else {
        gradient.addColorStop(0, `rgba(248, 249, 251, ${clamp(veil + VEIL_TOP_DAY)})`);
        gradient.addColorStop(0.18, `rgba(248, 249, 251, ${clamp(veil + 0.12)})`);
        gradient.addColorStop(1, `rgba(248, 249, 251, ${clamp(veil)})`);
    }
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, w, h);
}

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

function paintLinks(ctx: CanvasRenderingContext2D, input: ExportInput) {
    const night = input.mode === 'night';
    const stroke = night ? 'rgba(226, 232, 240, 0.45)' : 'rgba(17, 24, 39, 0.42)';
    const fill = night ? 'rgba(226, 232, 240, 0.48)' : 'rgba(17, 24, 39, 0.45)';
    const compact = input.width < 600;
    input.links.forEach(link => {
        const one = input.boxes[link.a];
        const other = input.boxes[link.b];
        if (!one || !other) return;
        const ax = one.x + one.w / 2;
        const ay = one.y + one.h / 2;
        const bx = other.x + other.w / 2;
        const by = other.y + other.h / 2;
        const dist = Math.hypot(bx - ax, by - ay);
        if (dist < 1) return;
        const bow = compact ? Math.min(42, Math.max(10, dist * 0.1)) : Math.min(110, Math.max(18, dist * 0.18));
        let nx = -(by - ay) / dist;
        let ny = (bx - ax) / dist;
        if (ny > 0) { nx = -nx; ny = -ny; }
        const cx = (ax + bx) / 2 + nx * bow;
        const cy = (ay + by) / 2 + ny * bow;
        const start = edgePoint(one, cx, cy);
        const end = edgePoint(other, cx, cy);
        ctx.strokeStyle = stroke;
        ctx.fillStyle = fill;
        ctx.lineWidth = 1.7;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(start.x, start.y);
        ctx.quadraticCurveTo(cx, cy, end.x, end.y);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(start.x, start.y, 2.6, 0, Math.PI * 2);
        ctx.fill();
        const tx = end.x - cx;
        const ty = end.y - cy;
        const len = Math.hypot(tx, ty) || 1;
        const ux = tx / len;
        const uy = ty / len;
        const px = -uy;
        const py = ux;
        const baseX = end.x - ux * 10.5;
        const baseY = end.y - uy * 10.5;
        ctx.beginPath();
        ctx.moveTo(end.x, end.y);
        ctx.lineTo(baseX + px * 5, baseY + py * 5);
        ctx.lineTo(baseX - px * 5, baseY - py * 5);
        ctx.closePath();
        ctx.fill();
    });
}

function paintChip(ctx: CanvasRenderingContext2D, x: number, y: number, label: string, options: {
    dot?: string; bg?: string; border?: string; color?: string; font?: string;
}) {
    ctx.font = options.font ?? `500 11.5px ${FONT}`;
    const dotSpace = options.dot ? 12 : 0;
    const textWidth = ctx.measureText(label).width;
    const w = textWidth + dotSpace + 17;
    const h = 21;
    roundRect(ctx, x - w, y - h + 4, w, h, [10, 10, 10, 10]);
    ctx.fillStyle = options.bg ?? 'rgba(31, 41, 55, 0.07)';
    ctx.fill();
    if (options.border) {
        ctx.strokeStyle = options.border;
        ctx.lineWidth = 1;
        ctx.stroke();
    }
    if (options.dot) {
        ctx.beginPath();
        ctx.arc(x - w + 10, y - h / 2 + 4, 3.5, 0, Math.PI * 2);
        ctx.fillStyle = options.dot;
        ctx.fill();
    }
    ctx.fillStyle = options.color ?? 'rgba(31, 41, 55, 0.78)';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x - 8.5, y - h / 2 + 5);
    return w;
}

function paintNote(ctx: CanvasRenderingContext2D, note: ExportNote, box: Box, mode: 'day' | 'night') {
    const night = mode === 'night';
    const done = note.done;
    ctx.save();
    if (done) ctx.globalAlpha = night ? 0.7 : 0.62;

    ctx.save();
    ctx.shadowColor = night ? 'rgba(0, 0, 0, 0.55)' : 'rgba(17, 24, 39, 0.22)';
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 6;
    roundRect(ctx, box.x, box.y, box.w, box.h, [3, 3, 14, 3]);
    ctx.fillStyle = shade(NOTE_FILL[note.color % NOTE_FILL.length], mode);
    ctx.fill();
    ctx.restore();

    ctx.save();
    roundRect(ctx, box.x, box.y, box.w, box.h, [3, 3, 14, 3]);
    ctx.clip();
    const fold = ctx.createLinearGradient(box.x + box.w - 30, box.y + box.h, box.x + box.w, box.y + box.h - 30);
    fold.addColorStop(0, night ? 'rgba(0, 0, 0, 0.16)' : 'rgba(17, 24, 39, 0.09)');
    fold.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = fold;
    ctx.fillRect(box.x + box.w - 34, box.y + box.h - 34, 34, 34);
    ctx.restore();

    const centerX = box.x + box.w / 2;
    if (note.urgent) {
        ctx.strokeStyle = night ? '#ef6b63' : '#c2362f';
        ctx.lineWidth = 1.5;
        roundRect(ctx, box.x + 0.75, box.y + 0.75, box.w - 1.5, box.h - 1.5, [3, 3, 14, 3]);
        ctx.stroke();
        const pin = ctx.createRadialGradient(centerX - 2, box.y - 6, 1, centerX, box.y - 3, 9);
        pin.addColorStop(0, '#f3b4b0');
        pin.addColorStop(0.45, '#c2362f');
        pin.addColorStop(1, '#8f1f1a');
        ctx.beginPath();
        ctx.arc(centerX, box.y - 3, 8, 0, Math.PI * 2);
        ctx.fillStyle = pin;
        ctx.fill();
    } else {
        ctx.save();
        ctx.translate(centerX, box.y);
        ctx.rotate((-2 * Math.PI) / 180);
        ctx.fillStyle = night ? 'rgba(203, 213, 225, 0.5)' : 'rgba(226, 232, 240, 0.72)';
        ctx.fillRect(-29, -9, 58, 17);
        ctx.restore();
    }

    const pad = 14;
    const textWidth = box.w - pad * 2;
    const lineHeight = 26;
    const textTop = box.y + 38;
    const textBottom = box.y + box.h - 34;
    ctx.font = `400 15.5px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'alphabetic';
    ctx.direction = 'rtl';
    ctx.fillStyle = '#1f2937';
    const maxLines = Math.max(1, Math.floor((textBottom - textTop) / lineHeight));
    const lines = wrap(ctx, note.text.trim(), textWidth, maxLines);
    lines.forEach((line, index) => {
        const baseline = textTop + lineHeight * (index + 0.78);
        ctx.fillText(line, box.x + box.w - pad, baseline);
        if (done) {
            const width = ctx.measureText(line).width;
            ctx.strokeStyle = 'rgba(31, 41, 55, 0.55)';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(box.x + box.w - pad - width, baseline - 6);
            ctx.lineTo(box.x + box.w - pad, baseline - 6);
            ctx.stroke();
        }
    });

    let cursor = box.x + box.w - pad;
    const chipY = box.y + box.h - 6;
    if (note.dueText) {
        const tone = note.dueTone ?? 'calm';
        const style = tone === 'late'
            ? { bg: night ? 'rgba(90, 30, 26, 0.85)' : 'rgba(254, 226, 226, 0.9)', border: 'rgba(180, 35, 24, 0.4)', color: night ? '#fca5a5' : '#b42318' }
            : tone === 'soon'
                ? { bg: night ? 'rgba(90, 60, 20, 0.8)' : 'rgba(254, 243, 199, 0.85)', border: 'rgba(180, 83, 9, 0.35)', color: night ? '#fcd34d' : '#92400e' }
                : { bg: night ? 'rgba(15, 18, 24, 0.45)' : 'rgba(31, 41, 55, 0.07)', border: night ? 'rgba(255, 255, 255, 0.22)' : 'rgba(31, 41, 55, 0.14)', color: night ? '#e5e7eb' : 'rgba(31, 41, 55, 0.78)' };
        cursor -= paintChip(ctx, cursor, chipY, note.dueText, { ...style, font: `500 11.5px ${FONT}` }) + 5;
    }
    if (note.tagName) {
        paintChip(ctx, cursor, chipY, note.tagName, {
            dot: note.tagDot,
            bg: night ? 'rgba(15, 18, 24, 0.45)' : 'rgba(31, 41, 55, 0.07)',
            border: night ? 'rgba(255, 255, 255, 0.22)' : 'rgba(31, 41, 55, 0.14)',
            color: night ? '#e5e7eb' : 'rgba(31, 41, 55, 0.78)',
        });
    }
    ctx.restore();
}

export async function exportBoardPng(input: ExportInput) {
    if (typeof document === 'undefined') return;
    if (document.fonts && document.fonts.ready) {
        try { await document.fonts.ready; } catch { /* fonts may be blocked */ }
    }
    const photo = input.photo ? await loadImage(input.photo) : null;
    const width = Math.max(320, Math.round(input.width));
    const height = Math.max(input.headBottom + 120, Math.round(input.bottom));
    const scale = Math.min(2, 4096 / width, 4096 / height);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('no canvas');
    ctx.scale(scale, scale);

    const night = input.mode === 'night';
    paintSurface(ctx, width, height, photo, input.mode, input.veil, input.solid);

    ctx.textAlign = 'right';
    ctx.direction = 'rtl';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = night ? '#f3f4f6' : '#111827';
    ctx.font = `600 28px ${FONT}`;
    ctx.fillText(input.title, width - 28, 56);
    ctx.fillStyle = night ? '#c4c8d0' : '#4b5563';
    ctx.font = `400 13.5px ${FONT}`;
    ctx.fillText(input.sub, width - 28, 82);
    ctx.textAlign = 'left';
    ctx.fillStyle = night ? 'rgba(226, 232, 240, 0.6)' : 'rgba(31, 41, 55, 0.55)';
    ctx.font = `500 12.5px ${FONT}`;
    ctx.fillText(SALAWAT, 28, 54);
    ctx.textAlign = 'right';

    paintLinks(ctx, input);
    input.notes.forEach(note => {
        const box = input.boxes[note.id];
        if (box) paintNote(ctx, note, box, input.mode);
    });

    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('export failed');
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = input.fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
}
