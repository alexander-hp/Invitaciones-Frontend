import { PaymentPackage, PlanDefinition, PlanLimits } from './models';

export interface VelisseCommercialPlanSummary {
  id: 'free' | 'essential' | 'signature' | 'experience';
  name: string;
  price: number;
  description: string;
  badge?: string;
  validity: string;
}

export interface VelisseFeatureRow {
  id: string;
  label: string;
  values: [boolean | number | string, boolean | number | string, boolean | number | string, boolean | number | string];
}

export interface VelisseFeatureGroup {
  id: string;
  title: string;
  rows: VelisseFeatureRow[];
}

export interface VelisseAddon {
  id: string;
  name: string;
  price: number;
  packageKey: Exclude<PaymentPackage, 'free'>;
  description: string;
  unit: string;
  kind: 'feature' | 'capacity' | 'per_item';
  featureKey?: string;
  minPlanKey?: 'free' | 'essential';
}

export interface VelisseOtherProduct {
  id: string;
  name: string;
  price: number;
  unit: string;
  packageKey: Exclude<PaymentPackage, 'free'>;
  description: string;
  purchaseType: 'checkout' | 'service';
  requiresEvent?: boolean;
}

export interface VelisseConciergeOffer {
  id: 'concierge';
  name: string;
  price: number;
  unit: string;
  packageKey: Exclude<PaymentPackage, 'free'>;
  description: string;
  highlights: string[];
}

export interface VelissePlannerTier {
  id: 'studio' | 'pro';
  monthlyPackage: PaymentPackage;
  yearlyPackage: PaymentPackage;
  name: string;
  monthly: number;
  annual: number;
  newEvents: number;
  activeEvents: number;
  collaborators: number;
  features: string;
}

