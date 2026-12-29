import { fakeAsync,tick } from '@angular/core/testing';
import { jumpToSection,watchSections,sectionName } from './preview-sections';

describe('Navegación de la plantilla',()=>{
  it('normaliza los nombres de sección sin interpretar selectores arbitrarios',()=>{
    expect(sectionName('hero')).toBe('content');
    expect(sectionName('collectiveAlbum')).toBe('guestAlbum');
    expect(sectionName('constructor')).toBe('');
    expect(sectionName('unknown')).toBe('');
  });
  it('sigue bloques altos y no salta a una sección distinta si falta el destino',fakeAsync(()=>{
    const doc=document.implementation.createHTMLDocument();
    const block=doc.createElement('section');
    block.dataset['sectionKey']='story';
    doc.body.appendChild(block);
    spyOn(block,'getBoundingClientRect').and.returnValue(new DOMRect(0,-500,350,2400));
    const jump=spyOn(block,'scrollIntoView');
    const follow=jasmine.createSpy();
    const stop=watchSections(doc,follow);
    doc.dispatchEvent(new Event('scroll'));
    tick(180);
    expect(follow).toHaveBeenCalledWith('story');
    expect(jumpToSection(doc,'locations')).toBeFalse();
    expect(jump).not.toHaveBeenCalled();
    expect(jumpToSection(doc,'story')).toBeTrue();
    stop();
    doc.dispatchEvent(new Event('scroll'));
    tick(180);
    expect(follow).toHaveBeenCalledTimes(1);
  }));
});
