import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, Subject } from 'rxjs';
import { environment } from '../../environments/environment';
import { ApiService } from './api.service';
import { CheckoutResponse, PaymentPackage, PlanDefinition } from './models';
import {
  DEFAULT_VELISSE_PLAN_DEFINITIONS,
  FEATURE_KEY_ALIASES,
  VELISSE_COMMERCIAL_PROPOSAL,
  VelisseAddon,
  VelisseFeatureGroup,
  VelisseFeatureRow
} from './velisse-plans.config';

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

  resolvePlanDefinition(planOrKey?: PlanDefinition | string | null): PlanDefinition {
    if (!planOrKey) {
      return DEFAULT_VELISSE_PLAN_DEFINITIONS['free'];
    }
    if (typeof planOrKey === 'string') {
      const norm = this.normalizePlanKey(planOrKey);
      return DEFAULT_VELISSE_PLAN_DEFINITIONS[norm] || DEFAULT_VELISSE_PLAN_DEFINITIONS['free'];
    }
    const norm = this.normalizePlanKey(planOrKey.key);
    const fallback = DEFAULT_VELISSE_PLAN_DEFINITIONS[norm] || DEFAULT_VELISSE_PLAN_DEFINITIONS['free'];
    return {
      ...fallback,
      ...planOrKey,
      limits: {
        ...fallback.limits,
        ...(planOrKey.limits || {})
      }
    };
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
    return this.api.createCheckout({
      package: packageKey,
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

  isAddonAlreadyIncluded(planOrKey: PlanDefinition | string | null | undefined, addon: VelisseAddon): boolean {
    if (addon.kind !== 'feature' || !addon.featureKey) {
      return false;
    }
    return this.hasFeature(planOrKey, addon.featureKey);
  }

  startStandaloneCheckout(
    packageKey: Exclude<PaymentPackage, 'free'>,
    context: { eventId?: string; invitationId?: string } = {}
  ): Observable<CheckoutResponse> {
    return this.api.createCheckout({
      package: packageKey,
      ...(context.eventId ? { event: context.eventId } : {}),
      ...(context.invitationId ? { invitation: context.invitationId } : {})
    });
  }

  requestCatalogService(payload: {
    itemName: string;
    price: number;
    unit?: string;
    userName?: string;
    userEmail?: string;
    eventId?: string;
    eventTitle?: string;
    notes?: string;
  }): Observable<{ message: string }> {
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

    return this.api.sendContact({
      name: payload.userName || 'Usuario Velisse',
      email: payload.userEmail || 'soporte@velisse.com',
      message: lines.join('\n')
    });
  }
}
