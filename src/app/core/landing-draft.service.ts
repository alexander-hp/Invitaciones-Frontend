import { Injectable } from '@angular/core';
import { Observable, of } from 'rxjs';
import { catchError, map, switchMap } from 'rxjs/operators';
import { ApiService } from './api.service';
import {
  EventModel,
  EventPayload,
  EventType,
  InvitationContent,
  InvitationLocation,
  InvitationModel,
  InvitationPayload
} from './models';

export interface LandingTemplateMeta {
  id: string;
  name: string;
  shortName: string;
  badge: string;
  category: EventType;
  featured?: boolean;
  previewImage: string;
  accentColor: string;
  themeBg: string;
  musicTrackLabel?: string;
  musicUrl?: string;
  description: string;
  features: string[];
  visualPresetKey: string;
}

export interface LandingDraftState {
  version: number;
  mode: 'template' | 'visual';
  templateKey: string;
  visualPresetKey?: string;
  pendingSave: boolean;
  hasUserEdits: boolean;
  customEventTitle?: boolean;
  updatedAt: string;
  event: EventModel;
  invitation: InvitationModel;
}

const DRAFT_STORAGE_KEY = 'velisse_landing_draft_v1';

const DEFAULT_PLACEHOLDER_HEADLINES = new Set([
  'Sofía & Mateo',
  'Valeria & Sebastián',
  'Valentina Sofía',
  'Generación 2027 · Ingeniería & Negocios'
]);

const DEFAULT_PLACEHOLDER_TITLES = new Set([
  'Boda de Sofía & Mateo',
  'Boda de Valeria & Sebastián',
  'Mis XV — Valentina Sofía',
  'Generación 2027 · Ingeniería & Negocios'
]);

