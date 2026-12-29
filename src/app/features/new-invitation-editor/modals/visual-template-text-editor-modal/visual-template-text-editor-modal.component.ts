import { draftPreviewUrl } from '../../../../core/draft-preview';
import { NgZone, SecurityContext, Component, Input, Output, EventEmitter, OnChanges, SimpleChanges, OnDestroy, ViewChild, ElementRef } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { ApiService, TextEntry, TextDraftState } from '../../../../core/api.service';
import { TemplateTextOverlayService } from '../../../../core/template-text-overlay.service';
import { InvitationModel, EventModel, CustomTemplateSubmission } from '../../../../core/models';

@Component({
  selector: 'app-visual-template-text-editor-modal',
  templateUrl: './visual-template-text-editor-modal.component.html',
  styleUrls: ['./visual-template-text-editor-modal.component.css']
})
export class VisualTemplateTextEditorModalComponent implements OnChanges, OnDestroy {
  @Input() invitation?: InvitationModel;
  @Input() event?: EventModel;
  @Input() templateKey = '';
  @Input() editingSubmission?: CustomTemplateSubmission;
  @Input() cleanBase = false;

  @Output() close = new EventEmitter<void>();
  @Output() submitted = new EventEmitter<void>();

  @ViewChild('iframeElement') iframeElement?: ElementRef<HTMLIFrameElement>;

  // View state
  previewViewport: 'desktop' | 'mobile' = 'desktop';
  previewUrl: SafeResourceUrl = '';
  saving = false;
  iframeLoaded = false;

  toastMessage = '';
  toastType: 'success' | 'error' = 'success';
  private toastTimeout?: any;
  private mutationObserver?: MutationObserver;
  private originalTexts: Record<string, string> = {};

