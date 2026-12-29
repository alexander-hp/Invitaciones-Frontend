import { of, throwError } from 'rxjs';
import { NewInvitationSectionsComponent } from './new-invitation-sections.component';

describe('Guardado de secciones',()=>{
  async function setup(){
    const invitation={id:'inv',event:'e',updatedAt:'v1',accessMode:'specific_users',content:{
      accessScreen:{enabled:true,requirePin:true},sectionSettings:{story:true},
      visualDesignDraft:{sections:[{title:'Entrada'}]}
    }};
    const event={id:'e',updatedAt:'e1',externalContent:{songRequestSettings:{enabled:true,maxRequestsPerGuest:7,requireApproval:true}}};
    const api={
      listInvitations:()=>of({invitations:[invitation]}),
      getEvent:()=>of({event}),
      getPaymentStatus:()=>of({}),
      saveEditorDraft:jasmine.createSpy().and.callFake(()=>of({invitation:{...invitation,updatedAt:'v2'}})),
      updateEditorSchedule:jasmine.createSpy().and.returnValue(of({event}))
    };
    const navigate=jasmine.createSpy();
    const page=new NewInvitationSectionsComponent({snapshot:{paramMap:{get:()=>'inv'}}} as any,{navigate} as any,api as any,
      {resolvePlanDefinition:()=>({}),hasFeature:()=>true} as any);
    await page.load();
    return {page,api,navigate};
  }

  it('solo reconoce el recibo de textos si coincide la revisión de la invitación',async()=>{
    const before=history.state;
    try {
      history.replaceState({savedRevision:'v0',invitationId:'inv'},'');
      expect((await setup()).page.message).toBe('');
      history.replaceState({savedRevision:'v1',invitationId:'inv'},'');
      expect((await setup()).page.message).toContain('automáticamente');
      expect((await setup()).page.message).toBe('');
    } finally { history.replaceState(before,''); }
  });

  it('no abandona las secciones si falla el guardado antes de la guía',async()=>{
    const {page,api,navigate}=await setup();
    page.toggle('story');
    api.saveEditorDraft.and.returnValue(throwError(()=>({status:500})));
    await page.continueToEvent();
    expect(page.dirty).toBeTrue();
    expect(navigate).not.toHaveBeenCalled();
    api.saveEditorDraft.and.returnValue(of({invitation:{updatedAt:'v2'}}));
    await page.continueToEvent();
    expect(navigate).toHaveBeenCalledOnceWith(['/new/events','e'],{queryParams:{tab:'info',guide:'inv',from:'modules'}});
  });

  it('guarda acceso y contenido sin modificar datos del evento',async()=>{
    const {page,api}=await setup();
    spyOn(window,'confirm').and.returnValue(true);
    page.toggle('access');
    page.toggle('story');
    expect(page.dirty).toBeTrue();
    expect(await page.save()).toBeTrue();
    const payload=api.saveEditorDraft.calls.first().args[2];
    expect(payload.accessMode).toBe('public');
    expect(payload.content.accessScreen.requirePin).toBeTrue();
    expect(payload.content.sectionSettings.story).toBeFalse();
    expect(payload.content.visualDesignDraft.sections[0].title).toBe('Entrada');
    expect(api.updateEditorSchedule).not.toHaveBeenCalled();
    expect(page.dirty).toBeFalse();
  });

  it('respeta la lista personalizada al cancelar la apertura',async()=>{
    const {page}=await setup();
    spyOn(window,'confirm').and.returnValue(false);
    page.toggle('access');
    expect(page.invitation?.accessMode).toBe('specific_users');
    expect(page.dirty).toBeFalse();
  });

  it('reintenta solo el DJ tras un fallo parcial y conserva los límites del evento',async()=>{
    const {page,api}=await setup();
    const retry=api.updateEditorSchedule.and.returnValues(throwError(()=>({status:500})),of({event:{updatedAt:'e2'}}));
    page.toggle('songRequests');
    expect(await page.save()).toBeFalse();
    expect(page.dirty).toBeTrue();
    expect(await page.save()).toBeTrue();
    expect(page.dirty).toBeFalse();
    expect(api.saveEditorDraft).toHaveBeenCalledTimes(1);
    expect(retry.calls.mostRecent().args).toEqual(['e',{revision:'e1',songRequestSettings:{enabled:false,maxRequestsPerGuest:7,requireApproval:true}}]);
  });
});
