import { Component, HostListener, Injectable, OnInit } from '@angular/core';
import { ActivatedRoute, CanDeactivate, Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { EventModel, InvitationModel, PlanDefinition } from '../../core/models';
import { PlanPermissionsService } from '../../core/plan-permissions.service';
import { changeModule, features, moduleActive, moduleLocked, moduleRows, OptionalKey } from '../../shared/invitation-modules';
import { draftPreviewUrl } from '../../core/draft-preview';
import { coverSample } from '../../shared/template-cover';

@Component({
  selector:'app-new-invitation-sections',
  templateUrl:'./new-invitation-sections.component.html',
  styleUrls:['./new-invitation-sections.component.css']
})
export class NewInvitationSectionsComponent implements OnInit {
  invitation?:InvitationModel;
  event?:EventModel;
  plan!:PlanDefinition;
  sidebarOpen=false;
  loading=true;
  saving=false;
  error='';
  message='';
  private base='';
  private initialSong=false;
  private changed=false;
  private originalAccess?:InvitationModel['accessMode'];
  private id='';
  private eventId='';

  constructor(private route:ActivatedRoute, private router:Router, private api:ApiService,
    private permissions:PlanPermissionsService) {}

  ngOnInit():void { void this.load(); }

  async load():Promise<void> {
    this.id=this.route.snapshot.paramMap.get('id') || '';
    this.loading=true;
    this.error='';
    try {
      const {invitations}=await firstValueFrom(this.api.listInvitations());
      const item=invitations.find(i=>(i._id || i.id)===this.id);
      if (!item) {this.error='No encontramos la invitación.'; return;}
      this.eventId=typeof item.event==='string'?item.event:item.event._id || item.event.id || '';
      const [{event},payment]=await Promise.all([
        firstValueFrom(this.api.getEvent(this.eventId)),
        firstValueFrom(this.api.getPaymentStatus(this.eventId)).catch(()=>undefined)
      ]);
      this.event=event;
      this.plan=this.permissions.resolvePlanDefinition(payment?.eventPlanDefinition || payment?.planDefinition || event.plan,this.eventId);
      item.content ||= {};
      this.invitation=item;
      const receipt=history.state;
      if (receipt?.invitationId===this.id && receipt.savedRevision && receipt.savedRevision===item.updatedAt) {
        this.message='Textos guardados automáticamente en tu cuenta';
        history.replaceState({...receipt,savedRevision:null},'');
      }
      this.originalAccess=item.accessMode;
      this.base=this.snapshot();
      this.initialSong=moduleActive('songRequests',item.content,event);
    } catch {
      this.error='No se pudo cargar la invitación. Comprueba tu conexión.';
    } finally {this.loading=false;}
  }

  get cover():string {
    const c=this.invitation!.content;
    return c.coverImageUrl || this.event?.externalContent?.coverImageUrl || coverSample(c);
  }

  get rows() {return moduleRows(this.invitation!.content,this.event,this.plan,this.permissions,this.invitation);}
  get visibleRows() {return this.rows.filter(r=>r.active);}
  get completed() {return this.visibleRows.filter(r=>r.progress==='Completa').length;}
  async preview():Promise<void> {
    if (!this.invitation || this.saving) return;
    const win=window.open('','_blank');
    if (!win) {this.error='Permite ventanas emergentes para abrir la vista previa.';return;}
    if (this.dirty && !await this.save()) {win.close();return;}
    win.location.replace(draftPreviewUrl(this.id,{mode:'template',tab:'sections',page:'Secciones',device:'mobile'}));
  }
  get optional(){return this.rows.filter(r=>!r.mandatory);}
  get active(){return this.optional.filter(r=>r.active).length;}
  get closed(){return ['specific_users','guest_list'].includes(this.invitation?.accessMode || '');}
  get dirty(){return this.changed || this.songChanged;}
  private get songChanged(){return !!this.invitation && this.initialSong!==moduleActive('songRequests',this.invitation?.content,this.event);}
  private payload() {return {content:this.invitation!.content,accessMode:this.invitation!.accessMode};}
  private snapshot(){return JSON.stringify(this.payload());}

  private upgrade(key:string) {
    this.permissions.openUpgradeModal({featureKey:features[key],currentPlan:this.plan,eventId:this.eventId,
      eventTitle:this.event?.title,invitationId:this.id});
  }

  toggle(key:string):void {
    if (!this.invitation || this.saving) return;
    this.message=this.error='';
    if (key==='access') {
      if (!this.closed && moduleLocked(key,this.plan,this.permissions)) return this.upgrade(key);
      if (this.closed && !window.confirm('¿Permitir el acceso a cualquier persona con el enlace? Se conservarán los ajustes de NIP y registro.')) return;
      this.invitation.accessMode=this.closed
        ? (this.originalAccess==='open'?'open':'public')
        : (this.originalAccess==='specific_users'?'specific_users':'guest_list');
    } else {
      if (moduleLocked(key,this.plan,this.permissions)) return this.upgrade(key);
      changeModule(this.invitation.content,key as OptionalKey,!moduleActive(key,this.invitation.content,this.event));
    }
    this.changed=this.base!==this.snapshot();
  }

  async edit(key:string):Promise<void> {
    const row=this.rows.find(r=>r.key===key);
    if (!row || this.saving) return;
    if (row.locked) return this.upgrade(key);
    if (!row.active) this.toggle(key);
    if (!this.dirty || await this.save()) this.goToEditor(key);
  }

  goToEditor(tab='sections'):void {
    this.router.navigate(['/new/invitations',this.id,'editor'],{queryParams:{tab}});
  }

  async continueToEvent():Promise<void> {
    if (this.saving || !this.eventId || (this.dirty && !await this.save())) return;
    this.router.navigate(['/new/events',this.eventId],{queryParams:{tab:'info',guide:this.id,from:'modules'}});
  }

  async save():Promise<boolean> {
    if (!this.invitation || this.saving) return false;
    this.saving=true;
    this.error=this.message='';
    try {
      const draft=this.invitation;
      if (this.changed) {
        const result=await firstValueFrom(this.api.saveEditorDraft(draft,this.base,this.payload()));
        this.invitation=result.invitation;
        this.base=this.snapshot();
        this.originalAccess=this.invitation.accessMode;
        this.changed=false;
      }
      // A retry after a partial save only needs to patch the event settings.
      if (this.songChanged) {
        if (!this.event?.updatedAt) throw new Error('Falta la versión del evento');
        const settings = this.event.externalContent?.songRequestSettings || this.invitation.content.songRequestSettings;
        const enabled=moduleActive('songRequests',this.invitation.content,this.event);
        const change={revision:this.event.updatedAt,songRequestSettings:{...settings,enabled}};
        const {event}=await firstValueFrom(this.api.updateEditorSchedule(this.eventId,change));
        this.event=event;
        this.initialSong=enabled;
      }
      this.message='Cambios guardados';
      return true;
    } catch (e:any) {
      this.error=e?.status===409?'Hay una versión más reciente. Revisa los cambios antes de volver a cargar.':
        !this.changed && this.songChanged?'Falta guardar las peticiones al DJ. Vuelve a intentarlo.':'No se guardaron los cambios. Vuelve a intentarlo.';
      return false;
    } finally {this.saving=false;}
  }

  canLeave():boolean {
    return !this.saving && (!this.dirty || window.confirm('¿Descartar los cambios sin guardar?'));
  }

  @HostListener('window:beforeunload',['$event'])
  beforeUnload(event:BeforeUnloadEvent):void {
    if (this.dirty || this.saving) {event.preventDefault();event.returnValue='';}
  }
}

@Injectable({providedIn:'root'})
export class PendingSectionsGuard implements CanDeactivate<NewInvitationSectionsComponent> {
  canDeactivate(page:NewInvitationSectionsComponent):boolean {return page.canLeave();}
}
