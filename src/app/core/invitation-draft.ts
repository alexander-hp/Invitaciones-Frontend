import { HttpClient } from '@angular/common/http';
import { Observable, from, throwError } from 'rxjs';
import { concatMap, last, switchMap } from 'rxjs/operators';
import { InvitationModel } from './models';

type Row = Record<string, any>;
export interface DraftSnapshot {
  revision: string;
  payload: Row;
  event: { revision?: string; date: string; time: string; settings: Row };
}

export function changesSince(base: Row, current: Row, revision: string): Row | null {
  const delta: Row = { revision, fields: {}, content: {}, rsvpSettings: {}, clear: [] };
  let changed = false;
  for (const key of ['accessMode', 'slug', 'template']) {
    if (key === 'template' && base[key] && current[key] === undefined) {
      delta['fields'][key] = null;
      changed = true;
    } else if (current[key] !== undefined && current[key] !== base[key]) {
      delta['fields'][key] = current[key];
      changed = true;
    }
  }
  for (const section of ['content', 'rsvpSettings']) {
    const previous = base[section] || {};
    const next = current[section];
    if (!next) continue;
    for (const key of Object.keys(next)) {
      if (JSON.stringify(previous[key]) !== JSON.stringify(next[key])) {
        delta[section][key] = next[key];
        changed = true;
      }
    }
    for (const key of Object.keys(previous)) {
      if (!Object.prototype.hasOwnProperty.call(next, key)) {
        delta['clear'].push(section + '.' + key);
        changed = true;
      }
    }
  }
  return changed ? delta : null;
}

const encoder = new TextEncoder();
export function splitDraft(serialized: string): string[] {
  // Measure the JSON envelope including escaping; never split a Unicode code point.
  const parts: string[] = [];
  let part = '';
  let size = 0;
  for (const char of serialized) {
    const code = char.codePointAt(0)!;
    const bytes = char === '"' || char === '\\' ? 2 : code < 32 ? 6 :
      code < 128 ? 1 : code < 2048 ? 2 : code < 65536 ? 3 : 4;
    if (size + bytes > 7600) {
      parts.push(part);
      part = '';
      size = 0;
    }
    part += char;
    size += bytes;
  }
  if (part) parts.push(part);
  return parts;
}

export function sendDraft(http: HttpClient, url: string, delta: Row): Observable<{ invitation: InvitationModel }> {
  const serialized = JSON.stringify(delta);
  const bytes = encoder.encode(serialized).length;
  if (bytes <= 7800) return http.patch<{ invitation: InvitationModel }>(url, delta);
  if (bytes > 2097152) return throwError(() => ({ status: 413, error: { message: 'Sube las imágenes como archivos.' } }));
  const parts = splitDraft(serialized);
  if (parts.length > 400) {
    return throwError(() => ({ status: 413, error: { message: 'El diseño es demasiado grande. Sube las imágenes como archivos.' } }));
  }
  const upload = Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2, '0')).join('');
  const meta = { upload, bytes, count: parts.length, revision: delta['revision'] };
  return from(parts).pipe(
    concatMap((data, index) => http.put(url + '/parts', { ...meta, index, data })),
    last(),
    switchMap(() => http.post<{ invitation: InvitationModel }>(url + '/complete', meta))
  );
}

const prefix = 'velisse:editor:v1:';
const lifetime = 7 * 86400000;

// Keep the local change set across reauthentication, scoped by server owner and invitation.
// A clean field (e.g. guest contacts, access PIN, bank details) is not part of the backup.
export function localChanges(snapshot: DraftSnapshot, base: string): DraftSnapshot {
  const delta = changesSince(JSON.parse(base), snapshot.payload, snapshot.revision);
  const payload = { ...delta?.['fields'], content: delta?.['content'] || {},
    rsvpSettings: delta?.['rsvpSettings'] || {}, clear: delta?.['clear'] || [] };
  return { ...snapshot, payload };
}

export function recoverFields(saved: Row, copy: DraftSnapshot): Row {
  const { content, rsvpSettings, clear = [], ...fields } = copy.payload;
  if (!Array.isArray(clear) || clear.some(k => typeof k !== 'string' || !/^(content|rsvpSettings)\.[a-zA-Z][a-zA-Z0-9_]*$/.test(k))) {
    throw new Error('Campos de copia no válidos');
  }
  const result: Row = { ...saved, ...fields, content: { ...saved['content'], ...content },
    rsvpSettings: { ...saved['rsvpSettings'], ...rsvpSettings } };
  for (const key of clear) {
    const [section, field] = key.split('.');
    if (section === 'content' || section === 'rsvpSettings') delete result[section][field];
  }
  return result;
}

export class LocalDraft {
  private readonly key: string;
  private readonly writer = Array.from(crypto.getRandomValues(new Uint32Array(3))).join('-');
  private lastWrite = '';

  constructor(owner: string, id: string) {
    this.key = prefix + owner + ':' + id;
  }

  read(base: string): DraftSnapshot | undefined {
    const raw = localStorage.getItem(this.key);
    if (!raw) return;
    const item = JSON.parse(raw, (key, value) => {
      if (['__proto__','constructor','prototype'].includes(key)) throw new Error('Copia no válida');
      return value;
    });
    if (!item?.payload?.content || typeof item.payload.content !== 'object' || !item.event?.settings ||
        typeof item.event.date !== 'string' || typeof item.event.time !== 'string' ||
        typeof item.revision !== 'string' || !Number.isFinite(item.savedAt)) {
      throw new Error('Copia local no válida');
    }
    if (Date.now() - item.savedAt > lifetime) {
      // Expiry is handled on read; another tab may already have replaced this copy.
      if (localStorage.getItem(this.key) === raw) localStorage.removeItem(this.key);
      return;
    }
    this.lastWrite = raw;
    item.payload = recoverFields(JSON.parse(base), item);
    return item;
  }

  write(snapshot: DraftSnapshot, base: string): boolean {
    try {
      const previous = localStorage.getItem(this.key);
      if (previous && previous !== this.lastWrite) return false;
      const raw = JSON.stringify({ ...localChanges(snapshot, base), writer: this.writer, savedAt: Date.now() });
      localStorage.setItem(this.key, raw);
      this.lastWrite = raw;
      return true;
    } catch { return false; }
  }

  clear(): void {
    try {
      if (this.lastWrite && localStorage.getItem(this.key) === this.lastWrite) localStorage.removeItem(this.key);
      this.lastWrite = '';
    } catch { /* Do not report a server write as failed if storage was disabled. */ }
  }
}
