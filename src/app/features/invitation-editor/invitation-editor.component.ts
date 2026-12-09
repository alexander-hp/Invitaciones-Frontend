import { Component, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AssetFolder, EventAgendaItem, EventModel, InvitationLocation, InvitationModel, PaymentPackage, PlaceSearchResult, PlanDefinition, TemplateModel } from '../../core/models';

@Component({ selector: 'app-invitation-editor', templateUrl: './invitation-editor.component.html' })
export class InvitationEditorComponent implements OnInit {
  private readonly imageTypes = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
  private readonly audioTypes = new Set(['audio/mpeg', 'audio/mp3', 'audio/wav']);
  private readonly maxImageSize = 5 * 1024 * 1024;
  private readonly maxAudioSize = 10 * 1024 * 1024;

  sanitizeBankDigits(value: unknown, maxLength: number): string {
    return String(value ?? '').replace(/\D/g, '').slice(0, maxLength);
  }
  invitation?: InvitationModel;
  event?: EventModel;
  templates: TemplateModel[] = [];
  plans: PlanDefinition[] = [];
  currentPlan?: PlanDefinition;
  loading = false;
  saving = false;
  publishing = false;
  assetUploading = false;
  checkoutLoading = '';
  message = '';
  error = '';
  assetMessage = '';
  publicUrl = '';
  musicError = false;
  itineraryText = '';
  giftRegistryText = '';
  lodgingText = '';
  customQuestionsText = '';
  allowedRolesText = '';
  allowedGroupsText = '';
  allowedEmailsText = '';
  allowedPhonesText = '';
  locationSearchResults: Record<number, PlaceSearchResult[]> = {};
  locationSearchLoading: Record<number, boolean> = {};
  locationExtractLoading: Record<number, boolean> = {};
  private searchTimeouts: Record<number, any> = {};

