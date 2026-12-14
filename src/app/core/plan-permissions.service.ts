import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, of, Subject } from 'rxjs';
import { catchError, map, tap } from 'rxjs/operators';
import { environment } from '../../environments/environment';
import { ApiService } from './api.service';
import {
  CheckoutResponse,
  PaymentPackage,
  PlanDefinition,
  ServiceRequestCategory,
  ServiceRequestModel,
  ServiceRequestStatus
} from './models';
import {
  DEFAULT_VELISSE_PLAN_DEFINITIONS,
  FEATURE_KEY_ALIASES,
  VELISSE_COMMERCIAL_PROPOSAL,
  VELISSE_STRIPE_PRICE_IDS,
  VelisseAddon,
  VelisseFeatureGroup,
  VelisseFeatureRow
} from './velisse-plans.config';

export interface DevPurchasedExtra {
  packageKey: Exclude<PaymentPackage, 'free'>;
  name: string;
  price: number;
  unit?: string;
  quantity: number;
  eventId?: string;
  purchasedAt: string;
}

const DEV_EXTRAS_STORAGE_KEY = 'velisse_dev_extras_v1';
const LOCAL_ADMIN_REQUESTS_KEY = 'velisse_admin_requests_v1';

export interface FeaturePermissionMeta {
  id: string;
  label: string;
  groupTitle: string;
  minPlanKey: 'free' | 'essential' | 'signature' | 'experience';
  minPlanName: string;
  minPlanPrice: number;
  valuesByPlan: {
    free: boolean | number | string;
    essential: boolean | number | string;
    signature: boolean | number | string;
    experience: boolean | number | string;
  };
}

export interface UpgradeModalOptions {
  featureKey?: string;
  featureLabel?: string;
  customMessage?: string;
  currentPlan?: PlanDefinition | string;
  eventId?: string;
  eventTitle?: string;
  invitationId?: string;
  initialTab?: 'event' | 'planner' | 'extras';
  highlightAddonId?: string;
  onCheckoutSuccess?: (response: CheckoutResponse, selectedPackage: PaymentPackage) => void;
}

export interface UpgradeModalState {
  isOpen: boolean;
  options: UpgradeModalOptions;
}

const LEGACY_ALIASES: Record<string, string> = {
  basic: 'essential',
  premium: 'signature',
  event: 'signature',
  event_12m: 'signature',
  studio: 'planner_studio_monthly',
  planner_studio: 'planner_studio_monthly',
  organizer: 'planner_pro_monthly',
  pro: 'planner_pro_monthly'
};

@Injectable({ providedIn: 'root' })
export class PlanPermissionsService {
  readonly catalog = VELISSE_COMMERCIAL_PROPOSAL;
  devPlanSwitchEnabled = !environment.production;
  activeEventContextId?: string;

  private readonly featureIndex = new Map<string, { row: VelisseFeatureRow; group: VelisseFeatureGroup }>();
  private readonly modalStateSubject = new BehaviorSubject<UpgradeModalState>({
    isOpen: false,
    options: {}
  });
  private readonly planCheckoutCompletedSubject = new Subject<{ packageKey: PaymentPackage; eventId?: string }>();

  constructor(private api: ApiService) {
    for (const group of VELISSE_COMMERCIAL_PROPOSAL.groups) {
      for (const row of group.rows) {
        this.featureIndex.set(row.id, { row, group });
      }
    }
  }

  get modalState$(): Observable<UpgradeModalState> {
    return this.modalStateSubject.asObservable();
  }

  get planCheckoutCompleted$(): Observable<{ packageKey: PaymentPackage; eventId?: string }> {
    return this.planCheckoutCompletedSubject.asObservable();
  }

  normalizePlanKey(planKey?: string | null): string {
    if (!planKey) return 'free';
    const clean = String(planKey).trim().toLowerCase();
    return LEGACY_ALIASES[clean] || clean || 'free';
  }