export const VELISSE_COMMERCIAL_PROPOSAL: {
  schema: string;
  version: number;
  revision: string;
  plans: VelisseCommercialPlanSummary[];
  groups: VelisseFeatureGroup[];
  addons: VelisseAddon[];
  otherProducts: VelisseOtherProduct[];
  planner: VelissePlannerTier[];
  concierge: VelisseConciergeOffer;
} = {
  schema: 'velisse.commercial-proposal',
  version: 1,
  revision: '07 dic 2026 · propuesta de lanzamiento',
  plans: [
    { id: 'free', name: 'Free', price: 0, description: 'Captación de clientes', validity: '30 días' },
    { id: 'essential', name: 'Essential', price: 99, description: 'Celebraciones pequeñas', validity: '6 meses' },
    { id: 'signature', name: 'Signature', price: 249, description: 'Bodas, XV años y graduaciones', badge: 'Más elegido', validity: '12 meses' },
    { id: 'experience', name: 'Experience', price: 449, description: 'Eventos de mayor magnitud', badge: 'Máxima capacidad', validity: '12 meses' }
  ],
  groups: [
    {
      id: 'design',
      title: 'Diseño y personalización',
      rows: [
        { id: 'standard_templates', label: 'Plantillas estándar', values: [true, true, true, true] },
        { id: 'premium_templates', label: 'Plantillas premium', values: [true, true, true, true] },
        { id: 'community_templates', label: 'Plantillas de la comunidad*', values: [true, true, true, true] },
        { id: 'invitation_editor', label: 'Editor visual de invitación', values: [true, true, true, true] },
        { id: 'vip_editor', label: 'Editor visual de pases VIP', values: [false, true, true, true] },
        { id: 'access_editor', label: 'Editor de pantalla de acceso', values: [false, true, true, true] },
        { id: 'registration_editor', label: 'Editor de autorregistro', values: [false, true, true, true] },
        { id: 'device_preview', label: 'Comparación de dispositivos', values: [true, true, true, true] },
        { id: 'design_history', label: 'Historial de diseños', values: [3, 10, 30, 100] },
        { id: 'custom_slug', label: 'URL personalizada', values: [false, true, true, true] },
        { id: 'white_label', label: 'Ocultar marca Velisse', values: [false, 'Extra', true, true] },
        { id: 'ai_generations', label: 'Generaciones con IA', values: [0, 0, 2, 5] },
        { id: 'gallery_photos', label: 'Galería oficial (fotos)', values: [20, 50, 200, 500] }
      ]
    },
    {
      id: 'sections',
      title: 'Secciones de la invitación',
      rows: [
        { id: 'story', label: 'Nuestra historia', values: [true, true, true, true] },
        { id: 'maps', label: 'Ubicación y mapas', values: [true, true, true, true] },
        { id: 'itinerary', label: 'Itinerario', values: [true, true, true, true] },
        { id: 'dress_code', label: 'Código de vestimenta', values: [true, true, true, true] },
        { id: 'rsvp', label: 'RSVP', values: [true, true, true, true] },
        { id: 'gifts', label: 'Mesa de regalos', values: [true, true, true, true] },
        { id: 'digital_envelope', label: 'Sobre digital', values: [true, true, true, true] },
        { id: 'lodging', label: 'Hospedaje', values: [true, true, true, true] },
        { id: 'gallery', label: 'Galería fotográfica', values: [true, true, true, true] },
        { id: 'music', label: 'Música de fondo', values: [true, true, true, true] },
        { id: 'private_access', label: 'Acceso privado', values: [false, true, true, true] },
        { id: 'self_registration', label: 'Autorregistro', values: [false, true, true, true] },
        { id: 'collective_album', label: 'Álbum colectivo', values: [false, true, true, true] },
        { id: 'dedications', label: 'Dedicatorias', values: [false, true, true, true] },
        { id: 'song_requests', label: 'Peticiones musicales', values: [false, false, true, true] }
      ]
    },
    {
      id: 'logistics',
      title: 'Gestión de invitados y logística',
      rows: [
        { id: 'guests', label: 'Invitados (personas)', values: [25, 100, 300, 1000] },
        { id: 'import_guests', label: 'Importar Excel y CSV', values: [true, true, true, true] },
        { id: 'export_guests', label: 'Exportar Excel y CSV', values: [true, true, true, true] },
        { id: 'pin', label: 'NIP individual', values: [false, true, true, true] },
        { id: 'vip_passes', label: 'Pases VIP personalizados', values: [false, true, true, true] },
        { id: 'bulk_passes', label: 'Descarga masiva de pases', values: [false, true, true, true] },
        { id: 'qr_checkin', label: 'Check-in QR', values: [false, true, true, true] },
        { id: 'tables', label: 'Gestión de mesas', values: [false, true, true, true] },
        { id: 'auto_seating', label: 'Asignación automática de mesas', values: [false, true, true, true] },
        { id: 'seating_chart', label: 'Croquis interactivo', values: [false, true, true, true] },
        { id: 'multi_floor', label: 'Croquis de múltiples pisos', values: [false, false, true, true] },
        { id: 'table_qr', label: 'QR por mesa', values: [false, true, true, true] },
        { id: 'export_chart', label: 'Exportación del croquis', values: [false, true, true, true] },
        { id: 'collaborators', label: 'Colaboradores internos', values: [0, 1, 5, 15] },
        { id: 'external_access', label: 'Accesos externos activos', values: [1, 3, 10, 30] },
        { id: 'audit_log', label: 'Bitácora de auditoría visible', values: [false, false, true, true] }
      ]
    },
    {
      id: 'album',
      title: 'Álbum colectivo y experiencia',
      rows: [
        { id: 'album_photos', label: 'Fotografías colectivas', values: [20, 100, 750, 2500] },
        { id: 'album_storage', label: 'Almacenamiento máximo del álbum', values: ['100 MB', '250 MB', '2 GB', '5 GB'] },
        { id: 'photo_moderation', label: 'Moderación de fotografías', values: [true, true, true, true] },
        { id: 'swipe_moderation', label: 'Moderación tipo Tinder', values: [false, true, true, true] },
        { id: 'themed_albums', label: 'Álbumes temáticos', values: [false, true, true, true] },
        { id: 'carousel', label: 'Carrusel', values: [true, true, true, true] },
        { id: 'grid', label: 'Cuadrícula', values: [false, true, true, true] },
        { id: 'live_slideshow', label: 'Presentación en vivo', values: [false, true, true, true] },
        { id: 'memory_book', label: 'Libro de recuerdos', values: [false, true, true, true] },
        { id: 'guest_photo_search', label: 'Búsqueda por invitado', values: [false, true, true, true] },
        { id: 'dj', label: 'Cabina DJ', values: [false, false, true, true] },
        { id: 'youtube', label: 'Integración con YouTube', values: [false, false, true, true] }
      ]
    },
    {
      id: 'communication',
      title: 'Comunicación y automatizaciones',
      rows: [
        { id: 'manual_whatsapp', label: 'WhatsApp manual', values: [true, true, true, true] },
        { id: 'orchestrator', label: 'Orquestador de mensajería', values: [false, true, true, true] },
        { id: 'automation_capacity', label: 'Capacidad de automatización*', values: [0, 500, 2000, 5000] },
        { id: 'send_vip', label: 'Envío de pases VIP', values: [false, true, true, true] },
        { id: 'campaigns', label: 'Campañas de comunicación', values: [false, true, true, true] },
        { id: 'reminders', label: 'Recordatorios', values: [true, true, true, true] },
        { id: 'delivery_tracking', label: 'Seguimiento de entregas', values: [false, true, true, true] },
        { id: 'attachments', label: 'Archivos adjuntos', values: [false, true, true, true] },
        { id: 'emails', label: 'Correos incluidos', values: [25, 500, 2000, 5000] }
      ]
    },
    {
      id: 'integrations',
      title: 'Integraciones y servicios profesionales',
      rows: [
        { id: 'external_portal', label: 'Portal externo', values: [false, true, true, true] },
        { id: 'widgets', label: 'Widgets embebibles', values: [false, true, true, true] },
        { id: 'custom_html', label: 'HTML personalizado', values: [false, true, true, true] },
        { id: 'rest_api', label: 'API REST', values: [false, true, true, true] },
        { id: 'integration_tokens', label: 'Tokens de integración', values: [false, 'Limitado', 'Limitado', true] },
        { id: 'integration_ai', label: 'Asistente IA de integración', values: [false, true, true, true] },
        { id: 'tutorial', label: 'Tutorial interactivo', values: [true, true, true, true] },
        { id: 'help_center', label: 'Centro de ayuda', values: [true, true, true, true] },
        { id: 'tech_support', label: 'Soporte técnico', values: [true, true, true, true] },
        { id: 'priority_support', label: 'Soporte prioritario', values: [false, false, true, true] },
        { id: 'validity', label: 'Vigencia', values: ['30 días', '6 meses', '12 meses', '12 meses'] }
      ]
    }
  ],
  addons: [
    {
      id: 'white_label',
      name: 'Ocultar marca Velisse',
      price: 20,
      packageKey: 'addon_white_label',
      description: 'Elimina el sello de Velisse en la invitación pública y pantallas de acceso (disponible desde Essential).',
      unit: 'Por evento',
      kind: 'feature',
      featureKey: 'white_label',
      minPlanKey: 'essential'
    },
    {
      id: 'extra_guests',
      name: '100 invitados adicionales',
      price: 49,
      packageKey: 'addon_extra_guests',
      description: 'Amplía el cupo de tu evento con 100 personas extra acumulables.',
      unit: 'Por paquete',
      kind: 'capacity',
      featureKey: 'guests'
    },
    {
      id: 'extra_photos',
      name: '1,000 fotografías adicionales',
      price: 79,
      packageKey: 'addon_extra_photos',
      description: 'Expande la capacidad del álbum colectivo para que tus invitados suban más recuerdos.',
      unit: 'Por paquete',
      kind: 'capacity',
      featureKey: 'album_photos'
    },
    {
      id: 'dj',
      name: 'Cabina DJ',
      price: 49,
      packageKey: 'addon_dj',
      description: 'Activa peticiones musicales e integración en vivo para la cabina del DJ.',
      unit: 'Por evento',
      kind: 'feature',
      featureKey: 'dj'
    },
    {
      id: 'premium_template',
      name: 'Plantilla premium',
      price: 49,
      packageKey: 'addon_premium_template',
      description: 'Adquiere una licencia individual para diseños exclusivos o de autor.',
      unit: 'Por diseño',
      kind: 'per_item',
      featureKey: 'community_templates'
    },
    {
      id: 'extra_collaborators',
      name: '5 colaboradores adicionales',
      price: 29,
      packageKey: 'addon_extra_collaborators',
      description: 'Suma 5 accesos internos extra para organizadores, anfitriones o staff.',
      unit: 'Por paquete',
      kind: 'capacity',
      featureKey: 'collaborators'
    },
    {
      id: 'extension',
      name: 'Extensión de vigencia de 6 meses',
      price: 49,
      packageKey: 'addon_extension',
      description: 'Mantén tu invitación, galería y álbum alojados en línea por 6 meses más.',
      unit: 'Por evento',
      kind: 'capacity',
      featureKey: 'validity'
    }
  ],
  otherProducts: [
    {
      id: 'album_basic',
      name: 'Álbum independiente básico',
      price: 99,
      unit: 'Precio por producto',
      packageKey: 'product_album_basic',
      description: 'Álbum fotográfico colectivo con QR listo para usar aunque no tengas invitación digital.',
      purchaseType: 'checkout',
      requiresEvent: false
    },
    {
      id: 'album_large',
      name: 'Álbum de 2,000 fotos',
      price: 199,
      unit: 'Precio por producto',
      packageKey: 'product_album_large',
      description: 'Álbum colectivo independiente de alta capacidad para bodas y eventos masivos.',
      purchaseType: 'checkout',
      requiresEvent: false
    },
    {
      id: 'external_dashboard',
      name: 'Dashboard externo',
      price: 199,
      unit: 'Producto independiente',
      packageKey: 'external_dashboard_12m',
      description: 'Crea un Dashboard Externo independiente con portal, widgets embebibles, RSVP, mesas y API REST para tu propio sitio web.',
      purchaseType: 'checkout',
      requiresEvent: false
    },
    {
      id: 'assistance',
      name: 'Configuración asistida de 30 min',
      price: 199,
      unit: 'Servicio',
      packageKey: 'service_assistance',
      description: 'Sesión personalizada por videollamada con un especialista Velisse para dejar listo tu evento.',
      purchaseType: 'service',
      requiresEvent: false
    },
    {
      id: 'custom_design',
      name: 'Diseño profesional desde cero',
      price: 999,
      unit: 'Desde',
      packageKey: 'service_custom_design',
      description: 'Creación editorial a medida diseñada exclusivamente para la estética de tu celebración.',
      purchaseType: 'service',
      requiresEvent: false
    },
    {
      id: 'renewal',
      name: 'Renovación anual',
      price: 89,
      unit: 'Por evento / año',
      packageKey: 'product_renewal',
      description: 'Extiende por 12 meses adicionales el alojamiento del evento, fotos y libro de recuerdos.',
      purchaseType: 'checkout',
      requiresEvent: true
    }
  ],
  planner: [
    {
      id: 'studio',
      monthlyPackage: 'planner_studio_monthly',
      yearlyPackage: 'planner_studio_yearly',
      name: 'Planner Studio',
      monthly: 399,
      annual: 3990,
      newEvents: 3,
      activeEvents: 10,
      collaborators: 3,
      features: 'Herramientas Signature · marca blanca'
    },
    {
      id: 'pro',
      monthlyPackage: 'planner_pro_monthly',
      yearlyPackage: 'planner_pro_yearly',
      name: 'Planner Pro',
      monthly: 799,
      annual: 7990,
      newEvents: 8,
      activeEvents: 25,
      collaborators: 10,
      features: 'Herramientas Experience · API REST e integraciones'
    }
  ],
  concierge: {
    id: 'concierge',
    name: 'Velisse Concierge',
    price: 999,
    unit: 'Servicio integral por evento',
    packageKey: 'service_concierge',
    description: 'Personalización sobre plantilla, configuración del evento, importación de invitados y dos rondas de ajustes.',
    highlights: [
      'Personalización visual sobre plantilla elegida',
      'Configuración completa del evento y secciones',
      'Importación y estructuración de lista de invitados',
      'Dos rondas de ajustes con nuestro equipo'
    ]
  }
};

