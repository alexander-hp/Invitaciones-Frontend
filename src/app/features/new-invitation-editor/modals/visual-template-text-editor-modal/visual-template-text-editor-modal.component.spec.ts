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
    editor = new VisualTemplateTextEditorModalComponent({} as any, { submitCustomTemplate: submit } as any,
      new TemplateTextOverlayService());
    editor.invitation = { id: 'prueba', slug: 'demo' } as any;
    iframe = document.createElement('iframe');
    document.body.appendChild(iframe);
    editor.iframeElement = new ElementRef(iframe);
    doc = iframe.contentDocument!;
    doc.body.innerHTML = '<p>Antes</p><p>Segundo</p>';
    editor.onIframeLoad(iframe);
  });

  afterEach(() => {
    editor.ngOnDestroy();
    iframe.remove();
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
