import { EditorAssetsTabComponent } from './editor-assets-tab.component';
import { EditorAudioPreviewComponent, musicSource } from './editor-audio-preview.component';

describe('Audio del editor', () => {
  it('normaliza YouTube incluso con shorts o enlaces compartidos y rechaza identificadores incompletos', () => {
    for (const url of ['https://youtu.be/abcdefghijk?t=10', 'https://www.youtube.com/shorts/abcdefghijk']) {
      expect(musicSource(url)?.url).toBe('https://www.youtube.com/watch?v=abcdefghijk');
    }
    for (const url of ['', 'javascript:alert(1)', 'https://youtube.com/watch?v=abc', 'https://open.spotify.com/',
      'https://media.example.test/music.wavhttps://youtube.com/watch?v=abcdefghijk']) {
      expect(musicSource(url)).toBeUndefined();
    }
  });

  it('conserva el archivo firmado y genera solo reproductores Spotify del dominio oficial', () => {
    const direct = 'https://media.example.test/audio.mp3?sig=abc';
    expect(musicSource(direct)?.url).toBe(direct);
    expect(musicSource('spotify:track:abcdefghijk')?.embed).toBe('https://open.spotify.com/embed/track/abcdefghijk');
    expect(musicSource('https://open.spotify.com/intl-es/track/abcdefghijk?si=xyz')?.url)
      .toBe('https://open.spotify.com/track/abcdefghijk');
  });

  it('notifica al aplicar o editar tiempos, conserva la pista anterior ante un error y separa las secciones', () => {
    const tab = new EditorAssetsTabComponent();
    tab.invitation = {content:{musicUrl:'anterior'}} as any;
    const notify = spyOn(tab.musicChanged, 'emit');
    tab.openUrlInput('global');
    tab.tempInputUrl = 'inválido';
    tab.saveUrlInput();
    expect(tab.invitation.content.musicUrl).toBe('anterior');
    expect(notify).not.toHaveBeenCalled();
    tab.tempInputUrl = 'https://youtu.be/abcdefghijk';
    tab.saveUrlInput();
    tab.openUrlInput('story');
    tab.tempInputUrl = 'https://media.example.test/test.wav';
    tab.saveUrlInput();
    tab.setSectionCueNumber('story', 'startSeconds', 15);
    expect(notify).toHaveBeenCalledTimes(3);
    expect(tab.invitation.content.sectionMusic?.['story']).toContain('test.wav');
    expect(tab.invitation.content.musicUrl).toContain('watch?v=abcdefghijk');
    expect(tab.invitation.content.sectionMusicCues?.['story']?.startSeconds).toBe(15);
  });

  it('solo crea el reproductor al pedirlo y respeta el tramo de YouTube', () => {
    spyOn(window, 'fetch').and.returnValue(Promise.resolve(new Response(null, {status:404})));
    const preview = new EditorAudioPreviewComponent({ bypassSecurityTrustResourceUrl:(url:string)=>url } as any);
    preview.url = 'https://youtu.be/abcdefghijk';
    preview.start = 43;
    preview.end = 55;
    preview.ngOnChanges();
    expect(preview.player).toBeUndefined();
    preview.active = true;
    preview.ngOnChanges();
    expect(String(preview.player)).toContain('start=43&end=55');
    preview.active = false;
    preview.ngOnChanges();
    expect(preview.player).toBeUndefined();
    preview.ngOnDestroy();
  });

  it('avisa si el servidor no permite saltar al fragmento elegido', () => {
    const preview = new EditorAudioPreviewComponent({} as any);
    const audio = {currentTime:0, paused:false, seeking:false, pause:jasmine.createSpy()} as any;
    preview.start = 4;
    preview.limit(audio);
    expect(audio.pause).toHaveBeenCalled();
    expect(preview.error).toContain('00:00');
  });

  it('detiene el archivo al final y no reproduce fuera de la duración', () => {
    const preview = new EditorAudioPreviewComponent({} as any);
    const audio = {duration:60,currentTime:0,play:jasmine.createSpy().and.returnValue(Promise.resolve()),pause:jasmine.createSpy()} as any;
    preview.start = 10;
    preview.end = 20;
    preview.prepare(audio);
    expect(audio.currentTime).toBe(10);
    audio.currentTime = 20;
    preview.limit(audio);
    expect(audio.pause).toHaveBeenCalled();
    expect(audio.currentTime).toBe(10);
    preview.start = 62;
    preview.prepare(audio);
    expect(preview.error).toBeTruthy();
    expect(audio.play).toHaveBeenCalledTimes(1);
  });
});
