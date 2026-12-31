import { AfterViewInit, ChangeDetectorRef, Component, EventEmitter, Input, OnChanges, OnDestroy, Output } from '@angular/core';
import { InvitationModel } from '../../../../core/models';

const SECTION_KEYS = new Set([
  'story', 'locations', 'itinerary', 'dressCode', 'rsvp',
  'giftRegistry', 'digitalEnvelope', 'lodging', 'gallery',
  'guestAlbum', 'dedications', 'songRequests'
]);

@Component({
  selector: 'app-section-music-prompt',
  template: `
    <div *ngIf="isManualSectionChange && visibleSectionKey && !isCurrentSectionPlaying" class="vel-smp-wrap" [ngStyle]="anchorStyle" role="region" aria-label="Música de esta sección">
      <div class="vel-smp-pill">
        <button type="button" class="vel-smp-action" (click)="onToggle()">
          <span>▶ Reproducir canción de la sección</span>
        </button>
        <button type="button" class="vel-smp-close" (click)="dismiss()" aria-label="Cerrar" title="Seguir con la canción actual">✕</button>
      </div>
    </div>
  `,
  styles: [`
    .vel-smp-wrap {
      position: fixed;
      bottom: 74px;
      right: 20px;
      z-index: 120;
      max-width: calc(100vw - 36px);
      animation: velSmpPop 0.22s cubic-bezier(0.22, 1, 0.36, 1) forwards;
    }
    @keyframes velSmpPop {
      from { opacity: 0; transform: translateY(6px) scale(0.95); }
      to { opacity: 1; transform: translateY(0) scale(1); }
    }
    .vel-smp-pill {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 4px 6px 4px 12px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.94);
      color: #1c1917;
      border: 1px solid rgba(180, 148, 78, 0.45);
      box-shadow: 0 8px 22px rgba(0, 0, 0, 0.14);
      backdrop-filter: blur(8px);
      font-family: system-ui, -apple-system, sans-serif;
    }
    .vel-smp-pill.playing {
      background: rgba(24, 24, 27, 0.9);
      color: #fafaf9;
      border-color: rgba(212, 175, 55, 0.55);
    }
    .vel-smp-action {
      border: none;
      background: transparent;
      color: inherit;
      font-size: 0.76rem;
      font-weight: 600;
      letter-spacing: 0.01em;
      cursor: pointer;
      padding: 3px 4px;
      white-space: nowrap;
    }
    .vel-smp-close {
      border: none;
      background: transparent;
      color: inherit;
      opacity: 0.6;
      cursor: pointer;
      font-size: 0.72rem;
      line-height: 1;
      padding: 4px 6px;
      border-radius: 999px;
    }
    .vel-smp-close:hover {
      opacity: 1;
      background: rgba(128, 128, 128, 0.16);
    }
  `]
})
export class SectionMusicPromptComponent implements AfterViewInit, OnChanges, OnDestroy {
  @Input() invitation?: InvitationModel;
  @Input() isPlayingMusic = false;
  @Input() currentPlayingTrackUrl = '';
  @Output() toggleSectionMusic = new EventEmitter<string>();

  visibleSectionKey = '';
  anchorStyle: Record<string, string> = { bottom: '74px', right: '20px', top: 'auto' };

  private rafId = 0;
  private clickTimer?: ReturnType<typeof setTimeout>;
  private dismissedSections = new Set<string>();
  private boundOnScroll = () => this.scheduleDetect();
  private boundOnInteract = () => {
    this.scheduleDetect();
    if (this.clickTimer) clearTimeout(this.clickTimer);
    this.clickTimer = setTimeout(() => this.scheduleDetect(), 360);
  };

  constructor(private cdr: ChangeDetectorRef) { }

  ngAfterViewInit(): void {
    if (typeof window === 'undefined') return;
    window.addEventListener('scroll', this.boundOnScroll, { passive: true });
    document.addEventListener('scroll', this.boundOnScroll, { passive: true, capture: true });
    document.addEventListener('click', this.boundOnInteract, { passive: true, capture: true });
    document.addEventListener('touchend', this.boundOnInteract, { passive: true, capture: true });
    document.addEventListener('keyup', this.boundOnInteract, { passive: true, capture: true });
    window.addEventListener('resize', this.boundOnScroll, { passive: true });
    this.scheduleDetect();
  }

  ngOnChanges(): void {
    if (!this.isMusicEnabled) {
      this.visibleSectionKey = '';
    } else {
      this.scheduleDetect();
    }
  }

