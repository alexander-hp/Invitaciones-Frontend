import { Component, EventEmitter, Input, Output } from '@angular/core';
import { moduleGroups, ModuleRow } from './invitation-modules';

const fold = (s:string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();

@Component({
  selector:'app-invitation-section-panel',
  templateUrl:'./invitation-section-panel.component.html',
  styleUrls:['./invitation-section-panel.component.css']
})
export class InvitationSectionPanelComponent {
  @Input() rows: ModuleRow[] = [];
  @Input() current = '';
  @Input() accessLabel = '';
  @Input() busy = false;
  @Input() allowAccessSwitch = false;
  @Input() closedAccess = false;
  @Output() editSection = new EventEmitter<string>();
  @Output() changeSection = new EventEmitter<string>();

  query = '';
  filter = 'Todas';
  group = -1;
  readonly groups = moduleGroups;
  readonly icons = ['palette','map-pin','users','images'];
  readonly filters = ['Todas','Activas','Ocultas','Editadas','Sin editar','Pendientes'];
  readonly byKey = (_:number,row:ModuleRow)=>row.key;

  get visible(): ModuleRow[] {
    const term = fold(this.query);
    return this.rows.filter(row=>
      (this.group===-1 || row.groupIndex===this.group) &&
      (this.filter==='Todas' || !row.locked && (
        this.filter==='Pendientes' ? row.active && row.progress!=='Completa' && row.progress!=='Predeterminada' :
        this.filter==='Editadas' ? !!row.edited : this.filter==='Sin editar' ? !row.edited :
        row.active===(this.filter==='Activas'))) &&
      fold([row.label,row.hint,this.groups[row.groupIndex].title,row.key==='rsvp'?'asistencia rsvp':''].join(' ')).includes(term));
  }

  reset():void {
    this.filter='Todas';
    this.group=-1;
    this.query='';
  }
}