export const LANDING_TEMPLATES_CATALOG: LandingTemplateMeta[] = [
  {
    id: 'boda-jardin-imperial',
    name: 'Jardín Imperial · L’Orangerie: Invernadero Botánico, Tríptico de Lacre & Fine-Art',
    shortName: 'Jardín Imperial · L’Orangerie',
    badge: 'Nueva • Edición #20',
    category: 'boda',
    featured: true,
    previewImage: 'assets/template-previews/boda-jardin-imperial.jpg',
    accentColor: '#b68b3a',
    themeBg: '#1d3528',
    musicTrackLabel: 'L’Orangerie Suite — Vals Sentimental',
    musicUrl: 'assets/boda-eleganza/waltz-sentimental.mp3',
    description:
      'Estética Quiet-Luxury inspirada en los invernaderos reales europeos: puertas tríptico con sello de lacre botánico, partículas solares en vivo, arco arquitectónico e índice editorial.',
    features: [
      'Puertas tríptico 3D con lacre botánico',
      'Partículas solares y arco de invernadero',
      'Índice editorial + vinilo musical',
      'Paleta alabastro, ciprés y oro champagne'
    ],
    visualPresetKey: 'boda-jardin-imperial'
  },
  {
    id: 'boda-girasoles',
    name: 'Elegancia Rústica: Girasoles Radiantes, Madera & Anillos Dorados',
    shortName: 'Elegancia Rústica · Girasoles',
    badge: 'Exclusiva Boda Rústica',
    category: 'boda',
    featured: true,
    previewImage: 'assets/template-previews/boda-girasoles.jpg',
    accentColor: '#d49b27',
    themeBg: '#2d2112',
    musicTrackLabel: 'All of Me — John Legend',
    musicUrl: 'assets/boda-girasoles/all-of-me.mp3',
    description:
      'Calidez campestre y rústica iluminada por girasoles dorados, fondo texturizado en madera cálida, emblema de alianzas entrelazadas y melodía romántica integrada.',
    features: [
      'Bouquet de girasoles y anillos dorados',
      'Paleta amarillo dorado, café madera y salvia',
      'Contador rústico y sellos campestres',
      'Canción All of Me integrada'
    ],
    visualPresetKey: 'boda-girasoles'
  },
  {
    id: 'boda-navy-blue',
    name: 'Navy Blue & Gold: Azul Noche, Acuarela & Flores Nobles',
    shortName: 'Navy Blue & Gold',
    badge: 'Exclusiva Gala Nupcial',
    category: 'boda',
    featured: true,
    previewImage: 'assets/template-previews/boda-navy-blue.jpg',
    accentColor: '#d4af37',
    themeBg: '#0d1b2a',
    musicTrackLabel: 'Perfect — Ed Sheeran',
    musicUrl: 'assets/boda-navy-blue/perfect.mp3',
    description:
      'Elegancia nocturna con fondo de acuarela azul medianoche, divisores y ornamentos florales bañados en oro fino, tarjetas de cristal oscuro y atmósfera de gala.',
    features: [
      'Fondo de acuarela azul noche',
      'Divisores florales de oro pulido',
      'Tarjetas glassmorphism azul marino',
      'Canción Perfect integrada'
    ],
    visualPresetKey: 'boda-navy-blue'
  },
  {
    id: 'maison-dore',
    name: 'La Maison Dorée (Haute Couture & Video Envelope)',
    shortName: 'La Maison Dorée',
    badge: 'Video Intro • Súper Lujo',
    category: 'boda',
    previewImage: 'assets/template-previews/maison-dore.jpg',
    accentColor: '#c59b48',
    themeBg: '#1c1917',
    description:
      'Experiencia inmersiva con video cinemático del sobre y apertura al tacto, columnas clásicas, monograma de oro y estética editorial de alta costura.',
    features: [
      'Video de sobre interactivo',
      'Apertura cinemática al tacto',
      'Monograma imperial en oro',
      'Estética editorial Haute Couture'
    ],
    visualPresetKey: 'haute-couture'
  },
  {
    id: 'boda-villa-perle',
    name: 'Villa Perlè: Apertura de Sobre Animada & Faroles de Ensueño',
    shortName: 'Villa Perlè',
    badge: 'Video Intro • Boda',
    category: 'boda',
    previewImage: 'assets/template-previews/boda-villa-perle.jpg',
    accentColor: '#b89f6d',
    themeBg: '#1c241e',
    musicUrl: 'assets/boda-villa-perle/autumn-wind.mp3',
    description:
      'Inspirada en Villa Perlè con apertura de sobre con lacre, fondo dinámico con faroles flotantes, marco floral vintage y tonos salvia y marfil.',
    features: [
      'Apertura de sobre con sello de lacre',
      'Faroles flotantes en movimiento',
      'Paleta marfil, verde salvia y oro viejo',
      'Música ambiental Autumn Wind'
    ],
    visualPresetKey: 'palazzo-orangerie'
  },
  {
    id: 'boda-eleganza',
    name: 'Eleganza Italiana: Lino Toscano, Lago di Como & Cine Clásico',
    shortName: 'Eleganza Italiana',
    badge: 'Video Intro • Cine',
    category: 'boda',
    previewImage: 'assets/template-previews/boda-eleganza.jpg',
    accentColor: '#b67b4b',
    themeBg: '#241e1b',
    musicUrl: 'assets/boda-eleganza/waltz-sentimental.mp3',
    description:
      'Romance de las villas italianas en el Lago di Como, textura de lino toscano, boceto arquitectónico de la villa y marco ovalado editorial.',
    features: [
      'Video y póster editorial italiano',
      'Textura de lino y boceto de villa',
      'Paleta terracota, olivo y crema',
      'Vals clásico integrado'
    ],
    visualPresetKey: 'editorial'
  },
  {
    id: 'boda-rosas',
    name: 'Romance Floral: Pétalos en Movimiento, Rosé & Caligrafía Pinyon',
    shortName: 'Romance Floral',
    badge: 'Video Intro • Floral',
    category: 'boda',
    previewImage: 'assets/template-previews/boda-rosas.jpg',
    accentColor: '#d48c9e',
    themeBg: '#2b1b22',
    musicUrl: 'assets/boda-rosas/ballerina.mp3',
    description:
      'Romance botánico delicado con pétalos flotantes, marco oval floral, torre de champagne para el brindis y caligrafía Pinyon Script.',
    features: [
      'Pétalos y marcos botánicos',
      'Torre de champagne en itinerario',
      'Paleta rosa palo y champagne',
      'Melodía Ballerina integrada'
    ],
    visualPresetKey: 'romantic'
  },
  {
    id: 'xv-burgundy',
    name: 'Mis XV Borgoña Real: Terciopelo, Oro Imperial & Rosas',
    shortName: 'Mis XV Borgoña Real',
    badge: 'Exclusiva Gala XV Años',
    category: 'xv',
    previewImage: 'assets/template-previews/xv-burgundy.jpg',
    accentColor: '#d4af37',
    themeBg: '#5c0d18',
    description:
      'Majestuosidad en terciopelo borgoña profundo con filigranas de oro imperial, corona real, rosas 3D con perlas y caligrafía de gala.',
    features: [
      'Terciopelo borgoña y tiara real',
      'Marco victoriano con rosas y perlas',
      'Cuenta regresiva ornamentada',
      'Módulos completos para XV Años'
    ],
    visualPresetKey: 'xv-burgundy'
  },
  {
    id: 'template-graduacion',
    name: 'Honor Académico & Oxford Blue',
    shortName: 'Graduación Oxford Blue',
    badge: 'Exclusiva Graduación',
    category: 'graduacion',
    previewImage: 'assets/template-previews/template-graduacion.jpg',
    accentColor: '#cfa349',
    themeBg: '#10203a',
    description:
      'Solemnidad académica en azul Oxford, oro universitario y marfil con protocolo de entrega de diplomas, brindis y gala.',
    features: [
      'Emblema académico con laureles',
      'Paleta Azul Oxford & Oro',
      'Cronograma de ceremonia y cena',
      'Muro de dedicatorias de generación'
    ],
    visualPresetKey: 'celebration'
  }
];

@Injectable({ providedIn: 'root' })
export class LandingDraftService {
  constructor(private api: ApiService) {}

  getCatalog(): LandingTemplateMeta[] {
    return LANDING_TEMPLATES_CATALOG;
  }

  getTemplateMeta(templateKey: string): LandingTemplateMeta | undefined {
    return LANDING_TEMPLATES_CATALOG.find((item) => item.id === templateKey);
  }

  getDraft(): LandingDraftState | null {
    if (typeof localStorage === 'undefined') return null;
    try {
      const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as LandingDraftState;
      if (!parsed || !parsed.invitation || !parsed.event) return null;
      return parsed;
    } catch {
      return null;
    }
  }

  hasDraft(): boolean {
    return Boolean(this.getDraft());
  }

  hasPendingSave(): boolean {
    return Boolean(this.getDraft()?.pendingSave);
  }

  getDraftSummaryLabel(): string {
    const draft = this.getDraft();
    if (!draft) return '';
    if (draft.mode === 'visual') {
      return 'Diseño en Editor Visual';
    }
    const meta = this.getTemplateMeta(draft.templateKey);
    return meta ? meta.name : draft.templateKey;
  }