  ngOnDestroy(): void {
    if (typeof window !== 'undefined') {
      window.removeEventListener('scroll', this.boundOnScroll);
      document.removeEventListener('scroll', this.boundOnScroll, { capture: true } as any);
      document.removeEventListener('click', this.boundOnInteract, { capture: true } as any);
      document.removeEventListener('touchend', this.boundOnInteract, { capture: true } as any);
      document.removeEventListener('keyup', this.boundOnInteract, { capture: true } as any);
      window.removeEventListener('resize', this.boundOnScroll);
      if (this.rafId) cancelAnimationFrame(this.rafId);
      if (this.clickTimer) clearTimeout(this.clickTimer);
    }
  }

  get isMusicEnabled(): boolean {
    const s = this.invitation?.content?.sectionSettings as Record<string, boolean> | undefined;
    if (!s) return true;
    return s['music'] !== false && s['backgroundMusic'] !== false;
  }

  get isManualSectionChange(): boolean {
    return this.invitation?.content?.musicSettings?.sectionChangeMode === 'manual';
  }

  get isCurrentSectionPlaying(): boolean {
    if (!this.isPlayingMusic || !this.visibleSectionKey) return false;
    const url = this.getSectionUrl(this.visibleSectionKey);
    return Boolean(url && this.currentPlayingTrackUrl === url);
  }

  private getSectionUrl(sectionKey: string): string {
    const sm = this.invitation?.content?.sectionMusic as any;
    if (sm && typeof sm === 'object') {
      if (typeof sm.get === 'function') {
        const val = sm.get(sectionKey);
        if (val) return String(val).trim();
      } else if (sm[sectionKey]) {
        return String(sm[sectionKey]).trim();
      }
    }
    const list = (this.invitation?.content as any)?.sectionMusicList || [];
    const item = list.find((m: any) => m.sectionKey === sectionKey);
    return item?.audioUrl ? String(item.audioUrl).trim() : '';
  }

  private scheduleDetect(): void {
    if (typeof window === 'undefined' || this.rafId) return;
    this.rafId = requestAnimationFrame(() => {
      this.rafId = 0;
      this.detectActiveSection();
    });
  }

  private detectActiveSection(): void {
    if (!this.isMusicEnabled) {
      if (this.visibleSectionKey) {
        this.visibleSectionKey = '';
        this.cdr.markForCheck();
      }
      return;
    }

    const vh = window.innerHeight || 800;
    const vw = window.innerWidth || 1200;
    const anchorY = vh * 0.42;
    const anchorX = vw * 0.5;
    const nodes = Array.from(document.querySelectorAll<HTMLElement>('[data-section-key]'));

    let matchedKey = '';
    for (const el of nodes) {
      const key = el.getAttribute('data-section-key') || '';
      if (!SECTION_KEYS.has(key)) continue;
      const rect = el.getBoundingClientRect();
        if (rect.height <= 0 || rect.width <= 0) continue;
        if (rect.left <= anchorX && rect.right >= anchorX && rect.top <= anchorY && rect.bottom >= anchorY) {
          matchedKey = key;
          break;
        }
      }

      if (!matchedKey) {
        if (this.visibleSectionKey) {
          this.visibleSectionKey = '';
          this.cdr.markForCheck();
        }
        return;
      }

      const url = this.getSectionUrl(matchedKey);
      if (!url || this.dismissedSections.has(matchedKey)) {
        if (this.visibleSectionKey) {
          this.visibleSectionKey = '';
          this.cdr.markForCheck();
        }
        return;
      }

      if (this.visibleSectionKey !== matchedKey) {
        this.visibleSectionKey = matchedKey;
        this.updateAnchorPosition(vh);
        this.cdr.markForCheck();
      }
    }

  private updateAnchorPosition(vh: number): void {
    const btn = document.querySelector<HTMLElement>(
      '[class*="audio-floating"], [class*="audio-btn"], .nw-pub-audio-toggle, .md-music-btn'
    );
    if (!btn) {
      this.anchorStyle = { bottom: '74px', right: '20px', top: 'auto' };
      return;
    }
    const rect = btn.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const rightGap = Math.max(14, Math.round(window.innerWidth - rect.right));
    if (rect.top < vh / 2) {
      this.anchorStyle = {
        top: `${Math.round(rect.bottom + 8)}px`,
        right: `${rightGap}px`,
        bottom: 'auto'
      };
    } else {
      this.anchorStyle = {
        bottom: `${Math.round(vh - rect.top + 8)}px`,
        right: `${rightGap}px`,
        top: 'auto'
      };
    }
  }

  onToggle(): void {
    if (!this.visibleSectionKey) return;
    const key = this.visibleSectionKey;
    this.dismissedSections.add(key);
    this.visibleSectionKey = '';
    this.toggleSectionMusic.emit(key);
    this.cdr.markForCheck();
  }

  dismiss(): void {
    if (this.visibleSectionKey) {
      this.dismissedSections.add(this.visibleSectionKey);
      this.visibleSectionKey = '';
      this.cdr.markForCheck();
    }
  }
}
