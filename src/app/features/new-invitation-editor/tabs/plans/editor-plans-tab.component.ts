import { Component, Input, Output, EventEmitter, OnInit, OnChanges, SimpleChanges, OnDestroy } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { InvitationModel, EventModel, TemplateModel, PlanDefinition, PaymentPackage, CustomTemplateSubmission } from '../../../../core/models';
import { ApiService } from '../../../../core/api.service';
import { ConfirmDialogService } from '../../../../core/confirm-dialog.service';
import { PlanPermissionsService } from '../../../../core/plan-permissions.service';
import { VELISSE_COMMERCIAL_PROPOSAL, VelisseAddon } from '../../../../core/velisse-plans.config';

@Component({
  selector: 'app-editor-plans-tab',
  templateUrl: './editor-plans-tab.component.html',
  styleUrls: ['./design-flow.css', './catalog.css']
})
export class EditorPlansTabComponent implements OnInit, OnChanges, OnDestroy {
  @Input() invitation!: InvitationModel;
  @Input() event?: EventModel;
  @Input() templates: TemplateModel[] = [];
  @Input() plans: PlanDefinition[] = [];
  @Input() currentPlan?: PlanDefinition;
  @Input() checkoutLoading = '';
  @Input() payments: any[] = [];
  @Input() hasSelectedDesign = false;
  @Input() textsReady = false;

  get textModeAvailable(): boolean {
    return this.hasSelectedDesign && !!this.invitation?.content?.template &&
      !this.activeCustomSubmissionId && this.builtinTemplates.some(t => this.isBuiltinActive(t.id));
  }

  editActiveTexts(): void {
    if (this.textModeAvailable && this.textsReady) {
      this.openTextEditor.emit({ templateKey: this.currentTemplateKey, clean: true });
    }
  }

  @Output() applyTemplate = new EventEmitter<TemplateModel>();
  @Output() checkout = new EventEmitter<PaymentPackage>();
  @Output() selectTemplateKey = new EventEmitter<string>();
  @Output() saveChanges = new EventEmitter<void>();
  @Output() openAiWizard = new EventEmitter<void>();
  @Output() openVisualEditor = new EventEmitter<void>();
  @Output() configure = new EventEmitter<void>();
  @Output() openLibrary = new EventEmitter<void>();
  @Output() newCanvas = new EventEmitter<void>();
  showVisualOptions = false;
  choosingMethod = false;
  showCatalog = false;
  get coverKey(): string {
    if (!this.builtinTemplates.length) return '';
    return this.builtinTemplates.find(t => t.id === this.currentTemplateKey)?.id || this.builtinTemplates[0].id;
  }

  showMethods(): void {
    this.choosingMethod = true;
    this.showVisualOptions = false;
    this.expanded = false;
    this.showCatalog = false;
    this.exploring = undefined; this.refreshPreview();
    setTimeout(() => document.getElementById('designMethodChooser')?.scrollIntoView({block:'start'}));
  }
  exploring?: {key:string; name:string; subId?:string};
  expanded = false;

  frames: {src: SafeResourceUrl; title: string; visible: boolean}[] = [];
  private frameTimer?: ReturnType<typeof setTimeout>;
  private loadTimer?: number;
  private coverFlight?: Animation;
  private returnFocus?: HTMLElement;

