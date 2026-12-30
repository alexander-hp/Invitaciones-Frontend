import { LiveTemplateComponent } from './live-template.component';
import { draftPreviewUrl } from '../../core/draft-preview';
import { coverSample } from '../../shared/template-cover';
import { DraftSnapshot, LocalDraft } from '../../core/invitation-draft';
import { invitationChoices } from '../../shared/invitation-choices';
import { moduleGroups, moduleActive, moduleLocked, moduleRows, changeModule, features, optionalKey } from '../../shared/invitation-modules';
import { Component, HostListener, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ApiService, InvitationAccessRequest } from '../../core/api.service';
import { ConfirmDialogService } from '../../core/confirm-dialog.service';
import { PlanPermissionsService } from '../../core/plan-permissions.service';
import { AssetFolder, EventAgendaItem, EventModel, EventPayload, ExternalContent, GuestModel, InvitationAccessMode, InvitationLocation, InvitationModel, PaymentPackage, PlaceSearchResult, PlanDefinition, TemplateModel, CustomTemplateSubmission, SongRequestSettings, VisualInvitationDesign, VisualAccessScreenDesign } from '../../core/models';
import { EditorPlansTabComponent } from './tabs/plans/editor-plans-tab.component';
import { applyTemplateAccessPreset, getTemplateAccessPreset, isLegacyOrMismatchedAccessScreen } from '../../core/template-access-presets';
import { applyPaletteToVisualDesign, InvitationPaletteColors, paletteFromVisualDesign, validPaletteColor } from './visual-palette';

@Component({
  selector: 'app-new-invitation-editor',
  templateUrl: './new-invitation-editor.component.html',
  styleUrls: ['./invitation-steps.css', '../../shared/invitation-choices.css', './invitation-flow.css', './access-settings.css']
})
export class NewInvitationEditorComponent implements OnInit, OnDestroy {
  @ViewChild(EditorPlansTabComponent) plansTab?: EditorPlansTabComponent;

  private readonly imageTypes = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
  private readonly audioTypes = new Set(['audio/mpeg', 'audio/mp3', 'audio/wav']);
  private readonly maxImageSize = 5 * 1024 * 1024;
  private readonly maxAudioSize = 10 * 1024 * 1024;

  sidebarOpen = false;
  invitation?: InvitationModel;
  event?: EventModel;
  loadedGuests: GuestModel[] = [];
  templates: TemplateModel[] = [];
  plans: PlanDefinition[] = [];
  currentPlan?: PlanDefinition;
  payments: any[] = [];

  loading = false;
  saving = false;
  publishing = false;
  assetUploading = false;
  checkoutLoading = '';
  message = '';
  error = '';
  assetMessage = '';
  publicUrl = '';
  lodgingText = '';
  customQuestionsText = '';
  customQuestionsList: Array<{
    key: string;
    label: string;
    type: 'text' | 'textarea' | 'select' | 'boolean';
    required: boolean;
    optionsText?: string;
    options?: string[];
  }> = [];
  private readonly questionPresets = {
    song: { key: 'cancion_preferida_para_la_fiesta', label: 'Canción preferida para la fiesta', type: 'text' as const, optionsText: '', required: false },
    diet: { key: 'restricciones_o_alergias_alimenticias', label: 'Restricciones o alergias alimenticias', type: 'textarea' as const, optionsText: '', required: false },
    menu: { key: 'opcion_de_platillo_preferido', label: 'Opción de platillo preferido', type: 'select' as const, optionsText: 'Pollo supremo; Filete de res; Opción vegetariana; Menú infantil', required: true },
    transport: { key: 'requieres_transporte_del_hotel_a_la_recepcion', label: '¿Requieres transporte del hotel a la recepción?', type: 'boolean' as const, optionsText: '', required: false }
  };
  allowedRolesText = '';
  allowedGroupsText = '';
  allowedEmailsText = '';
  allowedPhonesText = '';
  locationSearchResults: Record<number, PlaceSearchResult[]> = {};
  locationSearchLoading: Record<number, boolean> = {};
  lodgingSearchResults: Record<number, PlaceSearchResult[]> = {};
  lodgingSearchLoading: Record<number, boolean> = {};
  lodgingExtractLoading: Record<number, boolean> = {};
  private searchTimeouts: Record<number, any> = {};
  private lodgingSearchTimeouts: Record<number, any> = {};

  autoSaveStatus: 'idle' | 'pending' | 'saving' | 'saved' | 'paused' | 'error' = 'idle';
  autoSaveBlockedReason = '';
  private autoSaveTimer?: ReturnType<typeof setTimeout>;
  autoSaveInFlight = false;
  private retryWhenOnline = false;
  private autoSaveQueued = false;
  private lastAutoSavedPayload = '';
  private lastAutoSavedEventSettings = '';
  private lastAutoSavedEventDate = '';
  private lastAutoSavedEventTime = '';

  onEventDateTimeChange(change: { date: string; time?: string }): void {
    if (!this.event) {
      this.event = {
        title: '',
        type: 'otro',
        date: ''
      } as EventModel;
    }
    this.event.date = change.date;
    this.event.time = change.time;

    if (this.invitation && typeof this.invitation.event === 'object' && this.invitation.event) {
      (this.invitation.event as EventModel).date = change.date;
      (this.invitation.event as EventModel).time = change.time;
    }
    this.scheduleAutoSave(600);
  }

  activeSection = 'content';
  activeTab: string = 'content';
  hasSelectedDesign = false;
  collapsedSections: Record<string, boolean> = {};

  showAiWizardModal = false;
  showTextEditorModal = false;
  textEditorTemplateKey = '';
  textEditorSubmission?: CustomTemplateSubmission;
  textEditorCleanBase = false;

  openTextEditor(event: string | { templateKey: string; submission?: CustomTemplateSubmission; clean?: boolean }): void {
    if (typeof event === 'string') {
      this.textEditorTemplateKey = event;
      this.textEditorSubmission = undefined;
      this.textEditorCleanBase = true;
    } else if (event) {
      this.textEditorTemplateKey = event.templateKey;
      this.textEditorSubmission = event.submission;
      this.textEditorCleanBase = event.clean ?? (!event.submission);
    }
    if (!this.textEditorSubmission) {
      if (!this.canOpenSections || this.textEditorTemplateKey !== this.invitation?.content?.template) {
        this.message = 'Selecciona la plantilla y espera a que termine el guardado.';
        return;
      }
      if (this.hasChanges(this.snapshot())) { this.save(); return; }
    }
    this.showTextEditorModal = true;
  }

  textDraftUpdated(revision: string): void {
    if (!this.invitation) return;
    this.invitation.updatedAt = revision;
    // The modal opens only after the current form is synchronized.
    const payload = this.invitationUpdatePayload();
    this.lastAutoSavedPayload = JSON.stringify(payload);
    this.lastEditorInput = JSON.stringify([payload, this.event?.date, this.event?.time]);
    this.autoSaveStatus = 'saved';
    this.lastTextSave = revision;
    this.confirmedSave = 'Textos guardados automáticamente';
    this.previewChange++;
    this.plansTab?.refreshPreview();
  }

  lastTextSave = '';
  confirmedSave = '';

  onTextEditSubmitted(): void {
    this.showTextEditorModal = false;
    this.message = '¡Edición de textos enviada a revisión exitosamente!';
    if (this.plansTab) {
      this.plansTab.loadCustomSubmissions();
    }
  }

  openAiWizard(): void {
    const maxAi = this.planPermissions.getNumericLimit(this.currentPlan, 'ai_generations', 0);
    const evKey = this.getEventId() || this.getInvitationId(this.invitation) || '';
    const usedLocal = (evKey && typeof window !== 'undefined' && window.localStorage)
      ? (Number(localStorage.getItem(`velisse_ai_used_${evKey}`) || 0) || 0)
      : 0;
    const usedSubs = this.plansTab ? this.plansTab.usedAiGenerations : usedLocal;
    const used = Math.max(usedLocal, usedSubs);

    if (maxAi <= 0 || used >= maxAi) {
      this.planPermissions.openUpgradeModal({
        featureKey: 'ai_generations',
        featureLabel: 'Generaciones de diseño con IA',
        customMessage: maxAi > 0 && used >= maxAi
          ? `Alcanzaste el límite de ${maxAi} generaciones con IA de tu plan actual. Mejora a Experience para obtener hasta 5 generaciones.`
          : undefined,
        currentPlan: this.currentPlan,
        eventId: this.getEventId(),
        eventTitle: this.event?.title,
        invitationId: this.getInvitationId(this.invitation)
      });
      return;
    }
    this.showAiWizardModal = true;
  }

  onAiTemplateApplied(result: { htmlCode: string; cssCode: string; name: string }): void {
    const evKey = this.getEventId() || this.getInvitationId(this.invitation) || '';
    if (evKey && typeof window !== 'undefined' && window.localStorage) {
      const prev = Number(localStorage.getItem(`velisse_ai_used_${evKey}`) || 0) || 0;
      localStorage.setItem(`velisse_ai_used_${evKey}`, String(prev + 1));
    }
    if (this.invitation) {
      if (!this.invitation.content) this.invitation.content = {};
      this.invitation.content.template = 'custom-html';
      this.invitation.content.customHtml = result.htmlCode;
      this.invitation.content.customCss = result.cssCode;
      this.invitation.content.customPageApproved = true;
      const invId = this.invitation._id || this.invitation.id;
      const slug = this.invitation.slug;
      if (slug) {
        localStorage.setItem(`inv_custom_html_${slug}`, result.htmlCode);
        localStorage.setItem(`inv_custom_css_${slug}`, result.cssCode || '');
        localStorage.setItem(`inv_tpl_${slug}`, 'custom-html');
      }
      if (invId) {
        localStorage.setItem(`inv_tpl_${invId}`, 'custom-html');
      }
      this.hasSelectedDesign = true;
    }
    this.message = `¡Plantilla "${result.name}" aplicada exitosamente a tu evento!`;
    this.save();
    if (this.plansTab) {
      this.plansTab.loadCustomSubmissions();
    }
  }

  sectionsNavigatorCollapsed = true;
  readonly formGroups = moduleGroups;
  readonly choices = invitationChoices;
  get editingForm(): boolean {
    return this.sectionsNavigatorCollapsed && !!this.choices[this.activeTab];
  }

  previewChange = 0;
  get nativePreview():boolean {
    const tpl = this.invitation?.content?.template;
    return !!(this.editingForm && this.hasSelectedDesign && tpl && !this.invitation?.content.customHtml &&
      !['visual-builder','custom-html','html-css','custom'].includes(tpl) && this.activeTab!=='access');
  }

  mobilePreview=false;
  @ViewChild(LiveTemplateComponent) liveTemplate?: LiveTemplateComponent;
  @HostListener('window:keydown.escape')
  closeMobilePreview():void {
    if (this.mobilePreview) this.showMobilePreview(false);
  }

  showMobilePreview(open:boolean):void {
    this.mobilePreview=open;
    setTimeout(()=>{
      if (open) this.liveTemplate?.jump();
      else document.getElementById('mobilePreviewAction')?.focus({preventScroll:true});
    },80);
  }

  followSection(key:string):void {
    if (this.showTextEditorModal || this.assetUploading || this.saving || this.recovery || this.recoveryBlocked) return;
    const row=this.pickerRows.find(r=>r.key===key);
    if (!row?.active || row.locked || this.activeTab===key) return;
    this.activeTab=key;
    this.collapsedSections[key]=false;
    const intro=document.querySelector('.paired .form-aside');
    if (intro && intro.getBoundingClientRect().top<0) {
      intro.scrollIntoView({block:'start'});
    }
  }

  editTemplateText():void {
    const key = this.selectedTemplateKey();
    if (!key || !this.invitation || !this.canOpenSections) return;
    if (this.hasChanges(this.snapshot())) this.save(()=>this.openTextEditor(key));
    else this.openTextEditor(key);
  }

  get formSection() {
    if (!this.invitation?.content) return;
    return this.pickerRows.find(row=>row.key===this.activeTab);
  }

  get guidedSteps() {
    return this.navigableSections.filter(row=>row.key!=='plans');
  }

  get stepNumber() {
    return this.guidedSteps.findIndex(row=>row.key===this.activeTab)+1;
  }

  get activeMusicCount() {
    return Object.values(this.invitation?.content.sectionMusic || {}).filter(Boolean).length;
  }

  get sampleColors():string[] {
    const palette=this.invitation?.content.palette;
    return [palette?.primary || '#1f2a44',palette?.secondary || '#f7f2ea',palette?.accent || '#b67b4b'];
  }

  get formImage():string {
    const c=this.invitation?.content;
    if (!c) return '';
    if (this.activeTab==='dressCode') return c.dressCodeImageUrl || '';
    if (this.activeTab==='gallery') return c.coverImageUrl || c.gallery?.[0] || this.templateArtwork;
    return c.coverImageUrl || this.templateArtwork;
  }

  get formSummary():string {
    const c=this.invitation?.content;
    if (!c) return '';
    switch(this.activeTab) {
      case 'story': return c.storyTitle || 'Nuestra historia';
      case 'access':
        if (c.accessScreen?.requirePin) return 'Acceso con NIP';
        if (c.accessScreen?.allowSelfRegistration) return 'Registro de invitados';
        return ['specific_users','guest_list'].includes(this.invitation?.accessMode || '')?'Lista cerrada':'Acceso con enlace';
      case 'dressCode': return c.dressCode || 'Vestimenta sugerida';
      case 'rsvp': return this.customQuestionsList.length===1?'1 pregunta personalizada':this.customQuestionsList.length+' preguntas personalizadas';
      case 'digitalEnvelope': return c.digitalEnvelope?.bank || 'Datos de transferencia';
      case 'dedications': return c.dedicationSettings?.requireApproval===false?'Sin moderación':'Con aprobación';
      case 'guestAlbum': return 'Álbum de tus invitados';
      case 'songRequests': return (this.event?.externalContent?.songRequestSettings?.maxRequestsPerGuest || 3)+' peticiones por invitado';
      case 'backgroundMusic': return (c.musicUrl?'Audio general':'Sin audio general')+' · '+this.activeMusicCount+' por sección';
      case 'gallery': return c.gallery?.length ? (c.gallery.length === 1 ? '1 foto en la galería' : c.gallery.length+' fotos en la galería') : 'Portada de tu invitación';
      default: return c.headline || this.event?.title || 'Invitación';
    }
  }

  get pickerRows() {
    if (!this.invitation?.content) return [];
    const plan = this.currentPlan || this.planPermissions.resolvePlanDefinition(this.event?.plan,this.getEventId());
    return moduleRows(this.invitation.content, this.event, plan, this.planPermissions,this.invitation);
  }
  get canOpenSections(): boolean {
    return this.editorReady && !this.recovery && !this.recoveryBlocked && !this.saving && !this.publishing &&
      !this.assetUploading && !this.autoSaveInFlight && ['idle','saved'].includes(this.autoSaveStatus);
  }

  openConfiguration(): void {
    if (this.invitation && this.canOpenSections) {
      const id=this.getInvitationId(this.invitation);
      const open=()=>this.router.navigate(['/new/invitations',id,'sections'],{
        state:{savedRevision:this.lastTextSave, invitationId:id}
      });
      if (this.hasChanges(this.snapshot())) this.save(open);
      else open();
    }
  }

  get templateArtwork(): string {
    return this.invitation?.content ? coverSample(this.invitation.content) : '';
  }

  switchModule(key: string): void {
    if (this.isSectionLockedByPlan(key)) {
      this.toggleSectionActive(key, true);
      return;
    }
    const previous = this.isSectionActive(key);
    this.toggleSectionActive(key,!previous);
    if (previous !== this.isSectionActive(key)) this.scheduleAutoSave();
  }

  editModule(key:string, required=false): void {
    if (!required && key!=='access' && this.isSectionLockedByPlan(key)) { this.toggleSectionActive(key,true); return; }
    if (!required && !this.isSectionActive(key)) {
      this.toggleSectionActive(key, true);
      this.scheduleAutoSave();
      if (!this.isSectionActive(key)) return;
    }
    this.collapsedSections[key] = false;
    this.setActiveTab(key,true);
  }

  get designStep(): number {
    if (!this.sectionsNavigatorCollapsed) return 3;
    if (this.activeTab === 'plans') return 1;
    return this.activeTab === 'content' ? 2 : 3;
  }

