import { ElementRef } from '@angular/core';
import { of, throwError } from 'rxjs';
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
    iframe.remove();
  });

  function change(index: number, value: string): void {
    const field = doc.querySelectorAll('p')[index];
    field.textContent = value;
    field.dispatchEvent(new Event('input', {bubbles: true}));
  }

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
