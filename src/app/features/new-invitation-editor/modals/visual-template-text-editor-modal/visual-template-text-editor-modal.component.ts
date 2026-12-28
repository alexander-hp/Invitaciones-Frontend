import { NgZone, SecurityContext, Component, Input, Output, EventEmitter, OnChanges, SimpleChanges, OnDestroy, ViewChild, ElementRef } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { ApiService } from '../../../../core/api.service';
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
      this.setupPreviewUrl();
    }
  }

  ngOnDestroy(): void {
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
      this.draftNotice = 'Borrador en este navegador';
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
      this.recoverable = true;
      this.conflict = draft.version !== this.baselineVersion;
      this.draftNotice = this.conflict ? 'La versión cambió. Revisa tu copia antes de descartarla.' : 'Hay textos sin enviar en este navegador.';
    } catch {
      this.recoverable = this.conflict = !!this.draftVersion;
      this.draftNotice = 'No se pudo leer el borrador de este navegador.';
    }
  }

  private enableEditing(): void {
    this.draftDoc?.querySelectorAll('[contenteditable="false"][data-text-key]').forEach(el => el.setAttribute('contenteditable','true'));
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
    if (!this.recoverable) this.enableEditing();
  }


  private setupPreviewUrl(): void {
    if (this.invitation?.slug) {
      let url = `${window.location.origin}/new/i/${encodeURIComponent(this.invitation.slug)}?tpl=${encodeURIComponent(this.templateKey)}&editMode=true&preview=true`;
      if (this.cleanBase) {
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

        const elements = doc.querySelectorAll(selectors);
        elements.forEach(el => {
          if (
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