  collapsedSections: Record<string, boolean> = {};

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
    const keys = ['content', 'visible_sections', 'itinerary', 'locations', 'rsvp_rules', 'gifts', 'dedications', 'lodging', 'assets', 'templates', 'plans'];
    keys.forEach(k => this.collapsedSections[k] = true);
  }

  palettePresets = [
    { name: 'Clasico editorial', primary: '#1f2a44', secondary: '#f7f2ea', accent: '#b67b4b' },
    { name: 'Jardin elegante', primary: '#244034', secondary: '#f4f7f0', accent: '#9f6f46' },
    { name: 'Noche formal', primary: '#121826', secondary: '#f7f7fb', accent: '#c9a85d' },
    { name: 'Celebracion viva', primary: '#7f1d1d', secondary: '#fff7ed', accent: '#2563eb' }
  ];

  constructor(private route: ActivatedRoute, private api: ApiService) {}

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    const id = this.route.snapshot.paramMap.get('id') || '';
    this.loading = true;
    this.error = '';
    this.api.listInvitations().subscribe({
      next: ({ invitations }) => {
        this.invitation = invitations.find((item) => this.getInvitationId(item) === id);
        if (!this.invitation) {
          this.error = 'Invitacion no encontrada.';
          this.loading = false;
          return;
        }
        if (!this.invitation.content.palette) this.invitation.content.palette = { primary: '#1f2a44', secondary: '#f7f2ea', accent: '#b67b4b' };
        if (!this.invitation.accessMode) this.invitation.accessMode = 'open';
        this.event = typeof this.invitation.event === 'string' ? undefined : this.invitation.event;
        this.ensureContentCollections();
        this.ensureRsvpSettings();
        this.syncEditorTextFields();
        this.publicUrl = `${window.location.origin}/i/${this.invitation.slug}`;
        this.loadTemplates();
        this.loadPlans();
        this.loading = false;
      },
      error: (error) => {
        this.error = error.error?.message || 'No se pudo cargar la invitacion.';
        this.loading = false;
      }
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
      next: ({ plans }) => this.plans = plans,
      error: () => this.plans = []
    });
    this.api.getPaymentStatus(this.getEventId()).subscribe({
      next: ({ eventPlanDefinition, planDefinition }) => this.currentPlan = eventPlanDefinition || planDefinition,
      error: () => this.currentPlan = undefined
    });
  }

  applyTemplate(template: TemplateModel): void {
    if (!this.invitation) return;
    if (template.tier === 'premium' && !this.currentPlan?.limits.premiumTemplates) {
      this.error = 'Esta plantilla requiere Evento Individual o Pro.';
      return;
    }
    this.invitation.template = template._id || template.id;
    if (template.config?.palette) {
      this.invitation.content.palette = {
        ...this.invitation.content.palette,
        ...template.config.palette
      };
    }
    this.invitation.content.subheadline = template.name;
    this.message = `Plantilla seleccionada: ${template.name}`;
  }

  applyPalette(palette: { primary: string; secondary: string; accent: string; name?: string }): void {
    if (!this.invitation) return;
    this.invitation.content.palette = {
      primary: palette.primary,
      secondary: palette.secondary,
      accent: palette.accent
    };
    this.message = palette.name ? `Estilo aplicado: ${palette.name}` : 'Estilo aplicado.';
  }

  applyTextVariant(style: 'formal' | 'warm' | 'brief'): void {
    if (!this.invitation || !this.event) return;
    const title = this.event.title;
    const hostText = this.event.hosts?.length ? this.event.hosts.join(' y ') : 'Nosotros';
    const variants = {
      formal: {
        subheadline: `${hostText} tienen el honor de invitarte`,
        message: `Sera un gusto contar con tu presencia en ${title}. Te invitamos a confirmar tu asistencia y acompanarnos en esta celebracion especial.`
      },
      warm: {
        subheadline: 'Queremos compartir este dia contigo',
        message: `Estamos preparando ${title} con mucha ilusion. Tu presencia haria este momento aun mas especial; confirma tu asistencia desde esta invitacion.`
      },
      brief: {
        subheadline: 'Estas invitado',
        message: `Acompananos en ${title}. Confirma tu asistencia y guarda esta invitacion para los detalles del evento.`
      }
    };
    this.invitation.content.subheadline = variants[style].subheadline;
    this.invitation.content.message = variants[style].message;
    this.message = 'Variante de texto aplicada.';
  }

  save(): void {
    if (!this.invitation) return;
    this.saving = true;
    this.message = '';
    this.error = '';
    const rootTemplate = (this.invitation.template && /^[0-9a-fA-F]{24}$/.test(this.invitation.template)) ? this.invitation.template : undefined;
    this.api.updateInvitation(this.getInvitationId(this.invitation), {
      slug: this.invitation.slug,
      accessMode: this.invitation.accessMode,
      rsvpSettings: this.sanitizePayload(this.getRsvpSettingsPayload()),
      template: rootTemplate,
      content: this.sanitizePayload(this.getContentPayload())
    }).subscribe({
      next: ({ invitation }) => {
        this.invitation = invitation;
        if (!this.invitation.content.palette) this.invitation.content.palette = { primary: '#1f2a44', secondary: '#f7f2ea', accent: '#b67b4b' };
        if (!this.invitation.accessMode) this.invitation.accessMode = 'open';
        this.ensureContentCollections();
        this.ensureRsvpSettings();
        this.syncEditorTextFields();
        this.publicUrl = `${window.location.origin}/i/${invitation.slug}`;
        this.message = '✅ Cambios guardados correctamente.';
        this.saving = false;
      },
      error: (error) => {
        const raw = error.error?.message || error.message || '';
        if (raw.includes('E11000') || raw.includes('duplicate key') || raw.includes('slug_1') || raw.includes('findAndModify')) {
          this.error = '❌ Esta URL (slug) ya está ocupada por otra invitación. Por favor elige un enlace o nombre diferente.';
        } else if (error.error?.details?.fieldErrors?.body) {
          const statusCode = error.status ? ` (HTTP ${error.status})` : '';
          this.error = `❌ Error de validacion${statusCode}: ${JSON.stringify(error.error.details.fieldErrors.body)}`;
        } else {
          const statusCode = error.status ? ` (HTTP ${error.status})` : '';
          this.error = `❌ Error al guardar${statusCode}: ${error.error?.message || 'No se pudo guardar.'}`;
        }
        this.saving = false;
      }
    });
  }

  publish(): void {
    if (!this.invitation) return;
    this.publishing = true;
    this.message = '';
    this.error = '';
    this.api.publishInvitation(this.getInvitationId(this.invitation)).subscribe({
      next: (res) => {
        const { invitation, publicUrl, message, warning } = res as any;
        this.invitation = invitation;
        if (this.invitation) {
          if (!this.invitation.content.palette) this.invitation.content.palette = { primary: '#1f2a44', secondary: '#f7f2ea', accent: '#b67b4b' };
          if (!this.invitation.accessMode) this.invitation.accessMode = 'open';
          this.ensureContentCollections();
          this.ensureRsvpSettings();
          this.syncEditorTextFields();
        }
        this.publicUrl = publicUrl || `${window.location.origin}/i/${invitation.slug}`;
        let successMsg = '🎉 ¡Invitación publicada con éxito!';
        if (message && message.includes('SMTP')) {
          successMsg += ' (Nota: no se envio correo por SMTP no configurado)';
        } else if (warning) {
          successMsg += ` (${warning})`;
        }
        this.message = successMsg;
        this.publishing = false;
      },
      error: (error) => {
        const statusCode = error.status ? ` (HTTP ${error.status})` : '';
        this.error = `❌ Error al publicar${statusCode}: ${error.error?.message || 'No se pudo publicar la invitacion.'}`;
        this.publishing = false;
      }
    });
  }

  viewPublic(): void {
    if (!this.invitation) return;
    if (this.invitation.status !== 'published') {
      this.message = '⚠️ La invitacion esta en borrador. Se publicara para hacerla visible.';
      this.publish();
      return;
    }
    window.open(this.publicUrl || `/i/${this.invitation.slug}`, '_blank');
  }

  selectAsset(event: Event, folder: AssetFolder): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file || !this.invitation) return;

    const validationError = this.validateAsset(file, folder);
    if (validationError) {
      this.error = validationError;
      input.value = '';
      return;
    }

    this.assetUploading = true;
    this.assetMessage = '';
    this.error = '';
    this.api.createUploadUrl({ fileName: file.name, contentType: file.type, folder, event: this.getEventId(), size: file.size }).subscribe({
      next: (upload) => {
        this.api.uploadAsset(upload.uploadUrl, file).subscribe({
          next: () => {
            if (!this.invitation) return;
            if (folder === 'covers') this.invitation.content.coverImageUrl = upload.publicUrl;
            if (folder === 'music') {
              this.invitation.content.musicUrl = upload.publicUrl;
              this.message = '🎉 ¡Archivo de música de fondo subido exitosamente!';
            }
            if (folder === 'gallery') this.invitation.content.gallery = [...(this.invitation.content.gallery || []), upload.publicUrl];
            if (folder === 'assets') {
              this.invitation.content.privateAlbumEnabled = true;
              this.invitation.content.privateAlbum = [...(this.invitation.content.privateAlbum || []), upload.publicUrl];
            }
            this.persistUploadedAsset();
            input.value = '';
          },
          error: () => {
            this.error = 'S3 rechazo la subida. Revisa CORS del bucket, permisos PutObject y que el archivo coincida con el tipo permitido.';
            this.assetUploading = false;
          }
        });
      },
      error: (error) => {
        this.error = error.error?.message || 'No se pudo preparar la URL de subida. Revisa AWS_S3_BUCKET, MEDIA_PUBLIC_BASE_URL, region, credenciales y tipo de archivo.';
        this.assetUploading = false;
      }
    });
  }

  uploadEnvelopeQr(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file || !this.invitation) return;

    this.assetUploading = true;
    this.assetMessage = '';
    this.error = '';
    this.api.createUploadUrl({ fileName: file.name, contentType: file.type, folder: 'covers', event: this.getEventId(), size: file.size }).subscribe({
      next: (upload) => {
        this.api.uploadAsset(upload.uploadUrl, file).subscribe({
          next: () => {
            if (!this.invitation) return;
            if (!this.invitation.content.digitalEnvelope) {
              this.invitation.content.digitalEnvelope = { bank: '', account: '', clabe: '', holder: '', note: '', qrImageUrl: '' };
            }
            this.invitation.content.digitalEnvelope.qrImageUrl = upload.publicUrl;
            this.persistUploadedAsset();
            this.message = '✅ Foto de código QR bancario subida exitosamente.';
            input.value = '';
          },
          error: () => {
            this.error = '❌ Error al subir la foto del codigo QR bancario.';
            this.assetUploading = false;
          }
        });
      },
      error: (error) => {
        this.error = error.error?.message || 'No se pudo preparar la URL para subir la imagen del QR.';
        this.assetUploading = false;
      }
    });
  }

  private validateAsset(file: File, folder: AssetFolder): string {
    const isMusic = folder === 'music';
    const allowedTypes = isMusic ? this.audioTypes : this.imageTypes;
    const maxSize = isMusic ? this.maxAudioSize : this.maxImageSize;
    if (!allowedTypes.has(file.type)) return isMusic ? 'Formato de audio no soportado.' : 'Formato de imagen no soportado.';
    if (file.size > maxSize) return isMusic ? 'El audio no debe exceder 10MB.' : 'La imagen no debe exceder 5MB.';
    return '';
  }
  checkout(pack: PaymentPackage): void {
    if (!this.invitation || pack === 'free') return;
    this.checkoutLoading = pack;
    this.error = '';
    this.api.createCheckout({ package: pack, event: this.getEventId(), invitation: this.getInvitationId(this.invitation) }).subscribe({
      next: ({ checkoutUrl, manualPayment, message }) => {
        if (checkoutUrl) {
          window.location.href = checkoutUrl;
          return;
        }
        this.message = manualPayment ? (message || 'Pago manual registrado como pendiente.') : 'Solicitud de pago registrada.';
        this.checkoutLoading = '';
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
      `${limits.galleryImages} imagenes`,
      limits.music ? 'musica' : 'sin musica',
      limits.premiumTemplates ? 'plantillas premium' : 'plantillas free',
      limits.exportData ? 'exportacion' : 'sin exportacion',
      limits.whatsappMessaging ? 'WhatsApp individual' : '',
      limits.whatsappBulk ? 'WhatsApp masivo' : '',
      limits.checkIn ? 'check-in QR' : '',
      limits.seating ? 'mesas' : '',
      limits.guestAlbum ? 'album invitados' : '',
      limits.customDomain ? 'dominio custom' : '',
      limits.whiteLabel ? 'marca blanca' : ''
    ].filter(Boolean);
    return items.join(' - ');
  }

  isProPlan(key?: string): boolean {
    return ['pro', 'planner_studio_monthly', 'planner_studio_yearly', 'planner_pro_monthly', 'planner_pro_yearly', 'organizer'].includes(key || '');
  }

  isEventPlan(key?: string): boolean {
    return ['essential', 'signature', 'experience', 'event', 'event_12m', 'external_dashboard_12m'].includes(key || '');
  }

  canCheckoutPlan(plan: PlanDefinition): boolean {
    if (!plan || plan.key === 'free') return false;
    const currentKey = this.currentPlan?.key;
    if (plan.key === currentKey) return false;
    const ranks: Record<string, number> = {
      free: 0,
      essential: 1,
      signature: 2,
      event: 2,
      event_12m: 2,
      external_dashboard_12m: 2,
      planner_studio_monthly: 2.5,
      planner_studio_yearly: 2.5,
      experience: 3,
      pro: 4,
      organizer: 4,
      planner_pro_monthly: 4,
      planner_pro_yearly: 4
    };
    return (ranks[plan.key] ?? 1) > (ranks[currentKey || 'free'] ?? 0);
  }

  checkoutScopeText(plan: PlanDefinition): string {
    if (this.isEventPlan(plan.key)) return 'Aplica a este evento completo y a todas sus invitaciones: general, damas, padrinos, familia o cualquier segmento.';
    if (this.isProPlan(plan.key)) return 'Aplica a toda la cuenta y desbloquea funciones Pro para todos tus eventos.';
    return 'Plan gratuito para pruebas iniciales.';
  }

  getInvitationId(invitation?: InvitationModel): string {
    return invitation?._id || invitation?.id || '';
  }

  getEventId(): string {
    return this.event?._id || this.event?.id || '';
  }

  addItineraryItem(): void {
    if (!this.invitation) return;
    this.ensureContentCollections();
    this.invitation.content.itinerary!.push({ time: '', title: '', description: '' });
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
    this.invitation.content.locations!.push({ type: 'recepcion', name: '', address: '', mapUrl: '', wazeUrl: '', notes: '', schedule: [], priority: this.invitation.content.locations!.length });
  }

  removeLocation(index: number): void {
    if (!this.invitation?.content.locations) return;
    this.invitation.content.locations.splice(index, 1);
    delete this.locationSearchResults[index];
    delete this.locationSearchLoading[index];
    delete this.locationExtractLoading[index];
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
    if (result.schedule?.length) loc.schedule = result.schedule;
    this.locationSearchResults[index] = [];
  }

  async extractInfoFromMapUrl(index: number): Promise<void> {
    if (!this.invitation?.content.locations?.[index]) return;
    const loc = this.invitation.content.locations[index];
    if (!loc.mapUrl) return;

    this.locationExtractLoading[index] = true;
    try {
      const parsed = await this.api.parseGoogleMapsUrl(loc.mapUrl);
      if (parsed.name) loc.name = parsed.name;
      if (parsed.address) loc.address = parsed.address;
      if (parsed.mapUrl) loc.mapUrl = parsed.mapUrl;
      if (parsed.wazeUrl) loc.wazeUrl = parsed.wazeUrl;
      if (parsed.lat !== undefined) loc.lat = parsed.lat;
      if (parsed.lon !== undefined) loc.lon = parsed.lon;
      this.message = 'Informacion extraida del enlace de Google Maps.';
    } catch (e) {
      this.error = 'No se pudo extraer la informacion del enlace.';
    } finally {
      this.locationExtractLoading[index] = false;
    }
  }

  addGiftRegistryItem(): void {
    if (!this.invitation) return;
    this.ensureContentCollections();
    this.invitation.content.giftRegistry!.push({ store: '', title: '', label: '', url: '', imageUrl: '', note: '', priority: this.invitation.content.giftRegistry!.length });
  }

  removeGiftRegistryItem(index: number): void {
    if (!this.invitation?.content.giftRegistry) return;
    this.invitation.content.giftRegistry.splice(index, 1);
  }

  toggleIdentityMethod(method: 'email' | 'phone', checked: boolean): void {
    if (!this.invitation?.rsvpSettings) return;
    const current = this.invitation.rsvpSettings.identityMethods || [];
    this.invitation.rsvpSettings.identityMethods = checked
      ? Array.from(new Set([...current, method]))
      : current.filter((item) => item !== method);
  }

  removeMusic(): void {
    if (!this.invitation) return;
    this.invitation.content.musicUrl = '';
    this.musicError = false;
    this.assetMessage = 'Musica quitada. Guarda la invitacion para confirmar el cambio.';
  }

  canUsePremiumTemplates(): boolean {
    return Boolean(this.currentPlan?.limits.premiumTemplates);
  }

  canUseWhiteLabel(): boolean {
    return Boolean(this.currentPlan?.limits.whiteLabel);
  }

  onMusicPlaybackError(): void {
    this.musicError = true;
    this.error = 'La musica esta guardada, pero no se puede reproducir. Revisa la URL o sube un archivo en formato MP3/AAC.';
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

  private persistUploadedAsset(): void {
    if (!this.invitation) return;
    const rootTemplate = (this.invitation.template && /^[0-9a-fA-F]{24}$/.test(this.invitation.template)) ? this.invitation.template : undefined;
    this.api.updateInvitation(this.getInvitationId(this.invitation), {
      slug: this.invitation.slug,
      accessMode: this.invitation.accessMode,
      rsvpSettings: this.sanitizePayload(this.getRsvpSettingsPayload()),
      template: rootTemplate,
      content: this.sanitizePayload(this.getContentPayload())
    }).subscribe({
      next: ({ invitation }) => {
        this.invitation = invitation;
        if (!this.invitation.content.palette) this.invitation.content.palette = { primary: '#1f2a44', secondary: '#f7f2ea', accent: '#b67b4b' };
        if (!this.invitation.accessMode) this.invitation.accessMode = 'open';
        this.ensureContentCollections();
        this.ensureContentCollections();
        this.ensureRsvpSettings();
        this.syncEditorTextFields();
        this.publicUrl = `${window.location.origin}/i/${invitation.slug}`;
        this.assetMessage = 'Asset subido y guardado en la invitacion.';
        this.assetUploading = false;
      },
      error: (error) => {
        if (error.error?.details?.fieldErrors?.body) {
          this.error = `Error de validacion: ${JSON.stringify(error.error.details.fieldErrors.body)}`;
        } else {
          this.error = error.error?.message || 'El asset subio a S3, pero no se pudo guardar en la invitacion.';
        }
        this.assetUploading = false;
      }
    });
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
      allowedRoles: this.invitation.rsvpSettings?.allowedRoles || [],
      allowedGroups: this.invitation.rsvpSettings?.allowedGroups || [],
      allowedEmails: this.invitation.rsvpSettings?.allowedEmails || [],
      allowedPhones: this.invitation.rsvpSettings?.allowedPhones || [],
      customQuestions: this.invitation.rsvpSettings?.customQuestions || []
    };
  }

  private ensureContentCollections(): void {
    if (!this.invitation) return;
    if (!this.invitation.content.gallery) this.invitation.content.gallery = [];
    if (!this.invitation.content.giftRegistry) this.invitation.content.giftRegistry = [];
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
      dedications: this.invitation.content.sectionSettings?.dedications !== false
    };
    if (!this.invitation.content.digitalEnvelope) this.invitation.content.digitalEnvelope = { bank: '', account: '', clabe: '', holder: '', note: '', qrImageUrl: '' };
    if (!this.invitation.content.itinerary) this.invitation.content.itinerary = this.parseItinerary();
    if (!this.invitation.content.locations) {
      const venue = this.event?.venue;
      this.invitation.content.locations = venue?.name || venue?.address || venue?.mapUrl
        ? [{ type: 'principal', name: venue.name || '', address: venue.address || '', mapUrl: venue.mapUrl || '', wazeUrl: '', notes: '' }]
        : [];
    }
  }

  private getRsvpSettingsPayload() {
    if (!this.invitation?.rsvpSettings) return undefined;
    return {
      ...this.invitation.rsvpSettings,
      deadline: this.invitation.rsvpSettings.deadline || undefined,
      reminderDaysBeforeDeadline: Number(this.invitation.rsvpSettings.reminderDaysBeforeDeadline ?? 3),
      identityMethods: (this.invitation.rsvpSettings.identityMethods?.length ? this.invitation.rsvpSettings.identityMethods : ['email', 'phone']) as Array<'email' | 'phone'>,
      defaultAllowedCompanions: Number(this.invitation.rsvpSettings.defaultAllowedCompanions || 0),
      maxAttendees: this.invitation.rsvpSettings.maxAttendees ? Number(this.invitation.rsvpSettings.maxAttendees) : undefined,
      allowedRoles: this.parseLines(this.allowedRolesText),
      allowedGroups: this.parseLines(this.allowedGroupsText),
      allowedEmails: this.parseLines(this.allowedEmailsText),
      allowedPhones: this.parseLines(this.allowedPhonesText),
      customQuestions: this.parseCustomQuestions()
    };
  }

  private getContentPayload() {
    if (!this.invitation) return undefined;
    return {
      ...this.invitation.content,
      itinerary: this.cleanItinerary(this.invitation.content.itinerary || this.parseItinerary()),
      locations: this.cleanLocations(this.invitation.content.locations || []),
      giftRegistry: this.cleanGiftRegistry(this.invitation.content.giftRegistry || []),
      lodging: this.parseLodging()
    };
  }

  private syncEditorTextFields(): void {
    if (!this.invitation) return;
    this.itineraryText = (this.invitation.content.itinerary || [])
      .map((item) => [item.time, item.title, item.description].filter(Boolean).join(' | '))
      .join('\n');
    this.giftRegistryText = '';
    this.lodgingText = (this.invitation.content.lodging || [])
      .map((item) => [item.name, item.description, item.url].filter(Boolean).join(' | '))
      .join('\n');
    this.customQuestionsText = (this.invitation.rsvpSettings?.customQuestions || [])
      .map((question) => [
        question.label,
        question.type || 'text',
        question.required ? 'required' : '',
        (question.options || []).join(';')
      ].filter((value) => value !== '').join(' | '))
      .join('\n');
    this.allowedRolesText = (this.invitation.rsvpSettings?.allowedRoles || []).join('\n');
    this.allowedGroupsText = (this.invitation.rsvpSettings?.allowedGroups || []).join('\n');
    this.allowedEmailsText = (this.invitation.rsvpSettings?.allowedEmails || []).join('\n');
    this.allowedPhonesText = (this.invitation.rsvpSettings?.allowedPhones || []).join('\n');
  }

  private parseItinerary() {
    return this.itineraryText.split('\n').map((line) => {
      const [time, title, description] = line.split('|').map((part) => part.trim());
      return { time, title, description };
    }).filter((item) => item.time || item.title || item.description);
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
        schedule: (item.schedule || []).map((value) => String(value).trim()).filter(Boolean),
        parking: String(item.parking || '').trim(), transport: String(item.transport || '').trim(),
        accessibility: String(item.accessibility || '').trim(), priority: Number(item.priority || 0)
      }))
      .filter((item) => item.type || item.name || item.address || item.mapUrl || item.wazeUrl || item.notes || item.phone || item.websiteUrl);
  }

  private parsePairs(text: string, labelKey: 'label') {
    return text.split('\n').map((line) => {
      const [label, url] = line.split('|').map((part) => part.trim());
      return { [labelKey]: label, url };
    }).filter((item) => item.label || item.url);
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
}
