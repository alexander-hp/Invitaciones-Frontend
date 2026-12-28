import { fakeAsync, tick } from '@angular/core/testing';
import { PlanPermissionsService } from '../../../../core/plan-permissions.service';
import { CustomTemplateSubmission } from '../../../../core/models';
import { EditorPlansTabComponent } from './editor-plans-tab.component';

describe('EditorPlansTabComponent catalog', () => {
  let component: EditorPlansTabComponent;

  beforeEach(() => {
    component = new EditorPlansTabComponent({} as any, {} as any, {} as any, new PlanPermissionsService({} as any));
  });

  it('filters base templates by name, accent and features', () => {
    component.templateSearch = 'BAUTIZO';
    expect(component.filteredBuiltinTemplates.map(template => template.id)).toEqual(['template-bautizo']);

    component.templateSearch = 'súper lujo';
    expect(component.filteredBuiltinTemplates.some(template => template.id === 'boda-creativa-premium')).toBeTrue();

    component.templateSearch = 'swipe';
    expect(component.filteredBuiltinTemplates.some(template => template.name.includes('Deslizable'))).toBeTrue();
  });

  it('filters personal versions without changing the catalog', () => {
    component.customSubmissions = [
      { name: 'Flores de primavera', description: 'Boda floral', sourceTemplateKey: 'classic-vertical' },
      { name: 'Noche dorada', description: 'Gala' }
    ] as CustomTemplateSubmission[];
    component.templateSearch = 'floral';

    expect(component.filteredCustomSubmissions.map(submission => submission.name)).toEqual(['Flores de primavera']);
    expect(component.customSubmissions.length).toBe(2);
  });

  it('shows a readable name for visual and custom designs', () => {
    expect(component.getBuiltinName('visual-builder')).toBe('Diseño del editor visual');
    expect(component.getBuiltinName('custom-html')).toBe('Diseño personalizado');
  });

  it('keeps the preview empty when the invitation has no selected design', () => {
    component.invitation = {
      id: 'invitation-1',
      slug: 'invitacion-sin-diseno',
      content: {}
    } as any;
    component.hasSelectedDesign = false;

    component.updateLivePreviewUrl();

    expect(component.isBuiltinActive('envelope-cards')).toBeFalse();
    expect(component.activeTemplateDisplayName).toBe('Sin diseño seleccionado');
    expect(component.livePreviewUrl).toBeNull();
  });

  it('solo revela la última plantilla después del ciclo de renderizado', fakeAsync(() => {
    const previous = {visible:false} as any;
    const selected = {visible:false} as any;
    component.frames = [previous,selected];
    component.onIframeLoad(selected);
    component.onIframeLoad(previous);
    expect(component.iframeLoading).toBeTrue();
    tick(1);
    expect(component.iframeLoading).toBeFalse();
    expect(selected.visible).toBeTrue();
    expect(previous.visible).toBeFalse();
    tick(550);
    expect(component.frames).toEqual([selected]);
  }));

  it('cancela una carga al salir del catálogo', fakeAsync(() => {
    const frame = {visible:false} as any;
    component.frames = [frame];
    component.onIframeLoad(frame);
    component.ngOnDestroy();
    tick(1);
    expect(frame.visible).toBeFalse();
  }));
});