  normalizeFeatureKey(featureKey: string): string {
    return FEATURE_KEY_ALIASES[featureKey] || featureKey;
  }

  resolvePlanDefinition(planOrKey?: PlanDefinition | string | null, eventId?: string): PlanDefinition {
    let resolved: PlanDefinition;
    if (!planOrKey) {
      resolved = DEFAULT_VELISSE_PLAN_DEFINITIONS['free'];
    } else if (typeof planOrKey === 'string') {
      const norm = this.normalizePlanKey(planOrKey);
      resolved = DEFAULT_VELISSE_PLAN_DEFINITIONS[norm] || DEFAULT_VELISSE_PLAN_DEFINITIONS['free'];
    } else {
      const norm = this.normalizePlanKey(planOrKey.key);
      const fallback = DEFAULT_VELISSE_PLAN_DEFINITIONS[norm] || DEFAULT_VELISSE_PLAN_DEFINITIONS['free'];
      resolved = {
        ...fallback,
        ...planOrKey,
        limits: {
          ...fallback.limits,
          ...(planOrKey.limits || {})
        }
      };
    }
    return this.applyDevExtrasToPlan(resolved, eventId ?? this.activeEventContextId);
  }

  getTierRank(planOrKey?: PlanDefinition | string | null): number {
    const def = this.resolvePlanDefinition(planOrKey);
    if (typeof def.tierRank === 'number') return def.tierRank;
    const ranks: Record<string, number> = {
      free: 0,
      essential: 1,
      signature: 2,
      event_12m: 2,
      external_dashboard_12m: 2,
      planner_studio_monthly: 2.5,
      planner_studio_yearly: 2.5,
      experience: 3,
      planner_pro_monthly: 4,
      planner_pro_yearly: 4
    };
    return ranks[this.normalizePlanKey(def.key)] ?? 0;
  }

  getFeatureValue(planOrKey: PlanDefinition | string | null | undefined, featureKey: string): boolean | number | string {
    const def = this.resolvePlanDefinition(planOrKey);
    const canonicalKey = this.normalizeFeatureKey(featureKey);
    const val = def.limits?.[canonicalKey] ?? def.limits?.[featureKey];
    if (val !== undefined) return val;

    const entry = this.featureIndex.get(canonicalKey);
    if (!entry) return true;
    const rank = this.getTierRank(def);
    const idx = rank >= 3 ? 3 : rank >= 2 ? 2 : rank >= 1 ? 1 : 0;
    return entry.row.values[idx];
  }

  isValueTruthyForFeature(val: boolean | number | string | undefined): boolean {
    if (typeof val === 'boolean') return val;
    if (typeof val === 'number') return val > 0;
    if (typeof val === 'string') {
      // Note: "Extra" means add-on required (not included by default in base plan), whereas "Limitado" means included with limit
      const lower = val.trim().toLowerCase();
      if (!lower || lower === 'false' || lower === 'no' || lower === 'extra') return false;
      return true;
    }
    return false;
  }

  hasFeature(planOrKey: PlanDefinition | string | null | undefined, featureKey: string): boolean {
    const canonicalKey = this.normalizeFeatureKey(featureKey);
    const def = this.resolvePlanDefinition(planOrKey);
    if (canonicalKey === 'white_label') {
      return Boolean(def.limits?.whiteLabel || def.limits?.white_label === true);
    }
    const val = this.getFeatureValue(def, canonicalKey);
    return this.isValueTruthyForFeature(val);
  }

  getNumericLimit(planOrKey: PlanDefinition | string | null | undefined, featureKey: string, fallback = 0): number {
    const val = this.getFeatureValue(planOrKey, featureKey);
    return typeof val === 'number' ? val : (val ? Number(val) || fallback : fallback);
  }

