import { resolveMusicTrackTitle } from '../shared/music-track-title.util';
import { Component, EventEmitter, Input, OnInit, OnChanges, SimpleChanges, AfterViewInit, OnDestroy, Output, NgZone } from '@angular/core';
import * as AOS from 'aos';
import * as confettiNamespace from 'canvas-confetti';
const confetti: any = (confettiNamespace as any).default || confettiNamespace;
import { gsap } from 'gsap';
import {
  DedicationModel,
  EventModel,
  GuestAccessResponse,
  InvitationLocation,
  InvitationModel,
  RsvpCustomQuestion,
  RsvpResponse
} from '../../../../core/models';

@Component({
  selector: 'app-new-public-invitation-boda-eleganza',
  templateUrl: './new-public-invitation-boda-eleganza.component.html',
  styleUrls: ['./new-public-invitation-boda-eleganza.component.css']
})
export class NewPublicInvitationBodaEleganzaComponent implements OnInit, OnChanges, AfterViewInit, OnDestroy {
  @Input() invitation?: InvitationModel;
  @Input() event?: EventModel;
  @Input() countdown = { days: 0, hours: 0, minutes: 0, seconds: 0, isOver: false };
  @Input() verifiedGuest?: GuestAccessResponse['guest'];
  @Input() publicAlbumAssets: Array<{ url: string; uploaderName?: string; createdAt?: string }> = [];
  @Input() dedications: DedicationModel[] = [];
  @Input() isPlayingMusic = false;
  @Input() currentPlayingTrackUrl = '';
  @Input() currentActiveSection = 'hero';
  @Input() sending = false;
  @Input() checkingGuest = false;
  @Input() uploadingAlbum = false;
  @Input() error = '';
  @Input() success = '';
  @Input() dedicationMessage = '';
  @Input() albumMessage = '';
  @Input() rsvp = {
    name: '',
    email: '',
    response: 'confirmed' as RsvpResponse,
    companions: 0,
    dietaryRestrictions: '',
    mealPreference: '',
    menuSelection: '',
    message: '',
    phoneCountryCode: '+52',
    phoneNationalNumber: ''
  };
  @Input() companionNamesText = '';
  @Input() customAnswers: Record<string, string | boolean> = {};
  @Input() declineConfirmed = false;

  // DJ Song Requests inputs
  @Input() songSearchQuery = '';
  @Input() songSearchResults: Array<{ title: string; artist: string; sourceUrl: string; thumbnailUrl: string; previewUrl?: string }> = [];
  @Input() searchingSongs = false;
  @Input() songRequest = { title: '', artist: '', dedication: '', sourceUrl: '', thumbnailUrl: '' };
  @Input() songRequestSending = false;
  @Input() songRequestMessage = '';
  @Input() maxSongRequestsAllowed = 3;
  @Input() guestSubmittedSongsCount = 0;
  @Input() requireSongApproval = true;
  @Input() allowDedicationsEnabled = true;
  @Input() isOpeningVipEnvelope = false;
  @Input() guestAccessPhone = '';
  @Input() guestAccessEmail = '';

  @Output('toggleMusic') toggleMusicOutput = new EventEmitter<void>();
  @Output() musicOnOpening = new EventEmitter<void>();
  @Output('toggleSectionMusic') toggleSectionMusicOutput = new EventEmitter<string>();
  @Output('verifyGuestAccess') verifyGuestAccessOutput = new EventEmitter<{ email: string; phone: string }>();
  @Output('submitRsvp') submitRsvpOutput = new EventEmitter<void>();
  @Output('submitDedication') submitDedicationOutput = new EventEmitter<{ publicName: string; message: string; type?: string }>();
  @Output('uploadPhoto') uploadPhotoOutput = new EventEmitter<File>();
  @Output('openLightbox') openLightboxOutput = new EventEmitter<string>();
  @Output('searchSong') searchSongOutput = new EventEmitter<string>();
  @Output('selectSong') selectSongOutput = new EventEmitter<any>();
  @Output('requestSong') requestSongOutput = new EventEmitter<void>();
  @Output('resetGuest') resetGuestOutput = new EventEmitter<void>();
  @Output('downloadPass') downloadPassOutput = new EventEmitter<void>();

  // Internal state
  guestAccessSingleInput = '';
  envelopeOpened = false;
  copiedClabe = false;
  copiedAccount = false;
  selectedAlbumFile?: File;
  dedication = { publicName: '', message: '', type: 'dedication' };

  // Video Intro State
  hasVideoIntro = true;
  introStarted = false;
  introFinished = false;
  introFading = false;
  desktopDoorsOpening = false;

