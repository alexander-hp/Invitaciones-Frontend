import { InvitationModel } from '../core/models';
import { coverSample, invitationWithCover, templateCover } from './template-cover';

describe('Portadas de invitaciones', () => {
  const draft = {content:{coverImageUrl:''}} as InvitationModel;

  it('cambia la portada con la plantilla sin modificar el borrador', () => {
    const wedding = invitationWithCover(draft, 'template-boda');
    const xv = invitationWithCover(draft, 'xv');
    expect(wedding.content.coverImageUrl).toBeTruthy();
    expect(xv.content.coverImageUrl).not.toBe(wedding.content.coverImageUrl);
    expect(draft.content.coverImageUrl).toBe('');
  });

  it('respeta la foto elegida y vuelve al fondo cuando se quita', () => {
    const edit = {content:{coverImageUrl:'foto.jpg'}} as InvitationModel;
    expect(invitationWithCover(edit,'classic-vertical')).toBe(edit);
    edit.content.coverImageUrl = '';
    expect(invitationWithCover(edit,'classic-vertical').content.coverImageUrl).toBe(templateCover('classic-vertical'));
  });

  it('conserva la primera foto del jardín, los fondos animados y los diseños propios', () => {
    const garden = {content:{gallery:['foto.jpg']}} as InvitationModel;
    expect(invitationWithCover(garden, 'boda-jardin-imperial').content.coverImageUrl).toBe('foto.jpg');
    expect(coverSample({template:'boda-rosas'})).toContain('intro-poster.jpg');
    for (const key of ['visual-builder','custom-html','boda-rosas','boda-villa-perle','sin-registro']) {
      expect(invitationWithCover(draft, key)).toBe(draft);
    }
  });
});