  getFeatureMeta(featureKey: string): FeaturePermissionMeta {
    const canonicalKey = this.normalizeFeatureKey(featureKey);
    const entry = this.featureIndex.get(canonicalKey);
    const plans = VELISSE_COMMERCIAL_PROPOSAL.plans;

    if (!entry) {
      return {
        id: canonicalKey,
        label: featureKey,
        groupTitle: 'Funciones del plan',
        minPlanKey: 'essential',
        minPlanName: 'Essential',
        minPlanPrice: 99,
        valuesByPlan: { free: false, essential: true, signature: true, experience: true }
      };
    }

    const { row, group } = entry;
    let minIdx: 0 | 1 | 2 | 3 = 3;
    for (let i = 0 as 0 | 1 | 2 | 3; i < 4; i = (i + 1) as 0 | 1 | 2 | 3) {
      if (this.isValueTruthyForFeature(row.values[i])) {
        minIdx = i;
        break;
      }
    }

    const minPlan = plans[minIdx];
    return {
      id: row.id,
      label: row.label.replace(/\*$/, ''),
      groupTitle: group.title,
      minPlanKey: minPlan.id,
      minPlanName: minPlan.name,
      minPlanPrice: minPlan.price,
      valuesByPlan: {
        free: row.values[0],
        essential: row.values[1],
        signature: row.values[2],
        experience: row.values[3]
      }
    };
  }

  formatFeatureValue(val: boolean | number | string): string {
    if (val === true) return 'Incluido';
    if (val === false || val === 0) return 'No incluido';
    if (val === 'Extra') return 'Complemento Extra ($20 MXN)';
    if (typeof val === 'number') return val.toLocaleString('es-MX');
    return String(val);
  }

  getRecommendedUpgradePlan(
    currentPlan?: PlanDefinition | string | null,
    featureKey?: string
  ): { id: 'essential' | 'signature' | 'experience'; name: string; price: number; badge?: string; validity: string } {
    const paidPlans = VELISSE_COMMERCIAL_PROPOSAL.plans.filter(
      (p): p is typeof p & { id: 'essential' | 'signature' | 'experience' } => p.id !== 'free'
    );
    const currentDef = this.resolvePlanDefinition(currentPlan);
    const currentRank = this.getTierRank(currentDef);

    let minRequiredRank = 1;
    if (featureKey) {
      const meta = this.getFeatureMeta(featureKey);
      const metaRank = this.getTierRank(meta.minPlanKey);
      if (metaRank > minRequiredRank) {
        minRequiredRank = metaRank;
      }
    }

    const targetRank = Math.max(minRequiredRank, Math.floor(currentRank) + 1);
    const candidate =
      paidPlans.find(p => this.getTierRank(p.id) >= targetRank) ||
      paidPlans[paidPlans.length - 1];

    return {
      id: candidate.id,
      name: candidate.name,
      price: candidate.price,
      badge: candidate.badge,
      validity: candidate.validity
    };
  }

  canUpgradeTo(currentPlan: PlanDefinition | string | null | undefined, targetPackage: PaymentPackage): boolean {
    if (targetPackage === 'free') return false;
    const currentDef = this.resolvePlanDefinition(currentPlan);
    const targetDef = this.resolvePlanDefinition(targetPackage);
    if (this.normalizePlanKey(currentDef.key) === this.normalizePlanKey(targetDef.key)) {
      return false;
    }
    return this.getTierRank(targetDef) > this.getTierRank(currentDef);
  }

  getEventCommercialPlans(): PlanDefinition[] {
    return [
      DEFAULT_VELISSE_PLAN_DEFINITIONS['free'],
      DEFAULT_VELISSE_PLAN_DEFINITIONS['essential'],
      DEFAULT_VELISSE_PLAN_DEFINITIONS['signature'],
      DEFAULT_VELISSE_PLAN_DEFINITIONS['experience']
    ];
  }

  openUpgradeModal(options: UpgradeModalOptions = {}): void {
    this.modalStateSubject.next({
      isOpen: true,
      options
    });
  }

  closeUpgradeModal(): void {
    this.modalStateSubject.next({
      isOpen: false,
      options: {}
    });
  }

  notifyCheckoutCompleted(packageKey: PaymentPackage, eventId?: string): void {
    this.planCheckoutCompletedSubject.next({ packageKey, eventId });
  }