  openPlanDetails(): void {
    if (this.activeTab !== 'plans') this.setActiveTab('plans');
    setTimeout(() => this.plansTab?.showPanel('plan'));
  }

  openSectionMenu(): void {
    this.mobilePreview=false;
    if (!this.sectionsNavigatorCollapsed) return;

    this.sectionsNavigatorCollapsed = false;
    setTimeout(() => document.getElementById('designToolbar')?.scrollIntoView({block:'start'}));
  }

  toggleSectionsNavigator(): void {
    this.sectionsNavigatorCollapsed = !this.sectionsNavigatorCollapsed;
  }

  setActiveTab(tab: string, scrollToEditor = false): void {
    this.mobilePreview=false;
    if (tab==='plans' && this.activeTab==='plans') this.plansTab?.showMethods();
    if (this.autoSaveTimer && tab !== this.activeTab) {
      this.scheduleAutoSave(0);
    }
    this.activeTab = tab;
    if (tab === 'access' || tab === 'all') this.loadRequests();
    this.collapsedSections[tab]=false;
    this.sectionsNavigatorCollapsed = true;
    if (tab === 'plans') {
      setTimeout(() => {
        this.plansTab?.loadCustomSubmissions();
      }, 50);
    }
    if (scrollToEditor) {
      this.scrollToEditor();
    }
  }

  openVisualEditor(mode?: 'library'|'blank'): void {
    if (!this.invitation) return;
    this.router.navigate(['/new/invitations', this.getInvitationId(this.invitation), 'visual-editor'], { queryParams: mode ? {mode} : {} });
  }

  goToDesignChoice(message = 'Elige una plantilla, crea el diseño visual o genera una propuesta con IA antes de publicar.'): void {
    this.plansTab?.showMethods();
    this.activeTab = 'plans';
    this.sectionsNavigatorCollapsed = true;
    this.error = '';
    this.message = message;
    setTimeout(() => {
      document.getElementById('designMethodChooser')?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    }, 80);
  }



  private invitationHasPersistedDesign(invitation: InvitationModel): boolean {
    const content = invitation.content || {};
    const rootTemplate = invitation.template as any;
    const invId = this.getInvitationId(invitation);
    const slug = invitation.slug;
    const storedTpl =
      (invId && typeof localStorage !== 'undefined' ? localStorage.getItem(`inv_tpl_${invId}`) : null) ||
      (slug && typeof localStorage !== 'undefined' ? localStorage.getItem(`inv_tpl_${slug}`) : null);
    return Boolean(
      String(content.template || '').trim() ||
      String(storedTpl || '').trim() ||
      String(content.customHtml || '').trim() ||
      content.visualDesign?.active ||
      (typeof rootTemplate === 'string' ? rootTemplate.trim() : rootTemplate?._id || rootTemplate?.id)
    );
  }

  private selectedTemplateKey(): string | undefined {
    if (!this.invitation || !this.hasSelectedDesign) return undefined;
    const invId = this.getInvitationId(this.invitation);
    const slug = this.invitation.slug;
    return this.invitation.content?.template ||
      (invId ? localStorage.getItem(`inv_tpl_${invId}`) || undefined : undefined) ||
      (slug ? localStorage.getItem(`inv_tpl_${slug}`) || undefined : undefined);
  }

  scrollToEditor(): void {
    setTimeout(() => {
      const el = document.getElementById('designToolbar');
      if (el) {
        el.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
      }
    }, 60);
  }

  scrollToCardsGrid(): void {
    this.sectionsNavigatorCollapsed = false;
    setTimeout(() => {
      document.getElementById('designToolbar')?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    }, 0);
  }

  toggleSection(sectionKey: string): void {
    this.collapsedSections[sectionKey] = !this.collapsedSections[sectionKey];
  }

  isSectionCollapsed(sectionKey: string): boolean {
    return Boolean(this.collapsedSections[sectionKey]);
  }

  expandAllSections(): void {
    this.collapsedSections = {};
  }

  collapseAllSections(): void {
    const keys = ['content', 'style', 'itinerary', 'locations', 'rsvp_rules', 'gifts', 'dedications', 'guest_album', 'lodging', 'assets', 'templates', 'plans', 'preview'];
    keys.forEach(k => this.collapsedSections[k] = true);
  }

  readonly dressCodePresets = [
    'Formal / Etiqueta Rigurosa',
    'Formal / Traje Oscuro',
    'Semiformal / Coctel',
    'Guayabera Elegante / Lino',
    'Playa / Casual Elegante',
    'Blanco / All White',
    'Casual / Libre',
    'Otro (Especificar personalizado...)'
  ];

  selectedDressCodePreset = '';

  onDressCodePresetChange(value: string): void {
    this.selectedDressCodePreset = value;
    if (!this.invitation?.content) return;
    if (value !== 'Otro (Especificar personalizado...)') {
      this.invitation.content.dressCode = value;
    }
  }

  isCustomDressCode(): boolean {
    if (this.selectedDressCodePreset === 'Otro (Especificar personalizado...)') return true;
    if (!this.invitation?.content?.dressCode) return false;
    return !this.dressCodePresets.slice(0, -1).includes(this.invitation.content.dressCode);
  }

  addDressCodeOption(): void {
    if (!this.invitation) return;
    if (!this.invitation.content) this.invitation.content = {};
    if (!Array.isArray(this.invitation.content.dressCodeOptions)) {
      this.invitation.content.dressCodeOptions = [];
    }
    this.invitation.content.dressCodeOptions.push({
      title: `Opción ${this.invitation.content.dressCodeOptions.length + 1}`,
      description: ''
    });
  }

  removeDressCodeOption(index: number): void {
    if (!this.invitation?.content?.dressCodeOptions) return;
    if (this.invitation.content.dressCodeOptions.length <= 2) {
      this.error = 'Se requieren mínimo 2 opciones para el código de vestimenta.';
      this.clearMessageAfterDelay();
      return;
    }
    this.invitation.content.dressCodeOptions.splice(index, 1);
  }

  canRemoveDressCodeOption(): boolean {
    return Boolean(this.invitation?.content?.dressCodeOptions && this.invitation.content.dressCodeOptions.length > 2);
  }

  get activeConfigurableSections() {
    return this.pickerRows.filter(row=>!row.mandatory && row.active);
  }

  readonly allEditorSections: Array<{ key: string; title: string; shortTitle: string; icon: string }> = [
    { key: 'content', title: 'Contenido Principal', shortTitle: 'Contenido', icon: 'content' },
    { key: 'style', title: 'Estilo y Colores', shortTitle: 'Estilo', icon: 'style' },
    { key: 'access', title: 'Pantalla de Acceso & Auto-registro', shortTitle: 'Acceso y NIP', icon: 'access' },
    { key: 'story', title: 'Nuestra Historia', shortTitle: 'Historia', icon: 'story' },
    { key: 'locations', title: 'Ubicaciones & Cómo Llegar', shortTitle: 'Ubicaciones', icon: 'locations' },
    { key: 'itinerary', title: 'Itinerario del Evento', shortTitle: 'Itinerario', icon: 'itinerary' },
    { key: 'dressCode', title: 'Código de Vestimenta', shortTitle: 'Vestimenta', icon: 'dressCode' },
    { key: 'rsvp', title: 'Respuesta a tu Evento (Confirmación)', shortTitle: 'Respuesta al Evento', icon: 'rsvp' },
    { key: 'giftRegistry', title: 'Mesa de Regalos', shortTitle: 'Mesa Regalos', icon: 'giftRegistry' },
    { key: 'digitalEnvelope', title: 'Sobre Digital & Transferencias', shortTitle: 'Sobre Digital', icon: 'digitalEnvelope' },
    { key: 'lodging', title: 'Hospedaje Recomendado', shortTitle: 'Hospedaje', icon: 'lodging' },
    { key: 'gallery', title: 'Galería de Fotos', shortTitle: 'Galería', icon: 'gallery' },
    { key: 'guestAlbum', title: 'Álbum Colectivo de Invitados', shortTitle: 'Álbum Fotos', icon: 'guestAlbum' },
    { key: 'dedications', title: 'Muro de Dedicatorias & Firmas', shortTitle: 'Dedicatorias', icon: 'dedications' },
    { key: 'songRequests', title: 'Música & Peticiones al DJ', shortTitle: 'Música DJ', icon: 'songRequests' },
    { key: 'backgroundMusic', title: 'Música de Fondo', shortTitle: 'Audio Fondo', icon: 'backgroundMusic' },
    { key: 'plans', title: 'Plantillas y Plan', shortTitle: 'Plan', icon: 'plans' }
  ];

  get navigableSections(): Array<{ key: string; title: string; shortTitle: string; icon: string }> {
    return this.allEditorSections.filter(sec =>
      sec.key === 'content' ||
      sec.key === 'style' ||
      sec.key === 'access' ||
      sec.key === 'plans' ||
      (this.isSectionActive(sec.key) && !this.isSectionLockedByPlan(sec.key)) ||
      this.activeTab === sec.key
    );
  }

  get currentSectionIndex(): number {
    return this.navigableSections.findIndex(s => s.key === this.activeTab);
  }

  get currentSectionInfo(): { key: string; title: string; shortTitle: string; icon: string } | undefined {
    return this.allEditorSections.find(s => s.key === this.activeTab);
  }

  get previousSection(): { key: string; title: string; shortTitle: string; icon: string } | null {
    const idx = this.currentSectionIndex;
    if (idx > 0) {
      return this.navigableSections[idx - 1];
    }
    return null;
  }

  get nextSection(): { key: string; title: string; shortTitle: string; icon: string } | null {
    const idx = this.currentSectionIndex;
    if (idx >= 0 && idx < this.navigableSections.length - 1) {
      return this.navigableSections[idx + 1];
    }
    return null;
  }

  get progressPercentage(): number {
    if (!this.navigableSections.length || this.currentSectionIndex < 0) return 0;
    return Math.round(((this.currentSectionIndex + 1) / this.navigableSections.length) * 100);
  }

  goToPreviousSection(): void {
    const prev = this.previousSection;
    if (prev) {
      this.setActiveTab(prev.key, true);
    }
  }

  goToNextSection(): void {
    const next = this.nextSection;
    if (next) {
      this.setActiveTab(next.key, true);
    }
  }

  get accessScreen(): VisualAccessScreenDesign {
    if (!this.invitation) {
      return {} as VisualAccessScreenDesign;
    }
    if (!this.invitation.content) {
      this.invitation.content = {};
    }
    const tplKey = this.invitation.content.template || 'envelope-cards';
    if (!this.invitation.content.accessScreen) {
      this.invitation.content.accessScreen = { enabled: true } as VisualAccessScreenDesign;
      applyTemplateAccessPreset(this.invitation.content.accessScreen, tplKey, this.event?.title, false);
    } else if (isLegacyOrMismatchedAccessScreen(this.invitation.content.accessScreen, tplKey)) {
      applyTemplateAccessPreset(this.invitation.content.accessScreen, tplKey, this.event?.title, true);
    }
    return this.invitation.content.accessScreen;
  }

  getActiveTemplateName(): string {
    const tplKey = this.invitation?.content?.template || 'envelope-cards';
    const preset = getTemplateAccessPreset(tplKey);
    return preset.name;
  }

  applyTemplateAccessScreen(templateKey: string): void {
    if (!this.invitation) return;
    if (!this.invitation.content) this.invitation.content = {};
    if (!this.invitation.content.accessScreen) {
      this.invitation.content.accessScreen = { enabled: true } as VisualAccessScreenDesign;
    }
    applyTemplateAccessPreset(
      this.invitation.content.accessScreen,
      templateKey,
      this.event?.title,
      true
    );
    if (this.invitation.content.visualDesign) {
      this.invitation.content.visualDesign.accessScreen = {
        ...this.invitation.content.accessScreen
      };
    }
    if (this.invitation.content.visualDesignDraft) {
      this.invitation.content.visualDesignDraft.accessScreen = {
        ...this.invitation.content.accessScreen
      };
    }
    this.scheduleAutoSave();
  }

  resetAccessScreenToTemplate(): void {
    const tplKey = this.invitation?.content?.template || 'envelope-cards';
    this.applyTemplateAccessScreen(tplKey);
    this.message = `Estilo visual de "${this.getActiveTemplateName()}" aplicado a la pantalla de acceso.`;
    this.clearMessageAfterDelay();
  }

  generateRandomEventPin(): void {
    const pin = Math.floor(1000 + Math.random() * 9000).toString();
    this.accessScreen.eventPin = pin;
    this.scheduleAutoSave();
  }

  isSectionActive(key: string): boolean {
    return moduleActive(key,this.invitation?.content,this.event);
  }

  toggleSectionActive(key: string, active: boolean, event?: Event): void {
    if (event) event.stopPropagation();
    if (!this.invitation) return;
    if (active && this.isSectionLockedByPlan(key)) {
      this.openUpgradeForFeature(features[optionalKey(key)] || key);
      return;
    }
    this.ensureContentCollections();
    if (!this.invitation.content.sectionSettings) {
      this.invitation.content.sectionSettings = {};
    }
    changeModule(this.invitation.content, optionalKey(key),active);
    if(key==='songRequests' && this.event){
      const external = this.event.externalContent ||= {};
      external.songRequestSettings = {...external.songRequestSettings, enabled:active};
    }

    if (!active) {
      this.collapsedSections[key] = true;
    } else {
      this.collapsedSections[key] = false;
    }
  }