  formatEventTitleFromHeadline(headline: string, eventType: EventType = 'boda'): string {
    const clean = this.stripHtml(headline).trim();
    if (!clean) return 'Mi Evento Especial';
    const lower = clean.toLowerCase();
    if (
      lower.startsWith('boda') ||
      lower.startsWith('nuestra boda') ||
      lower.startsWith('mis xv') ||
      lower.startsWith('xv') ||
      lower.startsWith('quince') ||
      lower.startsWith('bautizo') ||
      lower.startsWith('graduac') ||
      lower.startsWith('cumple') ||
      lower.startsWith('generación') ||
      lower.startsWith('generacion')
    ) {
      return clean;
    }
    if (eventType === 'xv') return `Mis XV — ${clean}`;
    if (eventType === 'bautizo') return `Bautizo de ${clean}`;
    if (eventType === 'cumpleanos') return `Cumpleaños de ${clean}`;
    if (eventType === 'graduacion') return `Graduación — ${clean}`;
    if (eventType === 'boda') return `Boda de ${clean}`;
    return clean;
  }

  isDefaultPlaceholderTitle(title?: string): boolean {
    const clean = (title || '').trim();
    return !clean || DEFAULT_PLACEHOLDER_TITLES.has(clean);
  }

  isDefaultPlaceholderHeadline(headline?: string): boolean {
    const clean = (headline || '').trim();
    return !clean || DEFAULT_PLACEHOLDER_HEADLINES.has(clean);
  }

  private stripHtml(raw?: string): string {
    if (!raw) return '';
    return String(raw)
      .replace(/<br\s*\/?>/gi, ' ')
      .replace(/<[^>]+>/g, '')
      .replace(/&nbsp;/gi, ' ')
      .replace(/&amp;/gi, '&')
      .replace(/\s+/g, ' ')
      .trim();
  }

  private isHttpUrl(val?: string): boolean {
    if (!val) return false;
    return /^https?:\/\/.+/i.test(val.trim());
  }

  private defaultFutureDate(daysAhead = 120): string {
    const target = new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);
    const yyyy = target.getFullYear();
    const mm = String(target.getMonth() + 1).padStart(2, '0');
    const dd = String(target.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }

  buildDefaultDraftForTemplate(templateKey: string): LandingDraftState {
    const meta = this.getTemplateMeta(templateKey);
    const isXv = meta?.category === 'xv' || templateKey.includes('xv');
    const isGrad = meta?.category === 'graduacion' || templateKey.includes('graduacion');
    const isNavy = templateKey === 'boda-navy-blue';
    const isJardin = templateKey === 'boda-jardin-imperial';
    const isChateau = templateKey === 'chateau-dor';

    const eventType: EventType = meta?.category || (isXv ? 'xv' : isGrad ? 'graduacion' : 'boda');
    const defaultDate = this.defaultFutureDate(110);

    const headline = isXv
      ? 'Valentina Sofía'
      : isGrad
      ? 'Generación 2027 · Ingeniería & Negocios'
      : isNavy
      ? 'Valeria & Sebastián'
      : 'Sofía & Mateo';

    const subheadline = isXv
      ? 'Hay momentos inolvidables que se atesoran en el corazón para siempre'
      : isGrad
      ? 'El futuro pertenece a quienes creen en la grandeza de sus sueños'
      : isNavy
      ? 'Una historia de amor escrita bajo el cielo estrellado'
      : 'El amor florece con la luz de cada nuevo amanecer juntos';

    const storyTitle = isXv
      ? 'Mis Quince Primaveras'
      : isGrad
      ? 'Nuestro Logro Académico'
      : isNavy
      ? 'Un Amor Incondicional'
      : 'Unidos por el Destino';

    const storyBody = isXv
      ? 'Con mucha ilusión doy gracias a Dios y a mis padres por acompañarme en cada paso. Será un honor compartir contigo esta noche mágica.'
      : isGrad
      ? 'Después de años de esfuerzo, dedicación y amistad, ha llegado el momento de celebrar juntos esta gran meta.'
      : isNavy
      ? 'Tenemos el honor de invitarte a celebrar con nosotros el día más importante de nuestras vidas. Tu compañía iluminará nuestra velada.'
      : isChateau
      ? 'Desde aquella primera conversación supimos que nuestros caminos estaban hechos para encontrarse. Hoy celebramos la promesa de construir una vida llena de complicidad, luz y amor eterno.'
      : 'Hoy queremos agradecer a la vida por encontrarnos y caminar de la mano. Nada nos hace más felices que celebrar nuestra unión contigo.';

    const welcomeMessage = isChateau
      ? 'Con inmensa alegría y el cariño de nuestros padres, tenemos el honor de invitarles a celebrar nuestra unión matrimonial y compartir juntos el inicio de nuestra nueva familia.'
      : storyBody;

    const venueName = isNavy
      ? 'Salón Imperial & Terraza Azul'
      : isXv
      ? 'Palacio Real de Cristal'
      : isChateau
      ? 'Château d’Or · Gran Orangerie'
      : 'Hacienda Los Girasoles';

    const venueAddress = isNavy
      ? 'Av. Paseo de la Reforma 505, Juárez, Ciudad de México'
      : 'Camino Real del Valle Km 14, San Miguel de Allende, Gto.';

    const locations: InvitationLocation[] = [
      {
        type: isGrad ? 'Acto Académico' : 'Ceremonia Religiosa',
        name: isNavy ? 'Parroquia de San Agustín' : 'Capilla de Santa María',
        address: isNavy ? 'Horacio 921, Polanco, CDMX' : 'Plaza Principal s/n, Centro Histórico',
        notes: 'Recepción de invitados 20 minutos antes.',
        mapUrl: 'https://maps.google.com/?q=Parroquia+San+Agustin+Polanco',
        wazeUrl: 'https://waze.com/ul?q=Parroquia+San+Agustin+Polanco',
        ...(isChateau ? { imageUrl: 'assets/templates/chateau-dor/ceremony-chapel-etching.jpg' } : {})
      },
      {
        type: 'Recepción & Gala',
        name: venueName,
        address: venueAddress,
        notes: 'Servicio de Valet Parking en acceso principal.',
        mapUrl: 'https://maps.google.com/?q=San+Miguel+de+Allende',
        wazeUrl: 'https://waze.com/ul?q=San+Miguel+de+Allende',
        ...(isChateau ? { imageUrl: 'assets/templates/chateau-dor/reception-chateau-etching.jpg' } : {})
      }
    ];

    const itinerary = [
      { time: '17:00', title: isGrad ? 'Acto Académico' : 'Ceremonia', description: locations[0].name || '', locationLabel: 'Capilla', locationUrl: locations[0].mapUrl },
      { time: '19:00', title: 'Cóctel de Bienvenida', description: 'Jardín principal y recepción de invitados', locationLabel: 'Jardín', locationUrl: locations[1].mapUrl },
      { time: '20:30', title: isXv ? 'Vals Principal & Brindis' : 'Cena & Primer Baile', description: venueName, locationLabel: 'Salón', locationUrl: locations[1].mapUrl },
      { time: '22:00', title: 'Fiesta & Celebración', description: 'Pista abierta toda la noche', locationLabel: 'Pista', locationUrl: locations[1].mapUrl }
    ];

    const dressCode = isNavy
      ? 'Etiqueta Rigurosa / Formal de Noche'
      : isChateau
      ? 'Etiqueta Rigurosa · Formal de Gala'
      : 'Formal Campestre / Etiqueta Elegante';

    const hosts = isXv
      ? ['Sr. Alejandro Morales & Sra. Elena Ruiz']
      : isGrad
      ? ['Comité Organizador Generación 2027']
      : ['Familia Hernández García', 'Familia Morales Ruiz'];

    const palette = isNavy
      ? { primary: '#0d1b2a', secondary: '#1b263b', accent: '#d4af37' }
      : isJardin
      ? { primary: '#1d3528', secondary: '#f7f3eb', accent: '#b68b3a' }
      : isChateau
      ? { primary: '#1f1915', secondary: '#fbf8f2', accent: '#b99246' }
      : { primary: '#3d2b1f', secondary: '#faf3e8', accent: '#d49b27' };

    const event: EventModel = {
      id: 'preview-landing-event',
      mode: 'invitation',
      type: eventType,
      title: this.formatEventTitleFromHeadline(headline, eventType),
      hosts,
      date: defaultDate,
      time: '17:00',
      venue: {
        name: venueName,
        address: venueAddress,
        mapUrl: locations[1].mapUrl
      },
      status: 'draft'
    };

    const content: InvitationContent = {
      template: templateKey,
      headline,
      subheadline,
      storyTitle,
      storyBody,
      message: welcomeMessage,
      dressCode,
      ...(isChateau
        ? {
            coverImageUrl: 'assets/templates/chateau-dor/hero-editorial-couple.jpg',
            dressCodeImageUrl: 'assets/templates/chateau-dor/couture-dresscode-illustration.jpg',
            dressCodeDescription:
              'Damas: Vestido largo de gala (agradecemos reservar blanco, marfil y perla para la novia).\nCaballeros: Esmoquin clásico o traje formal oscuro.',
            gallery: [
              'assets/templates/chateau-dor/hero-editorial-couple.jpg',
              'assets/templates/chateau-dor/story-romance-moment.jpg',
              'assets/templates/chateau-dor/gallery-toast-champagne.jpg',
              'assets/templates/chateau-dor/gallery-floral-tablescape.jpg'
            ],
            galleryItems: [
              { id: 'cd-1', url: 'assets/templates/chateau-dor/hero-editorial-couple.jpg', title: 'I · Promesa bajo los Arcos', description: 'Sesión Editorial' },
              { id: 'cd-2', url: 'assets/templates/chateau-dor/story-romance-moment.jpg', title: 'II · Jardines del Château', description: 'Atardecer Dorado' },
              { id: 'cd-3', url: 'assets/templates/chateau-dor/gallery-toast-champagne.jpg', title: 'III · Brindis de Cristal', description: 'Champagne & Luz' },
              { id: 'cd-4', url: 'assets/templates/chateau-dor/gallery-floral-tablescape.jpg', title: 'IV · Mesa Imperial', description: 'L’Orangerie Real' }
            ],
            lodging: [
              {
                name: 'Hotel Rosewood & Château Suites',
                description: 'A 5 minutos de la recepción principal con transporte privado y late check-out.',
                address: 'Calle Nemesio Diez 11, Centro Histórico · San Miguel de Allende',
                priceLabel: 'Tarifa preferencial desde $3,400 MXN',
                agreementLabel: 'Convenio Boda Sofía & Mateo',
                discountCode: 'CHATEAU27',
                discountDescription: 'Tarifa preferencial desde $3,400 MXN',
                services: ['Desayuno incluido', 'Valet Parking', 'Shuttle al evento'],
                url: 'https://maps.google.com/?q=Rosewood+San+Miguel+de+Allende',
                mapUrl: 'https://maps.google.com/?q=Rosewood+San+Miguel+de+Allende',
                imageUrl: 'assets/templates/chateau-dor/boutique-hotel-estate.jpg'
              }
            ]
          }
        : {}),
      musicUrl: meta?.musicUrl || (isChateau ? 'assets/boda-eleganza/waltz-sentimental.mp3' : ''),
      palette,
      locations,
      itinerary,
      giftRegistry: [
        {
          store: 'Liverpool',
          title: 'Mesa de Regalos Liverpool',
          url: 'https://mesaderegalos.liverpool.com.mx',
          note: 'Evento #51284920'
        },
        {
          store: 'Amazon',
          title: 'Wishlist en Amazon',
          url: 'https://www.amazon.com.mx/wedding',
          note: 'Envío directo a nuestro hogar'
        }
      ],
      digitalEnvelope: {
        bank: 'BBVA',
        holder: headline,
        clabe: '012180001234567895',
        note: 'Tu presencia es nuestro mejor regalo; si deseas tener un detalle con nosotros, agradecemos tu muestra de cariño.'
      },
      giftSettings: {
        enabled: true,
        showRegistry: true,
        showEnvelope: true
      },
      dedicationSettings: {
        enabled: true,
        requireApproval: true
      },
      sectionSettings: {
        story: true,
        locations: true,
        itinerary: true,
        dressCode: true,
        rsvp: true,
        giftRegistry: true,
        digitalEnvelope: true,
        lodging: isChateau,
        gallery: true,
        guestAlbum: false,
        dedications: true,
        backgroundMusic: true,
        songRequests: true
      },
      editedTexts: {}
    };

    const invitation: InvitationModel = {
      id: 'preview-landing-draft',
      _id: 'preview-landing-draft',
      event,
      slug: 'landing-draft',
      status: 'draft',
      accessMode: 'open',
      content,
      rsvpSettings: {
        allowMaybe: true,
        allowCompanionsDefault: true,
        defaultAllowedCompanions: 2,
        identityMethods: ['email', 'phone']
      }
    };

    return {
      version: 1,
      mode: 'template',
      templateKey,
      visualPresetKey: meta?.visualPresetKey || templateKey,
      pendingSave: false,
      hasUserEdits: false,
      customEventTitle: false,
      updatedAt: new Date().toISOString(),
      event,
      invitation
    };
  }