  startCheckout(
    packageKey: Exclude<PaymentPackage, 'free'>,
    context: { eventId?: string; invitationId?: string; billingCycle?: 'monthly' | 'yearly' } = {}
  ): Observable<CheckoutResponse> {
    const def = this.resolvePlanDefinition(packageKey);
    const stripePriceId = VELISSE_STRIPE_PRICE_IDS[packageKey]?.stripePriceId || undefined;
    return this.api.createCheckout({
      package: packageKey,
      ...(stripePriceId ? { stripePriceId } : {}),
      ...(def.scope === 'event' && context.eventId ? { event: context.eventId } : {}),
      ...(context.invitationId ? { invitation: context.invitationId } : {}),
      ...(context.billingCycle ? { billingCycle: context.billingCycle } : {})
    });
  }

  devSwitchPlan(
    packageKey: PaymentPackage,
    context: { eventId?: string; invitationId?: string; billingCycle?: 'monthly' | 'yearly' } = {}
  ): Observable<CheckoutResponse> {
    return this.api.devSwitchPlan({
      package: packageKey,
      ...(context.eventId ? { event: context.eventId } : {}),
      ...(context.invitationId ? { invitation: context.invitationId } : {}),
      ...(context.billingCycle ? { billingCycle: context.billingCycle } : {})
    });
  }

  getMatchingAddon(featureKey?: string): VelisseAddon | null {
    if (!featureKey) return null;
    const canonical = this.normalizeFeatureKey(featureKey);
    const extraAliases: Record<string, string> = {
      song_requests: 'dj',
      youtube: 'dj',
      gallery_photos: 'extra_photos',
      album_storage: 'extra_photos'
    };
    const lookup = extraAliases[canonical] || canonical;
    return (
      VELISSE_COMMERCIAL_PROPOSAL.addons.find(
        addon => addon.id === lookup || addon.featureKey === canonical || addon.featureKey === lookup
      ) || null
    );
  }

  isAddonAlreadyIncluded(planOrKey: PlanDefinition | string | null | undefined, addon: VelisseAddon, eventId?: string): boolean {
    if (addon.kind !== 'feature' || !addon.featureKey) {
      return false;
    }
    const def = this.resolvePlanDefinition(planOrKey, eventId);
    return this.hasFeature(def, addon.featureKey);
  }

  canPurchaseAddon(
    planOrKey: PlanDefinition | string | null | undefined,
    addon: VelisseAddon,
    eventId?: string
  ): { allowed: boolean; reason?: string } {
    if (this.isAddonAlreadyIncluded(planOrKey, addon, eventId)) {
      return { allowed: false, reason: 'Incluido en tu plan' };
    }
    if (addon.minPlanKey) {
      const currentRank = this.getTierRank(this.resolvePlanDefinition(planOrKey, eventId));
      const requiredRank = this.getTierRank(addon.minPlanKey);
      if (currentRank < requiredRank) {
        const minPlan = VELISSE_COMMERCIAL_PROPOSAL.plans.find(p => p.id === addon.minPlanKey);
        return {
          allowed: false,
          reason: `Requiere plan ${minPlan?.name || addon.minPlanKey}+`
        };
      }
    }
    return { allowed: true };
  }

  getDevPurchasedExtras(eventId?: string): DevPurchasedExtra[] {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    try {
      const raw = localStorage.getItem(DEV_EXTRAS_STORAGE_KEY);
      if (!raw) return [];
      const parsed: DevPurchasedExtra[] = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      if (!eventId) return parsed;
      return parsed.filter(item => !item.eventId || item.eventId === eventId);
    } catch {
      return [];
    }
  }