  private moveCover(source?: HTMLElement): void {
    this.coverFlight?.cancel();
    if (!source || !window.matchMedia || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const image = source.closest('.inv-template-card')?.querySelector('img');
    if (!image || !image.complete || !image.naturalWidth || !image.animate) return;
    const rect = image.getBoundingClientRect();
    if (!rect.width || !rect.height || rect.bottom < 0 || rect.top > window.innerHeight) return;
    requestAnimationFrame(() => {
      const target = document.querySelector('#templateLivePreview .preview-stage')?.getBoundingClientRect();
      if (!target?.width || target.top >= window.innerHeight || target.bottom <= 0 || !image.isConnected) return;
      const copy = image.cloneNode(false) as HTMLImageElement;
      copy.alt = '';
      Object.assign(copy.style,{position:'fixed',left:rect.left+'px',top:rect.top+'px',width:rect.width+'px',height:rect.height+'px',
        objectFit:'cover',objectPosition:'top',pointerEvents:'none',borderRadius:'8px',transformOrigin:'top left',zIndex:'2001'});
      document.body.appendChild(copy);
      const scale = Math.min(target.width / rect.width, target.height / rect.height);
      const dx = target.left - rect.left + (target.width - rect.width * scale) / 2;
      const translate = `translate(${dx}px, ${target.top - rect.top}px) scale(${scale})`;
      const flight = copy.animate([{transform:'none',opacity:.96},{transform:translate,offset:.81,opacity:.84},{transform:translate,opacity:0}],
        {duration:620,easing:'cubic-bezier(.22,.8,.28,1)'});
      this.coverFlight=flight;
      flight.onfinish=flight.oncancel=()=>{copy.remove();if (this.coverFlight===flight) this.coverFlight=undefined};
    });
  }

  private inspect(key:string, name:string, subId?:string, source?:HTMLElement): void {
    this.returnFocus=source;
    const preview = document.getElementById('templateLivePreview');
    if (preview && window.matchMedia('(min-width: 1051px)').matches && preview.getBoundingClientRect().top > 140) {
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      preview.scrollIntoView({block:'start',behavior: reduced ? 'auto' : 'smooth'});
    }
    this.moveCover(source);
    this.exploring = {key,name,subId};
    this.refreshPreview();
    if (window.matchMedia && window.matchMedia('(max-width: 1050px)').matches) { this.expanded = true; setTimeout(()=>document.getElementById('previewSize')?.focus()); }
  }

  closeInspection(): void {
    if (!this.hasSelectedDesign) {
      this.expanded = false;
      this.returnFocus?.focus({preventScroll:true});
      this.exploring = {key:this.coverKey,name:this.getBuiltinName(this.coverKey)};
      this.refreshPreview();
      return;
    }
    this.expanded = false;
    this.returnFocus?.focus({preventScroll:true});
    this.exploring = undefined;
    this.refreshPreview();
  }

  useInspected(): void {
    const candidate = this.exploring;
    if (!candidate) return;
    if (!candidate.subId) this.setBuiltinTemplate(candidate.key);
    else {
      const sub = this.customSubmissions.find(item => (item.id || item._id) === candidate.subId);
      if (sub) this.setCustomSubmission(sub);
    }
  }
  @Output() openTextEditor = new EventEmitter<{ templateKey: string; submission?: CustomTemplateSubmission; clean?: boolean } | string>();

  // Custom submissions / Edited routine cards
  customSubmissions: CustomTemplateSubmission[] = [];
  loadingSubmissions = false;
  activeFilterTab: 'all' | 'builtin' | 'custom' = 'all';
  templateSearch = '';

  // Live preview & Plan collapse states
  planCollapsed = true; // Section starts collapsed as requested
  readonly addons: VelisseAddon[] = VELISSE_COMMERCIAL_PROPOSAL.addons;
  readonly concierge = VELISSE_COMMERCIAL_PROPOSAL.concierge;
  previewViewport: 'mobile' | 'desktop' = 'mobile';
  previewRefreshKey = Date.now();
  iframeLoading = true;

  // Toasts
  message = '';
  error = '';
  private messageTimeout?: any;
  private errorTimeout?: any;

  builtinTemplates = [
    {
      id: 'boda-jardin-imperial',
      name: 'Jardín Imperial · L’Orangerie: Invernadero Botánico, Tríptico de Lacre & Fine-Art',
      badge: 'Nueva • Edición #20',
      description: 'Estética Quiet-Luxury inspirada en los invernaderos reales europeos: puertas tríptico con sello de lacre botánico, partículas de polen dorado al sol, arco arquitectónico, índice de capítulos y vinilo musical.',
      iconKey: 'envelope',
      features: ['Puertas tríptico 3D con lacre botánico', 'Partículas solares en vivo & arco de invernadero', 'Índice editorial de capítulos + vinilo musical', '100% de módulos interactivos + paleta de etiqueta']
    },
    {
      id: 'boda-girasoles',
      name: 'Elegancia Rústica: Girasoles Radiantes, Madera & Anillos Dorados',
      badge: 'Exclusiva Boda Rústica',
      description: 'Calidez campestre y rústica iluminada por girasoles dorados, fondo texturizado, emblema de alianzas entrelazadas y canción All of Me de John Legend.',
      iconKey: 'classic',
      features: ['Bouquet de girasoles y anillos dorados', 'Paleta amarillo dorado, café madera y salvia', 'Contador rústico y sellos campestres', 'Canción All of Me integrada']
    },
    {
      id: 'classic-vertical',
      name: 'Clásica Editorial Vertical',
      badge: 'Estándar',
      description: 'Formato editorial continuo de scroll vertical. Diseño clásico con tipografía limpia y secciones de lectura secuencial.',
      iconKey: 'classic',
      features: ['Scroll vertical continuo', 'Portada hero amplia', 'Lectura secuencial', 'Excelente en Escritorio']
    },
    {
      id: 'boda-mobile-first',
      name: 'Boda Mobile-First (Story Vertical)',
      badge: 'Nueva • Móvil',
      description: 'Experiencia inmersiva vertical tipo Story móvil con microinteracciones táctiles, barra FAB flotante inferior (RSVP y mapa directo), animaciones suaves on-scroll (AOS) y destellos de confeti dorado.',
      iconKey: 'envelope',
      features: ['Formato vertical tipo Story', 'Barra FAB flotante fija', 'Efectos on-scroll AOS', 'Confeti dorado de celebración']
    },
    {
      id: 'boda-desktop-first',
      name: 'Boda Desktop-First (Revista Editorial)',
      badge: 'Nueva • Editorial',
      description: 'Diseño estilo revista editorial de alta gama para pantallas anchas y portátiles, con tipografía monumental Cinzel y Cormorant Garamond, composiciones asimétricas y total adaptabilidad responsiva a celulares.',
      iconKey: 'classic',
      features: ['Layout editorial tipo revista', 'Tipografía monumental de gala', 'Dípticos y grids asimétricos', '100% responsiva']
    },
    {
      id: 'boda-cards-lateral',
      name: 'Boda Cards Lateral (App Deck Deslizable)',
      badge: 'Innovación • Swipe',
      description: 'Presentación horizontal tipo App con swipe táctil a pantalla completa, flechas de navegación y paginación de puntos que rompe el esquema tradicional de scroll vertical.',
      iconKey: 'envelope',
      features: ['Deck horizontal deslizable', 'Navegación por Swipe táctil', '16 diapositivas completas', 'Controles interactivos']
    },
    {
      id: 'boda-creativa-premium',
      name: 'Boda Creativa Premium (Royal Cinematic)',
      badge: 'Exclusiva • Súper Lujo',
      description: 'Atmósfera cinematográfica nocturna de alta costura con auroras doradas en movimiento, tarjetas esmeriladas en arco de catedral, tipografía de oro líquido y animaciones GSAP de máximo impacto.',
      iconKey: 'modern',
      features: ['Estética Royal Cinematic', 'Arcos de catedral esmerilados', 'Microinteracciones GSAP', 'Efectos de oro líquido']
    },
    {
      id: 'maison-dore',
      name: 'La Maison Dorée (Haute Couture & Video Envelope)',
      badge: 'Video Intro • Súper Lujo',
      description: 'Experiencia inmersiva con video cinemático del sobre y apertura al tacto, columnas romanas clásicas, cortinas de terciopelo realistas, monograma de oro y estética editorial.',
      iconKey: 'envelope',
      features: ['Video de sobre interactivo', 'Video de apertura cinemática', 'Columnas romanas y cortinas', 'Estética editorial de alta costura']
    },
    {
      id: 'template-boda',
      name: 'Temática Boda: Royal Champagne & Marfil Imperial',
      badge: 'Exclusiva Boda',
      description: 'Paleta solemne marfil, champagne y oro real. Monograma de alianzas, tipografía Cinzel y Great Vibes, y sobre 3D con sello de matrimonio.',
      iconKey: 'classic',
      features: ['Sello nupcial 3D', 'Estética Marfil & Oro', 'Módulos completos de boda', 'Elegancia intemporal']
    },
    {
      id: 'template-xv',
      name: 'Temática XV Años: Gala Rosé Gold & Diamond Dust',
      badge: 'Exclusiva XV',
      description: 'Atmósfera de cuento de hadas con tonos Rosé Gold, destellos brillantes, tiara real en el sello de bienvenida y vals de honor en el itinerario.',
      iconKey: 'envelope',
      features: ['Tiara y sello de 15 Años', 'Paleta Rosé Gold & Rosa Pastel', 'Vals de honor y brindis', 'Confeti festivo brillante']
    },
    {
      id: 'template-graduacion',
      name: 'Temática Graduación: Honor Académico & Oxford Blue',
      badge: 'Exclusiva Graduación',
      description: 'Solemnidad académica con azul Oxford, oro universitario y marfil. Sello de birrete con laureles dorados y protocolo de entrega de diplomas.',
      iconKey: 'classic',
      features: ['Birrete con laureles en 3D', 'Paleta Azul Oxford & Oro', 'Protocolo de diplomas y gala', 'Dedicaciones académicas']
    },
    {
      id: 'template-cumpleanos',
      name: 'Temática Cumpleaños: Celebration Midnight & Festive Glow',
      badge: 'Exclusiva Cumpleaños',
      description: 'Noche festiva vibrante con neón ámbar, magenta y púrpura. Sello de pastel de cumpleaños, globos flotantes y confeti multicolor.',
      iconKey: 'modern',
      features: ['Pastel de cumpleaños en 3D', 'Paleta Festive Glow & Neón', 'Globos flotantes y confeti', 'Wishlist y peticiones DJ']
    },
    {
      id: 'template-bautizo',
      name: 'Temática Bautizo: Celestial Serenity & Angelic Grace',
      badge: 'Exclusiva Bautizo',
      description: 'Luz celestial con blanco puro, celeste etéreo y oro suave. Sello de paloma de la paz y cruz sacra, espacio especial para padrinos y bendiciones.',
      iconKey: 'envelope',
      features: ['Sello sacro con cruz y paloma', 'Paleta Blanco Puro & Celeste', 'Bendición de papás y padrinos', 'Música sacra y ambientación']
    },
    {
      id: 'template-otro',
      name: 'Temática General / Otro: Modern Vanguard & Emerald Slate',
      badge: 'Exclusiva Eventos',
      description: 'Diseño vanguardista de alta gama en pizarra grafito, verde esmeralda y oro nórdico. Adaptable a cócteles, aniversarios, galas y eventos corporativos.',
      iconKey: 'modern',
      features: ['Sello diamante geométrico', 'Paleta Grafito Slate & Esmeralda', 'Versatilidad corporativa y social', 'Tipografía contemporánea']
    },
    {
      id: 'boda-villa-perle',
      name: 'Villa Perlè: Apertura de Sobre Animada & Faroles de Ensueño',
      badge: 'Video Intro • Boda',
      description: 'Inspirada en Villa Perlè con video interactivo de apertura de sobre con lacre, video de fondo con faroles flotantes, marco floral vintage y música otoñal relajante.',
      iconKey: 'envelope',
      features: ['Video de apertura de sobre con lacre', 'Fondo dinámico de faroles flotantes', 'Paleta marfil, verde salvia y oro viejo', 'Reproductor musical con Autumn Wind']
    },
    {
      id: 'boda-teatro',
      name: 'Gran Teatro: Apertura de Cortinas Cinemáticas & Noche de Gala',
      badge: 'Video Intro • Teatro',
      description: 'Apertura cinemática con video de cortinas rojas de terciopelo abriéndose al escenario, marquesina con luces, divisor de rosas rojas y ambiente dramático de ópera.',
      iconKey: 'classic',
      features: ['Video cinemático de cortinas teatrales', 'Marquesina luminosa dorada', 'Paleta burdeos borgoña, oro y negro carbón', 'Música introductoria sinfónica']
    },
    {
      id: 'boda-eleganza',
      name: 'Eleganza Italiana: Lino Toscano, Lago di Como & Cine Clásico',
      badge: 'Video Intro • Cine',
      description: 'Inspirada en el romance de las villas italianas en el Lago di Como, con póster de película clásica, video cinemático, textura de lino, boceto de la villa y marco ovalado.',
      iconKey: 'modern',
      features: ['Póster y video editorial italiano', 'Textura de lino y boceto de villa', 'Paleta terracota toscana, olivo y lino crema', 'Música clásica Valzer Sentimentale']
    },
    {
      id: 'boda-rosas',
      name: 'Romance Floral: Pétalos en Movimiento, Rosé & Caligrafía Pinyon',
      badge: 'Video Intro • Floral',
      description: 'Romance botánico delicado con video de apertura de rosas, fondo de pétalos flotantes, marco oval floral, torre de champagne para el brindis y tipografía caligráfica Pinyon Script.',
      iconKey: 'envelope',
      features: ['Video móvil floral y pétalos', 'Marco oval y esquinas botánicas', 'Torre de champagne para itinerario', 'Música Ballerina y paleta rosa palo']
    },
    {
      id: 'boda-navy-blue',
      name: 'Navy Blue & Gold: Azul Noche, Acuarela & Flores Nobles',
      badge: 'Exclusiva Gala Nupcial',
      description: 'Elegancia nocturna con fondo de acuarela azul medianoche, divisores y ornamentos florales bañados en oro fino, tarjetas de cristal oscuro y la canción Perfect de Ed Sheeran.',
      iconKey: 'modern',
      features: ['Fondo de acuarela azul noche', 'Divisores florales de oro pulido', 'Tarjetas glassmorphism azul marino', 'Canción Perfect de Ed Sheeran']
    },
    {
      id: 'xv-burgundy',
      name: 'Mis XV Borgoña Real: Terciopelo, Oro Imperial & Rosas',
      badge: 'Exclusiva Gala XV Años',
      description: 'Majestuosidad en terciopelo borgoña profundo con filigranas de oro imperial, tiara real, rosas 3D con perlas, tarjeta victoriana y caligrafía de gala Great Vibes.',
      iconKey: 'envelope',
      features: ['Fondo de terciopelo borgoña y corona real', 'Marco victoriano y rosas 3D con perlas', 'Placa de cuenta regresiva ornamentada', 'Invitación interactiva completa para XV Años']
    }
  ];

  constructor(
    private apiService: ApiService,
    private confirmDialog: ConfirmDialogService,
    private sanitizer: DomSanitizer,
    public planPermissions: PlanPermissionsService
  ) { }

  private lastLoadedEntityKey = '';

  ngOnInit(): void {
    this.showCatalog = false;

    const currentKey = `${this.invitation?.id || this.invitation?._id || this.invitation?.slug || ''}_${this.event?.id || this.event?._id || ''}`;
    this.lastLoadedEntityKey = currentKey;
    this.loadCustomSubmissions();
    this.updateLivePreviewUrl();
  }

  ngOnChanges(changes: SimpleChanges): void {
    const currentKey = `${this.invitation?.id || this.invitation?._id || this.invitation?.slug || ''}_${this.event?.id || this.event?._id || ''}`;
    if ((changes['invitation'] || changes['event']) && currentKey !== this.lastLoadedEntityKey) {
      this.lastLoadedEntityKey = currentKey;
      this.loadCustomSubmissions();
    }
    this.updateLivePreviewUrl();
  }

  ngOnDestroy(): void {
    clearTimeout(this.frameTimer);
    clearTimeout(this.loadTimer);
    this.coverFlight?.cancel();
    if (this.messageTimeout) clearTimeout(this.messageTimeout);
    if (this.errorTimeout) clearTimeout(this.errorTimeout);
  }

  showSuccess(msg: string): void {
    this.message = msg;
    if (this.messageTimeout) clearTimeout(this.messageTimeout);
    this.messageTimeout = setTimeout(() => { this.message = ''; }, 3500);
  }

  showError(msg: string): void {
    this.error = msg;
    if (this.errorTimeout) clearTimeout(this.errorTimeout);
    this.errorTimeout = setTimeout(() => { this.error = ''; }, 4000);
  }

  loadCustomSubmissions(): void {
    this.loadingSubmissions = true;
    const slug = this.invitation?.slug;
    const eventId = typeof this.invitation?.event === 'string'
      ? this.invitation.event
      : (this.invitation?.event as any)?._id || this.event?.id || this.event?._id;
    const invId = this.invitation?._id || this.invitation?.id;

    this.apiService.listCustomTemplateSubmissions().subscribe({
      next: res => {
        const all = res.submissions || [];
        const remoteFiltered = all.filter(s => {
          if (slug && s.eventSlug === slug) return true;
          if (eventId && s.eventId === eventId) return true;
          if (invId && s.invitationId === invId) return true;
          return false;
        });

        const local = this.apiService.getLocalCustomSubmissions();
        const localFiltered = local.filter(s => {
          if (slug && s.eventSlug === slug) return true;
          if (eventId && s.eventId === eventId) return true;
          if (invId && s.invitationId === invId) return true;
          return false;
        });

        const mergedMap = new Map<string, CustomTemplateSubmission>();
        remoteFiltered.forEach(s => {
          const id = s.id || s._id;
          if (id) mergedMap.set(id, s);
        });
        localFiltered.forEach(s => {
          const id = s.id || s._id;
          if (id) {
            const existing = mergedMap.get(id);
            if (!existing || (s.editedTexts && Object.keys(s.editedTexts).length > 0)) {
              mergedMap.set(id, s);
            }
          }
        });

        this.customSubmissions = Array.from(mergedMap.values());
        this.loadingSubmissions = false;
        this.updateLivePreviewUrl();
      },
      error: () => {
        const local = this.apiService.getLocalCustomSubmissions();
        this.customSubmissions = local.filter(s => {
          if (slug && s.eventSlug === slug) return true;
          if (eventId && s.eventId === eventId) return true;
          if (invId && s.invitationId === invId) return true;
          return false;
        });
        this.loadingSubmissions = false;
        this.updateLivePreviewUrl();
      }
    });
  }

  get totalTemplatesCount(): number {
    return this.builtinTemplates.length + this.customSubmissions.length;
  }

  private matchesTemplateSearch(parts: Array<string | undefined>): boolean {
    const normalize = (value: string) => value.toLocaleLowerCase('es-MX').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const query = normalize(this.templateSearch.trim());
    return !query || normalize(parts.filter(Boolean).join(' ')).includes(query);
  }

  get filteredBuiltinTemplates(): typeof this.builtinTemplates {
    return this.builtinTemplates.filter(tpl =>
      this.matchesTemplateSearch([tpl.name, tpl.badge, tpl.description, ...tpl.features]));
  }

  get filteredCustomSubmissions(): CustomTemplateSubmission[] {
    return this.customSubmissions.filter(sub =>
      this.matchesTemplateSearch([sub.name, sub.description, sub.sourceTemplateKey]));
  }

  get approvedCustomCount(): number {
    return this.customSubmissions.filter(s => s.status === 'approved').length;
  }

  get pendingCustomCount(): number {
    return this.customSubmissions.filter(s => s.status === 'pending').length;
  }

  get activeCustomSubmissionId(): string | null {
    if (this.invitation?.content?.activeCustomTemplateId) {
      return this.invitation.content.activeCustomTemplateId;
    }
    // Check if customHtml saved in backend database contains sub ID marker
    const customHtml = this.invitation?.content?.customHtml;
    if (customHtml) {
      const match = customHtml.match(/<!--\s*custom_sub_id:([a-zA-Z0-9_\-]+)\s*-->/);
      if (match && match[1]) {
        return match[1];
      }
      const found = this.customSubmissions.find(s => {
        const sid = s.id || s._id;
        if (!sid) return false;
        if (s.htmlCode && (s.htmlCode.trim() === customHtml.trim() || customHtml.includes(sid))) return true;
        return false;
      });
      if (found) {
        return found.id || found._id || null;
      }
    }

    const invId = this.invitation?._id || this.invitation?.id;
    const slug = this.invitation?.slug;
    const fromStorage = (slug ? localStorage.getItem(`inv_active_sub_${slug}`) : null) ||
      (invId ? localStorage.getItem(`inv_active_sub_${invId}`) : null);
    if (fromStorage) return fromStorage;

    if (slug && typeof document !== 'undefined') {
      const match = document.cookie.match(new RegExp(`(^|;\\s*)inv_active_sub_${slug}=([^;]+)`));
      if (match) return match[2];
    }
    return null;
  }

  get currentTemplateKey(): string {
    const invId = this.invitation?._id || this.invitation?.id;
    const slug = this.invitation?.slug;
    const stored = (invId ? localStorage.getItem(`inv_tpl_${invId}`) : null) || (slug ? localStorage.getItem(`inv_tpl_${slug}`) : null);
    return this.invitation?.content?.template || stored || 'classic-vertical';
  }

  isBuiltinActive(tplId: string): boolean {
    if (!this.hasSelectedDesign) return false;
    const activeSubId = this.activeCustomSubmissionId;
    if (activeSubId) {
      const activeSub = this.customSubmissions.find(s => (s.id || s._id) === activeSubId);
      if (activeSub) {
        return false;
      }
    }
    const current = this.currentTemplateKey;
    if (tplId === 'modern-minimal' && (current === 'modern-minimal' || current === 'template-3' || current === 'plantilla-3')) {
      return true;
    }
    return current === tplId;
  }

  isCustomSubmissionActive(sub: CustomTemplateSubmission): boolean {
    const subId = sub.id || sub._id;
    const activeSubId = this.activeCustomSubmissionId;
    return activeSubId === subId;
  }

  /**
   * Activates a clean base template for this invitation, removing custom overlays.
   */
  setBuiltinTemplate(key: string): void {
    if (!this.invitation) return;
    if (!this.invitation.content) this.invitation.content = {};

    // Clear custom template overrides
    delete this.invitation.content.activeCustomTemplateId;
    delete this.invitation.content.editedTexts;
    delete this.invitation.content.customHtml;
    delete this.invitation.content.customCss;
    delete this.invitation.content.customPageApproved;
    delete this.invitation.content.sourceTemplateKey;
    delete this.invitation.template;

    if (this.invitation.content.visualDesign) {
      this.invitation.content.visualDesign.active = false;
    }
    if (this.invitation.content.visualDesignDraft) {
      this.invitation.content.visualDesignDraft.active = false;
    }

    this.invitation.content.template = key;
    this.hasSelectedDesign = true;

    const invId = this.invitation._id || this.invitation.id;
    const slug = this.invitation.slug;
    if (slug) {
      localStorage.setItem(`inv_tpl_${slug}`, key);
      localStorage.removeItem(`inv_active_sub_${slug}`);
      localStorage.removeItem(`inv_edited_texts_${slug}`);
      localStorage.removeItem(`inv_custom_html_${slug}`);
      localStorage.removeItem(`inv_custom_css_${slug}`);
      localStorage.removeItem(`custom_template_html_${slug}`);
      localStorage.removeItem(`custom_template_css_${slug}`);
      if (typeof document !== 'undefined') {
        document.cookie = `inv_active_sub_${slug}=; path=/; max-age=0`;
      }
    }
    if (invId) {
      localStorage.setItem(`inv_tpl_${invId}`, key);
      localStorage.removeItem(`inv_active_sub_${invId}`);
    }

    this.exploring = undefined; this.expanded = false;
    this.choosingMethod = this.showCatalog = false;
    this.selectTemplateKey.emit(key);
    this.saveChanges.emit();
    const isPub = this.invitation?.status === 'published';
    const note = isPub ? ' Recuerda hacer clic en "Publicar cambios" para actualizar tu versión pública.' : '';
    this.showSuccess(`Plantilla base "${this.getBuiltinName(key)}" activada.${note}`);
    this.refreshPreview();
  }

  /**
   * Activates a custom edited routine or AI generated template.
   */
  setCustomSubmission(sub: CustomTemplateSubmission): void {
    if (!this.invitation) return;
    const isRawCustomHtml = !sub.sourceTemplateKey || !(sub.editedTexts && Object.keys(sub.editedTexts).length > 0);
    if (isRawCustomHtml && this.planPermissions && !this.planPermissions.hasFeature(this.currentPlan, 'custom_html')) {
      this.planPermissions.openUpgradeModal({
        featureKey: 'custom_html',
        featureLabel: 'HTML personalizado',
        currentPlan: this.currentPlan,
        eventId: this.resolvedEventId,
        eventTitle: this.event?.title,
        invitationId: this.invitation?._id || this.invitation?.id
      });
      return;
    }
    if (!this.invitation.content) this.invitation.content = {};

    const subId = sub.id || sub._id || '';
    this.invitation.content.activeCustomTemplateId = subId;
    this.invitation.content.sourceTemplateKey = sub.sourceTemplateKey;
    this.invitation.content.editedTexts = sub.editedTexts;

    let htmlCode = sub.htmlCode || '';
    if (htmlCode && !htmlCode.includes('custom_sub_id:')) {
      htmlCode = `<!-- custom_sub_id:${subId} -->\n` + htmlCode;
    }
    this.invitation.content.customHtml = htmlCode;
    this.invitation.content.customCss = sub.cssCode;
    this.invitation.content.customPageApproved = sub.status === 'approved';

    const targetTpl = sub.sourceTemplateKey || 'custom-html';
    if (this.invitation.content.visualDesign) {
      this.invitation.content.visualDesign.active = false;
    }
    if (this.invitation.content.visualDesignDraft) {
      this.invitation.content.visualDesignDraft.active = false;
    }
    this.invitation.content.template = targetTpl;
    this.hasSelectedDesign = true;

    const slug = this.invitation.slug;
    const invId = this.invitation._id || this.invitation.id;

    if (slug) {
      localStorage.setItem(`inv_active_sub_${slug}`, subId);
      if (typeof document !== 'undefined') {
        document.cookie = `inv_active_sub_${slug}=${encodeURIComponent(subId)}; path=/; max-age=31536000`;
      }

      if (sub.editedTexts && Object.keys(sub.editedTexts).length > 0 && sub.sourceTemplateKey) {
        localStorage.setItem(`inv_edited_texts_${slug}`, JSON.stringify(sub.editedTexts));
        localStorage.setItem(`inv_source_tpl_${slug}`, sub.sourceTemplateKey);
        localStorage.setItem(`inv_tpl_${slug}`, sub.sourceTemplateKey);
        localStorage.removeItem(`inv_custom_html_${slug}`);
      } else {
        localStorage.setItem(`inv_custom_html_${slug}`, htmlCode);
        localStorage.setItem(`inv_custom_css_${slug}`, sub.cssCode || '');
        localStorage.setItem(`inv_tpl_${slug}`, 'custom-html');
      }
    }
    if (invId) {
      localStorage.setItem(`inv_active_sub_${invId}`, subId);
      localStorage.setItem(`inv_tpl_${invId}`, targetTpl);
    }

    this.exploring = undefined; this.expanded = false;
    this.selectTemplateKey.emit(targetTpl);
    this.saveChanges.emit();
    this.showSuccess(`Versión personalizada "${sub.name}" seleccionada.`);
    this.refreshPreview();
  }

  togglePlanCollapsed(): void {
    this.planCollapsed = !this.planCollapsed;
    if (this.planCollapsed) document.getElementById('invitationSteps')?.scrollIntoView({block:'start'});
  }

  showPanel(panel: 'preview' | 'plan'): void {
    if (panel === 'preview' && (!this.hasSelectedDesign && !this.exploring)) {
      document.getElementById('designMethodChooser')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      this.showError('Primero elige una forma de diseñar tu invitación.');
      return;
    }
    if (panel === 'plan') this.planCollapsed = false;
    if (panel === 'preview') {
      this.showCatalog = true;
      if (window.matchMedia('(max-width: 1050px)').matches) this.expanded = true;
    }
    setTimeout(() => {
      document.getElementById(panel === 'plan' ? 'invitationPlan' : 'templateLivePreview')
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 0);
  }

  get activeTemplateDisplayName(): string { return this.exploring?.name || this.appliedName; }
  get appliedName(): string {

    if (!this.hasSelectedDesign) return 'Sin diseño seleccionado';
    const activeSubId = this.activeCustomSubmissionId;
    if (activeSubId) {
      const foundSub = this.customSubmissions.find(s => (s.id || s._id) === activeSubId);
      if (foundSub) return foundSub.name;
    }
    const currentKey = this.currentTemplateKey;
    return this.getBuiltinName(currentKey);
  }

  livePreviewUrl: SafeResourceUrl | null = null;
  private lastPreviewUrlString = '';

  updateLivePreviewUrl(forceRefresh = false): void {
    if (!this.invitation?.slug || (!this.hasSelectedDesign && !this.exploring)) {
      this.livePreviewUrl = null;
      this.frames=[]; clearTimeout(this.frameTimer);
      this.lastPreviewUrlString = '';
      return;
    }
    const slug = this.invitation.slug;
    const currentKey = this.exploring?.key ?? this.currentTemplateKey;
    const activeSubId = this.exploring ? this.exploring.subId : this.activeCustomSubmissionId;

    if (forceRefresh) {
      this.previewRefreshKey = Date.now();
    }

    const invitationId = this.invitation._id || this.invitation.id || '';
    let rawUrl = `${window.location.origin}/new/i/${slug}?tpl=${encodeURIComponent(currentKey)}&preview=true&previewId=${encodeURIComponent(invitationId)}`;
    if (activeSubId) {
      rawUrl += `&subId=${encodeURIComponent(activeSubId)}`;
    } else {
      rawUrl += `&clean=1`;
    }
    rawUrl += `&_v=${this.previewRefreshKey}`;

    if (rawUrl !== this.lastPreviewUrlString) {
      this.iframeLoading = true;
      this.lastPreviewUrlString = rawUrl;
      this.livePreviewUrl = this.sanitizer.bypassSecurityTrustResourceUrl(rawUrl);
      clearTimeout(this.frameTimer);
      this.frames = [...this.frames.filter(f=>f.visible).slice(-1),{src:this.livePreviewUrl!,title:this.activeTemplateDisplayName,visible:false}];
    }
  }

  refreshPreview(): void {
    this.iframeLoading = true;
    this.updateLivePreviewUrl(true);
  }

  onIframeLoad(frame?: {visible: boolean}): void {
    if (frame && (this.frames[this.frames.length-1] !== frame || frame.visible)) return;
    // La carga inicial puede llegar durante la primera comprobación de Angular.
    clearTimeout(this.loadTimer);
    this.loadTimer = setTimeout(() => this.revealFrame(frame));
  }

  private revealFrame(frame?: {visible:boolean}): void {
    if (frame && (this.frames[this.frames.length-1] !== frame || frame.visible)) return;
    this.iframeLoading = false;
    if (!frame) return;
    this.frames.forEach(item=>item.visible=item===frame);
    clearTimeout(this.frameTimer);
    this.frameTimer=setTimeout(()=>{this.frames=this.frames.filter(item=>item.visible);},550);
  }

  openLivePreviewWindow(): void {
    if (!this.invitation?.slug || (!this.hasSelectedDesign && !this.exploring)) {
      this.showPanel('preview');
      return;
    }
    const currentKey = this.exploring?.key ?? this.currentTemplateKey;
    const activeSubId = this.exploring ? this.exploring.subId : this.activeCustomSubmissionId;
    const invitationId = this.invitation._id || this.invitation.id || '';
    let url = `/new/i/${this.invitation.slug}?tpl=${encodeURIComponent(currentKey)}&preview=true&previewId=${encodeURIComponent(invitationId)}`;
    if (activeSubId) {
      url += `&subId=${encodeURIComponent(activeSubId)}`;
    } else {
      url += `&clean=1`;
    }
    window.open(url, '_blank');
  }

  getBuiltinName(key: string): string {
    if (key === 'visual-builder') return 'Diseño del editor visual';
    if (key === 'custom-html') return 'Diseño personalizado';
    const found = this.builtinTemplates.find(t => t.id === key);
    return found ? found.name : key;
  }

  getEditedTextsCount(sub: CustomTemplateSubmission): number {
    return sub.editedTexts ? Object.keys(sub.editedTexts).length : 0;
  }

  previewBuiltinTemplate(key: string, source?: HTMLElement): void {
    if (this.isBuiltinActive(key) && this.hasSelectedDesign) {
      this.expanded=false; this.exploring=undefined; this.refreshPreview();
      this.returnFocus=source;
      this.moveCover(source);
      if (window.matchMedia('(max-width: 1050px)').matches) this.expanded = true;
      return;
    }
    this.inspect(key, this.getBuiltinName(key),undefined,source);
  }

  previewCustomSubmission(sub: CustomTemplateSubmission): void {
    const id = sub.id || sub._id;
    if (id) this.inspect(sub.sourceTemplateKey || 'custom-html', sub.name, id);
  }


  focusTemplateCatalog(): void {
    this.showVisualOptions = false;
    this.showCatalog = true;
    if (!this.hasSelectedDesign && !this.exploring) {
      this.exploring = {key:this.coverKey,name:this.getBuiltinName(this.coverKey)};
      this.refreshPreview();
    }
    this.activeFilterTab = 'all';
    setTimeout(() => {
      document.getElementById('templateCatalog')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 0);
  }

  editCleanBuiltin(key: string): void {
    if (this.isBuiltinActive(key)) this.editActiveTexts();
  }

  editCustomSubmission(sub: CustomTemplateSubmission): void {
    if (sub.sourceTemplateKey && sub.editedTexts) {
      this.openTextEditor.emit({ templateKey: sub.sourceTemplateKey, submission: sub, clean: false });
    } else {
      this.openAiWizard.emit();
    }
  }

  deleteCustomSubmission(sub: CustomTemplateSubmission, event?: MouseEvent): void {
    if (event) event.stopPropagation();
    const subId = sub.id || sub._id || '';

    this.confirmDialog.confirm({
      title: '¿Eliminar versión personalizada?',
      message: `¿Estás seguro de eliminar "${sub.name}"? Esta acción no se puede deshacer.`,
      confirmText: 'Sí, eliminar',
      cancelText: 'Cancelar',
      type: 'danger'
    }).then(confirmed => {
      if (confirmed) {
        this.apiService.deleteCustomTemplateSubmission(subId).subscribe({
          next: () => {
            if (this.isCustomSubmissionActive(sub)) {
              this.setBuiltinTemplate('classic-vertical');
            }
            this.loadCustomSubmissions();
            this.showSuccess('Versión personalizada eliminada.');
          },
          error: (err) => {
            this.showError(err?.message || 'Error al eliminar la versión personalizada.');
          }
        });
      }
    });
  }

  private get resolvedEventId(): string | undefined {
    return (
      this.event?._id ||
      this.event?.id ||
      (typeof this.invitation?.event === 'string'
        ? this.invitation.event
        : (this.invitation?.event?._id || this.invitation?.event?.id))
    );
  }

  get maxAiGenerations(): number {
    return this.planPermissions ? this.planPermissions.getNumericLimit(this.currentPlan, 'ai_generations', 0) : 0;
  }

  get usedAiGenerations(): number {
    const aiSubs = this.customSubmissions.filter(s => !s.sourceTemplateKey).length;
    const evKey = this.resolvedEventId || this.invitation?._id || this.invitation?.id || '';
    let storedCount = 0;
    if (evKey && typeof window !== 'undefined' && window.localStorage) {
      storedCount = Number(localStorage.getItem(`velisse_ai_used_${evKey}`) || 0) || 0;
    }
    return Math.max(aiSubs, storedCount);
  }

  get remainingAiGenerations(): number {
    return Math.max(0, this.maxAiGenerations - this.usedAiGenerations);
  }

  canUsePremiumTemplates(): boolean {
    return this.planPermissions ? this.planPermissions.hasFeature(this.currentPlan, 'premium_templates') : true;
  }

  canUseAiGenerations(): boolean {
    return this.maxAiGenerations > 0 && this.remainingAiGenerations > 0;
  }

  onCreateWithAiClick(): void {
    if (!this.canUseAiGenerations()) {
      const exhausted = this.maxAiGenerations > 0 && this.remainingAiGenerations === 0;
      this.planPermissions.openUpgradeModal({
        featureKey: 'ai_generations',
        featureLabel: 'Generaciones con IA',
        customMessage: exhausted
          ? `Ya utilizaste las ${this.maxAiGenerations} generaciones con IA incluidas en tu plan ${this.currentPlan?.name || ''}. Sube a Experience para disponer de hasta 5 generaciones.`
          : undefined,
        currentPlan: this.currentPlan,
        eventId: this.resolvedEventId,
        eventTitle: this.event?.title,
        invitationId: this.invitation?._id || this.invitation?.id
      });
      return;
    }
    this.openAiWizard.emit();
  }

  openUpgradeModal(initialTab: 'event' | 'planner' | 'extras' = 'event', highlightAddonId?: string): void {
    this.planPermissions.openUpgradeModal({
      currentPlan: this.currentPlan,
      eventId: this.event?._id || this.event?.id || (typeof this.invitation?.event === 'string' ? this.invitation.event : (this.invitation?.event?._id || this.invitation?.event?.id)),
      eventTitle: this.event?.title,
      invitationId: this.invitation?._id || this.invitation?.id,
      initialTab,
      highlightAddonId
    });
  }

  isAddonIncluded(addon: VelisseAddon): boolean {
    return this.planPermissions ? this.planPermissions.isAddonAlreadyIncluded(this.currentPlan, addon) : false;
  }

  formatPrice(plan: PlanDefinition): string {
    return plan.amount ? `$${Math.round(plan.amount / 100).toLocaleString('es-MX')} MXN` : 'Gratis';
  }

  checkoutScopeText(plan: PlanDefinition): string {
    if (plan.scope === 'account') {
      return plan.billingCycle === 'yearly' ? 'Suscripción anual por cuenta' : 'Suscripción mensual por cuenta';
    }
    return plan.limits?.validity
      ? `Pago mensual por evento · En servidores: ${plan.limits.validity}`
      : 'Pago mensual por evento';
  }

  planLimitText(plan: PlanDefinition): string {
    if (!plan.limits) return '';
    const limits = plan.limits;
    const items = [
      `${limits.guests} invitados`,
      `${limits.gallery_photos || limits.galleryImages} fotos oficiales`,
      limits.collective_album || limits.guestAlbum ? `${limits.album_photos || 100} fotos en álbum (${limits.album_storage || '250 MB'})` : '',
      limits.tables || limits.seating ? 'mesas y croquis' : '',
      limits.qr_checkin || limits.checkIn ? 'check-in QR y pases VIP' : '',
      limits.orchestrator || limits.whatsappMessaging ? 'orquestador mensajería' : 'WhatsApp manual',
      limits.dj ? 'Cabina DJ + YouTube' : '',
      limits.ai_generations ? `${limits.ai_generations} gen. con IA` : '',
      limits.white_label === true || limits.whiteLabel ? 'sin marca Velisse' : ''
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

  hasPendingPayment(planKey: string): boolean {
    return this.payments.some(p => (p.planKey === planKey || p.package === planKey) && p.status === 'pending');
  }
}