export const VELISSE_TABLE_FOOTNOTES: string[] = [
  '* Plantillas de la comunidad: acceso incluido al catálogo comunitario en todos los planes; los diseños exclusivos de autor pueden adquirirse individualmente ($49 MXN).',
  '* Capacidad de automatización: volumen de envíos automatizados incluidos por evento mediante el orquestador de mensajería.'
];

/**
 * Mapa centralizado de Stripe Price IDs listo para producción.
 * Mientras estén vacíos ('') o `devPlanSwitchEnabled` esté activo, el sistema permite
 * probar planes, suscripciones y complementos en 1 clic sin pasar por Stripe.
 * Cuando tengas tus IDs de Stripe (ej. 'price_1Qxyz...'), colócalos aquí.
 */
export const VELISSE_STRIPE_PRICE_IDS: Partial<Record<Exclude<PaymentPackage, 'free'>, {
  stripePriceId: string;
  mode: 'subscription' | 'payment';
}>> = {
  // Planes por evento (creados como pago único en Stripe Test)
  essential: { stripePriceId: 'price_1UkAQLFw5otRkxgPTUSyX7zt', mode: 'payment' },
  signature: { stripePriceId: 'price_1UkAQYFw5otRkxgPZ1BRRmBq', mode: 'payment' },
  experience: { stripePriceId: 'price_1UkAQaFw5otRkxgPCdtbhmPk', mode: 'payment' },

  // Suscripciones Wedding Planner (Por cuenta · recurrentes)
  planner_studio_monthly: { stripePriceId: 'price_1UkASdFw5otRkxgPUvJEcsBD', mode: 'subscription' },
  planner_studio_yearly: { stripePriceId: 'price_1UkAUMFw5otRkxgP6UHyp73B', mode: 'subscription' },
  planner_pro_monthly: { stripePriceId: 'price_1UkAUHFw5otRkxgPEknEletG', mode: 'subscription' },
  planner_pro_yearly: { stripePriceId: 'price_1UkAUPFw5otRkxgPITXwfBTG', mode: 'subscription' },

  // Complementos individuales (Add-ons)
  addon_white_label: { stripePriceId: 'price_1UkAQcFw5otRkxgPU3qijMYE', mode: 'payment' },
  addon_extra_guests: { stripePriceId: 'price_1UkAQdFw5otRkxgP8cHdUq2F', mode: 'payment' },
  addon_extra_photos: { stripePriceId: 'price_1UkAQfFw5otRkxgPJxCTJESj', mode: 'payment' },
  addon_dj: { stripePriceId: 'price_1UkAQhFw5otRkxgPGMdMd8ih', mode: 'payment' },
  addon_premium_template: { stripePriceId: 'price_1UkAQjFw5otRkxgPbYX8EQDR', mode: 'payment' },
  addon_extra_collaborators: { stripePriceId: 'price_1UkAQkFw5otRkxgPQGoMVMUm', mode: 'payment' },
  addon_extension: { stripePriceId: 'price_1UkAQmFw5otRkxgPaFZVQM15', mode: 'payment' },

  // Otros productos independientes y servicios
  product_album_basic: { stripePriceId: 'price_1UkAQxFw5otRkxgPej3VcvaW', mode: 'payment' },
  product_album_large: { stripePriceId: 'price_1UkAQzFw5otRkxgPmfpBSjdM', mode: 'payment' },
  external_dashboard_12m: { stripePriceId: 'price_1UkASUFw5otRkxgPQyfJ6K7s', mode: 'payment' },
  product_renewal: { stripePriceId: 'price_1UkASaFw5otRkxgPcyKFucZZ', mode: 'payment' },
  service_assistance: { stripePriceId: 'price_1UkASXFw5otRkxgPGZkTPrKM', mode: 'payment' },
  service_custom_design: { stripePriceId: 'price_1UkASYFw5otRkxgPvoqxpygn', mode: 'payment' },
  service_concierge: { stripePriceId: 'price_1UkAScFw5otRkxgPaJR9QzEj', mode: 'payment' }
};