  recordDevExtraPurchase(item: {
    packageKey: Exclude<PaymentPackage, 'free'>;
    name: string;
    price: number;
    unit?: string;
    eventId?: string;
  }): DevPurchasedExtra[] {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const all = this.getDevPurchasedExtras();
    const existing = all.find(
      x => x.packageKey === item.packageKey && (x.eventId || '') === (item.eventId || '')
    );
    if (existing) {
      existing.quantity = (existing.quantity || 1) + 1;
      existing.purchasedAt = new Date().toISOString();
    } else {
      all.push({
        packageKey: item.packageKey,
        name: item.name,
        price: item.price,
        unit: item.unit,
        quantity: 1,
        eventId: item.eventId,
        purchasedAt: new Date().toISOString()
      });
    }
    localStorage.setItem(DEV_EXTRAS_STORAGE_KEY, JSON.stringify(all));
    this.notifyCheckoutCompleted(item.packageKey, item.eventId);
    return this.getDevPurchasedExtras(item.eventId);
  }

  clearDevPurchasedExtras(eventId?: string): void {
    if (typeof window === 'undefined' || !window.localStorage) return;
    if (!eventId) {
      localStorage.removeItem(DEV_EXTRAS_STORAGE_KEY);
    } else {
      const remaining = this.getDevPurchasedExtras().filter(x => x.eventId && x.eventId !== eventId);
      localStorage.setItem(DEV_EXTRAS_STORAGE_KEY, JSON.stringify(remaining));
    }
    this.notifyCheckoutCompleted('free', eventId);
  }

  private applyDevExtrasToPlan(basePlan: PlanDefinition, eventId?: string): PlanDefinition {
    if (!this.devPlanSwitchEnabled) return basePlan;
    const extras = this.getDevPurchasedExtras(eventId);
    if (!extras.length) return basePlan;

    const limits = { ...basePlan.limits };
    let extraMonths = 0;

    for (const ex of extras) {
      const qty = Math.max(1, ex.quantity || 1);
      switch (ex.packageKey) {
        case 'addon_white_label':
          limits.whiteLabel = true;
          limits.white_label = true;
          break;
        case 'addon_extra_guests':
          limits.guests = (Number(limits.guests) || 25) + 100 * qty;
          break;
        case 'addon_extra_photos':
          limits.album_photos = (Number(limits.album_photos) || 20) + 1000 * qty;
          limits.albumStorageBytes = (Number(limits.albumStorageBytes) || 100 * 1024 * 1024) + 2048 * 1024 * 1024 * qty;
          limits.album_storage = `${Math.round((limits.albumStorageBytes || 0) / (1024 * 1024 * 1024) * 10) / 10} GB`;
          break;
        case 'addon_dj':
          limits.dj = true;
          limits.song_requests = true;
          limits.youtube = true;
          break;
        case 'addon_extra_collaborators':
          limits.collaborators = (Number(limits.collaborators) || 0) + 5 * qty;
          break;
        case 'addon_extension':
          extraMonths += 6 * qty;
          break;
        case 'product_renewal':
          extraMonths += 12 * qty;
          break;
        case 'product_album_basic':
        case 'product_album_large': {
          const targetPhotos = ex.packageKey === 'product_album_large' ? 2000 * qty : 250 * qty;
          limits.collective_album = true;
          limits.guestAlbum = true;
          limits.swipe_moderation = true;
          limits.themed_albums = true;
          limits.grid = true;
          limits.live_slideshow = true;
          limits.memory_book = true;
          limits.guest_photo_search = true;
          limits.album_photos = Math.max(Number(limits.album_photos) || 20, targetPhotos);
          if (ex.packageKey === 'product_album_large') {
            limits.album_storage = '5 GB';
            limits.albumStorageBytes = Math.max(Number(limits.albumStorageBytes) || 0, 5120 * 1024 * 1024);
          }
          break;
        }
        case 'external_dashboard_12m':
          limits.externalDashboard = true;
          limits.external_portal = true;
          limits.widgets = true;
          limits.custom_html = true;
          limits.rest_api = true;
          limits.integration_ai = true;
          limits.integration_tokens = limits.integration_tokens || 'Limitado';
          limits.maxIntegrationTokens = Math.max(Number(limits.maxIntegrationTokens) || 0, 5);
          break;
      }
    }

    if (extraMonths > 0 && limits.validity) {
      limits.validity = `${limits.validity} (+${extraMonths}m extra)`;
    }

    return {
      ...basePlan,
      limits
    };
  }