  ensureDraftForTemplate(templateKey: string): LandingDraftState {
    const existing = this.getDraft();
    const fresh = this.buildDefaultDraftForTemplate(templateKey);

    if (!existing || !existing.hasUserEdits) {
      this.persist(fresh);
      return fresh;
    }

    const meta = this.getTemplateMeta(templateKey);
    const updated: LandingDraftState = {
      ...existing,
      mode: 'template',
      templateKey,
      visualPresetKey: meta?.visualPresetKey || existing.visualPresetKey || templateKey,
      updatedAt: new Date().toISOString(),
      invitation: {
        ...existing.invitation,
        content: {
          ...fresh.invitation.content,
          ...existing.invitation.content,
          template: templateKey,
          musicUrl: meta?.musicUrl || existing.invitation.content?.musicUrl || '',
          palette: fresh.invitation.content?.palette || existing.invitation.content?.palette,
          editedTexts:
            existing.templateKey === templateKey
              ? existing.invitation.content?.editedTexts || {}
              : {}
        }
      }
    };
    this.persist(updated);
    return updated;
  }

  ensureDraftForVisualEditor(presetKey?: string): LandingDraftState {
    const existing = this.getDraft();
    const effectivePreset =
      presetKey ||
      (existing?.hasUserEdits && existing?.visualPresetKey ? existing.visualPresetKey : undefined) ||
      'chateau-dor';

    const baseTemplateKey =
      effectivePreset === 'chateau-dor'
        ? 'chateau-dor'
        : effectivePreset === 'boda-navy-blue'
        ? 'boda-navy-blue'
        : effectivePreset === 'boda-jardin-imperial'
        ? 'boda-jardin-imperial'
        : effectivePreset === 'boda-girasoles'
        ? 'boda-girasoles'
        : existing?.templateKey && existing.templateKey !== 'visual-builder'
        ? existing.templateKey
        : 'chateau-dor';

    const freshBase = this.buildDefaultDraftForTemplate(baseTemplateKey);
    const existingChateauDesign = existing?.invitation?.content?.visualDesignDraft;
    const isOutdatedChateauDraft = Boolean(
      effectivePreset === 'chateau-dor' &&
        existingChateauDesign?.sections?.length &&
        (existingChateauDesign.responsiveMode !== 'independent' ||
          existingChateauDesign.sections.some((sec) => sec.pluginSettings?.['chateauLayoutVersion'] !== 2))
    );

    const shouldResetVisualCanvas = Boolean(
      !existing ||
        !existing.hasUserEdits ||
        isOutdatedChateauDraft ||
        (presetKey && existing.visualPresetKey && presetKey !== existing.visualPresetKey)
    );

    const base =
      shouldResetVisualCanvas && (!existing?.hasUserEdits || isOutdatedChateauDraft)
        ? freshBase
        : existing
        ? { ...existing }
        : freshBase;

    const cleanTypo = (val?: string) =>
      val ? val.replace(/contigo\.w\b/g, 'contigo.').replace(/Elegantew\b/g, 'Elegante') : val;

    const nextContent: InvitationContent = {
      ...(effectivePreset === 'chateau-dor' ? freshBase.invitation.content : {}),
      ...base.invitation.content,
      ...(effectivePreset === 'chateau-dor' && !base.hasUserEdits ? freshBase.invitation.content : {}),
      storyBody: cleanTypo(base.invitation.content?.storyBody) || freshBase.invitation.content?.storyBody,
      message: cleanTypo(base.invitation.content?.message) || freshBase.invitation.content?.message,
      dressCode: cleanTypo(base.invitation.content?.dressCode) || freshBase.invitation.content?.dressCode,
      template: 'visual-builder'
    };

    if (shouldResetVisualCanvas) {
      delete nextContent.visualDesign;
      delete nextContent.visualDesignDraft;
      delete nextContent.passDesign;
      delete nextContent.passDesignDraft;
      delete nextContent.accessScreen;
    }

    const updated: LandingDraftState = {
      ...base,
      mode: 'visual',
      visualPresetKey: effectivePreset,
      updatedAt: new Date().toISOString(),
      invitation: {
        ...base.invitation,
        id: 'preview-landing-draft',
        _id: 'preview-landing-draft',
        slug: 'landing-draft',
        content: nextContent
      }
    };

    this.persist(updated);
    return updated;
  }