  constructor(private ngZone: NgZone) {}
  musicTrackTitle = 'Reproduciendo';
  private lastResolvedMusicUrl = '';

  private refreshMusicTrackTitle(): void {
    const url = (this.currentPlayingTrackUrl || this.invitation?.content?.musicUrl || '').trim();
    if (url === this.lastResolvedMusicUrl) return;
    this.lastResolvedMusicUrl = url;
    if (!url) {
      this.musicTrackTitle = 'Reproduciendo';
      return;
    }
    resolveMusicTrackTitle(url, 'Reproduciendo').then((title) => {
      if (this.lastResolvedMusicUrl === url) {
        this.musicTrackTitle = title;
      }
    });
  }


  private setScrollLock(locked: boolean): void {
    if (typeof document === 'undefined') return;
    const val = locked ? 'hidden' : '';
    document.body.style.overflow = val;
    document.documentElement.style.overflow = val;
  }

  ngOnInit(): void {
    this.setScrollLock(this.hasVideoIntro && !this.introFinished);
    this.refreshMusicTrackTitle();
    if (!this.requiresGuestValidation || this.verifiedGuest) {
      this.envelopeOpened = true;
    }
    if (this.verifiedGuest) {
      this.rsvp.name = this.verifiedGuest.name || '';
      if (this.verifiedGuest.email) this.rsvp.email = this.verifiedGuest.email;
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    this.refreshMusicTrackTitle();
    if (this.verifiedGuest?.name && !this.dedication.publicName) {
      this.dedication.publicName = this.verifiedGuest.name;
    }
    if (changes['verifiedGuest'] && this.verifiedGuest) {
      this.envelopeOpened = true;
      if (this.verifiedGuest.name && !this.rsvp.name) this.rsvp.name = this.verifiedGuest.name;
      if (this.verifiedGuest.email && !this.rsvp.email) this.rsvp.email = this.verifiedGuest.email;
    }
  }

  ngAfterViewInit(): void {
    try {
      AOS.init({
          disable: () => typeof window !== 'undefined' && window.location.search.includes('preview=true'), duration: 800, once: true, offset: 40 });
    } catch (e) {}

    try {
      gsap.fromTo(
        '.eleganza-wax-seal',
        { scale: 0.95, boxShadow: '0 4px 15px rgba(140, 103, 71, 0.4)' },
        { scale: 1.05, boxShadow: '0 8px 25px rgba(184, 149, 107, 0.7)', repeat: -1, yoyo: true, duration: 1.8, ease: 'sine.inOut' }
      );
    } catch (e) {}
  }

  ngOnDestroy(): void { this.setScrollLock(false); }

  startVideoIntro(): void {
    const overlay = typeof document !== 'undefined'
      ? (document.querySelector('.eleganza-video-intro-overlay') as HTMLElement | null)
      : null;
    const stageWidth = overlay?.clientWidth || (typeof window !== 'undefined' ? window.innerWidth : 0);
    if (stageWidth >= 769) {
      if (this.desktopDoorsOpening) return;
      this.desktopDoorsOpening = true;
      this.setScrollLock(false);
      if (!this.isPlayingMusic) {
        if (typeof (this as any).toggleGlobalMusic === 'function') (this as any).toggleGlobalMusic();
        else if ((this as any).toggleMusicOutput) (this as any).toggleMusicOutput.emit();
      }
      setTimeout(() => {
        this.introFading = true;
        setTimeout(() => {
          this.introFinished = true;
          try { AOS.refresh(); } catch (e) {}
        }, 450);
      }, 950);
      return;
    }
    this.introStarted = true;
    this.ngZone.runOutsideAngular(() => {
      setTimeout(() => {
        const video = document.getElementById('eleganza-intro-video') as HTMLVideoElement;
        if (video) {
          video.currentTime = 0;
          video.play().catch(() => {
            video.muted = true;
            video.play();
          });
        }
      }, 50);
    });
    if (!this.isPlayingMusic) {
      this.musicOnOpening.emit();
    }
  }

  onVideoEnded(): void {
    if (this.introFading || this.introFinished) return;
    this.introFading = true;
    this.setScrollLock(false);
    setTimeout(() => {
      this.introFinished = true;
      try { AOS.refresh(); } catch (e) {}
    }, 680);
  }

  skipIntro(): void {
    const video = document.getElementById('eleganza-intro-video') as HTMLVideoElement;
    if (video) video.pause();
    this.introFading = true;
    this.setScrollLock(false);
    setTimeout(() => {
      this.introFinished = true;
      try { AOS.refresh(); } catch (e) {}
    }, 680);
  }

  triggerCelebrationConfetti(): void {
    try {
      this.ngZone.runOutsideAngular(() => {
        confetti({
          particleCount: 85,
          spread: 75,
          origin: { y: 0.65 },
          colors: ['#b8956b', '#8c6747', '#f4eedf', '#ffffff', '#c59b27']
        });
      });
    } catch (e) {}
  }

  get requiresGuestValidation(): boolean {
    return !!((this.invitation?.accessMode === 'guest_list' || this.invitation?.accessMode === 'specific_users') && !this.verifiedGuest);
  }

  onOpenEnvelope(): void {
    if (!this.requiresGuestValidation) {
      this.envelopeOpened = true;
      this.triggerCelebrationConfetti();
      return;
    }
    const val = this.guestAccessSingleInput.trim();
    if (!val) return;
    const isEmail = val.includes('@');
    this.verifyGuestAccessOutput.emit({
      email: isEmail ? val : '',
      phone: !isEmail ? val : ''
    });
  }

  get displayLocations(): InvitationLocation[] {
    const content = this.invitation?.content;
    if (content?.locations && content.locations.length > 0) {
      return content.locations;
    }
    if (this.event?.venue) {
      return [{
        type: 'Ceremonia & Recepción',
        name: this.event.venue.name || 'Villa Toscana',
        address: this.event.venue.address || '',
        mapUrl: this.event.venue.mapUrl || ''
      }];
    }
    return [];
  }

  isSectionActive(sectionKey: string): boolean {
    const s = this.invitation?.content?.sectionSettings as Record<string, boolean> | undefined;
    if (!s) return true;
    return s[sectionKey] !== false;
  }

  hasSectionMusic(sectionKey: string): boolean {
    if (!this.invitation || !this.isSectionActive('music')) return false;
    const specific = this.getSectionSpecificMusicUrl(sectionKey);
    return Boolean(specific);
  }

  getSectionSpecificMusicUrl(sectionKey: string): string {
    const sm = this.invitation?.content?.sectionMusic as any;
    if (sm && typeof sm === 'object' && sm[sectionKey]) {
      return sm[sectionKey];
    }
    const list = (this.invitation?.content as any)?.sectionMusicList || [];
    const item = list.find((m: any) => m.sectionKey === sectionKey);
    return (item && item.audioUrl) ? item.audioUrl : '';
  }

  getAudioUrlForSection(sectionKey: string): string {
    const specific = this.getSectionSpecificMusicUrl(sectionKey);
    if (specific) return specific;
    return this.invitation?.content?.musicUrl || '';
  }

  isSectionMusicPlaying(sectionKey: string): boolean {
    if (!this.isPlayingMusic) return false;
    const targetUrl = this.getSectionSpecificMusicUrl(sectionKey) || this.getAudioUrlForSection(sectionKey);
    return Boolean(targetUrl && this.currentPlayingTrackUrl === targetUrl);
  }

  toggleSectionMusic(sectionKey: string): void {
    this.toggleSectionMusicOutput.emit(sectionKey);
  }

  toggleGlobalMusic(): void {
    this.toggleMusicOutput.emit();
  }

  onSubmitRsvp(): void {
    if (!this.rsvp.name.trim()) return;
    this.submitRsvpOutput.emit();
    if (this.rsvp.response === 'confirmed') {
      this.triggerCelebrationConfetti();
    }
  }

  onSubmitDedication(): void {
    if (!this.dedication.publicName.trim() || !this.dedication.message.trim()) return;
    this.submitDedicationOutput.emit({
      publicName: this.dedication.publicName.trim(),
      message: this.dedication.message.trim(),
      type: this.dedication.type
    });
    this.dedication.message = '';
    this.triggerCelebrationConfetti();
  }

  onAlbumFileChange(event: any): void {
    const file = event.target.files?.[0];
    if (file) {
      this.selectedAlbumFile = file;
    }
  }

  uploadSelectedPhoto(): void {
    if (!this.selectedAlbumFile) return;
    this.uploadPhotoOutput.emit(this.selectedAlbumFile);
    this.selectedAlbumFile = undefined;
    this.triggerCelebrationConfetti();
  }

  openLightbox(url: string): void {
    this.openLightboxOutput.emit(url);
  }

  onSearchSong(): void {
    if (!this.songSearchQuery.trim()) return;
    this.searchSongOutput.emit(this.songSearchQuery.trim());
  }

  onSelectSong(song: any): void {
    this.selectSongOutput.emit(song);
  }

  onSubmitSongRequest(): void {
    this.requestSongOutput.emit();
  }

  copyText(text: string | undefined, type: 'clabe' | 'account'): void {
    if (!text) return;
    navigator.clipboard.writeText(text).then(() => {
      if (type === 'clabe') {
        this.copiedClabe = true;
        setTimeout(() => this.copiedClabe = false, 2500);
      } else {
        this.copiedAccount = true;
        setTimeout(() => this.copiedAccount = false, 2500);
      }
    });
  }

  getStoreLogo(registry: any): string {
    if (!registry) return '';
    const img = (registry.imageUrl || registry.logoUrl || '').trim();
    if (img && !img.startsWith('data:image/svg') && !img.includes('assets/giftTable/')) {
      return img;
    }
    const storeLower = (registry.store || registry.title || '').toLowerCase().trim();
    if (storeLower.includes('liverpool')) return '/assets/giftTable/liverpool-logo.jpg';
    if (storeLower.includes('palacio')) return '/assets/giftTable/palacio-logo.png';
    if (storeLower.includes('sears')) return '/assets/giftTable/sears_logo.jpg';
    if (storeLower.includes('uniko') || storeLower.includes('efectivo')) return '/assets/giftTable/logo_uniko.webp';
    if (storeLower.includes('amazon')) return '/assets/giftTable/logo-amazon.png';
    if (storeLower.includes('mercado')) return '/assets/giftTable/mercado-libre-logo.png';
    return img;
  }

  getCustomAnswer(question: RsvpCustomQuestion): string | boolean {
    const key = this.getQuestionKey(question);
    const val = this.customAnswers[key];
    if (val !== undefined) return val;
    return question.type === 'boolean' ? false : '';
  }

  setCustomAnswer(question: RsvpCustomQuestion, value: any): void {
    const key = this.getQuestionKey(question);
    this.customAnswers[key] = value;
  }

  getQuestionKey(question: RsvpCustomQuestion): string {
    return question.key || question.label.toLowerCase().replace(/[^a-z0-9]/g, '_');
  }

  getTimelineIcon(item: any): string {
    const title = (item.title || '').toLowerCase();
    if (title.includes('ceremonia') || title.includes('iglesia') || title.includes('misa')) return 'church';
    if (title.includes('recep') || title.includes('bienvenida') || title.includes('aperitivo')) return 'cocktail';
    if (title.includes('cena') || title.includes('banquete') || title.includes('pranzo')) return 'utensils';
    if (title.includes('brindis') || title.includes('torta')) return 'glass';
    if (title.includes('vals') || title.includes('baile')) return 'music';
    if (title.includes('fiesta') || title.includes('dj')) return 'sparkles';
    return 'clock';
  }

  addToGoogleCalendar(): void {
    const dateStr = this.event?.date;
    if (!dateStr) return;
    const d = new Date(dateStr);
    const start = d.toISOString().replace(/-|:|\.\d\d\d/g, '');
    const end = new Date(d.getTime() + 4 * 60 * 60 * 1000).toISOString().replace(/-|:|\.\d\d\d/g, '');
    const title = encodeURIComponent(this.event?.title || 'Il Nostro Matrimonio');
    const details = encodeURIComponent(this.invitation?.content?.message || 'Celebra con nosotros nuestra boda');
    const loc = encodeURIComponent(this.displayLocations[0]?.address || '');
    const url = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${title}&dates=${start}/${end}&details=${details}&location=${loc}`;
    window.open(url, '_blank');
  }

  shareOnWhatsApp(): void {
    const url = encodeURIComponent(window.location.href);
    const text = encodeURIComponent(`¡Estás cordialmente invitado a celebrar nuestra boda! Descubre los detalles aquí: `);
    window.open(`https://api.whatsapp.com/send?text=${text}${url}`, '_blank');
  }

  get guestQrUrl(): string {
    if (!this.isGuestConfirmed || !this.planAllowsPassQr) return '';
    const value = this.verifiedGuest?.checkInCode || this.verifiedGuest?.qrCode || '';
    if (!value) return '';
    if (value.startsWith('http://') || value.startsWith('https://') || value.startsWith('data:')) {
      return value;
    }
    return `https://api.qrserver.com/v1/create-qr-code/?size=260x260&data=${encodeURIComponent(value)}`;
  }

  get guestAttendanceStatus(): string {
    const s = (this.verifiedGuest as any)?.rsvpStatus || (this.verifiedGuest as any)?.status;
    if (s === 'confirmed') return 'Ya confirmaste';
    if (s === 'declined') return 'No asistirá';
    return 'Aún no confirmas';
  }


  get isGuestConfirmed(): boolean {
    const s = (this.verifiedGuest as any)?.rsvpStatus || (this.verifiedGuest as any)?.status;
    return s === 'confirmed';
  }

  get planAllowsPassQr(): boolean {
    const pf = (this.invitation as any)?.planFeatures;
    if (!pf) return true;
    return Boolean(pf.qrCheckIn || pf.vipPasses);
  }

}