  hasConfiguredStripePrice(packageKey: Exclude<PaymentPackage, 'free'>): boolean {
    return Boolean(VELISSE_STRIPE_PRICE_IDS[packageKey]?.stripePriceId?.trim());
  }

  shouldUseStripeCheckout(packageKey: Exclude<PaymentPackage, 'free'>): boolean {
    return this.hasConfiguredStripePrice(packageKey) || !this.devPlanSwitchEnabled;
  }

  getLocalAdminRequests(): ServiceRequestModel[] {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    try {
      const raw = localStorage.getItem(LOCAL_ADMIN_REQUESTS_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  saveLocalAdminRequest(req: ServiceRequestModel): ServiceRequestModel {
    if (typeof window === 'undefined' || !window.localStorage) return req;
    const list = this.getLocalAdminRequests().filter(item => item.id !== req.id);
    list.unshift(req);
    localStorage.setItem(LOCAL_ADMIN_REQUESTS_KEY, JSON.stringify(list.slice(0, 200)));
    return req;
  }

  updateLocalAdminRequest(
    id: string,
    patch: { status?: ServiceRequestStatus; adminNotes?: string; paymentStatus?: ServiceRequestModel['paymentStatus'] }
  ): ServiceRequestModel | null {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const list = this.getLocalAdminRequests();
    const target = list.find(item => item.id === id || item._id === id);
    if (!target) return null;
    Object.assign(target, patch, { updatedAt: new Date().toISOString() });
    localStorage.setItem(LOCAL_ADMIN_REQUESTS_KEY, JSON.stringify(list));
    return target;
  }

  deleteLocalAdminRequest(id: string): void {
    if (typeof window === 'undefined' || !window.localStorage) return;
    const list = this.getLocalAdminRequests().filter(item => item.id !== id && item._id !== id);
    localStorage.setItem(LOCAL_ADMIN_REQUESTS_KEY, JSON.stringify(list));
  }

  private inferCategory(packageKey: PaymentPackage): ServiceRequestCategory {
    if (packageKey === 'service_concierge') return 'concierge';
    if (String(packageKey).startsWith('service_')) return 'service';
    if (String(packageKey).startsWith('addon_')) return 'addon';
    if (String(packageKey).startsWith('product_') || packageKey === 'external_dashboard_12m') return 'product';
    return 'plan';
  }

  startStandaloneCheckout(
    packageKey: Exclude<PaymentPackage, 'free'>,
    context: {
      eventId?: string;
      eventTitle?: string;
      invitationId?: string;
      itemName?: string;
      price?: number;
      unit?: string;
      userName?: string;
      userEmail?: string;
    } = {}
  ): Observable<CheckoutResponse> {
    const stripePriceId = VELISSE_STRIPE_PRICE_IDS[packageKey]?.stripePriceId?.trim() || undefined;
    const useStripe = Boolean(stripePriceId) || !this.devPlanSwitchEnabled;

    if (!useStripe) {
      this.recordDevExtraPurchase({
        packageKey,
        name: context.itemName || packageKey,
        price: context.price ?? 0,
        unit: context.unit,
        eventId: context.eventId
      });
      this.saveLocalAdminRequest({
        id: `local_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        packageKey,
        category: this.inferCategory(packageKey),
        itemName: context.itemName || packageKey,
        price: context.price ?? 0,
        unit: context.unit,
        paymentStatus: 'dev_simulated',
        status: 'pending',
        userName: context.userName || 'Usuario Velisse',
        userEmail: context.userEmail || '',
        eventId: context.eventId,
        eventTitle: context.eventTitle,
        source: 'local',
        createdAt: new Date().toISOString()
      });
      return of({
        checkoutUrl: null,
        sessionId: null,
        devSwitched: true,
        plan: packageKey,
        message: `🧪 Activado en modo pruebas (sin Stripe): ${context.itemName || packageKey}. Límites actualizados al instante.`
      });
    }

    return this.api.createCheckout({
      package: packageKey,
      ...(stripePriceId ? { stripePriceId } : {}),
      ...(context.eventId ? { event: context.eventId } : {}),
      ...(context.invitationId ? { invitation: context.invitationId } : {})
    }).pipe(
      tap(() => {
        this.saveLocalAdminRequest({
          id: `stripe_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          packageKey,
          category: this.inferCategory(packageKey),
          itemName: context.itemName || packageKey,
          price: context.price ?? 0,
          unit: context.unit,
          stripePriceId,
          paymentStatus: 'checkout_started',
          status: 'pending',
          userName: context.userName || 'Usuario Velisse',
          userEmail: context.userEmail || '',
          eventId: context.eventId,
          eventTitle: context.eventTitle,
          source: 'local',
          createdAt: new Date().toISOString()
        });
      })
    );
  }

  requestCatalogService(payload: {
    packageKey?: Exclude<PaymentPackage, 'free'>;
    itemName: string;
    price: number;
    unit?: string;
    userName?: string;
    userEmail?: string;
    eventId?: string;
    eventTitle?: string;
    notes?: string;
  }): Observable<{ message: string; request?: ServiceRequestModel }> {
    const pkgKey: Exclude<PaymentPackage, 'free'> = payload.packageKey || 'service_concierge';
    const stripePriceId = VELISSE_STRIPE_PRICE_IDS[pkgKey]?.stripePriceId?.trim() || undefined;
    const localRecord: ServiceRequestModel = {
      id: `req_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      packageKey: pkgKey,
      category: this.inferCategory(pkgKey),
      itemName: payload.itemName,
      price: payload.price,
      unit: payload.unit,
      stripePriceId,
      paymentStatus: stripePriceId ? 'checkout_started' : 'unpaid',
      status: 'pending',
      userName: payload.userName || 'Usuario Velisse',
      userEmail: payload.userEmail || 'soporte@velisse.com',
      eventId: payload.eventId,
      eventTitle: payload.eventTitle,
      notes: payload.notes,
      source: 'local',
      createdAt: new Date().toISOString()
    };

    const eventInfo = payload.eventTitle
      ? `Evento: ${payload.eventTitle}${payload.eventId ? ` (${payload.eventId})` : ''}`
      : (payload.eventId ? `Evento ID: ${payload.eventId}` : 'Sin evento específico seleccionado');
    const priceInfo = `${payload.unit === 'Desde' ? 'Desde ' : ''}$${payload.price} MXN${payload.unit && payload.unit !== 'Desde' ? ` (${payload.unit})` : ''}`;
    const lines = [
      `[Solicitud de Producto / Servicio Velisse]`,
      `Concepto: ${payload.itemName} — ${priceInfo}`,
      eventInfo,
      payload.notes ? `Notas: ${payload.notes}` : ''
    ].filter(Boolean);

    // 1) Intenta guardar en /api/service-requests; 2) si aún no existe el endpoint, envía por POST /api/contact
    // y siempre respalda en la bandeja local del Admin para visibilidad inmediata.
    return this.api.createServiceRequest(localRecord).pipe(
      map(res => {
        const saved: ServiceRequestModel = { ...(res.request || localRecord), source: 'backend' };
        return { message: res.message || `Solicitud de «${payload.itemName}» registrada.`, request: saved };
      }),
      catchError(() =>
        this.api.sendContact({
          name: localRecord.userName,
          email: localRecord.userEmail,
          message: lines.join('\n')
        }).pipe(
          map(res => {
            this.saveLocalAdminRequest(localRecord);
            return {
              message: res.message || `Solicitud de «${payload.itemName}» enviada correctamente.`,
              request: localRecord
            };
          })
        )
      )
    );
  }
}
