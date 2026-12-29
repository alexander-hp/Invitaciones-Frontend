import { Component, EventEmitter, Input, OnChanges, OnDestroy, Output } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { formatCue } from '../../../../audio-clock.component';
import { resolveVisualMediaSource } from '../../../../shared/components/visual-invitation-renderer/visual-media-source';

export function musicSource(raw: string) {
  const value = raw.trim();
  if (/\s/.test(value) || /https?:\/\/.*https?:\/\//i.test(value)) return undefined;
  const media = resolveVisualMediaSource(value);
  if (media.provider === 'spotify' && media.embedUrl) {
    return { provider: 'Spotify', url: media.embedUrl.replace('/embed/', '/'), embed: media.embedUrl };
  }
  let url: URL;
  try { url = new URL(value); } catch { return undefined; }
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) return undefined;
  if (/(^|\.)(youtube\.com|youtube-nocookie\.com|youtu\.be)$/.test(url.hostname)) {
    const id = media.embedUrl?.match(/\/embed\/([\w-]{11})\?/)?.[1];
    if (!id) return undefined;
    return { provider: 'YouTube', url: 'https://www.youtube.com/watch?v=' + id, id };
  }
  if (media.provider !== 'direct' || /(^|\.)(spotify\.com|spotify\.link)$/.test(url.hostname)) return undefined;
  return { provider: 'Archivo', url: value };
}

@Component({
  selector: 'app-editor-audio-preview',
  templateUrl: './editor-audio-preview.component.html',
  styleUrls: ['./editor-audio-preview.component.css']
})
export class EditorAudioPreviewComponent implements OnChanges, OnDestroy {
  @Input() url = '';
  @Input() start = 0;
  @Input() end?: number;
  @Input() volume = 0.7;
  @Input() active = false;
  @Output() listen = new EventEmitter<boolean>();
  @Output() remove = new EventEmitter<void>();
  source?: ReturnType<typeof musicSource>;
  title = '';
  image = '';
  error = '';
  player?: SafeResourceUrl;
  format = formatCue;
  private request?: AbortController;
  private previous = '';

  constructor(private sanitizer: DomSanitizer) {}

  ngOnChanges(): void {
    if (this.previous !== this.url) {
      this.previous = this.url;
      this.request?.abort();
      this.source = musicSource(this.url);
      this.image = '';
      this.title = '';
      if (this.source?.id) {
        this.image = 'https://i.ytimg.com/vi/' + this.source.id + '/hqdefault.jpg';
        this.title = 'Video ' + this.source.id;
        this.metadata('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent(this.source.url));
      } else if (this.source?.embed) {
        this.title = 'Contenido de Spotify';
        this.metadata('https://open.spotify.com/oembed?url=' + encodeURIComponent(this.source.url));
      } else if (this.source || /^(?:\/)?assets\//.test(this.url)) {
        this.source = { provider: 'Archivo', url: this.url };
        const file = this.url.split(/[?#]/)[0].split('/').pop() || 'Audio';
        try { this.title = decodeURIComponent(file); } catch { this.title = 'Audio'; }
      }
    }
    this.error = '';
    this.player = undefined;
    if (!this.active || !this.source) return;
    const embed = this.source.id
      ? resolveVisualMediaSource(this.source.url, this.start, this.end).embedUrl + '&autoplay=1'
      : this.source.embed;
    // Only embed URLs constructed by the provider resolver, never the pasted URL.
    if (embed) this.player = this.sanitizer.bypassSecurityTrustResourceUrl(embed);
  }

  private async metadata(url: string): Promise<void> {
    const request = this.request = new AbortController();
    const timer = setTimeout(() => request.abort(), 6500);
    try {
      const response = await fetch(url, { signal: request.signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
      if (!response.ok) return;
      const data = await response.json();
      if (request.signal.aborted) return;
      if (typeof data.title === 'string' && data.title.trim()) this.title = data.title;
      if (this.source?.embed && /^https:\/\/[\w.-]+\.(?:scdn\.co|spotifycdn\.com)\//.test(data.thumbnail_url)) {
        this.image = data.thumbnail_url;
      }
    } catch {
      // Metadata is optional: keep the provider and the manual preview available.
    } finally { clearTimeout(timer); }
  }

  prepare(audio: HTMLAudioElement): void {
    if (this.start >= audio.duration) {
      this.error = 'El inicio supera la duración del audio.';
      return;
    }
    this.error = '';
    audio.volume = this.volume;
    audio.currentTime = this.start;
    void audio.play().catch(() => { /* Native controls remain available. */ });
  }

  limit(audio: HTMLAudioElement): void {
    if (!audio.paused && !audio.seeking && audio.currentTime + 0.1 < this.start) {
      audio.pause();
      this.error = 'No se pudo iniciar en el minuto elegido. Prueba desde 00:00 o cambia el archivo.';
      return;
    }
    if (this.end != null && this.end > this.start && audio.currentTime >= this.end) {
      audio.pause();
      audio.currentTime = this.start;
    }
  }

  ngOnDestroy(): void { this.request?.abort(); }
}