  constructor(
    private sanitizer: DomSanitizer,
    private apiService: ApiService,
    private textOverlay: TemplateTextOverlayService,
    private zone: NgZone
  ) {}

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['invitation'] || changes['templateKey'] || changes['editingSubmission'] || changes['cleanBase']) {
      this.loadTextState();
    }
  }

  ngOnDestroy(): void {
    this.stopped = true;
    if (this.saveTimer) clearTimeout(this.saveTimer);
    if (this.toastTimeout) clearTimeout(this.toastTimeout);
    this.releaseDocument();
  }

  get templateDisplayName(): string {
    if (this.editingSubmission?.name) {
      return this.editingSubmission.name;
    }
    const names: Record<string, string> = {
      'envelope-cards': 'Sobre Interactivo & Cards Deslizables',
      'classic-vertical': 'Clásica Editorial Vertical',
      'modern-minimal': 'Glamour Moderno & Minimal',
      'template-3': 'Glamour Moderno & Minimal'
    };
    return names[this.templateKey] || this.templateKey || 'Plantilla';
  }

  @Output() draftSaved = new EventEmitter<string>();
  @Output() configure = new EventEmitter<void>();

  get live(): boolean { return !this.editingSubmission && !!this.templateKey; }
  get invitationId(): string { return this.invitation?._id || this.invitation?.id || ''; }
  state?: TextDraftState;
  syncing = false;
  historyOpen = false;
  label = '';
  statusLabel = 'Cargando borrador…';
  private saveTimer?: ReturnType<typeof setTimeout>;
  private stopped = false;
  private dirty = false;
  private lastSaved = '';
  private fields = new Map<string, HTMLElement>();
  private fieldDefaults = new Map<string, string>();
  private remote = new Map<string, string>();

  private loadTextState(): void {
    if (!this.live) { this.setupPreviewUrl(); return; }
    if (!this.invitationId || this.state || this.syncing) return;
    this.syncing = true;
    this.apiService.textDraft(this.invitationId, this.templateKey).subscribe({
      next: state => {
        if (this.stopped) return;
        this.syncing = false;
        if (!this.invitation || state.template !== this.templateKey || state.revision !== this.invitation.updatedAt) {
          this.conflict = true;
          this.statusLabel = 'La invitación cambió. Recarga antes de editar.';
          return;
        }
        this.setSavedState(state);
        this.setupPreviewUrl();
      },
      error: err => {
        this.syncing = false;
        this.statusLabel = err.status === 409 ? 'La plantilla cambió. Recarga antes de editar.'
          : 'Sin conexión al borrador de tu cuenta.';
      }
    });
  }

  private setSavedState(state: TextDraftState): void {
    this.state = state;
    this.remote = new Map(state.entries);
    this.lastSaved = JSON.stringify(state.entries);
    this.statusLabel = state.entries.length ? 'Guardado en tu cuenta' : 'Sin cambios de texto';
  }

  private registerFields(doc: Document): void {
    for (const field of Array.from(doc.querySelectorAll<HTMLElement>('[data-text-key]'))) {
      const key = field.dataset['textKey']!;
      if (this.fields.get(key) === field) continue;
      if (field.closest('button,svg,form,audio,video,[aria-live],[role=timer]') ||
          field.querySelector('input,select,button,textarea,a,img,svg,[data-text-key]')) continue;
      this.fields.set(key,field);
      this.fieldDefaults.set(key,field.textContent || '');
      const saved = this.pendingText.get(key) ?? this.remote.get(key);
      if (saved !== undefined && field.textContent !== saved) field.textContent = saved;
    }
  }

  private replaceDraft(entries: TextEntry[]): void {
    const next = new Map(entries);
    const keys = new Set([...this.pendingText.keys(), ...this.remote.keys(), ...next.keys()]);
    this.pendingText.clear();
    for (const key of keys) {
      const value = next.get(key) ?? this.fieldDefaults.get(key) ?? '';
      const field = this.fields.get(key);
      if (field) field.textContent = value;
      this.pendingText.set(key, value);
    }
    this.remote = next;
    this.dirty = true;
    this.cacheDraft();
  }

  private scheduleSync(): void {
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.dirty = true;
    if (!this.conflict) this.statusLabel = 'Cambios pendientes';
    this.saveTimer = setTimeout(() => this.syncTexts(), 900);
  }

  syncTexts(checkpoint = false): void {
    if (!this.live || !this.state || this.syncing || this.conflict || this.recoverable || this.stopped) return;
    if (this.pendingText.size) this.cacheDraft();
    if (this.conflict) return;
    if (this.saveTimer) clearTimeout(this.saveTimer);
    const entries = Array.from(this.remote.entries()).sort(([a],[b]) => a.localeCompare(b));
    const sent = JSON.stringify(entries);
    if (!checkpoint && this.lastSaved === sent) {
      this.dirty = false;
      this.clearDraft();
      this.pendingText.clear();
      this.draftNotice = '';
      this.statusLabel = 'Guardado en tu cuenta';
      if (this.exitToSettings) this.configure.emit();
      else if (this.exitAfterSave) this.close.emit();
      return;
    }
    this.syncing = true;
    this.dirty = false;
    this.statusLabel = checkpoint ? 'Guardando versión…' : 'Guardando…';
    const base = this.state.revision;
    this.apiService.storeTextDraft(this.invitationId, {
      template:this.templateKey, revision:base, entries, checkpoint, label:checkpoint ? this.label.trim() : ''
    }).subscribe({
      next: result => {
        this.syncing = false;
        if (!result.revision || result.template !== this.templateKey || result.revision === base) {
          this.dirty = true;
          this.exitToSettings = this.exitAfterSave = false;
          this.statusLabel = 'Sin confirmación del servidor';
          return;
        }
        this.lastSaved = sent;
        this.state = result;
        this.baselineVersion = JSON.stringify([result.revision, this.editingSubmission?.submittedAt]);
        if (this.invitation) {
          this.invitation.updatedAt = result.revision;
          if (result.shared) Object.assign(this.invitation.content, result.shared);
        }
        if (!this.dirty && result.shared && Object.keys(result.shared).length) {
          this.remote = new Map(result.entries);
          for (const [key,value] of result.entries) {
            const field = this.fields.get(key);
            if (field && field.textContent !== value) field.textContent = value;
          }
          this.lastSaved = JSON.stringify([...this.remote.entries()].sort(([a],[b])=>a.localeCompare(b)));
        }
        this.draftSaved.emit(result.revision);
        if (checkpoint) this.label = '';
        if (this.dirty) {
          this.cacheDraft();
          if (!this.stopped) this.scheduleSync();
        } else {
          this.clearDraft();
          this.pendingText.clear();
          this.draftNotice = '';
          this.statusLabel = checkpoint ? 'Versión guardada' : 'Textos guardados automáticamente';
          if (this.exitToSettings && !this.stopped) this.configure.emit();
          else if (this.exitAfterSave && !this.stopped) this.close.emit();
        }
      },
      error: err => {
        this.syncing = this.exitToSettings = this.exitAfterSave = false;
        this.dirty = true;
        this.conflict = err.status === 409;
        if (this.conflict) this.draftNotice = 'Tu copia sigue disponible para descargar.';
        if (!this.conflict && this.draftVersion) this.draftNotice = 'Copia local pendiente. Puedes reintentar o descargarla.';
        this.statusLabel = this.conflict ? 'Otra sesión guardó antes. Descarga tus cambios antes de recargar.'
          : err.status === 413 ? 'Los textos superan el límite. Acorta el contenido o descarga tu copia.'
          : 'No se guardó en tu cuenta';
      }
    });
  }

  private exitAfterSave = false;
  private exitToSettings = false;

  leaveTexts(settings = false): void {
    if (this.syncing || this.saving) return;
    if (this.live && this.dirty && !this.conflict) {
      this.exitToSettings = settings;
      this.exitAfterSave = !settings;
      this.syncTexts();
      return;
    }
    if (this.exitAfterSave || this.exitToSettings) this.exitAfterSave = this.exitToSettings = false;
    if (settings && !this.conflict && !this.recoverable) this.configure.emit();
    else this.onClose();
  }

  restoreVersion(version: TextDraftState['versions'][number]): void {
    if (this.syncing || this.recoverable || this.conflict || !this.iframeLoaded || this.dirty) return;
    if ([...this.remote.keys(),...version.entries.map(([key])=>key)].some(key=>!this.fields.get(key)?.isConnected)) {
      this.draftNotice = 'Faltan secciones por cargar. Abre la invitación antes de restaurar.';
      return;
    }
    if (!window.confirm('¿Recuperar esta versión? Conservaremos el borrador actual en el historial.')) return;
    this.replaceDraft(version.entries);
    this.historyOpen = false;
    this.label = 'Restaurada: ' + version.label.slice(0, 46);
    this.syncTexts(true);
  }

  get hasPendingTexts(): boolean { return this.dirty; }
  retryTexts(): void { if (!this.state) this.loadTextState(); else this.syncTexts(); }

  private frameUrl = '';
  private draftKey = '';
  private draftVersion = '';
  private baselineVersion = '';
  private pendingText = new Map<string, string>();
  private draftDoc?: Document;
  draftNotice = '';
  conflict = false;
  recoverable = false;

  // The iframe has its own JS realm; notify Angular in the parent window.
  private readonly captureInput = (event: Event) => this.zone.run(() => this.recordInput(event));

  private recordInput(event: Event): void {
    const el = (event.target as HTMLElement)?.closest?.('[data-text-key]');
    if (!el || this.saving || this.recoverable) return;
    const key = el.getAttribute('data-text-key')!;
    if (this.live) {
      if (this.fields.get(key) !== el) return;
      const value = el.textContent || '';
      if (value === this.fieldDefaults.get(key) && !this.state?.entries.some(([k])=>k===key)) this.remote.delete(key);
      else this.remote.set(key, value);
      this.pendingText.set(key, value);
      this.cacheDraft();
      this.scheduleSync();
      return;
    }
    if (!this.draftKey) {
      this.draftNotice = 'Sin copia local. Mantén abierta la edición hasta enviarla.';
      return;
    }
    if (el.innerHTML.trim() === this.originalTexts[key]) this.pendingText.delete(key);
    else this.pendingText.set(key, el.innerHTML);
    this.cacheDraft();
  }

  private releaseDocument(): void {
    this.mutationObserver?.disconnect();
    this.draftDoc?.removeEventListener('input', this.captureInput, true);
    this.draftDoc = undefined;
  }

  private cacheDraft(): void {
    if (!this.draftKey || this.recoverable || this.conflict) return;
    try {
      const latest = localStorage.getItem(this.draftKey) || '';
      if (latest !== this.draftVersion) {
        this.exitToSettings = this.exitAfterSave = false;
        this.conflict = true;
        this.draftNotice = 'Hay otra versión en este navegador. Copia tus cambios antes de volver a abrir.';
        return;
      }
      if (!this.pendingText.size) {
        this.clearDraft();
        this.draftNotice = '';
        return;
      }
      const json = JSON.stringify({ version: this.baselineVersion, time: Date.now(), edits: [...this.pendingText] });
      localStorage.setItem(this.draftKey, json);
      this.draftVersion = json;
      this.draftNotice = this.live ? '' : 'Borrador en este navegador';
    } catch {
      this.draftNotice = 'No se pudo guardar la copia local. Mantén abierto el editor.';
    }
  }

  private clearDraft(): void {
    try {
      if (this.draftKey && this.draftVersion && localStorage.getItem(this.draftKey) === this.draftVersion) {
        localStorage.removeItem(this.draftKey);
      }
      this.draftVersion = '';
    } catch { /* The server response does not depend on browser storage. */ }
  }

  private checkDraft(): void {
    const owner = this.invitation?.owner;
    const id = this.invitation?._id || this.invitation?.id;
    this.draftNotice = '';
    this.conflict = this.recoverable = false;
    this.pendingText.clear();
    this.draftVersion = this.draftKey = '';
    if (!owner || typeof owner !== 'string' || !id || !this.invitation?.updatedAt) return;
    const sub = this.cleanBase ? '' : (this.editingSubmission?._id || this.editingSubmission?.id);
    this.draftKey = 'velisse:live:v1:' + [owner,id,this.templateKey,sub || 'base'].map(encodeURIComponent).join(':');
    this.baselineVersion = JSON.stringify([this.invitation.updatedAt, this.editingSubmission?.submittedAt]);
    try {
      this.draftVersion = localStorage.getItem(this.draftKey) || '';
      if (!this.draftVersion) return;
      const draft = JSON.parse(this.draftVersion);
      if (!Number.isFinite(draft.time) || Date.now() - draft.time > 7 * 86400000) {
        this.clearDraft();
        return;
      }
      if (!Array.isArray(draft.edits) || !draft.edits.every((row: unknown) =>
        Array.isArray(row) && row.length === 2 && row.every(value => typeof value === 'string'))) {
        throw new Error('Copia de textos no válida');
      }
      if (this.live && draft.edits.every(([key,value]: TextEntry) => this.remote.get(key) === value)) {
        this.clearDraft();
        return;
      }
      this.recoverable = true;
      this.conflict = draft.version !== this.baselineVersion;
      if (this.live) this.statusLabel = 'Copia local pendiente';
      this.draftNotice = this.conflict ? 'La versión cambió. Revisa tu copia antes de descartarla.' : 'Hay textos sin enviar en este navegador.';
    } catch {
      this.recoverable = this.conflict = !!this.draftVersion;
      this.draftNotice = 'No se pudo leer el borrador de este navegador.';
    }
  }

  private enableEditing(): void {
    this.draftDoc?.querySelectorAll<HTMLElement>('[contenteditable="false"][data-text-key]').forEach(el => {
      if (!this.live || this.fields.get(el.dataset['textKey']!) === el) el.setAttribute('contenteditable','true');
    });
  }

  restoreTexts(): void {
    if (!this.recoverable || this.conflict || !this.draftDoc) return;
    const doc = this.draftDoc;
    const changes = new Map<string, string>(JSON.parse(this.draftVersion).edits);
    const fields = Array.from(doc.querySelectorAll<HTMLElement>('[data-text-key]'));
    const byKey = new Map(fields.map(el => [el.dataset['textKey'], el]));
    const entries = Array.from(changes, ([key, html]) => ({ el: byKey.get(key), html }));
    if (entries.some(({el,html}) => !el || typeof html !== 'string')) {
      this.draftNotice = 'Faltan secciones por cargar. Intenta recuperar de nuevo o descarga la copia.';
      return;
    }
    if (this.live) {
      if (Array.from(changes.keys()).some(key => !this.fields.has(key))) {
        this.draftNotice = 'El diseño cambió. Descarga tu copia para revisar los textos.';
        return;
      }
      this.recoverable = false;
      this.enableEditing();
      const recovered = new Map(this.remote);
      for (const [key, value] of changes) {
        if (value === this.fieldDefaults.get(key)) recovered.delete(key);
        else recovered.set(key, value);
      }
      this.replaceDraft(Array.from(recovered));
      this.scheduleSync();
      return;
    }
    for (const {el,html} of entries) {
      if (el?.isConnected) el.innerHTML = this.sanitizer.sanitize(SecurityContext.HTML, html) ?? '';
    }
    this.enableEditing();
    this.pendingText = changes;
    this.recoverable = false;
    this.cacheDraft();
  }

  downloadTexts(): void {
    const a = document.createElement('a');
    const copy = this.pendingText.size ? JSON.stringify({edits:[...this.pendingText]}) : this.draftVersion;
    a.href = URL.createObjectURL(new Blob([copy], {type:'application/json'}));
    a.download = 'velisse-textos.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  discardTexts(): void {
    if (!this.recoverable || !window.confirm('¿Descartar la copia de texto de este navegador?')) return;
    this.clearDraft();
    this.checkDraft();
    if (!this.recoverable) {
      this.enableEditing();
      if (this.live && this.state) this.setSavedState(this.state);
    }
  }


  openTextPreview(): void {
    if (!this.state || this.syncing || this.conflict || this.recoverable || this.hasPendingTexts) return;
    const url = draftPreviewUrl(this.invitationId, {
      tpl: this.templateKey, mode: 'texts', device: this.previewViewport, tab: 'plans', page: 'Textos'
    });
    if (!window.open(url, '_blank')) this.showToast('Permite las ventanas emergentes para abrir la vista previa.', 'error');
  }

  private setupPreviewUrl(): void {
    if (this.invitationId) {
      let url = draftPreviewUrl(this.invitationId, { tpl: this.templateKey, editMode: 'true', mode: 'texts' });
      if (this.live) url += '&clean=1';
      else if (this.cleanBase) {
        url += '&clean=1';
      } else if (this.editingSubmission?.id || this.editingSubmission?._id) {
        url += `&subId=${this.editingSubmission.id || this.editingSubmission._id}`;
      }
      if (url === this.frameUrl) return;
      this.releaseDocument();
      this.frameUrl = url;
      this.iframeLoaded = false;
      this.previewUrl = this.sanitizer.bypassSecurityTrustResourceUrl(url);
    }
  }

  /**
   * When iframe loads, inject contenteditable styling and enable inline editing
   * on all text elements so the user can click and write directly like in Word.
   * Also tags elements with data-text-key for tracking changes.
   */
  // The initial about:blank load can fire synchronously while Angular creates the view.
  onFrameReady(iframe: HTMLIFrameElement): void {
    const loaded = iframe.contentDocument;
    if (!loaded || loaded.URL === 'about:blank') return;
    Promise.resolve().then(() => {
      if (iframe.isConnected && iframe.contentDocument === loaded && this.iframeElement?.nativeElement === iframe) {
        this.onIframeLoad(iframe);
      }
    });
  }

  onIframeLoad(iframe: HTMLIFrameElement): void {
    this.releaseDocument();
    this.iframeLoaded = false;
    try {
      const doc = iframe.contentDocument || iframe.contentWindow?.document;
      if (!doc) return;
      this.draftDoc = doc;
      this.fields.clear();
      this.fieldDefaults.clear();
      this.checkDraft();
      doc.addEventListener('input', this.captureInput, true);

      // 1. Inject styling for inline editing
      const styleId = 'vte-inline-edit-styles';
      if (!doc.getElementById(styleId)) {
        const style = doc.createElement('style');
        style.id = styleId;
        style.innerHTML = `
          [contenteditable="true"] {
            outline: 1px dashed transparent !important;
            transition: all 0.15s ease !important;
            cursor: text !important;
            border-radius: 4px !important;
            min-height: 1em !important;
          }
          [contenteditable="true"]:hover {
            outline: 2px dashed #b67b4b !important;
            background: rgba(182, 123, 75, 0.09) !important;
          }
          [contenteditable="true"]:focus {
            outline: 2px solid #b67b4b !important;
            background: rgba(182, 123, 75, 0.16) !important;
            box-shadow: 0 0 10px rgba(182, 123, 75, 0.3) !important;
          }
        `;
        doc.head.appendChild(style);
      }

      // 2. Tag elements with data-text-key and make them editable
      const makeTextsEditable = () => {
        // First tag elements with stable keys using the overlay service
        this.textOverlay.tagEditableElements(doc);
        if (this.live) this.registerFields(doc);

        const selectors = [
          'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
          'p', 'span:not(.nw-dot):not(.nw-pill)', 'li',
          'blockquote', 'strong', 'em',
          '.nw-pub-headline', '.nw-pub-subheadline',
          '.nw-sec-card-title', '.nw-sec-card-desc',
          '.card-title', '.card-body',
          '.env-title', '.env-sub',
          '.headline-modern', '.title-modern',
          '.timeline-content h4', '.timeline-content p'
        ].join(', ');

        const elements = this.live ? Array.from(this.fields.values()) : Array.from(doc.querySelectorAll(selectors));
        elements.forEach(el => {
          if (
            (!this.live || this.fields.get(el.getAttribute('data-text-key')!) === el) &&
            el.tagName !== 'BUTTON' &&
            el.tagName !== 'INPUT' &&
            el.tagName !== 'SELECT' &&
            el.tagName !== 'TEXTAREA' &&
            !el.closest('button') &&
            !el.closest('svg') &&
            !el.classList.contains('nw-pill') &&
            !el.classList.contains('vte-pill-tag')
          ) {
            el.setAttribute('contenteditable', String(!this.recoverable && !this.saving));
            el.setAttribute('spellcheck', 'false');
          }
        });
      };

      makeTextsEditable();

      // Establish the baseline before the first keystroke, including async sections.
      this.originalTexts = this.textOverlay.extractTexts(doc);
      this.iframeLoaded = true;

      // Prevent link navigation on editable text click
      doc.addEventListener('click', (e: MouseEvent) => {
        const target = e.target as HTMLElement;
        if (target && target.isContentEditable && target.tagName === 'A') {
          e.preventDefault();
        }
      }, true);

      // 3. Observe mutations
      this.mutationObserver = new MutationObserver(records => {
        if (!records.some(record => Array.from(record.addedNodes).some(node => node.nodeType === 1))) return;
        makeTextsEditable();
        const current = this.textOverlay.extractTexts(doc);
        for (const key of Object.keys(current)) {
          if (!(key in this.originalTexts)) this.originalTexts[key] = current[key];
        }
      });
      if (doc.body) this.mutationObserver.observe(doc.body, { childList: true, subtree: true });

    } catch (err) {
      console.warn('Iframe inline edit setup:', err);
    }
  }

  onClose(): void {
    if (this.saving) return;
    if (!this.recoverable && this.draftNotice && (!this.draftVersion || this.conflict)
        && !window.confirm('No hay una copia segura de todos los cambios. ¿Cerrar de todos modos?')) return;
    this.close.emit();
  }

  submitForReview(): void {
    if (this.live) return;
    if (!this.invitation || this.saving || !this.iframeLoaded || this.recoverable || this.conflict) return;
    if (this.pendingText.size) this.cacheDraft();
    if (this.conflict) return;
    this.saving = true;

    let editedTexts: Record<string, string> = {};
    let htmlCode = '';
    const cssCode = this.editingSubmission?.cssCode || '';

    try {
      const iframe = this.iframeElement?.nativeElement;
      const doc = iframe?.contentDocument || iframe?.contentWindow?.document;
      if (doc) {
        // Extract current texts from tagged elements
        const currentTexts = this.textOverlay.extractTexts(doc);
        if (!Object.keys(currentTexts).length) throw new Error('No hay textos disponibles.');
        const previous = this.cleanBase ? {} : this.editingSubmission?.editedTexts;
        editedTexts = { ...previous, ...this.textOverlay.diffTexts(this.originalTexts, currentTexts) };

        // The review service also needs an HTML snapshot.
        const clone = doc.documentElement.cloneNode(true) as HTMLElement;
        const editStyle = clone.querySelector('#vte-inline-edit-styles');
        if (editStyle) editStyle.remove();
        clone.querySelectorAll('[contenteditable]').forEach(el => el.removeAttribute('contenteditable'));
        clone.querySelectorAll('[spellcheck]').forEach(el => el.removeAttribute('spellcheck'));
        clone.querySelectorAll('script').forEach(s => s.remove());
        clone.querySelectorAll('[src]').forEach(el => {
          const src = el.getAttribute('src');
          if (src && src.startsWith('unsafe:')) {
            el.setAttribute('src', src.replace(/^unsafe:/, ''));
          }
        });
        htmlCode = (clone.outerHTML || '')
          .replace(/unsafe:data:image\/svg\+xml/gi, 'data:image/svg+xml');
      }
    } catch {
      htmlCode = '';
    }

    if (!htmlCode) {
      this.saving = false;
      this.showToast('No se pudo leer la invitación. No se envió a revisión.', 'error');
      return;
    }

    const invId = this.invitation._id || this.invitation.id || '';
    const eventObj = this.event;

    let submissionName = this.editingSubmission?.name;
    if (!submissionName) {
      const timeStr = new Date().toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
      submissionName = `Edición — ${this.templateDisplayName} (${timeStr})`;
    }

    const payload: Partial<CustomTemplateSubmission> = {
      ...(this.editingSubmission || {}),
      id: this.editingSubmission?.id || (this.editingSubmission as any)?._id,
      eventId: typeof this.invitation.event === 'string' ? this.invitation.event : (this.invitation.event as any)?._id,
      eventTitle: eventObj?.title || 'Evento Especial',
      eventSlug: this.invitation.slug,
      eventType: eventObj?.type || 'otro',
      invitationId: invId,
      name: submissionName,
      description: `Edición visual de textos en vivo directamente sobre la plantilla "${this.templateDisplayName}".`,
      htmlCode,
      cssCode,
      notes: `Plantilla base: ${this.templateKey}. Editada en modo Word interactivo.`,
      sourceTemplateKey: this.templateKey,
      editedTexts,
      status: 'pending'
    };

    this.apiService.submitCustomTemplate(payload, { requireServer: true }).subscribe({
      next: () => {
        this.clearDraft();
        this.submitted.emit();
        this.close.emit();
      },
      error: (err) => {
        this.saving = false;
        this.enableEditing();
        if (err?.status === 409) {
          this.conflict = true;
          this.draftNotice = 'Otra sesión guardó antes. Descarga tus cambios y vuelve a abrir la versión reciente.';
        }
        this.showToast(err?.status === 409
          ? 'Otra sesión guardó antes. Conserva tus cambios y revisa la versión nueva antes de enviar.'
          : 'No se envió a revisión. Tus cambios siguen aquí. Vuelve a intentarlo.', 'error');
      }
    });
  }

  private showToast(message: string, type: 'success' | 'error' = 'success'): void {
    this.toastMessage = message;
    this.toastType = type;
    if (this.toastTimeout) clearTimeout(this.toastTimeout);
    this.toastTimeout = setTimeout(() => {
      this.toastMessage = '';
    }, 3800);
  }
}
