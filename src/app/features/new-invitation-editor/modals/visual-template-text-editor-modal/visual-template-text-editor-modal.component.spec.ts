import { ElementRef } from '@angular/core';
import { of, Subject, throwError } from 'rxjs';
import { ApiService } from '../../../../core/api.service';
import { TemplateTextOverlayService } from '../../../../core/template-text-overlay.service';
import { VisualTemplateTextEditorModalComponent } from './visual-template-text-editor-modal.component';

describe('Edición de textos en vivo', () => {
  let editor: VisualTemplateTextEditorModalComponent;
  let iframe: HTMLIFrameElement;
  let submit: jasmine.Spy;
  let doc: Document;

  beforeEach(() => {
    submit = jasmine.createSpy('submitCustomTemplate').and.returnValue(of({ submission: { id: 'texto' } }));
    editor = new VisualTemplateTextEditorModalComponent({sanitize: (_ctx: number, value: string) => value} as any, { submitCustomTemplate: submit } as any,
      new TemplateTextOverlayService(), {run: (fn: () => void) => fn()} as any);
    editor.invitation = { id: 'prueba', slug: 'demo', owner:'vel04-spec', updatedAt:'v1' } as any;
    iframe = document.createElement('iframe');
    document.body.appendChild(iframe);
    editor.iframeElement = new ElementRef(iframe);
    doc = iframe.contentDocument!;
    doc.body.innerHTML = '<p>Antes</p><p>Segundo</p>';
    editor.onIframeLoad(iframe);
  });

  afterEach(() => {
    editor.ngOnDestroy();
    localStorage.removeItem('velisse:live:v1:vel04-spec:prueba::base');
    localStorage.removeItem('velisse:live:v1:vel04-spec:prueba:demo:base');
    iframe.remove();
  });

  function change(index: number, value: string): void {
    const field = doc.querySelectorAll('p')[index];
    field.textContent = value;
    field.dispatchEvent(new Event('input', {bubbles: true}));
  }

  function liveDraft() {
    editor.templateKey = 'demo';
    editor.state = {template:'demo', revision:'v1', entries:[], versions:[]};
    editor.onIframeLoad(iframe);
    const store = jasmine.createSpy('storeTextDraft');
    (editor as any).apiService.storeTextDraft = store;
    return store;
  }

  it('refleja los campos confirmados en Datos sin modificar el nombre interno del evento', () => {
    const store = liveDraft();
    editor.invitation!.content = {headline:'Anterior'};
    store.and.returnValue(of({...editor.state,revision:'v2',shared:{headline:'Ana y Leo'},entries:[['p__1','Ana y Leo']]}));
    change(0,'Ana y Leo');
    editor.syncTexts();
    expect(editor.invitation!.content.headline).toBe('Ana y Leo');
    expect(editor.statusLabel).toContain('guardados automáticamente');
    change(0,'Antes');
    editor.syncTexts();
    expect(store.calls.mostRecent().args[1].entries).toEqual([['p__1','Antes']]);
  });

  it('no pierde la segunda edición cuando llega la respuesta de la primera', () => {
    const store = liveDraft();
    const first = new Subject<any>();
    store.and.returnValues(first, of({...editor.state, revision:'v3'}));
    change(0, 'Nuevo');
    editor.syncTexts();
    change(1, '');
    first.next({...editor.state, revision:'v2'});
    expect(editor.hasPendingTexts).toBeTrue();
    editor.syncTexts();
    expect(store.calls.mostRecent().args[1]).toEqual(jasmine.objectContaining({
      revision:'v2', entries:[['p__1','Nuevo'],['p__2','']]
    }));
    expect(editor.hasPendingTexts).toBeFalse();
    expect(editor.invitation!.updatedAt).toBe('v3');
    expect(submit).not.toHaveBeenCalled();
  });

  it('mantiene la copia si se corta la red y frena el reintento ante otra sesión', () => {
    const store = liveDraft();
    store.and.returnValues(throwError(() => ({status:0})), throwError(() => ({status:409})));
    change(0, 'Sin conexión');
    editor.syncTexts();
    expect(editor.hasPendingTexts).toBeTrue();
    editor.retryTexts();
    expect(editor.conflict).toBeTrue();
    editor.retryTexts();
    expect(store).toHaveBeenCalledTimes(2);
    expect(localStorage.getItem('velisse:live:v1:vel04-spec:prueba:demo:base')).toContain('Sin conexión');
  });

  it('mantiene las claves al activar la animación de entrada', () => {
    const overlay = new TemplateTextOverlayService();
    doc.body.innerHTML = '<div class="cabecera"><p>Nombre</p></div>';
    overlay.tagEditableElements(doc);
    const key = doc.querySelector('p')!.dataset['textKey'];
    doc.body.innerHTML = '<div class="aos-init cabecera aos-animate"><p>Nombre</p></div>';
    overlay.tagEditableElements(doc);
    expect(doc.querySelector('p')!.dataset['textKey']).toBe(key);
  });

  it('recupera ambas ediciones tras reabrir y conserva una cadena vacía', () => {
    change(0, 'Primera');
    change(1, '');
    doc.body.innerHTML = '<p>Antes</p><p>Segundo</p>';
    editor.onIframeLoad(iframe);
    expect(editor.recoverable).toBeTrue();
    editor.submitForReview();
    expect(submit).not.toHaveBeenCalled();
    editor.restoreTexts();
    expect(doc.querySelector('p')!.textContent).toBe('Primera');
    expect(doc.querySelectorAll('p')[1].textContent).toBe('');
    editor.submitForReview();
    expect(submit.calls.mostRecent().args[0].editedTexts).toEqual({p__1:'Primera', p__2:''});
    expect(localStorage.getItem('velisse:live:v1:vel04-spec:prueba::base')).toBeNull();
  });

  it('bloquea una copia vieja si cambió la invitación y permite conservarla', () => {
    change(0, 'Primera');
    editor.invitation!.updatedAt = 'v2';
    doc.body.innerHTML = '<p>Reciente</p>';
    editor.onIframeLoad(iframe);
    editor.restoreTexts();
    editor.submitForReview();
    expect(editor.conflict).toBeTrue();
    expect(doc.querySelector('p')!.textContent).toBe('Reciente');
    expect(submit).not.toHaveBeenCalled();
    expect(localStorage.getItem('velisse:live:v1:vel04-spec:prueba::base')).toContain('Primera');
  });

  it('no reemplaza ni borra una copia que cambió en otra pestaña', () => {
    change(0, 'Primera');
    const key = 'velisse:live:v1:vel04-spec:prueba::base';
    const other = localStorage.getItem(key)!.replace('Primera', 'Otra sesión');
    localStorage.setItem(key, other);
    change(1, 'Segunda');
    editor.submitForReview();
    expect(editor.conflict).toBeTrue();
    expect(submit).not.toHaveBeenCalled();
    expect(localStorage.getItem(key)).toBe(other);
  });

  it('combina dos textos con los previos, incluso si se vacía uno', () => {
    editor.editingSubmission = { editedTexts: { anterior: 'Guardado' } } as any;
    doc.querySelector('p')!.textContent = 'Nuevo';
    editor.previewViewport = 'mobile';
    doc.querySelectorAll('p')[1].textContent = '';
    editor.submitForReview();
    const [body, options] = submit.calls.mostRecent().args;
    expect(options.requireServer).toBeTrue();
    expect(body.editedTexts).toEqual({ anterior: 'Guardado', p__1: 'Nuevo', p__2: '' });
    expect(body.htmlCode).not.toContain('contenteditable');
  });

  it('no cierra ni anuncia éxito ante un conflicto', () => {
    submit.and.returnValue(throwError(() => ({status: 409})));
    spyOn(editor.close, 'emit');
    spyOn(editor.submitted, 'emit');
    doc.querySelector('p')!.textContent = 'Mi versión';
    editor.submitForReview();
    expect(editor.close.emit).not.toHaveBeenCalled();
    expect(editor.submitted.emit).not.toHaveBeenCalled();
    expect(editor.saving).toBeFalse();
    expect(doc.querySelector('p')!.textContent).toBe('Mi versión');
    expect(editor.toastType).toBe('error');
  });

  it('no manda un comentario vacío si no puede leer la invitación', () => {
    doc.body.replaceChildren();
    editor.submitForReview();
    expect(submit).not.toHaveBeenCalled();
    expect(editor.toastType).toBe('error');
  });

  it('no convierte el rechazo del servidor en una entrega local', () => {
    const http = { post: () => throwError(() => ({status: 503})) };
    const api = new ApiService(http as any);
    api.submitCustomTemplate({name:'Prueba'}, {requireServer:true}).subscribe({
      next: () => fail('Se anunció éxito sin respuesta del servidor'),
      error: err => expect(err.status).toBe(503)
    });
  });
});