export const FEATURE_KEY_ALIASES: Record<string, string> = {
  galleryImages: 'gallery_photos',
  premiumTemplates: 'premium_templates',
  exportData: 'export_guests',
  whatsappMessaging: 'orchestrator',
  whatsappBulk: 'campaigns',
  whatsappMedia: 'attachments',
  checkIn: 'qr_checkin',
  seating: 'tables',
  guestAlbum: 'collective_album',
  guest_album: 'collective_album',
  songRequests: 'song_requests',
  customDomain: 'custom_slug',
  whiteLabel: 'white_label',
  externalDashboard: 'external_portal',
  guestPortal: 'external_portal'
};

function buildPlanLimitsForIndex(planIdx: 0 | 1 | 2 | 3, extraOverrides: Partial<PlanLimits> = {}): PlanLimits {
  const raw: Record<string, any> = {};
  for (const group of VELISSE_COMMERCIAL_PROPOSAL.groups) {
    for (const row of group.rows) {
      raw[row.id] = row.values[planIdx];
    }
  }
  const storageBytesMap = [100 * 1024 * 1024, 250 * 1024 * 1024, 2048 * 1024 * 1024, 5120 * 1024 * 1024];
  const maxTokensMap = [0, 2, 5, 50];

  const whiteLabelBool = raw['white_label'] === true;
  return {
    ...raw,
    white_label_extra_available: raw['white_label'] === 'Extra',
    albumStorageBytes: storageBytesMap[planIdx],
    maxIntegrationTokens: maxTokensMap[planIdx],
    guests: Number(raw['guests'] || 25),
    galleryImages: Number(raw['gallery_photos'] || 20),
    music: Boolean(raw['music']),
    premiumTemplates: Boolean(raw['premium_templates']),
    exportData: Boolean(raw['export_guests']),
    whatsappMessaging: Boolean(raw['orchestrator']),
    whatsappBulk: Boolean(raw['orchestrator'] && raw['campaigns']),
    whatsappMedia: Boolean(raw['attachments']),
    checkIn: Boolean(raw['qr_checkin']),
    seating: Boolean(raw['tables']),
    guestAlbum: Boolean(raw['collective_album']),
    externalDashboard: Boolean(raw['external_portal']),
    customDomain: Boolean(raw['custom_slug']),
    whiteLabel: whiteLabelBool,
    ...extraOverrides
  } as PlanLimits;
}