  palettePresets = [
    { name: 'Imperial & Oro', primary: '#1a1612', secondary: '#fdfbf7', accent: '#d4af37' },
    { name: 'Jardín Esmeralda', primary: '#0d3b2e', secondary: '#f4f9f6', accent: '#c8963e' },
    { name: 'Zafiro & Noche', primary: '#0a192f', secondary: '#f0f4f8', accent: '#3b82f6' },
    { name: 'Borgoña Elegante', primary: '#4a0e17', secondary: '#fdf4f5', accent: '#e0a96d' },
    { name: 'Terracota & Eucalipto', primary: '#a0522d', secondary: '#f8f6f0', accent: '#5f8575' },
    { name: 'Lavanda & Menta', primary: '#4a3b6b', secondary: '#f7f4fb', accent: '#88d49e' },
    { name: 'Negro & Oro Minimalista', primary: '#111111', secondary: '#f9f9f9', accent: '#e5c158' },
    { name: 'Coral Romántico', primary: '#8b263e', secondary: '#fff5f2', accent: '#ff7e67' },
    { name: 'Verde Olivo & Arena', primary: '#3b4d32', secondary: '#f6f5ef', accent: '#d4b26f' },
    { name: 'Orquídea & Plata', primary: '#5c1d42', secondary: '#fcf5fa', accent: '#9eabc0' },
    { name: 'Azul Marino & Cobre', primary: '#1b263b', secondary: '#f4f6f8', accent: '#e07a5f' },
    { name: 'Malva & Perla Nácar', primary: '#4a3a4b', secondary: '#faf6fa', accent: '#c7a4b5' }
  ];

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private api: ApiService,
    private confirmDialogService: ConfirmDialogService,
    public planPermissions: PlanPermissionsService
  ) { }

  hasPlanFeature(featureKey: string): boolean {
    return this.planPermissions.hasFeature(
      this.planPermissions.resolvePlanDefinition(this.currentPlan || this.event?.plan, this.getEventId()),
      featureKey
    );
  }

  isSectionLockedByPlan(key: string): boolean {
    const plan = this.planPermissions.resolvePlanDefinition(this.currentPlan || this.event?.plan,this.getEventId());
    return moduleLocked(optionalKey(key), plan, this.planPermissions);
  }

  openUpgradeForFeature(featureKey: string, featureLabel?: string): void {
    this.planPermissions.openUpgradeModal({
      featureKey,
      featureLabel,
      currentPlan: this.currentPlan,
      eventId: this.getEventId(),
      eventTitle: this.event?.title,
      invitationId: this.getInvitationId(this.invitation)
    });
  }

  accessRequests: InvitationAccessRequest[] = [];
  accessBusy = false;
  requestMessage = '';
  readonly accessChoices = [
    {mode:'public', name:'Con enlace', icon:'link', description:'Cualquiera con el enlace.'},
    {mode:'guest_list', name:'Lista cerrada', icon:'users', description:'Solo tus invitados.'},
    {mode:'specific_users', name:'Por grupo', icon:'layers', description:'Solo contactos autorizados.'}
  ] as const;

  get privateAccess(): boolean {
    return this.invitation?.accessMode === 'guest_list' || this.invitation?.accessMode === 'specific_users';
  }

  loadRequests(): void {
    if (this.accessBusy || !this.invitation || this.invitation.status !== 'published') return;
    this.accessBusy = true;
    this.requestMessage = '';
    this.api.invitationRequests(this.getInvitationId(this.invitation)).subscribe({
      next: ({requests}) => { this.accessBusy = false; this.accessRequests = requests; },
      error: () => { this.accessBusy = false; this.requestMessage = 'No se pudieron cargar las solicitudes. Vuelve a intentar.'; }
    });
  }

  reviewRequest(row: InvitationAccessRequest, approve: boolean): void {
    if (this.accessBusy || !this.invitation) return;
    this.accessBusy = true;
    this.requestMessage = '';
    this.api.reviewInvitationRequest(this.getInvitationId(this.invitation), row._id, approve).subscribe({
      next: () => {
        this.accessBusy = false;
        this.accessRequests = this.accessRequests.filter(r => r._id !== row._id);
        this.requestMessage = approve
          ? row.name + ' ya está en la lista. Comparte su pase desde Comunicación.'
          : 'Solicitud rechazada.';
        if (approve) this.loadGuestsForEvent();
      },
      error: err => { this.accessBusy = false; this.requestMessage = err.error?.message || 'No se pudo atender la solicitud.'; }
    });
  }

  setAccessModeGuarded(mode: InvitationAccessMode): void {
    if (!this.invitation) return;
    if ((mode === 'guest_list' || mode === 'specific_users') && !this.hasPlanFeature('private_access')) {
      this.openUpgradeForFeature('private_access', 'Acceso privado / Lista cerrada');
      return;
    }
    this.invitation.accessMode = mode;
    this.scheduleAutoSave();
  }

  onRequirePinChange(checked: boolean): void {
    if (checked && !this.hasPlanFeature('pin')) {
      this.accessScreen.requirePin = false;
      this.openUpgradeForFeature('pin', 'Seguridad con NIP de acceso');
      return;
    }
    this.accessScreen.requirePin = checked;
    if (checked) this.accessScreen.pinMode ||= 'individual';
    this.scheduleAutoSave();
  }

  onSelfRegistrationChange(checked: boolean): void {
    if (checked && !this.hasPlanFeature('self_registration')) {
      this.accessScreen.allowSelfRegistration = false;
      this.openUpgradeForFeature('self_registration', 'Autorregistro de invitados');
      return;
    }
    this.accessScreen.allowSelfRegistration = checked;
    if (checked) {
      this.accessScreen.selfRegRequireApproval ??= true;
      this.accessScreen.selfRegMaxGuests ||= 1;
    }
    this.scheduleAutoSave();
  }

  ngOnInit(): void {
    this.load();
  }

  ngOnDestroy(): void {
    this.destroyedEditor = true;
    this.flushLocalDraft();
    const shouldFlushPendingChanges = Boolean(this.autoSaveTimer) && !this.saving && !this.publishing && !this.assetUploading && !this.autoSaveInFlight;
    if (this.autoSaveTimer) clearTimeout(this.autoSaveTimer);
    this.autoSaveTimer = undefined;
    if (shouldFlushPendingChanges) this.runAutoSave();
    Object.values(this.searchTimeouts).forEach((timer) => clearTimeout(timer));
    Object.values(this.lodgingSearchTimeouts).forEach((timer) => clearTimeout(timer));
  }

  get autoSaveStatusText(): string {
    if (this.recovery) return 'Copia local pendiente de revisión';
    if (this.autoSaveStatus === 'paused' && this.autoSaveBlockedReason) return this.autoSaveBlockedReason;
    if (this.draftCached && ['pending', 'paused', 'error'].includes(this.autoSaveStatus)) {
      return 'Guardado en este dispositivo · Sin sincronizar';
    }
    switch (this.autoSaveStatus) {
      case 'pending': return 'Cambios pendientes';
      case 'saving': return 'Guardando automáticamente...';
      case 'saved': return this.confirmedSave || 'Sin cambios pendientes';
      case 'paused': return this.autoSaveBlockedReason || 'Autoguardado en pausa';
      case 'error': return 'No se pudo autoguardar';
      default: return 'Autoguardado activo';
    }
  }

  private lastEditorInput = '';

  scheduleAutoSave(delay = 900, fromInteraction = false): void {
    if (!this.invitation || this.loading || this.recovery || this.destroyedEditor) return;
    if (!this.editorReady) {
      this.autoSaveQueued = true;
      return;
    }
    // Some controls edit the model on click, others fire both input and change.
    // Compare the stored fields, not UI state or server revision timestamps.
    const fingerprint = JSON.stringify([this.invitationUpdatePayload(), this.event?.date, this.event?.time]);
    if (fromInteraction && fingerprint === this.lastEditorInput) return;
    if (fingerprint !== this.lastEditorInput) {
      this.lastEditorInput = fingerprint;
      this.previewChange++;
    }
    if (this.localTimer) clearTimeout(this.localTimer);
    this.localTimer = setTimeout(() => this.flushLocalDraft(), Math.min(220, delay));
    if (this.recoveryBlocked || this.publishing) return;
    if (this.autoSaveTimer) clearTimeout(this.autoSaveTimer);
    if (this.autoSaveInFlight) {
      this.autoSaveQueued = true;
      this.autoSaveStatus = 'pending';
      return;
    }
    this.autoSaveStatus = 'pending';
    this.autoSaveBlockedReason = '';
    this.autoSaveTimer = setTimeout(() => this.runAutoSave(), Math.max(0, delay));
  }

  onEditorInteraction(event: Event): void {
    const target = event.target as HTMLElement | null;
    if (!target || (event.type === 'click' && !target.closest('button, [role="button"]'))) return;
    if (target.closest('app-editor-audio-preview, app-live-template, .mobile-dock, .track-link, .access-inbox, .access-detail summary')) return;
    if (event.type === 'click' && target.closest('app-invitation-section-panel, .form-route, .form-aside, summary, .inv-editor-toolbar, .nw-editor-stepper-wrapper, .nw-editor-bottom-nav, .nw-cat-grid-wrapper, .section-trail, .data-next, a')) return;
    this.scheduleAutoSave(900, true);
  }

  eventTypeIcon(type?: string): string {
    switch (type) {
      case 'boda': return '💍';
      case 'xv': return '👑';
      case 'bautizo': return '🕊️';
      case 'cumpleanos': return '🎂';
      case 'graduacion': return '🎓';
      case 'baby_shower': return '🍼';
      case 'corporativo': return '💼';
      default: return '🎉';
    }
  }

  formatDate(dateStr?: string): string {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return dateStr;
    return date.toLocaleDateString('es-ES', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
  }

  load(): void {
    const id = this.route.snapshot.paramMap.get('id') || '';
    this.loading = true;
    this.error = '';
    this.api.listInvitations().subscribe({
      next: ({ invitations }) => {
        this.invitation = invitations.find((item) => this.getInvitationId(item) === id);
        if (!this.invitation) {
          this.error = 'Invitación no encontrada.';
          this.loading = false;
          return;
        }
        this.hasSelectedDesign = this.invitationHasPersistedDesign(this.invitation);
        const backendTpl = this.invitation.content?.template || (typeof this.invitation.template === 'string' && !/^[0-9a-fA-F]{24}$/.test(this.invitation.template) ? this.invitation.template : undefined);
        const storedTplKey = (id ? localStorage.getItem(`inv_tpl_${id}`) : null) || (this.invitation.slug ? localStorage.getItem(`inv_tpl_${this.invitation.slug}`) : null);
        const effectiveTemplate = backendTpl || storedTplKey || 'envelope-cards';
        if (this.invitation.content && this.hasSelectedDesign) {
          this.invitation.content.template = effectiveTemplate;
        }
        this.syncVisualPalette();
        if (this.hasSelectedDesign) {
          if (id) localStorage.setItem(`inv_tpl_${id}`, effectiveTemplate);
          if (this.invitation.slug) localStorage.setItem(`inv_tpl_${this.invitation.slug}`, effectiveTemplate);
        }

        const eventId = typeof this.invitation.event === 'string' ? this.invitation.event : (this.invitation.event?._id || this.invitation.event?.id);
        if (typeof this.invitation.event === 'object' && this.invitation.event) {
          this.event = this.invitation.event;
        }

        if (eventId) {
          this.awaitingEvent = true;
          this.api.getEvent(eventId).subscribe({
            next: ({ event }) => {
              if (!this.autoSaveQueued) this.event = event;
              if (!this.autoSaveQueued && this.invitation?.content?.sectionSettings && event.externalContent?.songRequestSettings?.enabled !== undefined) {
                if (this.invitation.content.sectionSettings.songRequests === undefined) {
                  this.invitation.content.sectionSettings.songRequests = Boolean(event.externalContent.songRequestSettings.enabled);
                }
              }
              this.ensureContentCollections();
              this.awaitingEvent = false;
              this.loadDraft();
            },
            error: () => { this.awaitingEvent = false; this.loadDraft(); }
          });
        }

        this.ensureContentCollections();
        this.ensureRsvpSettings();
        this.syncEditorTextFields();
        this.captureAutoSaveBaseline();
        this.publicUrl = `${window.location.origin}/new/i/${this.invitation.slug}`;
        this.loadTemplates();
        this.loadPlans();
        this.loadGuestsForEvent();
        const queryTab = this.route.snapshot.queryParamMap.get('tab');
        if (queryTab) {
          this.activeTab = queryTab === 'content' && !this.hasSelectedDesign ? 'plans' : queryTab;
          if (queryTab==='sections') {
            this.activeTab='content';
            this.sectionsNavigatorCollapsed=false;
          } else if (this.allEditorSections.some(sec=>sec.key===queryTab)) {
            this.collapsedSections[queryTab]=false;
          }
        } else {
          this.activeTab = 'plans';
        }
        this.loading = false;
        this.loadDraft();
        if (this.activeTab === 'access' || this.activeTab === 'all') this.loadRequests();
        setTimeout(() => {
          this.scrollToEditor();
        }, 120);
      },
      error: (error) => {
        this.error = error.error?.message || 'No se pudo cargar la invitación.';
        this.loading = false;
      }
    });
  }

  loadGuestsForEvent(): void {
    const eventId = this.getEventId();
    if (!eventId) return;
    this.api.listGuests(eventId).subscribe({
      next: ({ guests }) => this.loadedGuests = guests || [],
      error: () => this.loadedGuests = []
    });
  }

  loadTemplates(): void {
    this.api.listTemplates(this.event?.type).subscribe({
      next: ({ templates }) => this.templates = templates,
      error: () => this.templates = []
    });
  }

  loadPlans(): void {
    this.api.listPlans().subscribe({
      next: ({ plans }) => this.plans = plans?.length ? plans : this.planPermissions.getEventCommercialPlans(),
      error: () => this.plans = this.planPermissions.getEventCommercialPlans()
    });
    this.api.getPaymentStatus(this.getEventId()).subscribe({
      next: ({ eventPlanDefinition, planDefinition, payments }) => {
        this.currentPlan = this.planPermissions.resolvePlanDefinition(eventPlanDefinition || planDefinition);
        this.payments = payments || [];
      },
      error: () => {
        this.currentPlan = this.planPermissions.resolvePlanDefinition(this.event?.plan || 'free');
        this.payments = [];
      }
    });
  }

  hasPendingPayment(pack: string): boolean {
    return this.payments.some(p => p.package === pack && p.status === 'pending');
  }

  onSelectTemplateKey(key: string): void {
    if (!this.invitation) return;
    if (!this.invitation.content) this.invitation.content = {};
    this.hasSelectedDesign = true;
    this.invitation.content.template = key;
    this.applyTemplateAccessScreen(key);
    if (key !== 'visual-builder') {
      if (this.invitation.content.visualDesign) {
        this.invitation.content.visualDesign.active = false;
      }
      if (this.invitation.content.visualDesignDraft) {
        this.invitation.content.visualDesignDraft.active = false;
      }
    }
    const invId = this.getInvitationId(this.invitation);
    const slug = this.invitation.slug;
    if (invId) {
      localStorage.setItem(`inv_tpl_${invId}`, key);
    }
    if (slug) {
      localStorage.setItem(`inv_tpl_${slug}`, key);
    }
    this.scheduleAutoSave();
    if (key && /^[0-9a-fA-F]{24}$/.test(key)) {
      this.invitation.template = key;
    } else {
      delete this.invitation.template;
    }
  }

  applyTemplate(template: TemplateModel): void {
    if (!this.invitation) return;
    if (template.tier === 'premium' && !this.currentPlan?.limits?.premiumTemplates) {
      this.error = 'Esta plantilla requiere Evento Individual o Pro.';
      return;
    }
    const templateId = template._id || template.id;
    if (templateId && /^[0-9a-fA-F]{24}$/.test(templateId)) {
      this.invitation.template = templateId;
    } else {
      delete this.invitation.template;
    }
    if (!this.invitation.content) this.invitation.content = {};
    const tplKey = template.key || templateId || 'envelope-cards';
    this.hasSelectedDesign = true;
    this.invitation.content.template = tplKey;
    this.applyTemplateAccessScreen(tplKey);
    if (this.invitation.content.visualDesign) {
      this.invitation.content.visualDesign.active = false;
    }
    if (this.invitation.content.visualDesignDraft) {
      this.invitation.content.visualDesignDraft.active = false;
    }
    const invId = this.getInvitationId(this.invitation);
    if (invId) {
      localStorage.setItem(`inv_tpl_${invId}`, tplKey);
    }
    if (template.config?.palette) {
      this.invitation.content.palette = {
        ...this.invitation.content.palette,
        ...template.config.palette
      };
    }
    this.invitation.content.subheadline = template.name;
    this.scheduleAutoSave();
    this.message = `Plantilla seleccionada: ${template.name}`;
    this.clearMessageAfterDelay();
  }

  applyPalette(palette: { primary: string; secondary: string; accent: string; name?: string }): void {
    if (!this.invitation) return;
    if (![palette.primary, palette.secondary, palette.accent].every(validPaletteColor)) return;
    const visualDesign = this.invitation.content.visualDesign;
    if (this.invitation.content.template === 'visual-builder' && visualDesign?.active) {
      applyPaletteToVisualDesign(visualDesign, palette);
    }
    this.invitation.content.palette = {
      primary: palette.primary,
      secondary: palette.secondary,
      accent: palette.accent
    };
    this.message = palette.name ? `Estilo aplicado: ${palette.name}` : 'Estilo aplicado.';
    this.clearMessageAfterDelay();
  }

  onPaletteChange(palette: InvitationPaletteColors): void {
    this.applyPalette(palette);
  }

  private syncVisualPalette(): void {
    if (this.invitation?.content?.template !== 'visual-builder') return;
    const design = this.invitation.content.visualDesign;
    const palette = design?.active ? paletteFromVisualDesign(design) : undefined;
    if (palette) this.invitation.content.palette = palette;
  }

  applyStoryPreset(type: 'story' | 'welcome' | 'thanks'): void {
    if (!this.invitation) return;
    if (!this.invitation.content) this.invitation.content = {};
    if (type === 'story') {
      this.invitation.content.storyTitle = 'Nuestra Historia';
      this.invitation.content.storyBody = 'Hace unos años nuestros caminos se cruzaron por casualidad y desde ese momento supimos que queríamos caminar juntos para siempre. Hoy comenzamos un nuevo capítulo y nos encantaría compartirlo contigo.';
    } else if (type === 'welcome') {
      this.invitation.content.storyTitle = 'Mensaje de Invitación';
      this.invitation.content.storyBody = 'Con gran alegría y emoción te invitamos a celebrar con nosotros este día tan especial. Tu presencia es el mejor regalo que podemos recibir y significará todo para nosotros.';
    } else if (type === 'thanks') {
      this.invitation.content.storyTitle = 'Reflexión & Agradecimiento';
      this.invitation.content.storyBody = 'Acompañados del amor de nuestras familias y amigos, iniciamos esta hermosa etapa. Gracias por ser parte de nuestras vidas y por acompañarnos a celebrar el amor y la felicidad.';
    }
    this.message = 'Ejemplo aplicado a la sección.';
    this.clearMessageAfterDelay();
  }

  applyTextVariant(style: 'formal' | 'warm' | 'brief'): void {
    if (!this.invitation || !this.event) return;
    const title = this.event.title;
    const hostText = this.event.hosts?.length ? this.event.hosts.join(' y ') : 'Nosotros';
    const variants = {
      formal: {
        subheadline: `${hostText} tienen el honor de invitarte`,
        message: `Será un gusto contar con tu presencia en ${title}. Te invitamos a confirmar tu asistencia y acompañarnos en esta celebración especial.`
      },
      warm: {
        subheadline: 'Queremos compartir este día contigo',
        message: `Estamos preparando ${title} con mucha ilusión. Tu presencia haría este momento aún más especial; confirma tu asistencia desde esta invitación.`
      },
      brief: {
        subheadline: 'Estás invitado',
        message: `Acompáñanos en ${title}. Confirma tu asistencia y guarda esta invitación para los detalles del evento.`
      }
    };
    this.invitation.content.subheadline = variants[style].subheadline;
    this.invitation.content.message = variants[style].message;
    this.message = 'Variante de texto aplicada.';
    this.clearMessageAfterDelay();
  }

  private invitationUpdatePayload(): any {
    if (!this.invitation) return undefined;
    const rootTemplate = (this.invitation.template && /^[0-9a-fA-F]{24}$/.test(this.invitation.template))
      ? this.invitation.template
      : undefined;
    return {
      slug: this.invitation.slug?.trim() || undefined,
      accessMode: this.invitation.accessMode,
      rsvpSettings: this.sanitizePayload(this.getRsvpSettingsPayload()),
      template: rootTemplate,
      content: this.sanitizePayload(this.getContentPayload())
    };
  }

  private captureAutoSaveBaseline(): void {
    if (!this.invitation) return;
    const payload = this.invitationUpdatePayload();
    this.lastAutoSavedPayload = JSON.stringify(payload);
    this.lastEditorInput = JSON.stringify([payload, this.event?.date, this.event?.time]);
    this.lastAutoSavedEventSettings = JSON.stringify(this.getCleanSongRequestSettings());
    this.lastAutoSavedEventDate = this.event?.date || '';
    this.lastAutoSavedEventTime = this.event?.time || '';
    this.autoSaveStatus = 'idle';
    this.autoSaveBlockedReason = '';
  }

  private draft?: LocalDraft;
  editorReady = false;
  private awaitingEvent = false;
  private initialEventRevision?: string;
  private destroyedEditor = false;
  private draftCached = false;
  recoveryBlocked = false;
  private localTimer?: ReturnType<typeof setTimeout>;
  recovery?: DraftSnapshot;
  recoveryConflict = false;
  localWarning = '';

  private snapshot(): DraftSnapshot {
    return {
      revision: this.invitation?.updatedAt || '',
      payload: JSON.parse(JSON.stringify(this.invitationUpdatePayload())),
      event: {
        revision: this.initialEventRevision,
        date: this.event?.date || '', time: this.event?.time || '',
        settings: this.getCleanSongRequestSettings()
      }
    };
  }

  private loadDraft(): void {
    if (!this.invitation || this.editorReady || this.destroyedEditor || this.loading || this.awaitingEvent) return;
    this.editorReady = true;
    this.initialEventRevision = this.event?.updatedAt;
    if (!this.autoSaveQueued) this.captureAutoSaveBaseline();
    else {
      this.autoSaveQueued = false;
      this.scheduleAutoSave(150);
    }
    const owner = this.invitation.owner;
    if (typeof owner !== 'string' || !owner || !this.invitation.updatedAt) {
      this.localWarning = 'No hay respaldo local disponible. Mantén abierta esta pestaña hasta guardar.';
      return;
    }
    try {
      this.draft = new LocalDraft(owner, this.getInvitationId(this.invitation));
      const cached = this.draft.read(this.lastAutoSavedPayload);
      if (!cached) return;
      if (!this.hasChanges(cached)) {
        this.draft.clear();
        return;
      }
      this.recovery = cached;
      this.recoveryConflict = cached.revision !== this.invitation.updatedAt ||
        (cached.event.revision !== this.initialEventRevision && this.eventChanged(cached));
      this.autoSaveStatus = 'paused';
      this.autoSaveBlockedReason = 'Copia local pendiente de revisión';
    } catch {
      this.localWarning = 'No se pudo leer la copia local. No cierres la pestaña si falla el guardado.';
    }
  }

  restoreDraft(): void {
    const copy = this.recovery;
    if (!copy || !this.invitation || this.recoveryConflict) return;
    const data = copy.payload;
    const { slug, accessMode, rsvpSettings, content, template } = data;
    Object.assign(this.invitation, { slug, accessMode, rsvpSettings, content, template });
    this.hasSelectedDesign = Boolean(content.template || template || content.visualDesign?.active);
    if (this.event && copy.event.revision === this.initialEventRevision) {
      this.event.date = copy.event.date;
      this.event.time = copy.event.time;
      this.event.externalContent = { ...this.event.externalContent, songRequestSettings: copy.event.settings };
    }
    this.ensureContentCollections();
    this.ensureRsvpSettings();
    this.syncEditorTextFields();
    this.recovery = undefined;
    this.flushLocalDraft();
    this.scheduleAutoSave(150);
  }

  discardCopy(): void {
    this.confirmDialogService.confirm({
      title: '¿Descartar la copia de este dispositivo?',
      message: 'Se conservará la versión del servidor y se quitarán los cambios locales sin sincronizar.',
      confirmText: 'Descartar copia', cancelText: 'Volver', type: 'danger'
    }).then(confirmed => {
      if (!confirmed) return;
      this.draft?.clear();
      this.recovery = undefined;
      this.autoSaveStatus = 'idle';
      this.scheduleAutoSave(200);
    });
  }

  downloadCopy(): void {
    const copy = this.recovery || this.snapshot();
    const url = URL.createObjectURL(new Blob([JSON.stringify(copy)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'velisse-borrador-' + this.getInvitationId(this.invitation) + '.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }

  private hasChanges(copy: DraftSnapshot): boolean {
    return JSON.stringify(copy.payload) !== this.lastAutoSavedPayload || this.eventChanged(copy);
  }

  private eventChanged(copy: DraftSnapshot): boolean {
    return copy.event.date !== this.lastAutoSavedEventDate || copy.event.time !== this.lastAutoSavedEventTime ||
      JSON.stringify(copy.event.settings) !== this.lastAutoSavedEventSettings;
  }

  private backup(copy: DraftSnapshot): void {
    if (!this.editorReady || this.recovery || !this.draft || !this.lastAutoSavedPayload) return;
    if (!this.hasChanges(copy) && !this.autoSaveInFlight && !this.recoveryBlocked) {
      this.draft.clear();
      this.draftCached = false;
      this.localWarning = '';
      return;
    }
    this.draftCached = this.draft.write(copy, this.lastAutoSavedPayload);
    this.localWarning = this.draftCached ? '' :
      'No se pudo respaldar en este navegador. Descarga una copia antes de salir.';
  }

  @HostListener('window:online')
  resumeDraftSync(): void {
    if (!this.retryWhenOnline || this.autoSaveStatus !== 'error' || this.recoveryBlocked ||
        this.recovery || this.autoSaveInFlight || this.destroyedEditor) return;
    // Reconnect only saves the draft. Never repeat a publish or upload action.
    this.retryWhenOnline = false;
    this.scheduleAutoSave(150);
  }

  @HostListener('document:visibilitychange')
  onVisibilityChange(): void {
    if (document.hidden) this.flushLocalDraft();
  }

  @HostListener('window:pagehide')
  flushLocalDraft(): void {
    if (this.localTimer) clearTimeout(this.localTimer);
    this.localTimer = undefined;
    if (this.editorReady && this.invitation && !this.loading) this.backup(this.snapshot());
  }

  private runAutoSave(): void {
    this.autoSaveTimer = undefined;
    if (!this.invitation || this.loading || !this.editorReady || this.recovery || this.recoveryBlocked) return;
    if (this.saving || this.publishing || this.assetUploading) {
      if (!this.destroyedEditor) this.scheduleAutoSave(700);
      return;
    }
    if (this.autoSaveInFlight) {
      this.autoSaveQueued = true;
      return;
    }
    this.flushLocalDraft();
    const reason = this.accessPinError || this.getRsvpDeadlineValidationError() || this.getDigitalEnvelopeValidationError();
    if (reason) {
      this.autoSaveStatus = 'paused';
      this.autoSaveBlockedReason = 'Completa el dato marcado: ' + reason;
      return;
    }
    this.syncDraft('auto');
  }

  private syncDraft(mode: 'auto' | 'manual' | 'publish' | 'asset', afterSave?: () => void, abort?: () => void): void {
    if (!this.invitation || this.recovery || this.recoveryBlocked || !this.editorReady) {
      if (mode === 'asset') this.assetUploading = false;
      abort?.();
      return;
    }
    if (this.autoSaveInFlight) {
      this.autoSaveQueued = true;
      if (mode === 'asset') this.assetUploading = false;
      if (mode !== 'auto') this.message = 'Guardando los cambios anteriores. Espera a que termine la sincronización.';
      abort?.();
      return;
    }
    if (this.autoSaveTimer) clearTimeout(this.autoSaveTimer);
    this.autoSaveTimer = undefined;
    const snapshot = this.snapshot();
    this.backup(snapshot);
    if (mode === 'auto' && !this.hasChanges(snapshot)) {
      this.autoSaveStatus = this.confirmedSave ? 'saved' : 'idle';
      return;
    }
    const serialized = JSON.stringify(snapshot.payload);
    const settings = JSON.stringify(snapshot.event.settings);
    const eventId = this.getEventId();
    const eventDelta: any = {};
    if (snapshot.event.date !== this.lastAutoSavedEventDate) eventDelta.date = snapshot.event.date;
    if (snapshot.event.time !== this.lastAutoSavedEventTime) eventDelta.time = snapshot.event.time;
    if (settings !== this.lastAutoSavedEventSettings) eventDelta.songRequestSettings = snapshot.event.settings;
    if (Object.keys(eventDelta).length && this.initialEventRevision) eventDelta.revision = this.initialEventRevision;
    this.autoSaveInFlight = true;
    this.retryWhenOnline = false;
    this.autoSaveStatus = 'saving';
    this.saving = mode === 'manual';
    this.publishing = mode === 'publish';
    this.error = '';
    const fail = (err: any) => {
      abort?.();
      this.autoSaveInFlight = this.saving = this.publishing = false;
      if (mode === 'asset') this.assetUploading = false;
      this.autoSaveStatus = 'error';
      this.retryWhenOnline = err.status === 0;
      this.backup(this.snapshot());
      this.recoveryBlocked = err.status === 409 && err.error?.code !== 'DRAFT_INCOMPLETE';
      this.error = this.getFriendlyErrorMessage(err) + (this.draftCached
        ? ' Tus cambios siguen en este navegador.' : ' Mantén abierta esta pestaña y descarga una copia.');
      if (this.autoSaveQueued && !this.recoveryBlocked && !this.destroyedEditor) {
        this.autoSaveQueued = false;
        this.scheduleAutoSave(1200);
      }
    };
    const finish = () => {
      this.lastAutoSavedEventSettings = settings;
      this.lastAutoSavedEventDate = snapshot.event.date;
      this.lastAutoSavedEventTime = snapshot.event.time;
      const newer = this.hasChanges(this.snapshot());
      this.autoSaveInFlight = this.saving = false;
      if (mode === 'asset') this.assetUploading = false;
      this.autoSaveQueued = false;
      if (newer) {
        abort?.();
        this.publishing = false;
        this.backup(this.snapshot());
        if (!this.destroyedEditor) this.scheduleAutoSave(150);
        if (mode === 'publish') this.error = 'Hay cambios nuevos. Espera a que se guarden y vuelve a publicar.';
        return;
      }
      this.draft?.clear();
      this.draftCached = false;
      this.localWarning = '';
      this.autoSaveStatus = 'saved';
      this.confirmedSave = mode==='auto' ? 'Guardado automáticamente' : 'Guardado en Velisse';
      if (afterSave) { this.destroyedEditor ? abort?.() : afterSave(); return; }
      if (mode === 'publish') {
        this.publishSavedDraft(this.getInvitationId(this.invitation));
      } else if (mode === 'manual' || mode === 'asset') {
        this.message = mode === 'asset' ? 'Archivo guardado en Velisse.' : 'Cambios guardados en Velisse.';
        this.clearMessageAfterDelay();
      }
    };
    this.api.saveEditorDraft(this.invitation, this.lastAutoSavedPayload, snapshot.payload).subscribe({
      next: ({ invitation }) => {
        // A delayed reply must not overwrite fields typed while the request was in flight.
        if (!this.invitation) return;
        this.invitation.updatedAt = invitation.updatedAt;
        this.invitation.editedSections = invitation.editedSections;
        this.lastAutoSavedPayload = serialized;
        this.publicUrl = window.location.origin + '/new/i/' + invitation.slug;
        if (!eventId || !Object.keys(eventDelta).length) { finish(); return; }
        this.backup(this.snapshot());
        this.api.updateEditorSchedule(eventId, eventDelta).subscribe({
          next: ({ event }) => {
            this.initialEventRevision = event.updatedAt;
            if (this.event) this.event.updatedAt = event.updatedAt;
            finish();
          },
          error: fail
        });
      },
      error: fail
    });
  }

  continueToEvent(): void {
    if (!this.invitation || !this.getEventId() || !this.editorReady || this.saving || this.publishing ||
        this.recovery || this.recoveryBlocked || this.autoSaveInFlight || this.assetUploading) return;
    const guide = this.getInvitationId(this.invitation);
    const from = this.sectionsNavigatorCollapsed ? this.activeTab : 'sections';
    const open = () => this.router.navigate(['/new/events', this.getEventId()], {
      queryParams: { tab: 'info', guide, from }
    });
    if (this.hasChanges(this.snapshot())) this.save(open);
    else open();
  }

  get accessPinError(): string {
    const gate = this.invitation?.content.accessScreen;
    return this.privateAccess && gate?.requirePin && gate.pinMode === 'event' && !gate.eventPin?.trim()
      ? 'Escribe o genera el NIP del evento.' : '';
  }

  save(afterSave?: () => void, abort?: () => void): void {
    if (!this.invitation) { abort?.(); return; }
    if (this.autoSaveTimer) clearTimeout(this.autoSaveTimer);
    this.autoSaveTimer = undefined;
    this.flushLocalDraft();
    if (this.accessPinError) {
      this.activeTab = 'access';
      this.error = this.accessPinError;
      abort?.();
      return;
    }
    const deadlineError = this.getRsvpDeadlineValidationError();
    if (deadlineError) {
      this.activeTab = 'rsvp';
      this.message = '';
      this.error = `❌ ${deadlineError}`;
      abort?.();
      return;
    }
    const envelopeError = this.getDigitalEnvelopeValidationError();
    if (envelopeError) {
      this.activeTab = 'digitalEnvelope';
      this.message = '';
      this.error = `❌ ${envelopeError}`;
      abort?.();
      return;
    }
    this.message = '';
    this.syncDraft('manual', afterSave, abort);
  }

  syncSongRequestActive(active: boolean): void {
    if (!this.invitation) return;
    this.ensureContentCollections();
    if (this.invitation.content?.sectionSettings) {
      this.invitation.content.sectionSettings.songRequests = active;
    }
    if (this.event) {
      if (!this.event.externalContent) this.event.externalContent = {};
      if (!this.event.externalContent.songRequestSettings) {
        this.event.externalContent.songRequestSettings = {};
      }
      this.event.externalContent.songRequestSettings.enabled = active;
    }
  }

  publish(): void {
    if (!this.invitation) return;
    this.flushLocalDraft();
    if (this.publishing || this.saving || this.autoSaveInFlight) return;
    if (this.accessPinError) {
      this.activeTab = 'access';
      this.error = this.accessPinError;
      return;
    }
    if (!this.hasSelectedDesign) {
      this.goToDesignChoice('Antes de publicar, elige cómo quieres diseñar tu invitación. Puedes cambiar de método después sin perder los datos del evento.');
      return;
    }
    const deadlineError = this.getRsvpDeadlineValidationError();
    if (deadlineError) {
      this.activeTab = 'rsvp';
      this.message = '';
      this.error = `❌ ${deadlineError}`;
      return;
    }
    const envelopeError = this.getDigitalEnvelopeValidationError();
    if (envelopeError) {
      this.activeTab = 'digitalEnvelope';
      this.message = '';
      this.error = `❌ ${envelopeError}`;
      return;
    }
    this.message = '';
    this.syncDraft('publish');
  }

  private publishSavedDraft(invitationId: string): void {
    const submitted = this.snapshot();
    this.api.publishInvitation(invitationId).subscribe({
      next: (res) => {
        const { invitation, publicUrl, message, warning } = res as any;
        if (this.invitation && JSON.stringify(submitted) !== JSON.stringify(this.snapshot())) {
          this.invitation.updatedAt = invitation.updatedAt;
          this.invitation.status = invitation.status;
          this.publishing = false;
          this.backup(this.snapshot());
          this.message = 'Versión anterior publicada. Guardando tus cambios nuevos en el borrador.';
          this.scheduleAutoSave(150);
          return;
        }
        this.invitation = invitation;
        if (this.invitation) {
          if (!this.invitation.content.palette) this.invitation.content.palette = { primary: '#1f2a44', secondary: '#f7f2ea', accent: '#b67b4b' };
          if (!this.invitation.accessMode) this.invitation.accessMode = 'open';
          this.ensureContentCollections();
          this.ensureRsvpSettings();
          this.syncEditorTextFields();
          this.captureAutoSaveBaseline();
        }
        this.publicUrl = publicUrl ? publicUrl.replace('/i/', '/new/i/') : `${window.location.origin}/new/i/${invitation.slug}`;
        let successMsg = '🎉 ¡Invitación guardada y publicada exitosamente!';
        if (message && message.includes('SMTP')) {
          successMsg += ' (Nota: no se envió correo por SMTP no configurado)';
        } else if (warning) {
          successMsg += ` (${warning})`;
        }
        this.message = successMsg;
        this.publishing = false;
        this.clearMessageAfterDelay();
      },
      error: (error) => {
        const friendly = this.getFriendlyErrorMessage(error);
        if (friendly.includes('ya está ocupada')) {
          this.error = friendly;
        } else {
          const statusCode = error.status ? ` (HTTP ${error.status})` : '';
          this.error = `❌ Error al publicar la invitación${statusCode}: ${friendly}`;
        }
        this.publishing = false;
      }
    });
  }

  deleteInvitation(): void {
    if (!this.invitation) return;
    const invId = this.getInvitationId(this.invitation);
    if (!invId) return;

    this.confirmDialogService.confirm({
      title: 'Eliminar Invitación',
      message: `¿Estás seguro de que deseas eliminar permanentemente la invitación "${this.invitation.content?.headline || this.invitation.slug}"? Esta acción no se puede deshacer.`,
      confirmText: 'Sí, eliminar',
      cancelText: 'Cancelar',
      type: 'danger'
    }).then(confirmed => {
      if (!confirmed) return;
      this.saving = true;
      this.api.deleteInvitation(invId).subscribe({
        next: () => {
          this.saving = false;
          const eventId = this.getEventId();
          if (eventId) {
            this.router.navigate(['/new/events', eventId]);
          } else {
            this.router.navigate(['/new/events']);
          }
        },
        error: (err) => {
          this.saving = false;
          this.error = err?.error?.message || 'Error al eliminar la invitación';
        }
      });
    });
  }

  viewAccessPreview(): void {
    this.viewPreview('access');
  }

  viewPreview(section: 'access' | 'invitation' = 'invitation'): void {
    if (!this.invitation) return;
    if (section === 'invitation' && this.activeTab === 'plans' && this.plansTab?.exploring) {
      this.plansTab.openLivePreviewWindow();
      return;
    }
    if (!this.hasSelectedDesign) {
      this.goToDesignChoice('Selecciona un diseño para poder abrir la vista previa.');
      return;
    }
    if (!this.editorReady || this.autoSaveInFlight || this.publishing || this.saving || this.assetUploading ||
        this.recovery || this.recoveryBlocked) {
      this.message = 'Completa el guardado del borrador antes de abrir la vista previa.';
      return;
    }
    const id = this.getInvitationId(this.invitation);
    const tab = this.sectionsNavigatorCollapsed ? this.activeTab : 'sections';
    const page = tab === 'sections' ? 'Secciones' : tab === 'plans' ? 'Diseño'
      : this.choices[tab]?.label || this.currentSectionInfo?.shortTitle || 'Datos';
    const url = draftPreviewUrl(id, { mode:'template', tpl:this.selectedTemplateKey(), device:'mobile', section, tab, page });
    const preview = window.open('', '_blank');
    if (!preview) { this.error = 'Permite las ventanas emergentes para abrir la vista previa.'; return; }
    const open = () => { if (!preview.closed) preview.location.replace(url); };
    if (!this.hasChanges(this.snapshot())) { open(); return; }
    preview.document.body.textContent = 'Guardando borrador…';
    this.save(open, () => preview.close());
  }

  viewPublic(): void {
    if (!this.invitation) return;
    if (!this.hasSelectedDesign) {
      this.goToDesignChoice('Selecciona un diseño para poder abrir la vista previa.');
      return;
    }
    if (this.invitation.status !== 'published') {
      this.viewPreview();
      return;
    }
    window.open(this.publicUrl || `/new/i/${this.invitation.slug}`, '_blank');
  }

  selectAsset(eventOrPayload: any, folderArg?: AssetFolder): void {
    const folder: AssetFolder = folderArg || eventOrPayload?.folder || 'covers';
    let files: File[] = [];

    if (Array.isArray(eventOrPayload)) {
      files = eventOrPayload.filter(f => f instanceof File);
    } else if (eventOrPayload instanceof File) {
      files = [eventOrPayload];
    } else if (Array.isArray(eventOrPayload?.files)) {
      files = eventOrPayload.files.filter((f: any) => f instanceof File);
    } else if (eventOrPayload?.file instanceof File) {
      files = [eventOrPayload.file];
    } else if (eventOrPayload?.target?.files) {
      files = Array.from(eventOrPayload.target.files as FileList);
    } else if (eventOrPayload?.event?.target?.files) {
      files = Array.from(eventOrPayload.event.target.files as FileList);
    }

    if (!files.length || !this.invitation) return;

    this.uploadAssetFiles(files, folder);
  }

  uploadAssetFiles(files: File[], folder: AssetFolder): void {
    if (!this.invitation || !files.length) return;

    if (folder === 'music' && !this.canUseMusic()) {
      this.openUpgradeForFeature('music', 'Música de fondo');
      return;
    }

    if (folder === 'assets' && !this.canUseGuestAlbum()) {
      this.openUpgradeForFeature('collective_album', 'Álbum colectivo de invitados');
      return;
    }

    if (folder === 'gallery') {
      const maxPhotos = this.planPermissions.getNumericLimit(this.currentPlan, 'gallery_photos') || 20;
      const existingCount = this.invitation.content?.gallery?.length || 0;
      if (existingCount + files.length > maxPhotos) {
        this.planPermissions.openUpgradeModal({
          featureKey: 'gallery_photos',
          featureLabel: 'Galería oficial (fotos)',
          customMessage: `Tu plan ${this.currentPlan?.name || 'actual'} permite hasta ${maxPhotos} fotografías oficiales en la galería (tienes ${existingCount}). Cambia de plan para subir hasta 50, 200 o 500 fotos.`,
          currentPlan: this.currentPlan,
          eventId: this.getEventId(),
          eventTitle: this.event?.title,
          invitationId: this.getInvitationId(this.invitation)
        });
        return;
      }
    }

    // Validar archivos
    const validFiles: File[] = [];
    for (const file of files) {
      const valError = this.validateAsset(file, folder);
      if (valError) {
        this.error = valError;
      } else {
        validFiles.push(file);
      }
    }

    if (!validFiles.length) return;

    // Si es galería y son múltiples imágenes, subida secuencial
    if (folder === 'gallery' && validFiles.length > 1) {
      this.assetUploading = true;
      this.error = '';
      const total = validFiles.length;
      const uploadedUrls: string[] = [];
      let currentIdx = 0;

      const uploadNext = () => {
        if (currentIdx >= total) {
          if (this.invitation && uploadedUrls.length) {
            this.invitation.content.gallery = [
              ...(this.invitation.content.gallery || []),
              ...uploadedUrls
            ];
            this.persistUploadedAsset();
          }
          this.assetUploading = false;
          this.assetMessage = '';
          this.message = `🎉 ¡${uploadedUrls.length} fotos agregadas a la galería exitosamente!`;
          return;
        }

        const currentFile = validFiles[currentIdx];
        this.assetMessage = `Optimizando y subiendo foto ${currentIdx + 1} de ${total}...`;
        this.api.uploadOptimizedAsset(currentFile, { folder, event: this.getEventId() }).subscribe({
          next: (upload) => {
            uploadedUrls.push(upload.publicUrl);
            currentIdx++;
            uploadNext();
          },
          error: () => {
            this.error = `Error al subir "${currentFile.name}". Se intentará continuar con las siguientes.`;
            currentIdx++;
            uploadNext();
          }
        });
      };

      uploadNext();
      return;
    }

    // Subida de archivo único (covers, music, assets, o 1 sola foto de galería)
    const file = validFiles[0];
    this.assetUploading = true;
    this.assetMessage = '';
    this.error = '';

    this.api.uploadOptimizedAsset(file, { folder, event: this.getEventId() }).subscribe({
      next: (upload) => {
        if (!this.invitation) return;
        if (folder === 'covers') {
          this.invitation.content.coverImageUrl = upload.publicUrl;
          this.message = '✅ ¡Foto de portada actualizada exitosamente!';
        }
        if (folder === 'music') {
          this.invitation.content.musicUrl = upload.publicUrl;
          this.message = '🎉 ¡Archivo de música de fondo subido exitosamente!';
        }
        if (folder === 'gallery') {
          this.invitation.content.gallery = [...(this.invitation.content.gallery || []), upload.publicUrl];
          this.message = '✅ ¡Foto agregada a la galería exitosamente!';
        }
        if (folder === 'assets') {
          this.invitation.content.privateAlbumEnabled = true;
          this.invitation.content.privateAlbum = [...(this.invitation.content.privateAlbum || []), upload.publicUrl];
        }
        this.persistUploadedAsset();
        this.assetUploading = false;
      },
      error: (error) => {
        this.error = error?.error?.message || 'No se pudo subir el archivo.';
        this.assetUploading = false;
      }
    });
  }

  uploadEnvelopeQr(eventOrPayload: any): void {
    let file: File | undefined;
    if (eventOrPayload instanceof File) {
      file = eventOrPayload;
    } else if (Array.isArray(eventOrPayload) && eventOrPayload[0] instanceof File) {
      file = eventOrPayload[0];
    } else if (eventOrPayload?.file instanceof File) {
      file = eventOrPayload.file;
    } else if (Array.isArray(eventOrPayload?.files) && eventOrPayload.files[0] instanceof File) {
      file = eventOrPayload.files[0];
    } else if (eventOrPayload?.target?.files?.[0]) {
      file = eventOrPayload.target.files[0];
    } else if (eventOrPayload?.event?.target?.files?.[0]) {
      file = eventOrPayload.event.target.files[0];
    }

    if (!file || !this.invitation) return;

    this.assetUploading = true;
    this.assetMessage = '';
    this.error = '';
    this.api.uploadOptimizedAsset(file, { folder: 'covers', event: this.getEventId() }).subscribe({
      next: (upload) => {
        if (!this.invitation) return;
        if (!this.invitation.content.digitalEnvelope) {
          this.invitation.content.digitalEnvelope = { bank: '', account: '', clabe: '', holder: '', note: '', qrImageUrl: '' };
        }
        this.invitation.content.digitalEnvelope.qrImageUrl = upload.publicUrl;
        this.persistUploadedAsset();
        this.message = '✅ Foto de código QR bancario subida exitosamente.';
        this.assetUploading = false;
      },
      error: (error) => {
        this.error = error?.error?.message || '❌ Error al subir la foto del código QR bancario.';
        this.assetUploading = false;
      }
    });
  }

  uploadDressCodeImage(eventOrPayload: any): void {
    let file: File | undefined;
    if (eventOrPayload instanceof File) {
      file = eventOrPayload;
    } else if (Array.isArray(eventOrPayload) && eventOrPayload[0] instanceof File) {
      file = eventOrPayload[0];
    } else if (eventOrPayload?.file instanceof File) {
      file = eventOrPayload.file;
    } else if (Array.isArray(eventOrPayload?.files) && eventOrPayload.files[0] instanceof File) {
      file = eventOrPayload.files[0];
    } else if (eventOrPayload?.target?.files?.[0]) {
      file = eventOrPayload.target.files[0];
    } else if (eventOrPayload?.event?.target?.files?.[0]) {
      file = eventOrPayload.event.target.files[0];
    }

    if (!file || !this.invitation) return;

    this.assetUploading = true;
    this.assetMessage = '';
    this.error = '';
    this.api.uploadOptimizedAsset(file, { folder: 'covers', event: this.getEventId() }).subscribe({
      next: (upload) => {
        if (!this.invitation) return;
        if (!this.invitation.content) this.invitation.content = {};
        this.invitation.content.dressCodeImageUrl = upload.publicUrl;
        this.persistUploadedAsset();
      },
      error: (error) => {
        this.error = error?.status === 501
          ? 'El almacenamiento no está disponible. Puedes continuar sin cambiar la foto.'
          : 'No se pudo subir la foto de vestimenta. Revisa la conexión y vuelve a elegir la imagen.';
        this.assetUploading = false;
      }
    });
  }

  removeDressCodeImage(): void {
    if (!this.invitation?.content) return;
    this.invitation.content.dressCodeImageUrl = '';
    this.scheduleAutoSave(0);
  }

  uploadBrandAsset(target: 'horizontal' | 'monogram' | 'pass', files: File[]): void {
    const file = files?.[0];
    if (!file || !this.invitation) return;

    const validationError = this.validateAsset(file, 'covers');
    if (validationError) {
      this.error = validationError;
      return;
    }

    this.assetUploading = true;
    const label = target === 'monogram' ? 'monograma' : target === 'pass' ? 'logo del pase' : 'logo horizontal';
    this.assetMessage = `Subiendo ${label}...`;
    this.error = '';
    this.api.uploadOptimizedAsset(file, { folder: 'covers', event: this.getEventId() }).subscribe({
      next: (upload) => {
        if (!this.invitation) return;
        if (!this.invitation.content) this.invitation.content = {};
        this.setBrandAssetUrl(target, upload.publicUrl);
        this.persistUploadedAsset();
        this.message = `${label.charAt(0).toUpperCase()}${label.slice(1)} subido correctamente.`;
      },
      error: (error) => {
        this.error = error?.error?.message || 'No se pudo subir el logo. Revisa la conexión e intenta nuevamente.';
        this.assetUploading = false;
        this.assetMessage = '';
      }
    });
  }

  removeBrandAsset(target: 'horizontal' | 'monogram' | 'pass'): void {
    if (!this.invitation?.content) return;
    this.setBrandAssetUrl(target, '');
    this.assetMessage = 'Imagen de identidad removida. Guarda la invitación para confirmar el cambio.';
    this.clearMessageAfterDelay();
  }

  private setBrandAssetUrl(target: 'horizontal' | 'monogram' | 'pass', url: string): void {
    if (!this.invitation?.content) return;
    if (target === 'monogram') {
      this.invitation.content.brandMonogramUrl = url;
    } else if (target === 'pass') {
      this.invitation.content.passLogoUrl = url;
    } else {
      this.invitation.content.brandLogoUrl = url;
    }
  }

  private validateAsset(file: File, folder: AssetFolder): string {
    const isMusic = folder === 'music';
    const allowedTypes = isMusic ? this.audioTypes : this.imageTypes;
    if (!allowedTypes.has(file.type)) return isMusic ? 'Formato de audio no soportado.' : 'Formato de imagen no soportado.';
    if (isMusic) {
      if (file.size > this.maxAudioSize) return 'El audio no debe exceder 10MB.';
      return '';
    }
    if (file.type === 'image/gif' && file.size > this.maxImageSize) return 'El GIF animado no debe exceder 5MB.';
    if (file.size > 50 * 1024 * 1024) return 'La imagen es demasiado grande (máximo 50MB antes de optimizar).';
    return '';
  }

  checkout(pack: PaymentPackage): void {
    if (!this.invitation || pack === 'free') return;
    this.checkoutLoading = pack;
    this.error = '';
    this.message = '';
    this.api.createCheckout({ package: pack, event: this.getEventId(), invitation: this.getInvitationId(this.invitation) }).subscribe({
      next: ({ checkoutUrl, manualPayment, message }) => {
        if (checkoutUrl) {
          window.location.href = checkoutUrl;
          return;
        }
        this.message = manualPayment ? (message || 'Pago manual registrado como pendiente.') : (message || 'Plan activado con éxito.');
        this.checkoutLoading = '';
        this.loadPlans();
      },
      error: (error) => {
        this.error = error.error?.message || 'No se pudo iniciar el checkout.';
        this.checkoutLoading = '';
      }
    });
  }

  formatPrice(plan: PlanDefinition): string {
    return plan.amount ? `$${Math.round(plan.amount / 100).toLocaleString('es-MX')} MXN` : 'Gratis';
  }

  planLimitText(plan: PlanDefinition): string {
    const limits = plan.limits;
    const items = [
      `${limits.guests} invitados`,
      `${limits.galleryImages} imágenes`,
      limits.music ? 'música' : 'sin música',
      limits.premiumTemplates ? 'plantillas premium' : 'plantillas free',
      limits.exportData ? 'exportación' : 'sin exportación',
      limits.whatsappMessaging ? 'WhatsApp individual' : '',
      limits.whatsappBulk ? 'WhatsApp masivo' : '',
      limits.checkIn ? 'check-in QR' : '',
      limits.seating ? 'mesas' : '',
      limits.guestAlbum ? 'álbum invitados' : '',
      limits.customDomain ? 'dominio custom' : '',
      limits.whiteLabel ? 'marca blanca' : ''
    ].filter(Boolean);
    return items.join(' · ');
  }

  isProPlan(key?: string): boolean {
    return ['pro', 'planner_studio_monthly', 'planner_studio_yearly', 'planner_pro_monthly', 'planner_pro_yearly', 'organizer'].includes(key || '');
  }

  isEventPlan(key?: string): boolean {
    return ['essential', 'signature', 'experience', 'event', 'event_12m', 'external_dashboard_12m'].includes(key || '');
  }

  canCheckoutPlan(plan: PlanDefinition): boolean {
    if (!plan || plan.key === 'free') return false;
    return this.planPermissions.canUpgradeTo(this.currentPlan, plan.key);
  }

  checkoutScopeText(plan: PlanDefinition): string {
    if (this.isEventPlan(plan.key)) return 'Aplica a este evento completo y a todas sus invitaciones.';
    if (this.isProPlan(plan.key)) return 'Aplica a toda la cuenta. Desbloquea funciones Pro para todos tus eventos.';
    return 'Plan gratuito para pruebas iniciales.';
  }

  getInvitationId(invitation?: InvitationModel): string {
    return invitation?._id || invitation?.id || '';
  }

  getEventId(): string {
    return this.event?._id || this.event?.id || '';
  }

  private focusNewRecord(section: 'itinerary' | 'locations' | 'giftRegistry' | 'lodging'): void {
    // Wait for ngFor to render the new row without stealing focus after a tab change.
    setTimeout(() => {
      if (this.activeTab !== section && this.activeTab !== 'all') return;
      const records = document.querySelectorAll<HTMLElement>('.record-' + section);
      const record = records.item(records.length - 1);
      record?.querySelector<HTMLInputElement>('input:not([type=hidden]):not([disabled])')?.focus({preventScroll:true});
      record?.scrollIntoView({block:'start', behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'});
    });
  }

  addItineraryItem(): void {
    if (!this.invitation) return;
    this.ensureContentCollections();
    this.invitation.content.itinerary!.push({ time: '', title: '', description: '' });
    this.focusNewRecord('itinerary');
  }

  removeItineraryItem(index: number): void {
    if (!this.invitation?.content.itinerary) return;
    this.invitation.content.itinerary.splice(index, 1);
  }

  moveItineraryItem(index: number, direction: -1 | 1): void {
    const items = this.invitation?.content.itinerary;
    if (!items) return;
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= items.length) return;
    const [item] = items.splice(index, 1);
    items.splice(nextIndex, 0, item);
  }

  addLocation(): void {
    if (!this.invitation) return;
    this.ensureContentCollections();
    this.invitation.content.locations!.push({ type: 'recepción', name: '', address: '', mapUrl: '', wazeUrl: '', notes: '', schedule: [], priority: this.invitation.content.locations!.length });
    this.focusNewRecord('locations');
  }

  removeLocation(index: number): void {
    if (!this.invitation?.content.locations) return;
    this.invitation.content.locations.splice(index, 1);
    delete this.locationSearchResults[index];
    delete this.locationSearchLoading[index];
    this.scheduleAutoSave();
  }

  onLocationNameInput(index: number, query?: string): void {
    if (this.searchTimeouts[index]) clearTimeout(this.searchTimeouts[index]);
    const trimmed = (query || '').trim();
    if (!trimmed || trimmed.length < 3) {
      this.locationSearchResults[index] = [];
      this.locationSearchLoading[index] = false;
      return;
    }
    this.locationSearchLoading[index] = true;
    this.searchTimeouts[index] = setTimeout(() => {
      this.api.searchPlaces(trimmed).subscribe({
        next: (results) => {
          this.locationSearchResults[index] = results;
          this.locationSearchLoading[index] = false;
        },
        error: () => {
          this.locationSearchResults[index] = [];
          this.locationSearchLoading[index] = false;
        }
      });
    }, 450);
  }

  selectLocationSearchResult(index: number, result: PlaceSearchResult): void {
    if (!this.invitation?.content.locations?.[index]) return;
    const loc = this.invitation.content.locations[index];
    if (result.name) loc.name = result.name;
    if (result.address) loc.address = result.address;
    if (result.mapUrl) loc.mapUrl = result.mapUrl;
    if (result.wazeUrl) loc.wazeUrl = result.wazeUrl;
    loc.lat = result.lat; loc.lon = result.lon;
    if (result.type) loc.type = result.type;
    if (result.phone) loc.phone = result.phone;
    if (result.websiteUrl) loc.websiteUrl = result.websiteUrl;
    this.locationSearchResults[index] = [];
    this.scheduleAutoSave();
  }

  onLodgingNameInput(index: number, query?: string): void {
    if (this.lodgingSearchTimeouts[index]) clearTimeout(this.lodgingSearchTimeouts[index]);
    const trimmed = (query || '').trim();
    if (trimmed.length < 3) {
      this.lodgingSearchResults[index] = [];
      this.lodgingSearchLoading[index] = false;
      return;
    }
    this.lodgingSearchLoading[index] = true;
    this.lodgingSearchTimeouts[index] = setTimeout(() => {
      this.api.searchPlaces(trimmed).subscribe({
        next: (results) => {
          this.lodgingSearchResults[index] = results;
          this.lodgingSearchLoading[index] = false;
        },
        error: () => {
          this.lodgingSearchResults[index] = [];
          this.lodgingSearchLoading[index] = false;
        }
      });
    }, 450);
  }

  selectLodgingSearchResult(index: number, result: PlaceSearchResult): void {
    const lodging = this.invitation?.content.lodging?.[index];
    if (!lodging) return;
    if (result.name) lodging.name = result.name;
    if (result.address) lodging.address = result.address;
    if (result.mapUrl) lodging.mapUrl = result.mapUrl;
    if (result.wazeUrl) lodging.wazeUrl = result.wazeUrl;
    if (result.phone) lodging.phone = result.phone;
    if (result.websiteUrl) {
      lodging.websiteUrl = result.websiteUrl;
      if (!lodging.url) lodging.url = result.websiteUrl;
    }
    if (result.schedule?.length && !lodging.schedule?.some(line => line.trim())) lodging.schedule = result.schedule;
    lodging.lat = result.lat;
    lodging.lon = result.lon;
    this.lodgingSearchResults[index] = [];
    this.message = 'Hotel detectado. Revisa el convenio, la tarifa y las instrucciones de reservación.';
    this.clearMessageAfterDelay();
    this.scheduleAutoSave();
  }

  async extractLodgingMapInfo(index: number): Promise<void> {
    const lodging = this.invitation?.content.lodging?.[index];
    if (!lodging?.mapUrl) return;
    this.lodgingExtractLoading[index] = true;
    try {
      const parsed = await this.api.parseGoogleMapsUrl(lodging.mapUrl);
      if (parsed.name) lodging.name = parsed.name;
      if (parsed.address) lodging.address = parsed.address;
      if (parsed.mapUrl) lodging.mapUrl = parsed.mapUrl;
      if (parsed.wazeUrl) lodging.wazeUrl = parsed.wazeUrl;
      if (parsed.phone) lodging.phone = parsed.phone;
      if (parsed.websiteUrl) {
        lodging.websiteUrl = parsed.websiteUrl;
        if (!lodging.url) lodging.url = parsed.websiteUrl;
      }
      if (parsed.schedule?.length && !lodging.schedule?.some(line => line.trim())) lodging.schedule = parsed.schedule;
      if (parsed.lat !== undefined) lodging.lat = parsed.lat;
      if (parsed.lon !== undefined) lodging.lon = parsed.lon;
      this.message = 'Datos del hospedaje extraídos desde Google Maps.';
      this.clearMessageAfterDelay();
      this.scheduleAutoSave();
    } catch {
      this.error = 'No se pudo extraer el hospedaje. Revisa que sea un enlace válido de Google Maps.';
    } finally {
      this.lodgingExtractLoading[index] = false;
    }
  }

  addGiftRegistryItem(): void {
    if (!this.invitation) return;
    this.ensureContentCollections();
    this.invitation.content.giftRegistry!.push({ store: '', title: '', label: '', url: '', imageUrl: '', note: '', priority: this.invitation.content.giftRegistry!.length });
    this.focusNewRecord('giftRegistry');
  }

  removeGiftRegistryItem(index: number): void {
    if (!this.invitation?.content.giftRegistry) return;
    this.invitation.content.giftRegistry.splice(index, 1);
  }

  toggleIdentityMethod(method: 'email' | 'phone', checked: boolean): void {
    if (!this.invitation?.rsvpSettings) return;
    const current = this.invitation.rsvpSettings.identityMethods || ['email', 'phone'];
    this.invitation.rsvpSettings.identityMethods = checked
      ? (Array.from(new Set([...current, method])) as Array<'email' | 'phone'>)
      : (current.filter((item) => item !== method) as Array<'email' | 'phone'>);
  }

  removeMusic(): void {
    if (!this.invitation) return;
    this.invitation.content.musicUrl = '';
    this.scheduleAutoSave(0);
    this.assetMessage = 'Música quitada.';
    this.clearMessageAfterDelay();
  }


  removeCover(): void {
    if (!this.invitation) return;
    this.invitation.content.coverImageUrl = '';
    this.scheduleAutoSave(0);
    this.assetMessage = this.templateArtwork ? 'Se restauró la portada del diseño.' : 'Foto de portada eliminada.';
    this.clearMessageAfterDelay();
  }

  removeGalleryImage(index: number): void {
    if (!this.invitation?.content.gallery) return;
    this.invitation.content.gallery.splice(index, 1);
    this.assetMessage = 'Imagen quitada. Guarda la invitación para confirmar.';
    this.clearMessageAfterDelay();
  }

  removePrivateAlbumImage(index: number): void {
    if (!this.invitation?.content.privateAlbum) return;
    this.invitation.content.privateAlbum.splice(index, 1);
    if (this.invitation.content.privateAlbum.length === 0) {
      this.invitation.content.privateAlbumEnabled = false;
    }
    this.assetMessage = 'Imagen del álbum quitada. Guarda la invitación para confirmar.';
    this.clearMessageAfterDelay();
  }

  togglePrivateAlbum(): void {
    if (!this.invitation) return;
    if (!this.canUseGuestAlbum()) {
      this.openUpgradeForFeature('collective_album', 'Álbum colectivo de invitados');
      return;
    }
    this.invitation.content.privateAlbumEnabled = !this.invitation.content.privateAlbumEnabled;
  }

  canUsePremiumTemplates(): boolean {
    return this.hasPlanFeature('premium_templates');
  }

  canUseWhiteLabel(): boolean {
    return this.hasPlanFeature('white_label');
  }

  canUseCustomSlug(): boolean {
    return this.hasPlanFeature('custom_slug');
  }

  canUseGuestAlbum(): boolean {
    return this.hasPlanFeature('collective_album');
  }

  canUseMusic(): boolean {
    return this.hasPlanFeature('music');
  }

  goBackToEvent(): void {
    if (this.event) {
      this.router.navigate(['/new/events', this.getEventId()]);
    } else {
      this.router.navigate(['/new/events']);
    }
  }

  private ensureVisualDesignIds(design?: VisualInvitationDesign): void {
    if (!design || !Array.isArray(design.sections)) return;
    const uid = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    const seen = new Set<string>();

    for (const section of design.sections) {
      if (!section) continue;
      const s = section as any;
      if (!s.id || typeof s.id !== 'string' || !s.id.trim() || seen.has(s.id)) {
        s.id = s._id ? String(s._id) : uid('section');
      }
      seen.add(s.id);

      if (Array.isArray(s.layers)) {
        for (const layer of s.layers) {
          if (!layer) continue;
          const l = layer as any;
          if (!l.id || typeof l.id !== 'string' || !l.id.trim() || seen.has(l.id)) {
            l.id = l._id ? String(l._id) : uid('layer');
          }
          seen.add(l.id);
        }
      }
    }

    if (Array.isArray(design.assets)) {
      for (const asset of design.assets) {
        if (!asset) continue;
        const a = asset as any;
        if (!a.id || typeof a.id !== 'string' || !a.id.trim() || seen.has(a.id)) {
          a.id = a._id ? String(a._id) : uid('asset');
        }
        seen.add(a.id);
      }
    }
  }

  private sanitizePayload<T>(obj: T, parentKey?: string): T {
    if (Array.isArray(obj)) {
      return obj.map(item => this.sanitizePayload(item, parentKey)) as unknown as T;
    }
    if (obj !== null && typeof obj === 'object') {
      const record = obj as Record<string, unknown>;
      const cleaned: Record<string, unknown> = {};

      const isVisualSection = parentKey === 'sections' || (Array.isArray(record['layers']) && typeof record['type'] === 'string');
      const isVisualLayer = parentKey === 'layers' || (typeof record['type'] === 'string' && ('x' in record) && ('y' in record) && ('width' in record) && ('height' in record) && !Array.isArray(record['layers']));
      const isVisualAsset = parentKey === 'assets' || (typeof record['url'] === 'string' && typeof record['name'] === 'string' && ['image', 'video', 'audio'].includes(record['type'] as string));
      const isGalleryItem = parentKey === 'galleryItems';
      const allowsId = isVisualSection || isVisualLayer || isVisualAsset || isGalleryItem;

      for (const [key, val] of Object.entries(record)) {
        if (key === '__v' || key === '_id') continue;
        if (key === 'id' && !allowsId) continue;
        cleaned[key] = this.sanitizePayload(val, key);
      }
      return cleaned as T;
    }
    return obj;
  }

  private getFriendlyErrorMessage(err: any): string {
    if (err?.status === 409) return 'Otra sesión modificó la invitación. Descarga tu copia antes de revisar la otra versión.';
    if (err?.status === 403) return 'Velisse no pudo sincronizar los cambios. Revisa tu acceso o el tamaño del diseño.';
    const raw = err.error?.message || err.message || (typeof err === 'string' ? err : '');
    const strError = JSON.stringify(err || {});

    if (
      raw.includes('E11000') ||
      raw.includes('duplicate key') ||
      raw.includes('slug_1') ||
      raw.includes('findAndModify') ||
      strError.includes('E11000') ||
      strError.includes('slug_1')
    ) {
      return '❌ Esta URL (slug) ya está ocupada por otra invitación. Por favor elige una dirección o enlace diferente.';
    }

    const details = err.error?.details;
    if (details?.issues?.length) {
      const issueDetails = details.issues
        .map((issue: any) => {
          const path = issue.path ? issue.path.join('.') : 'campo';
          return `${path}: ${issue.message}`;
        })
        .join('; ');
      return `Error de validación: ${issueDetails}`;
    }

    if (details?.fieldErrors?.body) {
      return `Error de validación: ${JSON.stringify(details.fieldErrors.body)}`;
    }

    return raw || 'Error al procesar la solicitud.';
  }

  private clearMessageAfterDelay(): void {
    setTimeout(() => {
      this.message = '';
      this.assetMessage = '';
    }, 4000);
  }

  private persistUploadedAsset(): void {
    this.syncDraft('asset');
  }

  private formatDateForDateTimeLocalInput(dateVal: any): string {
    if (!dateVal) return '';
    if (typeof dateVal === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(dateVal)) {
      return dateVal;
    }
    const d = new Date(dateVal);
    if (isNaN(d.getTime())) return typeof dateVal === 'string' ? dateVal : '';
    const pad = (n: number) => n.toString().padStart(2, '0');
    const year = d.getFullYear();
    const month = pad(d.getMonth() + 1);
    const day = pad(d.getDate());
    const hours = pad(d.getHours());
    const minutes = pad(d.getMinutes());
    return `${year}-${month}-${day}T${hours}:${minutes}`;
  }

  private ensureRsvpSettings(): void {
    if (!this.invitation) return;
    this.invitation.rsvpSettings = {
      ...this.invitation.rsvpSettings,
      deadline: this.formatDateForDateTimeLocalInput(this.invitation.rsvpSettings?.deadline),
      allowMaybe: this.invitation.rsvpSettings?.allowMaybe !== false,
      allowChangesUntilDeadline: this.invitation.rsvpSettings?.allowChangesUntilDeadline !== false,
      declineRequiresConfirmation: this.invitation.rsvpSettings?.declineRequiresConfirmation !== false,
      reminderDaysBeforeDeadline: this.invitation.rsvpSettings?.reminderDaysBeforeDeadline ?? 3,
      identityMethods: this.invitation.rsvpSettings?.identityMethods?.length ? this.invitation.rsvpSettings.identityMethods : ['email', 'phone'],
      allowCompanionsDefault: this.invitation.rsvpSettings?.allowCompanionsDefault === true,
      defaultAllowedCompanions: this.invitation.rsvpSettings?.defaultAllowedCompanions ?? 0,
      maxAttendees: this.invitation.rsvpSettings?.maxAttendees,
      allowedGuestIds: (this.invitation.rsvpSettings?.allowedGuestIds || []).map((id: any) => typeof id === 'object' ? (id?._id || id?.id || String(id)) : String(id)),
      allowedRoles: this.invitation.rsvpSettings?.allowedRoles || [],
      allowedGroups: this.invitation.rsvpSettings?.allowedGroups || [],
      allowedEmails: this.invitation.rsvpSettings?.allowedEmails || [],
      allowedPhones: this.invitation.rsvpSettings?.allowedPhones || [],
      customQuestions: this.invitation.rsvpSettings?.customQuestions || []
    };
  }

  readonly sectionMusicOptions = [
    {key:'rsvp', label:'Confirmación'}, {key:'dressCode', label:'Vestimenta'},
    {key:'locations', label:'Ubicaciones'}, {key:'itinerary', label:'Itinerario'},
    {key:'gallery', label:'Galería'}, {key:'giftRegistry', label:'Mesa de regalos'},
    {key:'dedications', label:'Dedicatorias'}, {key:'lodging', label:'Hospedaje'}
  ];

  setSectionMusicUrl(sectionKey: string, url: string): void {
    if (!this.invitation) return;
    if (!this.invitation.content.sectionMusic || typeof (this.invitation.content.sectionMusic as any).entries === 'function') {
      this.invitation.content.sectionMusic = this.cleanSectionMusic(this.invitation.content.sectionMusic);
    }
    const trimmed = (url || '').trim();
    if (trimmed) {
      this.invitation.content.sectionMusic[sectionKey] = trimmed;
    } else {
      delete this.invitation.content.sectionMusic[sectionKey];
    }
  }

  removeSectionMusic(sectionKey: string): void {
    if (!this.invitation?.content?.sectionMusic) return;
    if (typeof (this.invitation.content.sectionMusic as any).delete === 'function') {
      (this.invitation.content.sectionMusic as any).delete(sectionKey);
    }
    delete this.invitation.content.sectionMusic[sectionKey];
    this.scheduleAutoSave(0);
  }

  uploadSectionMusic(event: Event, sectionKey: string): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file || !this.invitation) return;

    const validationError = this.validateAsset(file, 'music');
    if (validationError) {
      this.error = validationError;
      input.value = '';
      return;
    }

    if (!this.canUseMusic()) {
      this.error = 'La música requiere Evento Individual o Pro. Actívalo en la sección "Plan del evento".';
      input.value = '';
      return;
    }

    const eventId = this.getEventId();
    const contentType = file.type || (file.name.endsWith('.wav') ? 'audio/wav' : 'audio/mpeg');

    this.assetUploading = true;
    this.assetMessage = 'Subiendo música para la sección...';
    this.api.createUploadUrl({
      fileName: file.name,
      contentType: contentType === 'audio/mp3' ? 'audio/mpeg' : contentType,
      folder: 'music',
      event: eventId && eventId.length >= 12 ? eventId : undefined,
      size: file.size
    }).subscribe({
      next: (upload) => {
        this.api.uploadAsset(upload.uploadUrl, file).subscribe({
          next: () => {
            this.setSectionMusicUrl(sectionKey, upload.publicUrl);
            this.persistUploadedAsset();
            input.value = '';
          },
          error: () => {
            this.error = 'S3 rechazó la subida de música de la sección.';
            this.assetUploading = false;
          }
        });
      },
      error: (err) => {
        if (err.error?.details?.fieldErrors?.body) {
          this.error = `Error de validación al preparar subida: ${JSON.stringify(err.error.details.fieldErrors.body)}`;
        } else {
          this.error = err.error?.message || 'Error al preparar URL de subida para música.';
        }
        this.assetUploading = false;
      }
    });
  }

  private ensureContentCollections(): void {
    if (!this.invitation) return;
    if (!this.invitation.content.gallery) this.invitation.content.gallery = [];
    if (!this.invitation.content.giftRegistry) this.invitation.content.giftRegistry = [];
    if (!this.invitation.content.sectionMusic || typeof (this.invitation.content.sectionMusic as any).entries === 'function') {
      this.invitation.content.sectionMusic = this.cleanSectionMusic(this.invitation.content.sectionMusic);
    }
    if (!this.invitation.content.giftSettings) this.invitation.content.giftSettings = { enabled: true, introText: '', showRegistry: true, showEnvelope: true };
    if (!this.invitation.content.dedicationSettings) this.invitation.content.dedicationSettings = { enabled: true, requireApproval: true, introText: '' };
    this.invitation.content.sectionSettings = {
      story: this.invitation.content.sectionSettings?.story !== false,
      locations: this.invitation.content.sectionSettings?.locations !== false,
      itinerary: this.invitation.content.sectionSettings?.itinerary !== false,
      dressCode: this.invitation.content.sectionSettings?.dressCode !== false,
      rsvp: this.invitation.content.sectionSettings?.rsvp !== false,
      giftRegistry: this.invitation.content.sectionSettings?.giftRegistry !== false,
      digitalEnvelope: this.invitation.content.sectionSettings?.digitalEnvelope !== false,
      lodging: this.invitation.content.sectionSettings?.lodging !== false,
      gallery: this.invitation.content.sectionSettings?.gallery !== false,
      guestAlbum: this.invitation.content.sectionSettings?.guestAlbum !== false,
      dedications: this.invitation.content.sectionSettings?.dedications !== false,
      backgroundMusic: this.invitation.content.sectionSettings?.backgroundMusic !== false,
      songRequests: this.invitation.content.sectionSettings?.songRequests !== false
    };
    if (!this.invitation.content.digitalEnvelope) this.invitation.content.digitalEnvelope = { bank: '', account: '', clabe: '', holder: '', note: '', qrImageUrl: '' };

    // Mínimo 2 opciones de código de vestimenta
    if (!Array.isArray(this.invitation.content.dressCodeOptions) || this.invitation.content.dressCodeOptions.length === 0) {
      this.invitation.content.dressCodeOptions = [
        {
          title: this.invitation.content.dressCodeWomen ? 'Damas / Mujeres' : (this.invitation.content.dressCodeOption1 || 'Damas / Mujeres'),
          description: this.invitation.content.dressCodeWomen || 'Vestido largo formal (se reserva el color blanco para la novia).'
        },
        {
          title: this.invitation.content.dressCodeMen ? 'Caballeros / Hombres' : (this.invitation.content.dressCodeOption2 || 'Caballeros / Hombres'),
          description: this.invitation.content.dressCodeMen || 'Traje formal oscuro o esmoquin con corbata o pajarita.'
        }
      ];
    } else if (this.invitation.content.dressCodeOptions.length < 2) {
      while (this.invitation.content.dressCodeOptions.length < 2) {
        this.invitation.content.dressCodeOptions.push({
          title: this.invitation.content.dressCodeOptions.length === 0 ? 'Damas / Mujeres' : 'Caballeros / Hombres',
          description: ''
        });
      }
    }

    // Auto-extraer Ubicación si no existe o está vacía
    if (!this.invitation.content.locations || this.invitation.content.locations.length === 0) {
      const venue = this.event?.venue;
      if (venue && (venue.name || venue.address || venue.mapUrl)) {
        this.invitation.content.locations = [{
          type: 'recepción',
          name: venue.name || '',
          address: venue.address || '',
          mapUrl: venue.mapUrl || '',
          wazeUrl: '',
          notes: ''
        }];
      } else {
        this.invitation.content.locations = [];
      }
    }

    for (const location of this.invitation.content.locations) {
      if (location.time && !location.schedule?.length) location.schedule = [location.time];
      delete location.time;
    }

    // Auto-extraer Itinerario si no existe o está vacío
    if (!this.invitation.content.itinerary || this.invitation.content.itinerary.length === 0) {
      if (this.event?.agenda && this.event.agenda.length > 0) {
        this.invitation.content.itinerary = this.event.agenda.map(a => ({
          time: a.time || '',
          title: a.title || '',
          description: a.description || ''
        }));
      } else if (this.event?.time) {
        this.invitation.content.itinerary = [{
          time: this.event.time,
          title: this.getDefaultItineraryTitle(this.event.type),
          description: this.event.venue?.name ? `En ${this.event.venue.name}` : ''
        }];
      } else {
        this.invitation.content.itinerary = [];
      }
    }

    if (!this.invitation.content.accessScreen) {
      this.invitation.content.accessScreen = {
        enabled: true,
        title: 'Invitación Personal',
        subtitle: 'Ingresa tu correo o teléfono registrado para abrir tu invitación y pase personal.',
        inputLabel: 'Correo o Teléfono registrado',
        inputPlaceholder: 'invitado@ejemplo.com o 55 0000 0000',
        buttonText: 'ABRIR INVITACIÓN',
        requirePin: false,
        pinMode: 'individual',
        eventPin: '',
        pinInputLabel: 'NIP de Acceso',
        pinInputPlaceholder: 'Ingresa tu NIP',
        allowSelfRegistration: false,
        selfRegTitle: 'Solicitar Invitación',
        selfRegSubtitle: 'Si no estás en la lista, ingresa tus datos. El anfitrión revisará tu solicitud y te enviará tu pase personal.',
        selfRegButtonText: 'ENVIAR SOLICITUD',
        selfRegGroup: 'Solicitudes de Acceso',
        selfRegRequireApproval: true,
        selfRegMaxGuests: 1,
        selfRegSuccessMessage: ''
      };
    }
  }

  private getRsvpSettingsPayload() {
    if (!this.invitation?.rsvpSettings) return undefined;
    this.syncCustomQuestionsToPayload();
    const rawRsvp = { ...this.invitation.rsvpSettings } as any;
    delete rawRsvp.id;
    delete rawRsvp._id;
    return {
      ...rawRsvp,
      deadline: this.invitation.rsvpSettings.deadline || undefined,
      reminderDaysBeforeDeadline: Number(this.invitation.rsvpSettings.reminderDaysBeforeDeadline ?? 3),
      identityMethods: (this.invitation.rsvpSettings.identityMethods?.length ? this.invitation.rsvpSettings.identityMethods : ['email', 'phone']) as Array<'email' | 'phone'>,
      defaultAllowedCompanions: Number(this.invitation.rsvpSettings.defaultAllowedCompanions || 0),
      maxAttendees: this.invitation.rsvpSettings.maxAttendees ? Number(this.invitation.rsvpSettings.maxAttendees) : undefined,
      allowedGuestIds: (this.invitation.rsvpSettings.allowedGuestIds || []).map((id: any) => typeof id === 'object' ? (id?._id || id?.id || String(id)) : String(id)).filter(Boolean),
      allowedRoles: this.parseLines(this.allowedRolesText),
      allowedGroups: this.parseLines(this.allowedGroupsText),
      allowedEmails: this.parseLines(this.allowedEmailsText),
      allowedPhones: this.parseLines(this.allowedPhonesText),
      customQuestions: this.invitation.rsvpSettings.customQuestions || []
    };
  }

  private getRsvpDeadlineValidationError(): string | null {
    const rawDeadline = this.invitation?.rsvpSettings?.deadline;
    if (!rawDeadline) return null;

    const deadlineMatch = String(rawDeadline).match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
    if (!deadlineMatch) return 'Selecciona una fecha límite de respuesta válida.';
    const deadline = new Date(
      Number(deadlineMatch[1]), Number(deadlineMatch[2]) - 1, Number(deadlineMatch[3]),
      Number(deadlineMatch[4]), Number(deadlineMatch[5]), 0, 0
    );
    // Nota: Se permite que la fecha límite esté en el pasado para facilitar pruebas y eventos de testing/históricos.

    if (!this.event?.date) return null;
    let eventStartsAt: Date | null = null;
    const rawEventDate = String(this.event.date);
    const d = new Date(rawEventDate);
    if (!isNaN(d.getTime())) {
      const eventTime = String(this.event.time || '').trim();
      if (eventTime && /^\d{2}:\d{2}/.test(eventTime)) {
        const [hh, mm] = eventTime.split(':').map(Number);
        eventStartsAt = new Date(d.getFullYear(), d.getMonth(), d.getDate(), hh, mm, 0, 0);
      } else {
        eventStartsAt = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 0, 0);
      }
    } else {
      const match = rawEventDate.match(/^(\d{4})-(\d{2})-(\d{2})/);
      if (match) {
        eventStartsAt = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 23, 59, 0, 0);
      }
    }
    if (eventStartsAt && deadline.getTime() > eventStartsAt.getTime()) {
      return 'La fecha límite de respuesta no puede ser posterior al inicio del evento.';
    }
    return null;
  }

  private getDigitalEnvelopeValidationError(): string | null {
    const envelope = this.invitation?.content?.digitalEnvelope;
    if (!envelope) return null;

    const account = String(envelope.account ?? '').trim();
    const clabe = String(envelope.clabe ?? '').trim();
    if (account && !/^\d{1,20}$/.test(account)) {
      return 'La cuenta bancaria solo puede contener números y un máximo de 20 dígitos.';
    }
    if (clabe && !/^\d{18}$/.test(clabe)) {
      return 'La CLABE debe contener exactamente 18 dígitos.';
    }
    return null;
  }

  private cleanSectionMusic(mapObj?: any): Record<string, string> {
    if (!mapObj) return {};
    const cleaned: Record<string, string> = {};
    if (typeof mapObj === 'object') {
      if (typeof mapObj.entries === 'function') {
        for (const [key, val] of mapObj.entries()) {
          if (key && val && typeof val === 'string' && val.trim().length > 0) {
            cleaned[key] = val.trim();
          }
        }
      } else {
        for (const [key, val] of Object.entries(mapObj)) {
          if (key && val && typeof val === 'string' && (val as string).trim().length > 0) {
            cleaned[key] = (val as string).trim();
          }
        }
      }
    }
    return cleaned;
  }

  private cleanSectionMusicCues(mapObj?: any): Record<string, { startSeconds?: number; endSeconds?: number; volume?: number; loop?: boolean }> {
    const source = mapObj && typeof mapObj.entries === 'function' ? Object.fromEntries(mapObj.entries()) : (mapObj || {});
    return Object.entries(source).reduce((cleaned, [key, raw]) => {
      const cue = (raw || {}) as any;
      const startSeconds = Math.max(0, Number(cue.startSeconds || 0));
      const endValue = cue.endSeconds === '' || cue.endSeconds === undefined || cue.endSeconds === null ? undefined : Number(cue.endSeconds);
      cleaned[key] = {
        startSeconds,
        ...(Number.isFinite(endValue) && Number(endValue) > startSeconds ? { endSeconds: Number(endValue) } : {}),
        ...(Number.isFinite(Number(cue.volume)) ? { volume: Math.min(1, Math.max(0, Number(cue.volume))) } : {}),
        ...(typeof cue.loop === 'boolean' ? { loop: cue.loop } : {})
      };
      return cleaned;
    }, {} as Record<string, { startSeconds?: number; endSeconds?: number; volume?: number; loop?: boolean }>);
  }

  private cleanMusicSettings(): { playbackMode: 'manual' | 'first_interaction' | 'after_access'; sectionChangeMode: 'automatic' | 'manual'; loop: boolean; volume: number; startSeconds: number; endSeconds?: number } {
    const settings = this.invitation?.content?.musicSettings || {};
    const startSeconds = Math.max(0, Number(settings.startSeconds || 0));
    const rawEnd = settings.endSeconds as number | string | null | undefined;
    const endValue = rawEnd === undefined || rawEnd === null || rawEnd === '' ? undefined : Number(rawEnd);
    return {
      playbackMode: settings.playbackMode || 'first_interaction',
      sectionChangeMode: settings.sectionChangeMode || 'automatic',
      loop: settings.loop !== false,
      volume: Math.min(1, Math.max(0, Number(settings.volume ?? 0.7))),
      startSeconds,
      ...(Number.isFinite(endValue) && Number(endValue) > startSeconds ? { endSeconds: Number(endValue) } : {})
    };
  }

  private getCleanSongRequestSettings(): SongRequestSettings {
    const djSettings = (this.event?.externalContent?.songRequestSettings || this.invitation?.content?.songRequestSettings || {}) as any;
    const songEnabled = this.invitation?.content?.sectionSettings?.songRequests !== false;
    const max = Number(djSettings.maxRequestsPerGuest);
    return {
      enabled: songEnabled && djSettings.enabled !== false,
      maxRequestsPerGuest: !isNaN(max) && max > 0 ? max : 3,
      allowDedications: djSettings.allowDedications !== false,
      requireApproval: djSettings.requireApproval !== false
    };
  }

  private getContentPayload() {
    if (!this.invitation) return undefined;
    const invId = this.getInvitationId(this.invitation);
    const slug = this.invitation.slug;
    const activeTemplateKey = this.selectedTemplateKey();
    const rawContent: any = { ...this.invitation.content };
    if (activeTemplateKey) {
      rawContent.template = activeTemplateKey;
    } else {
      delete rawContent.template;
    }

    if (activeTemplateKey && activeTemplateKey !== 'visual-builder') {
      if (rawContent.visualDesign) {
        rawContent.visualDesign = { ...rawContent.visualDesign, active: false };
      }
      if (rawContent.visualDesignDraft) {
        rawContent.visualDesignDraft = { ...rawContent.visualDesignDraft, active: false };
      }
    }

    // A legacy story can supply a missing subtitle, but never replace an edited one.
    if (rawContent.subheadline == null && rawContent.storyTitle !== undefined) {
      rawContent.subheadline = rawContent.storyTitle;
    }
    if (rawContent.storyBody !== undefined) {
      rawContent.message = rawContent.storyBody;
    }

    delete rawContent.activeCustomTemplateId;
    delete rawContent.sourceTemplateKey;
    delete rawContent.editedTexts;
    delete rawContent.id;
    delete rawContent._id;

    this.ensureVisualDesignIds(rawContent.visualDesign);
    this.ensureVisualDesignIds(rawContent.visualDesignDraft);

    if (rawContent.accessScreen) {
      const syncedAccess = { ...rawContent.accessScreen };
      const syncPinLayer = (layers?: any[]) => {
        if (!Array.isArray(layers)) return layers;
        return layers.map((layer) => {
          if (layer?.binding !== 'access.pin') return layer;
          return {
            ...layer,
            text: syncedAccess.pinInputLabel || layer.text,
            placeholder: syncedAccess.pinInputPlaceholder || layer.placeholder
          };
        });
      };
      if (Array.isArray(syncedAccess.layers)) {
        syncedAccess.layers = syncPinLayer(syncedAccess.layers);
      }
      rawContent.accessScreen = syncedAccess;

      if (rawContent.visualDesign) {
        const existingVdLayers = rawContent.visualDesign.accessScreen?.layers;
        rawContent.visualDesign = {
          ...rawContent.visualDesign,
          accessScreen: {
            ...(rawContent.visualDesign.accessScreen || {}),
            ...syncedAccess,
            ...(Array.isArray(existingVdLayers) && existingVdLayers.length ? { layers: syncPinLayer(existingVdLayers) } : {})
          }
        };
      }
      if (rawContent.visualDesignDraft) {
        const existingDraftLayers = rawContent.visualDesignDraft.accessScreen?.layers;
        rawContent.visualDesignDraft = {
          ...rawContent.visualDesignDraft,
          accessScreen: {
            ...(rawContent.visualDesignDraft.accessScreen || {}),
            ...syncedAccess,
            ...(Array.isArray(existingDraftLayers) && existingDraftLayers.length ? { layers: syncPinLayer(existingDraftLayers) } : {})
          }
        };
      }
    }

    return {
      ...rawContent,
      songRequestSettings: this.getCleanSongRequestSettings(),
      musicSettings: this.cleanMusicSettings(),
      sectionMusic: this.cleanSectionMusic(this.invitation.content.sectionMusic || {}),
      sectionMusicCues: this.cleanSectionMusicCues(this.invitation.content.sectionMusicCues || {}),
      itinerary: this.cleanItinerary(this.invitation.content.itinerary || []),
      locations: this.cleanLocations(this.invitation.content.locations || []),
      giftRegistry: this.cleanGiftRegistry(this.invitation.content.giftRegistry || []),
      dressCodeOptions: (this.invitation.content.dressCodeOptions || []).map(opt => ({
        title: String(opt.title || '').trim(),
        description: String(opt.description || '').trim()
      })).filter(opt => opt.title || opt.description),
      lodging: (this.invitation.content.lodging || [])
        .filter((item) => item.name || item.description || item.url || item.imageUrl || item.address || item.phone || item.mapUrl || item.wazeUrl || item.websiteUrl || item.schedule?.length || item.agreementLabel || item.discountCode || item.discountDescription || item.priceLabel || item.services?.length || item.notes)
        .map((item, priority) => ({
          ...item,
          services: (item.services || []).map((service) => service.trim()).filter(Boolean),
          schedule: (item.schedule || []).map((line) => line.trim()).filter(Boolean),
          lat: item.lat === undefined || item.lat === null ? undefined : Number(item.lat),
          lon: item.lon === undefined || item.lon === null ? undefined : Number(item.lon),
          priority
        }))
    };
  }

  private syncEditorTextFields(): void {
    if (!this.invitation) return;
    if (!this.invitation.content) this.invitation.content = {};
    this.invitation.content.storyTitle = this.invitation.content.storyTitle || this.invitation.content.subheadline || '';
    this.invitation.content.storyBody = this.invitation.content.storyBody || this.invitation.content.message || '';
    if (!this.invitation.content.lodging) this.invitation.content.lodging = [];
    this.lodgingText = (this.invitation.content.lodging || [])
      .map((item) => [item.name, item.description, item.url].filter(Boolean).join(' | '))
      .join('\n');
    this.allowedRolesText = (this.invitation.rsvpSettings?.allowedRoles || []).join('\n');
    this.allowedGroupsText = (this.invitation.rsvpSettings?.allowedGroups || []).join('\n');
    this.allowedEmailsText = (this.invitation.rsvpSettings?.allowedEmails || []).join('\n');
    this.allowedPhonesText = (this.invitation.rsvpSettings?.allowedPhones || []).join('\n');
    if (this.invitation.rsvpSettings) {
      this.invitation.rsvpSettings.allowedGuestIds = (this.invitation.rsvpSettings.allowedGuestIds || []).map((id: any) => typeof id === 'object' ? (id?._id || id?.id || String(id)) : String(id));
    }
    this.syncCustomQuestionsFromInvitation();
  }

  addLodgingItem(): void {
    if (!this.invitation) return;
    if (!this.invitation.content.lodging) this.invitation.content.lodging = [];
    this.invitation.content.lodging.push({
      name: '', description: '', url: '', imageUrl: '', address: '', phone: '', mapUrl: '',
      wazeUrl: '', websiteUrl: '', schedule: [],
      agreementLabel: '', discountCode: '', discountDescription: '', priceLabel: '', services: [], notes: '',
      priority: this.invitation.content.lodging.length
    });
    this.focusNewRecord('lodging');
  }

  removeLodgingItem(index: number): void {
    if (!this.invitation?.content?.lodging) return;
    this.invitation.content.lodging.splice(index, 1);
    delete this.lodgingSearchResults[index];
    delete this.lodgingSearchLoading[index];
    delete this.lodgingExtractLoading[index];
  }

  syncCustomQuestionsFromInvitation(): void {
    const questions = this.invitation?.rsvpSettings?.customQuestions || [];
    const seenPresetKeys = new Set<string>();
    this.customQuestionsList = questions.filter(q => {
      const normalizedKey = this.slugify(q.key || q.label || '');
      const normalizedLabel = this.slugify(q.label || '');
      const preset = Object.values(this.questionPresets).find(item => item.key === normalizedKey || item.key === normalizedLabel);
      if (!preset) return true;
      if (seenPresetKeys.has(preset.key)) return false;
      seenPresetKeys.add(preset.key);
      return true;
    }).map(q => ({
      key: q.key || this.slugify(q.label || ''),
      label: q.label || '',
      type: q.type || 'text',
      required: Boolean(q.required),
      optionsText: (q.options || []).join('; '),
      options: q.options || []
    }));
  }

  syncCustomQuestionsToPayload(): void {
    if (!this.invitation) return;
    if (!this.invitation.rsvpSettings) this.ensureRsvpSettings();
    if (!this.invitation.rsvpSettings) return;

    this.invitation.rsvpSettings.customQuestions = this.customQuestionsList
      .filter(q => q.label && q.label.trim().length > 0)
      .map((q, index) => ({
        key: q.key || this.slugify(q.label) || `pregunta_${index + 1}`,
        label: q.label.trim(),
        type: q.type,
        required: Boolean(q.required),
        options: q.type === 'select'
          ? (q.optionsText || '').split(';').map(o => o.trim()).filter(Boolean)
          : []
      }));
  }

  addCustomQuestion(label = '', type: 'text' | 'textarea' | 'select' | 'boolean' = 'text', optionsText = '', required = false): void {
    this.customQuestionsList.push({
      key: this.slugify(label) || `pregunta_${this.customQuestionsList.length + 1}`,
      label,
      type,
      required,
      optionsText,
      options: optionsText ? optionsText.split(';').map(o => o.trim()).filter(Boolean) : []
    });
    this.syncCustomQuestionsToPayload();
  }

  removeCustomQuestion(index: number): void {
    this.customQuestionsList.splice(index, 1);
    this.syncCustomQuestionsToPayload();
  }

  addQuestionPreset(presetKey: keyof typeof this.questionPresets): void {
    const preset = this.questionPresets[presetKey];
    const previousLength = this.customQuestionsList.length;
    this.customQuestionsList = this.customQuestionsList.filter(question => {
      const normalizedKey = this.slugify(question.key || question.label || '');
      return normalizedKey !== preset.key && this.slugify(question.label || '') !== preset.key;
    });

    if (this.customQuestionsList.length === previousLength) {
      this.customQuestionsList.push({
        key: preset.key,
        label: preset.label,
        type: preset.type,
        required: preset.required,
        optionsText: preset.optionsText,
        options: preset.optionsText ? this.parseOptionsText(preset.optionsText) : []
      });
    }
    this.syncCustomQuestionsToPayload();
  }

  parseOptionsText(optionsText: string = ''): string[] {
    return optionsText.split(';').map(o => o.trim()).filter(Boolean);
  }

  private slugify(text: string): string {
    return text
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '');
  }

  private cleanItinerary(items: Array<Partial<EventAgendaItem>>) {
    return items
      .map((item) => ({
        time: String(item.time || '').trim(),
        title: String(item.title || '').trim(),
        description: String(item.description || '').trim()
      }))
      .filter((item) => item.time || item.title || item.description);
  }

  private cleanLocations(items: InvitationLocation[]) {
    return items
      .map((item) => ({
        type: String(item.type || '').trim(),
        name: String(item.name || '').trim(),
        address: String(item.address || '').trim(),
        mapUrl: String(item.mapUrl || '').trim(),
        wazeUrl: String(item.wazeUrl || '').trim(),
        notes: String(item.notes || '').trim(),
        lat: item.lat === undefined || item.lat === null ? undefined : Number(item.lat),
        lon: item.lon === undefined || item.lon === null ? undefined : Number(item.lon),
        phone: String(item.phone || '').trim(), websiteUrl: String(item.websiteUrl || '').trim(),
        schedule: (item.schedule?.length ? item.schedule : [item.time || '']).map((value) => String(value).trim()).filter(Boolean),
        parking: String(item.parking || '').trim(), transport: String(item.transport || '').trim(),
        accessibility: String(item.accessibility || '').trim(), priority: Number(item.priority || 0)
      }))
      .filter((item) => item.schedule.length || item.type || item.name || item.address || item.mapUrl || item.wazeUrl || item.notes || item.phone || item.websiteUrl);
  }

  private cleanGiftRegistry(values: any[] = []) {
    return (values || []).map((item, index) => ({
      store: String(item.store || '').trim() || undefined,
      title: String(item.title || '').trim() || undefined,
      label: String(item.label || item.title || item.store || '').trim() || undefined,
      url: String(item.url || '').trim() || undefined,
      imageUrl: String(item.imageUrl || '').trim() || undefined,
      note: String(item.note || '').trim() || undefined,
      priority: item.priority !== '' && item.priority !== undefined && item.priority !== null ? Number(item.priority) : index
    })).filter((item) => item.store || item.title || item.label || item.url || item.imageUrl || item.note);
  }

  private parseLodging() {
    const existing = this.invitation?.content.lodging || [];
    return this.lodgingText.split('\n').map((line, priority) => {
      const [name, description, url] = line.split('|').map((part) => part.trim());
      const saved = existing.find((item) => (url && item.url === url) || (name && item.name === name)) || {};
      const metadata = { ...saved } as typeof saved & { _id?: string };
      delete metadata._id;
      return { ...metadata, name, description, url, priority };
    }).filter((item) => item.name || item.description || item.url);
  }

  private parseCustomQuestions() {
    return this.customQuestionsText.split('\n').map((line, index) => {
      const [label, type, required, options] = line.split('|').map((part) => part.trim());
      return {
        key: label ? label.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || `pregunta_${index + 1}` : `pregunta_${index + 1}`,
        label,
        type: ['text', 'textarea', 'select', 'boolean'].includes(type) ? type as 'text' | 'textarea' | 'select' | 'boolean' : 'text',
        required: required === 'required' || required === 'si' || required === 'true',
        options: options ? options.split(';').map((option) => option.trim()).filter(Boolean) : []
      };
    }).filter((question) => question.label);
  }

  private parseLines(text: string): string[] {
    return text.split('\n').map((value) => value.trim()).filter(Boolean);
  }

  getDefaultItineraryTitle(eventType?: string): string {
    switch (eventType) {
      case 'boda': return 'Ceremonia / Recepción';
      case 'xv': return 'Recepción de XV Años';
      case 'graduacion': return 'Recepción de Graduación';
      case 'bautizo': return 'Ceremonia / Recepción';
      case 'cumpleanos': return 'Festejo y Recepción';
      default: return 'Recepción';
    }
  }
}