  saveDraft(patch: Partial<LandingDraftState>, markEdited = true): LandingDraftState {
    const current = this.getDraft() || this.buildDefaultDraftForTemplate('boda-girasoles');
    const merged: LandingDraftState = {
      ...current,
      ...patch,
      hasUserEdits: markEdited ? true : current.hasUserEdits,
      updatedAt: new Date().toISOString(),
      event: patch.event ? { ...current.event, ...patch.event } : current.event,
      invitation: patch.invitation
        ? {
            ...current.invitation,
            ...patch.invitation,
            content: {
              ...(current.invitation.content || {}),
              ...(patch.invitation.content || {})
            }
          }
        : current.invitation
    };
    this.persist(merged);
    return merged;
  }

  markPendingSave(mode?: 'template' | 'visual'): LandingDraftState {
    const current = this.getDraft() || this.buildDefaultDraftForTemplate('boda-girasoles');
    return this.saveDraft(
      {
        mode: mode || current.mode,
        pendingSave: true
      },
      true
    );
  }

  clearPendingSave(): void {
    const current = this.getDraft();
    if (!current) return;
    this.persist({ ...current, pendingSave: false });
  }

  clearDraft(): void {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.removeItem(DRAFT_STORAGE_KEY);
      localStorage.removeItem('inv_edited_texts_landing-draft');
      localStorage.removeItem('inv_source_tpl_landing-draft');
      localStorage.removeItem('inv_tpl_landing-draft');
    } catch {}
  }

  private persist(state: LandingDraftState): void {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(state));
      const edited = state.invitation?.content?.editedTexts;
      if (edited && Object.keys(edited).length > 0) {
        localStorage.setItem('inv_edited_texts_landing-draft', JSON.stringify(edited));
        localStorage.setItem('inv_source_tpl_landing-draft', state.templateKey);
      } else {
        localStorage.removeItem('inv_edited_texts_landing-draft');
      }
    } catch {}
  }

  private extractHeroTitleFromEditedTexts(editedTexts?: Record<string, string>): string {
    if (!editedTexts) return '';
    for (const [key, value] of Object.entries(editedTexts)) {
      if (
        key.includes('hero-title') ||
        key.includes('pub-headline') ||
        key.includes('__h1.') ||
        key.includes('__h1__') ||
        key.startsWith('h1')
      ) {
        const cleaned = this.stripHtml(value);
        if (cleaned) return cleaned;
      }
    }
    return '';
  }

  private sanitizeDeepMongoIds<T>(obj: T, parentKey?: string): T {
    if (Array.isArray(obj)) {
      return obj.map((item) => this.sanitizeDeepMongoIds(item, parentKey)) as unknown as T;
    }
    if (obj !== null && typeof obj === 'object') {
      const record = obj as Record<string, unknown>;
      const cleaned: Record<string, unknown> = {};
      const isVisualSection = parentKey === 'sections' || (Array.isArray(record['layers']) && typeof record['type'] === 'string');
      const isVisualLayer = parentKey === 'layers' || (typeof record['type'] === 'string' && 'x' in record && 'y' in record);
      const isVisualAsset = parentKey === 'assets' || (typeof record['url'] === 'string' && typeof record['name'] === 'string');
      const isGalleryItem = parentKey === 'galleryItems';
      const allowsId = isVisualSection || isVisualLayer || isVisualAsset || isGalleryItem;

      for (const [k, v] of Object.entries(record)) {
        if (k === '__v' || k === '_id') continue;
        if (k === 'id' && !allowsId) continue;
        if (v !== undefined) {
          cleaned[k] = this.sanitizeDeepMongoIds(v, k);
        }
      }
      return cleaned as T;
    }
    return obj;
  }

  private buildBackendSafeContent(
    raw: InvitationContent,
    targetTemplate: string,
    isVisual: boolean,
    resolvedHeadline: string
  ): InvitationContent {
    const cleanLocations = (raw.locations || [])
      .map((loc, idx) => {
        const mapUrl = String(loc.mapUrl || '').trim();
        const wazeUrl = String(loc.wazeUrl || '').trim();
        return {
          type: String(loc.type || 'recepción').trim(),
          name: String(loc.name || '').trim(),
          address: String(loc.address || '').trim(),
          mapUrl: this.isHttpUrl(mapUrl) ? mapUrl : '',
          wazeUrl: this.isHttpUrl(wazeUrl) ? wazeUrl : '',
          notes: String(loc.notes || '').trim(),
          priority: idx
        };
      })
      .filter((loc) => loc.name || loc.address || loc.mapUrl);

    const cleanItinerary = (raw.itinerary || [])
      .map((item) => ({
        time: String(item.time || '').trim(),
        title: String(item.title || '').trim(),
        description: String(item.description || '').trim()
      }))
      .filter((item) => item.time || item.title || item.description);

    const cleanGifts = (raw.giftRegistry || [])
      .map((item, idx) => {
        const url = String(item.url || '').trim();
        return {
          store: String(item.store || '').trim() || undefined,
          title: String(item.title || '').trim() || undefined,
          label: String(item.label || item.title || item.store || '').trim() || undefined,
          ...(this.isHttpUrl(url) ? { url } : {}),
          note: String(item.note || '').trim() || undefined,
          priority: idx
        };
      })
      .filter((item) => item.store || item.title || item.url);

    const rawClabe = String(raw.digitalEnvelope?.clabe || '').replace(/\D/g, '');
    const rawAccount = String(raw.digitalEnvelope?.account || '').replace(/\D/g, '');
    const digitalEnvelope: InvitationContent['digitalEnvelope'] = {
      bank: String(raw.digitalEnvelope?.bank || '').trim(),
      holder: String(raw.digitalEnvelope?.holder || resolvedHeadline || '').trim(),
      ...(rawClabe.length === 18 ? { clabe: rawClabe } : {}),
      ...(rawAccount.length >= 1 && rawAccount.length <= 20 ? { account: rawAccount } : {}),
      note: String(raw.digitalEnvelope?.note || '').trim()
    };

    const safePayload: InvitationContent = {
      template: targetTemplate,
      headline: resolvedHeadline,
      subheadline: String(raw.subheadline || raw.storyTitle || '').trim(),
      message: String(raw.storyBody || raw.message || '').trim(),
      dressCode: String(raw.dressCode || '').trim(),
      palette: raw.palette || { primary: '#3d2b1f', secondary: '#faf3e8', accent: '#d49b27' },
      ...(this.isHttpUrl(raw.musicUrl) ? { musicUrl: raw.musicUrl!.trim() } : {}),
      ...(this.isHttpUrl(raw.coverImageUrl) ? { coverImageUrl: raw.coverImageUrl!.trim() } : {}),
      locations: cleanLocations,
      itinerary: cleanItinerary,
      giftRegistry: cleanGifts,
      digitalEnvelope,
      giftSettings: {
        enabled: raw.giftSettings?.enabled !== false,
        showRegistry: raw.giftSettings?.showRegistry !== false,
        showEnvelope: raw.giftSettings?.showEnvelope !== false
      },
      dedicationSettings: {
        enabled: raw.dedicationSettings?.enabled !== false,
        requireApproval: raw.dedicationSettings?.requireApproval !== false
      },
      sectionSettings: {
        story: raw.sectionSettings?.story !== false,
        locations: raw.sectionSettings?.locations !== false,
        itinerary: raw.sectionSettings?.itinerary !== false,
        dressCode: raw.sectionSettings?.dressCode !== false,
        rsvp: raw.sectionSettings?.rsvp !== false,
        giftRegistry: raw.sectionSettings?.giftRegistry !== false,
        digitalEnvelope: raw.sectionSettings?.digitalEnvelope !== false,
        lodging: Boolean(raw.sectionSettings?.lodging),
        gallery: raw.sectionSettings?.gallery !== false,
        guestAlbum: Boolean(raw.sectionSettings?.guestAlbum),
        dedications: raw.sectionSettings?.dedications !== false,
        backgroundMusic: raw.sectionSettings?.backgroundMusic !== false,
        songRequests: raw.sectionSettings?.songRequests !== false
      },
      privateAlbumEnabled: Boolean(raw.privateAlbumEnabled)
    };

    if (isVisual && raw.visualDesignDraft) {
      const cleanDesign = this.sanitizeDeepMongoIds({ ...raw.visualDesignDraft, active: true });
      safePayload.visualDesignDraft = cleanDesign;
      safePayload.visualDesign = cleanDesign;
      if (raw.passDesignDraft || raw.passDesign) {
        const cleanPass = this.sanitizeDeepMongoIds(raw.passDesignDraft || raw.passDesign);
        safePayload.passDesignDraft = cleanPass;
        safePayload.passDesign = cleanPass;
      }
      if (raw.accessScreen) {
        safePayload.accessScreen = this.sanitizeDeepMongoIds(raw.accessScreen);
      }
    }

    return safePayload;
  }

  /**
   * Creates the real Event + Invitation in the backend for the newly authenticated user,
   * preserving every customized field, template selection, inline text overlay, or visual design.
   */
  materializeDraftToAccount(): Observable<{
    eventId: string;
    invitationId: string;
    redirectCommands: any[];
  }> {
    const draft = this.getDraft();
    if (!draft) {
      return of({ eventId: '', invitationId: '', redirectCommands: ['/new/dashboard'] });
    }

    const ev = draft.event;
    const inv = draft.invitation;
    const content = inv.content || {};
    const editedTexts =
      content.editedTexts && Object.keys(content.editedTexts).length > 0
        ? content.editedTexts
        : undefined;

    // Resolve customized headline (including live inline text edits on h1 / hero-title)
    const inlineHeroText = this.extractHeroTitleFromEditedTexts(editedTexts);
    const resolvedHeadline =
      inlineHeroText ||
      this.stripHtml(content.headline) ||
      'Nuestra Celebración';

    // Resolve Event Title: if the user edited the cover headline or inline hero title, reflect it in the Event name!
    const eventType: EventType = ev.type || 'boda';
    let resolvedTitle = (ev.title || '').trim();
    if (
      !draft.customEventTitle &&
      this.isDefaultPlaceholderTitle(resolvedTitle) &&
      !this.isDefaultPlaceholderHeadline(resolvedHeadline)
    ) {
      resolvedTitle = this.formatEventTitleFromHeadline(resolvedHeadline, eventType);
    } else if (!resolvedTitle) {
      resolvedTitle = this.formatEventTitleFromHeadline(resolvedHeadline, eventType);
    }

    const validDate =
      ev.date && /^\d{4}-\d{2}-\d{2}/.test(ev.date) ? ev.date : this.defaultFutureDate(110);

    const venueMapUrl = String(ev.venue?.mapUrl || content.locations?.[0]?.mapUrl || '').trim();
    const eventPayload: EventPayload = {
      mode: 'invitation',
      type: eventType,
      title: resolvedTitle,
      date: validDate,
      time: ev.time ? ev.time.trim() : undefined,
      hosts: Array.isArray(ev.hosts) ? ev.hosts.map((h) => String(h).trim()).filter(Boolean) : [],
      venue: {
        name: String(ev.venue?.name || content.locations?.[1]?.name || content.locations?.[0]?.name || '').trim(),
        address: String(ev.venue?.address || content.locations?.[1]?.address || content.locations?.[0]?.address || '').trim(),
        ...(this.isHttpUrl(venueMapUrl) ? { mapUrl: venueMapUrl } : {})
      }
    };

    const isVisual = draft.mode === 'visual';
    const targetTemplate = isVisual
      ? 'visual-builder'
      : draft.templateKey || content.template || 'boda-girasoles';

    const safeContent = this.buildBackendSafeContent(
      content,
      targetTemplate,
      isVisual,
      resolvedHeadline
    );

    return this.api.createEvent(eventPayload).pipe(
      switchMap(({ event: createdEvent }) => {
        const createdEventId = (createdEvent._id || createdEvent.id || '') as string;

        const invPayload: InvitationPayload = {
          event: createdEventId,
          accessMode: inv.accessMode || 'open',
          content: safeContent,
          rsvpSettings: {
            allowMaybe: inv.rsvpSettings?.allowMaybe !== false,
            allowCompanionsDefault: inv.rsvpSettings?.allowCompanionsDefault !== false,
            defaultAllowedCompanions: Number(inv.rsvpSettings?.defaultAllowedCompanions ?? 2),
            identityMethods: ['email', 'phone']
          }
        };

        const createInvWithFallback$ = this.api.createInvitation(invPayload).pipe(
          catchError(() => {
            // Guaranteed minimal fallback so the Event NEVER ends up without its Invitation
            const fallbackPayload: InvitationPayload = {
              event: createdEventId,
              accessMode: 'open',
              content: {
                template: targetTemplate,
                headline: resolvedHeadline,
                subheadline: safeContent.subheadline,
                message: safeContent.message,
                dressCode: safeContent.dressCode,
                itinerary: safeContent.itinerary,
                sectionSettings: safeContent.sectionSettings,
                ...(isVisual && safeContent.visualDesignDraft
                  ? {
                      visualDesignDraft: safeContent.visualDesignDraft,
                      visualDesign: safeContent.visualDesign
                    }
                  : {})
              }
            };
            return this.api.createInvitation(fallbackPayload);
          })
        );

        return createInvWithFallback$.pipe(
          switchMap(({ invitation: createdInv }) => {
            const createdInvId = (createdInv._id || createdInv.id || '') as string;
            const createdSlug = createdInv.slug || '';

            if (typeof localStorage !== 'undefined') {
              if (createdInvId) localStorage.setItem(`inv_tpl_${createdInvId}`, targetTemplate);
              if (createdSlug) localStorage.setItem(`inv_tpl_${createdSlug}`, targetTemplate);
            }

            const redirectCommands = isVisual
              ? ['/new/invitations', createdInvId, 'visual-editor']
              : ['/new/invitations', createdInvId, 'editor'];

            if (!isVisual && editedTexts && Object.keys(editedTexts).length > 0) {
              const meta = this.getTemplateMeta(targetTemplate);
              const subName = `Personalización — ${meta?.shortName || targetTemplate}`;
              return this.api
                .submitCustomTemplate({
                  eventId: createdEventId,
                  eventTitle: resolvedTitle,
                  eventSlug: createdSlug,
                  eventType,
                  invitationId: createdInvId,
                  name: subName,
                  description: 'Edición personalizada guardada desde la página principal de Velisse.',
                  htmlCode: `<!-- Edición de textos en vivo: ${subName} -->`,
                  cssCode: '',
                  sourceTemplateKey: targetTemplate,
                  editedTexts,
                  status: 'approved'
                })
                .pipe(
                  map(({ submission }) => {
                    const subId = submission.id || submission._id || '';
                    if (typeof localStorage !== 'undefined' && createdSlug) {
                      localStorage.setItem(`inv_edited_texts_${createdSlug}`, JSON.stringify(editedTexts));
                      localStorage.setItem(`inv_source_tpl_${createdSlug}`, targetTemplate);
                      if (subId) {
                        localStorage.setItem(`inv_active_sub_${createdSlug}`, subId);
                        localStorage.setItem(`inv_edited_texts_${createdSlug}_${subId}`, JSON.stringify(editedTexts));
                        localStorage.setItem(`inv_source_tpl_${createdSlug}_${subId}`, targetTemplate);
                        if (createdInvId) localStorage.setItem(`inv_active_sub_${createdInvId}`, subId);
                      }
                    }
                    this.clearDraft();
                    return { eventId: createdEventId, invitationId: createdInvId, redirectCommands };
                  }),
                  catchError(() => {
                    if (typeof localStorage !== 'undefined' && createdSlug) {
                      localStorage.setItem(`inv_edited_texts_${createdSlug}`, JSON.stringify(editedTexts));
                      localStorage.setItem(`inv_source_tpl_${createdSlug}`, targetTemplate);
                    }
                    this.clearDraft();
                    return of({ eventId: createdEventId, invitationId: createdInvId, redirectCommands });
                  })
                );
            }

            this.clearDraft();
            return of({ eventId: createdEventId, invitationId: createdInvId, redirectCommands });
          })
        );
      })
    );
  }
}
