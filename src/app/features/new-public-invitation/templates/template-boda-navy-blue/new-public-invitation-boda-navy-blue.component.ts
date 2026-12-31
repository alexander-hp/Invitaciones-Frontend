import { resolveMusicTrackTitle } from '../shared/music-track-title.util';
import { calendarDateRange } from '../../../../core/event-date';
import { Component, EventEmitter, Input, OnInit, OnChanges, SimpleChanges, AfterViewInit, OnDestroy, Output, NgZone } from '@angular/core';
import * as AOS from 'aos';
import * as confettiNamespace from 'canvas-confetti';
const confetti: any = (confettiNamespace as any).default || confettiNamespace;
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
  selector: 'app-new-public-invitation-boda-navy-blue',
  templateUrl: './new-public-invitation-boda-navy-blue.component.html',
  styleUrls: ['./new-public-invitation-boda-navy-blue.component.css']
})
export class NewPublicInvitationBodaNavyBlueComponent implements OnInit, OnChanges, AfterViewInit, OnDestroy {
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


  ngOnInit(): void {
    this.refreshMusicTrackTitle();
    if (!this.requiresGuestValidation || this.verifiedGuest) {
      this.envelopeOpened = true;
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (this.verifiedGuest?.name && !this.dedication.publicName) {
      this.dedication.publicName = this.verifiedGuest.name;
    }
    this.refreshMusicTrackTitle();
    if (changes['verifiedGuest'] && this.verifiedGuest) {
      this.envelopeOpened = true;
      if (!this.rsvp.name && this.verifiedGuest.name) {
        this.rsvp.name = this.verifiedGuest.name;
      }
    }
  }

  ngAfterViewInit(): void {
    this.ngZone.runOutsideAngular(() => {
      setTimeout(() => {
        try {
          AOS.init({
          disable: () => typeof window !== 'undefined' && window.location.search.includes('preview=true'),
            duration: 900,
            easing: 'ease-out-cubic',
            once: true,
            offset: 40
          });
        } catch (e) {
          console.warn('AOS init warning', e);
        }
      }, 300);
    });
  }

  ngOnDestroy(): void {}

  // --- AUDIO LOGIC ---
  toggleGlobalMusic(): void {
    this.toggleMusicOutput.emit();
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

  // --- VIP ACCESS / ENVELOPE LOGIC ---
  get requiresGuestValidation(): boolean {
    return !!((this.invitation?.accessMode === 'guest_list' || this.invitation?.accessMode === 'specific_users') && !this.verifiedGuest);
  }

  onOpenEnvelope(): void {
    if (!this.requiresGuestValidation) {
      this.envelopeOpened = true;
      return;
    }

    const val = (this.guestAccessSingleInput || '').trim();
    if (!val) {
      this.error = 'Por favor ingresa tu correo o teléfono.';
      return;
    }

    const isEmail = val.includes('@');
    this.verifyGuestAccessOutput.emit({
      email: isEmail ? val : '',
      phone: !isEmail ? val : ''
    });
  }

  // --- RSVP LOGIC ---
  onSubmitRsvp(): void {
    if (this.rsvp.response === 'confirmed') {
      this.triggerConfetti();
    }
    this.submitRsvpOutput.emit();
  }

  triggerConfetti(): void {
    this.ngZone.runOutsideAngular(() => {
      try {
        confetti({
          particleCount: 75,
          spread: 80,
          origin: { y: 0.6 },
          colors: ['#dfb76c', '#ffffff', '#1e3a8a', '#93c5fd', '#d4af37']
        });
      } catch (err) {
        console.warn('Confetti error', err);
      }
    });
  }

  getQuestionKey(q: RsvpCustomQuestion): string {
    return q.key || q.label.toLowerCase().replace(/[^a-z0-9]/g, '_');
  }

  getCustomAnswer(q: RsvpCustomQuestion): any {
    return this.customAnswers[this.getQuestionKey(q)] ?? '';
  }

  setCustomAnswer(q: RsvpCustomQuestion, val: any): void {
    this.customAnswers[this.getQuestionKey(q)] = val;
  }

  // --- DEDICATIONS ---
  onSubmitDedication(): void {
    if (!this.dedication.publicName.trim() || !this.dedication.message.trim()) return;
    this.submitDedicationOutput.emit({
      publicName: this.dedication.publicName,
      message: this.dedication.message,
      type: 'dedication'
    });
    this.dedication.message = '';
  }

  // --- ALBUM COLECTIVO ---
  onAlbumFileChange(event: any): void {
    const file = event.target?.files?.[0];
    if (file) {
      this.selectedAlbumFile = file;
    }
  }

  uploadSelectedPhoto(): void {
    if (this.selectedAlbumFile) {
      this.uploadPhotoOutput.emit(this.selectedAlbumFile);
      this.selectedAlbumFile = undefined;
    }
  }

  // --- DJ SONG REQUESTS ---
  onSearchSong(): void {
    if (this.songSearchQuery.trim()) {
      this.searchSongOutput.emit(this.songSearchQuery.trim());
    }
  }

  onSelectSong(song: any): void {
    this.selectSongOutput.emit(song);
  }

  onSubmitSongRequest(): void {
    this.requestSongOutput.emit();
  }

  // --- HELPERS ---
  openLightbox(url: string): void {
    this.openLightboxOutput.emit(url);
  }

  copyText(val?: string, type: 'clabe' | 'account' = 'clabe'): void {
    if (!val) return;
    navigator.clipboard.writeText(val).then(() => {
      if (type === 'clabe') {
        this.copiedClabe = true;
        setTimeout(() => this.copiedClabe = false, 2500);
      } else {
        this.copiedAccount = true;
        setTimeout(() => this.copiedAccount = false, 2500);
      }
    });
  }

  addToGoogleCalendar(): void {
    if (!this.event?.date) return;
    const dates = calendarDateRange(this.event.date, this.event.time, 5);
    if (!dates) return;
    const title = encodeURIComponent(this.event.title || 'Nuestra Boda');
    const details = encodeURIComponent(this.invitation?.content?.message || 'Acompáñanos a celebrar nuestro gran día.');
    const loc = encodeURIComponent(this.displayLocations[0]?.address || this.event?.venue?.address || '');
    const url = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${title}&dates=${dates}&details=${details}&location=${loc}`;
    window.open(url, '_blank');
  }

  shareOnWhatsApp(): void {
    const text = encodeURIComponent(`¡Estás invitado a nuestra boda! Entra aquí para ver los detalles: ${window.location.href}`);
    window.open(`https://api.whatsapp.com/send?text=${text}`, '_blank');
  }

  get displayLocations(): InvitationLocation[] {
    if (this.invitation?.content?.locations?.length) {
      return this.invitation.content.locations;
    }
    const venue = this.event?.venue;
    if (venue?.name || venue?.address) {
      return [{
        type: 'Ceremonia & Recepción',
        name: venue.name || '',
        address: venue.address || '',
        mapUrl: venue.mapUrl || ''
      }];
    }
    return [];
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