export const DEFAULT_VELISSE_PLAN_DEFINITIONS: Record<string, PlanDefinition> = {
  free: {
    key: 'free',
    name: 'Free',
    description: 'Captación de clientes',
    amount: 0,
    billingType: 'free',
    scope: 'event',
    tierRank: 0,
    durationDays: 30,
    limits: buildPlanLimitsForIndex(0)
  },
  essential: {
    key: 'essential',
    name: 'Essential',
    description: 'Celebraciones pequeñas',
    amount: 9900,
    billingType: 'one_time',
    scope: 'event',
    tierRank: 1,
    durationMonths: 6,
    limits: buildPlanLimitsForIndex(1)
  },
  signature: {
    key: 'signature',
    name: 'Signature',
    description: 'Bodas, XV años y graduaciones',
    amount: 24900,
    billingType: 'one_time',
    scope: 'event',
    tierRank: 2,
    durationMonths: 12,
    limits: buildPlanLimitsForIndex(2)
  },
  experience: {
    key: 'experience',
    name: 'Experience',
    description: 'Eventos de mayor magnitud',
    amount: 44900,
    billingType: 'one_time',
    scope: 'event',
    tierRank: 3,
    durationMonths: 12,
    limits: buildPlanLimitsForIndex(3)
  },
  external_dashboard_12m: {
    key: 'external_dashboard_12m',
    name: 'Dashboard Externo',
    description: 'Portal externo, widgets y API para sitio propio',
    amount: 19900,
    billingType: 'one_time',
    scope: 'event',
    tierRank: 2,
    durationMonths: 12,
    limits: buildPlanLimitsForIndex(2, { externalDashboard: true, external_portal: true })
  },
  planner_studio_monthly: {
    key: 'planner_studio_monthly',
    name: 'Planner Studio (Mensual)',
    description: 'Herramientas Signature · marca blanca · hasta 10 eventos activos',
    amount: 39900,
    billingType: 'subscription',
    scope: 'account',
    billingCycle: 'monthly',
    tierRank: 2.5,
    durationMonths: 1,
    plannerLimits: { newEventsPerMonth: 3, activeEvents: 10, accountCollaborators: 3 },
    limits: buildPlanLimitsForIndex(2, { whiteLabel: true, white_label: true })
  },
  planner_studio_yearly: {
    key: 'planner_studio_yearly',
    name: 'Planner Studio (Anual)',
    description: 'Herramientas Signature · marca blanca · ahorro anual',
    amount: 399000,
    billingType: 'subscription',
    scope: 'account',
    billingCycle: 'yearly',
    tierRank: 2.5,
    durationMonths: 12,
    plannerLimits: { newEventsPerMonth: 3, activeEvents: 10, accountCollaborators: 3 },
    limits: buildPlanLimitsForIndex(2, { whiteLabel: true, white_label: true })
  },
  planner_pro_monthly: {
    key: 'planner_pro_monthly',
    name: 'Planner Pro (Mensual)',
    description: 'Herramientas Experience · API REST e integraciones · hasta 25 eventos activos',
    amount: 79900,
    billingType: 'subscription',
    scope: 'account',
    billingCycle: 'monthly',
    tierRank: 4,
    durationMonths: 1,
    plannerLimits: { newEventsPerMonth: 8, activeEvents: 25, accountCollaborators: 10 },
    limits: buildPlanLimitsForIndex(3, { externalDashboard: true })
  },
  planner_pro_yearly: {
    key: 'planner_pro_yearly',
    name: 'Planner Pro (Anual)',
    description: 'Herramientas Experience · API REST e integraciones · ahorro anual',
    amount: 799000,
    billingType: 'subscription',
    scope: 'account',
    billingCycle: 'yearly',
    tierRank: 4,
    durationMonths: 12,
    plannerLimits: { newEventsPerMonth: 8, activeEvents: 25, accountCollaborators: 10 },
    limits: buildPlanLimitsForIndex(3, { externalDashboard: true })
  }
};
