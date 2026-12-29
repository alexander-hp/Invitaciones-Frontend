import { Component, ElementRef, EventEmitter, HostListener, Input, OnChanges, OnDestroy, Output, ViewChild } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { draftPreviewUrl } from '../../core/draft-preview';
import { InvitationModel, EventModel } from '../../core/models';

@Component({
  selector:'app-live-template',
  template: `
    <div class="tools">
      <strong>Vista en vivo</strong>
      <button type="button" aria-label="Celular" title="Celular" [attr.aria-pressed]="!wide" (click)="wide=false"><lucide-icon name="smartphone" [size]="18"></lucide-icon></button>
      <button type="button" aria-label="Escritorio" title="Escritorio" [attr.aria-pressed]="wide" (click)="wide=true"><lucide-icon name="monitor" [size]="18"></lucide-icon></button>
      <button type="button" aria-label="Recargar" title="Recargar" (click)="reload()"><lucide-icon name="redo-2" [size]="16"></lucide-icon></button>
    </div>
    <div class="stage" #stage>
      <iframe #frame [src]="url" title="Vista en vivo de la plantilla" [style.width.px]="frameWidth"
        [style.height.px]="frameHeight" [style.transform]="'scale('+scale+')'"></iframe>
      <span class="loading" *ngIf="!ready" role="status">{{failed ? 'Vista no disponible. Pulsa recargar.' : 'Preparando la plantilla…'}}</span>
    </div>
    <div class="tools actions">
      <button type="button" (click)="full.emit()" [disabled]="busy"><lucide-icon name="eye" [size]="17"></lucide-icon> Vista completa</button>
    </div>
  `,
  styleUrls:['./live-template.component.css']
})
export class LiveTemplateComponent implements OnChanges, OnDestroy {
  @Input() invitation!: InvitationModel;
  @Input() event?: EventModel;
  @Input() active = '';
  @Input() change = 0;
  @Input() texts = '';
  @Input() busy = false;
  @Output() full = new EventEmitter<void>();
  @ViewChild('frame') frame?:ElementRef<HTMLIFrameElement>;
  @ViewChild('stage') set stage(ref:ElementRef<HTMLElement>) {
    this.observer = new ResizeObserver(([entry]) => {
      this.width = entry.contentRect.width;
      this.height = entry.contentRect.height;
    });
    this.observer.observe(ref.nativeElement);
  }
  private observer?:ResizeObserver;
  private width=390;
  private height=620;
  wide=false;
  get frameWidth(){return this.wide ? 1180 : Math.min(390,Math.max(320,this.width));}
  get scale(){return Math.min(1,this.width/this.frameWidth);}
  get frameHeight(){return Math.ceil(this.height/(this.scale || 1));}
  url?: SafeResourceUrl;
  ready=false;
  failed=false;
  private delay?:ReturnType<typeof setTimeout>;
  private timeout?:ReturnType<typeof setTimeout>;
  private source='';
  constructor(private sanitizer:DomSanitizer){}

  ngOnChanges():void {
    const id = this.invitation._id || this.invitation.id || '';
    const url = draftPreviewUrl(id,{tpl:this.invitation.content.template,mode:'template'})+'&studio=1&texts='+encodeURIComponent(this.texts);
    if (this.source !== url) { this.source=url; this.reload(); }
    else if (this.ready) {
      clearTimeout(this.delay);
      this.delay=setTimeout(()=>this.update(),120);
    }
  }

  reload():void {
    this.failed=this.ready=false;
    this.url=this.sanitizer.bypassSecurityTrustResourceUrl(this.source+'&_v='+Date.now());
    clearTimeout(this.timeout);
    this.timeout=setTimeout(()=>this.failed=!this.ready,15000);
  }

  @HostListener('window:message',['$event'])
  receive(event:MessageEvent):void {
    if (event.origin!==location.origin || !this.frame || event.source!==this.frame.nativeElement.contentWindow) return;
    if (event.data?.type==='STUDIO_READY') {
      clearTimeout(this.timeout);
      this.ready=true;
      this.update();
    }
  }

  private update():void {
    const {content,rsvpSettings}=this.invitation;
    const {visualDesign,visualDesignDraft,customHtml,privateAlbum,accessScreen,...fields}=content;
    const event={title:this.event?.title,date:this.event?.date,time:this.event?.time};
    this.frame?.nativeElement.contentWindow?.postMessage({type:'STUDIO_PATCH',fields,rsvpSettings,event},location.origin);
  }

  ngOnDestroy():void {
    this.observer?.disconnect();
    clearTimeout(this.timeout);
    clearTimeout(this.delay);
  }
}
