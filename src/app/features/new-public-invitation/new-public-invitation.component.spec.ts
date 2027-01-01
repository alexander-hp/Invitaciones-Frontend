import { fakeAsync, tick } from '@angular/core/testing';
import { convertToParamMap } from '@angular/router';
import { of, throwError } from 'rxjs';
import { draftPreviewUrl } from '../../core/draft-preview';
import { NewPublicInvitationComponent } from './new-public-invitation.component';
import { NewPublicInvitationEnvelopeCardsComponent } from './templates/envelope-cards/new-public-invitation-envelope-cards.component';

describe('NewPublicInvitationComponent public loading', () => {
  const route = {
    snapshot: {
      paramMap: convertToParamMap({ slug: 'invitacion-prueba' }),
      queryParamMap: convertToParamMap({})
    }
  };

  it('keeps the configured PIN, registration and pass limits when a template changes the access design', () => {
    const component = new NewPublicInvitationComponent(route as any, {} as any, {} as any, {} as any, {} as any, {} as any);
    component.accessGateData = { template: 'template-boda-jardin-imperial', accessScreen: {
      requirePin: true, allowSelfRegistration: true, selfRegMaxGuests: 2
    } };
    expect(component.accessRequirePin).toBeTrue();
    expect(component.accessAllowSelfRegistration).toBeTrue();
    expect(component.accessPassOptions).toEqual([1, 2]);
    component.accessGateData = { accessScreen: { allowSelfRegistration: false } };
    expect(component.accessAllowSelfRegistration).toBeFalse();
    expect(component.accessPassOptions).toEqual([1]);
  });

  it('offers the carousel pass only after confirmation and with an eligible plan', () => {
    const cards = new NewPublicInvitationEnvelopeCardsComponent();
    const download = spyOn(cards.downloadPass, 'emit');
    cards.invitation = { content: {}, planFeatures: { qrCheckIn: false, vipPasses: false } } as any;
    cards.verifiedGuest = { id: 'test', status: 'confirmed' } as any;
    expect(cards.canUsePass).toBeFalse();
    expect(cards.guestQrUrl).toBe('');
    cards.triggerDownloadPass();
    cards.invitation = { content: {}, planFeatures: { qrCheckIn: true, vipPasses: true } } as any;
    cards.verifiedGuest = { id: 'test', status: 'pending' } as any;
    cards.triggerDownloadPass();
    expect(download).not.toHaveBeenCalled();
    cards.verifiedGuest = { id: 'test', status: 'confirmed' } as any;
    expect(cards.canUsePass).toBeTrue();
    cards.triggerDownloadPass();
    expect(download).toHaveBeenCalledTimes(1);
  });

  afterEach(() => {
    localStorage.removeItem('invitaciones_token');
    sessionStorage.removeItem('kyndra_guest_session_invitacion-prueba');
  });

  it('does not replace an unpublished public invitation with an owner draft', () => {
    localStorage.setItem('invitaciones_token', 'owner-session');
    const api = {
      getPublicInvitation: jasmine.createSpy().and.returnValue(throwError(() => ({ status: 404, error: { message: 'No publicada' } }))),
      listInvitations: jasmine.createSpy()
    };
    const component = new NewPublicInvitationComponent(route as any, api as any, {} as any, {} as any, {} as any, {} as any);

    component.load();

    expect(component.invitation).toBeUndefined();
    expect(component.error).toBe('No publicada');
    expect(api.listInvitations).not.toHaveBeenCalled();
  });

  it('loads an unpublished visual preview by id without needing a public slug', () => {
    const draft = { id: 'abc', content: { template: 'visual-builder' } };
    const preview = {snapshot:{paramMap:convertToParamMap({draftId:'abc'}), queryParamMap:convertToParamMap({mode:'visual'})}};
    const api = {getDraftPreview:jasmine.createSpy().and.returnValue(of({invitation:draft}))};
    const component = new NewPublicInvitationComponent(preview as any, api as any, {} as any, {} as any, {} as any, {} as any);
    const apply = spyOn<any>(component, 'applyInvitation');
    component.load();
    expect(component.isPreviewMode).toBeTrue();
    expect(api.getDraftPreview).toHaveBeenCalledWith('abc', true);
    expect(apply).toHaveBeenCalledWith(draft, 'abc');
  });

  it('never falls back to a public invitation when a text preview is denied', () => {
    const url = new URL(draftPreviewUrl('abc',{mode:'texts',tpl:'jardin',page:'Textos'}), location.origin);
    expect(url.pathname).toBe('/new/invitations/abc/preview');
    expect(url.searchParams.has('clean')).toBeFalse();
    const preview = {snapshot:{paramMap:convertToParamMap({draftId:'abc'}), queryParamMap:convertToParamMap({mode:'texts'})}};
    const api = {getDraftPreview:jasmine.createSpy().and.returnValue(throwError(() => ({status:404}))), getPublicInvitation:jasmine.createSpy()};
    const component = new NewPublicInvitationComponent(preview as any, api as any, {} as any, {} as any, {} as any, {markForCheck:()=>{}} as any);
    component.load();
    expect(api.getDraftPreview).toHaveBeenCalledWith('abc', false);
    expect(api.getPublicInvitation).not.toHaveBeenCalled();
    expect(component.loading).toBeFalse();
    expect(component.error).toContain('borrador');
  });

  it('keeps draft form submissions out of real guest activity even with guest simulation off', () => {
    const preview = {snapshot:{paramMap:convertToParamMap({draftId:'abc'}), queryParamMap:convertToParamMap({})}};
    const component = new NewPublicInvitationComponent(preview as any, {} as any, {} as any, {} as any, {} as any, {} as any);
    component.invitation = {id:'abc',slug:'demo',content:{}} as any;
    component.selfRegName = 'Prueba';
    component.selfRegEmail = 'qa@example.test';
    component.submitAccessSelfRegistration();
    expect(component.selfRegSubmitted).toBeTrue();
    component.dedication.message = 'Prueba';
    component.submitDedication();
    component.selectedAlbumFile = new File([], 'qa.jpg');
    component.uploadAlbumPhoto();
    component.songRequest.title = 'Prueba';
    component.submitSongRequest();
    expect(component.albumMessage).toContain('Modo prueba');
    expect(component.dedicationMessage).toContain('Modo prueba');
    expect(component.songRequestMessage).toContain('Modo prueba');
  });

  it('shows a contact gate without loading restricted content', () => {
    const api = { getPublicInvitation: jasmine.createSpy().and.returnValue(throwError(() => ({ status: 401 }))) };
    const component = new NewPublicInvitationComponent(route as any, api as any, {} as any, {} as any, {} as any, {} as any);

    component.load();

    expect(component.accessRequired).toBeTrue();
    expect(component.invitation).toBeUndefined();
  });

  it('shows a fallback music control when a visual design has no main music button', () => {
    const component = new NewPublicInvitationComponent(route as any, {} as any, {} as any, {} as any, {} as any, {} as any);
    component.invitation = {
      id: 'invitation-1', slug: 'invitacion-prueba', event: 'event-1', status: 'published',
      content: {
        template: 'visual-builder', musicUrl: 'https://example.test/music.mp3',
        visualDesign: { version: 2, active: true, mode: 'advanced', sections: [
          { id: 'hero', type: 'hero', enabled: true, layout: 'canvas', height: 640, layers: [] }
        ] }
      }
    } as any;

    expect(component.showVisualMusicFallback()).toBeTrue();
    const visualDesign = component.invitation?.content?.visualDesign;
    visualDesign!.sections[0].layers.push({
      id: 'music', type: 'audio', binding: 'music.toggle', x: 80, y: 80, width: 12, height: 12
    });
    expect(component.showVisualMusicFallback()).toBeFalse();
  });

  it('only requests dedications for a published invitation and keeps the guest session', () => {
    const list = jasmine.createSpy().and.returnValue(of({ dedications: [{ message: 'Hola' }] }));
    const component = new NewPublicInvitationComponent(route as any, {listPublicInvitationDedications:list} as any,
      {} as any, {} as any, {} as any, {} as any);
    component.invitation = { status:'draft', slug:'ejemplo', content:{} } as any;
    (component as any).guestSessionToken = 'qa';
    component.loadDedications();
    component.invitation!.status = 'unpublished';
    component.loadDedications();
    expect(list).not.toHaveBeenCalled();
    component.invitation!.status = 'published';
    component.loadDedications();
    expect(list).toHaveBeenCalledOnceWith('ejemplo', 'qa');
    expect(component.dedications.length).toBe(1);
    component.invitation!.content.dedicationSettings = { enabled:false } as any;
    component.loadDedications();
    expect(component.dedications).toEqual([]);
    expect(list).toHaveBeenCalledTimes(1);
  });

  function musicPlayer() {
    const component = new NewPublicInvitationComponent(route as any, {} as any, {} as any, {} as any, {} as any, {} as any);
    spyOnProperty(component, 'isEmbeddedOrPreview', 'get').and.returnValue(false);
    component.invitation = { content: {
      musicUrl: 'assets/general.mp3', sectionMusic: { story: 'assets/story.mp3' },
      sectionMusicCues: { story: { startSeconds: 12, endSeconds: 25 } },
      musicSettings: { sectionChangeMode: 'automatic' }
    } } as any;
    const audio = {
      play: jasmine.createSpy().and.returnValue(Promise.resolve()),
      pause: jasmine.createSpy(), load: jasmine.createSpy(), readyState: 1,
      src: 'https://example.test/assets/general.mp3', currentTime: 32
    };
    (component as any).audioRef = audio;
    component.currentPlayingTrackUrl = 'assets/general.mp3';
    component.isPlayingMusic = true;
    return { component, audio };
  }

  it('does not toggle music again on opening or override a pause or manual playback', () => {
    const {component} = musicPlayer();
    const play = spyOn(component, 'playTrackUrl');
    spyOnProperty(component, 'requiresGuestValidation', 'get').and.returnValue(false);
    component.playOpeningMusic();
    component.isPlayingMusic = false;
    component.invitation!.content.musicSettings!.playbackMode = 'manual';
    component.playOpeningMusic();
    expect(play).not.toHaveBeenCalled();
    component.invitation!.content.musicSettings!.playbackMode = 'first_interaction';
    component.playOpeningMusic();
    expect(play).toHaveBeenCalledTimes(1);
    component.isPlayingMusic = true;
    component.toggleMusic();
    component.playOpeningMusic();
    expect(play).toHaveBeenCalledTimes(1);
  });

  it('keeps the general track position and skips transient sections', fakeAsync(() => {
    const { component, audio } = musicPlayer();
    component.onSectionFocusChange('story');
    component.onSectionFocusChange('locations');
    tick(500);
    expect(audio.load).not.toHaveBeenCalled();
    expect(audio.currentTime).toBe(32);
    component.onSectionFocusChange('story');
    tick(500);
    expect(audio.src).toBe('assets/story.mp3');
    expect(audio.currentTime).toBe(12);
    expect(audio.play).toHaveBeenCalledTimes(1);
  }));

  it('gives pause priority over a pending automatic switch and late play results', fakeAsync(() => {
    const { component, audio } = musicPlayer();
    component.onSectionFocusChange('story');
    component.toggleMusic();
    tick(500);
    expect(audio.play).not.toHaveBeenCalled();
    expect(component.isPlayingMusic).toBeFalse();
    component.toggleMusic();
    tick(0);
    expect(audio.src).toBe('assets/story.mp3');
    component.playTrackUrl('assets/general.mp3', true);
    component.toggleMusic();
    tick(0);
    expect(component.isPlayingMusic).toBeFalse();
  }));

  it('does not switch a manual track on pause or resume', fakeAsync(() => {
    const { component, audio } = musicPlayer();
    component.invitation!.content.musicSettings!.sectionChangeMode = 'manual';
    component.onSectionFocusChange('story');
    component.toggleMusic();
    component.toggleMusic();
    tick(500);
    expect(audio.load).not.toHaveBeenCalled();
    expect(audio.currentTime).toBe(32);
    component.toggleSectionMusic('story');
    tick(0);
    expect(audio.currentTime).toBe(12);
  }));

  it('preloads the configured YouTube track into the global player', () => {
    const component = new NewPublicInvitationComponent(route as any, {} as any, {} as any, {} as any, {} as any, {} as any);
    const container = document.createElement('div');
    container.id = 'nw-pub-yt-player';
    document.body.appendChild(container);
    const previousYt = (window as any).YT;
    let playerOptions: any;
    (window as any).YT = { Player: class {
      constructor(_id: string, options: any) { playerOptions = options; }
    } };
    (component as any).currentPlayingTrackUrl = 'https://www.youtube.com/watch?v=wC7IH002Ypk';

    (component as any).createYouTubePlayer();

    expect(playerOptions.videoId).toBe('wC7IH002Ypk');
    const player = (component as any).ytPlayer;
    player.pauseVideo = jasmine.createSpy();
    player.playVideo = jasmine.createSpy();
    component.isPlayingMusic = true;
    component.toggleMusic();
    playerOptions.events.onStateChange({data: 1});
    playerOptions.events.onStateChange({data: 0});
    expect(component.isPlayingMusic).toBeFalse();
    expect(player.pauseVideo).toHaveBeenCalled();
    expect(player.playVideo).not.toHaveBeenCalled();
    container.remove();
    (window as any).YT = previousYt;
  });

  it('starts music on pointerdown without toggling it again on the following click', () => {
    const component = new NewPublicInvitationComponent(route as any, {} as any, {} as any, {} as any, {} as any, {} as any);
    const toggleSpy = spyOn(component, 'toggleMusic');

    component.activateMusicOnPointerDown({ button: 0 } as PointerEvent);
    component.activateMusicOnClick({ detail: 1 } as MouseEvent);

    expect(toggleSpy).toHaveBeenCalledTimes(1);

    component.activateMusicOnClick({ detail: 0 } as MouseEvent);
    expect(toggleSpy).toHaveBeenCalledTimes(2);
  });

  it('keeps a YouTube music control unavailable until the player is ready', () => {
    const component = new NewPublicInvitationComponent(route as any, {} as any, {} as any, {} as any, {} as any, {} as any);
    component.invitation = {
      content: { musicUrl: 'https://www.youtube.com/watch?v=wC7IH002Ypk' }
    } as any;

    expect(component.isMusicControlReady()).toBeFalse();
    (component as any).isYtReady = true;
    expect(component.isMusicControlReady()).toBeTrue();
  });

  it('waits for an allowed gesture after blocked autoplay without duplicating a pending start', fakeAsync(() => {
    const { component, audio } = musicPlayer();
    const player = component as any;
    component.isPlayingMusic = false;
    let blocked = true;
    audio.play.and.callFake(() => blocked ? Promise.reject(new DOMException('blocked', 'NotAllowedError')) : Promise.resolve());
    player.setupFirstInteractionPlayback();
    const interact = () => player.firstInteractionHandler({target: document.body});
    try {
      player.startHtmlAudio();
      tick();
      interact();
      tick();
      expect(component.isPlayingMusic).toBeFalse();
      blocked = false;
      interact();
      interact();
      component.playOpeningMusic();
      tick();
      expect(audio.play).toHaveBeenCalledTimes(3);
      expect(component.isPlayingMusic).toBeTrue();
      expect(player.firstInteractionHandler).toBeUndefined();
      component.toggleMusic();
      component.playOpeningMusic();
      expect(component.isPlayingMusic).toBeFalse();
      expect(audio.play).toHaveBeenCalledTimes(3);
    } finally {
      player.removeFirstInteractionPlayback();
    }
  }));

  it('waits for a verified guest before starting after access', () => {
    const { component } = musicPlayer();
    component.invitation!.accessMode = 'guest_list';
    component.invitation!.content.musicSettings!.playbackMode = 'after_access';
    expect((component as any).shouldAutoplayMusic()).toBeFalse();
    component.verifiedGuest = {name:'QA'} as any;
    expect((component as any).shouldAutoplayMusic()).toBeTrue();
  });

  it('attempts background music automatically unless playback is manual', () => {
    const component = new NewPublicInvitationComponent(route as any, {} as any, {} as any, {} as any, {} as any, {} as any);
    spyOnProperty(component, 'isEmbeddedOrPreview', 'get').and.returnValue(false);
    component.invitation = {
      content: {
        musicUrl: 'https://example.test/music.mp3',
        sectionSettings: { backgroundMusic: true },
        musicSettings: { playbackMode: 'first_interaction' }
      }
    } as any;

    expect((component as any).shouldAutoplayMusic()).toBeTrue();
    component.invitation!.content!.musicSettings!.playbackMode = 'manual';
    expect((component as any).shouldAutoplayMusic()).toBeFalse();
    component.invitation!.content!.sectionSettings!.backgroundMusic = false;
    expect((component as any).shouldAutoplayMusic()).toBeFalse();
  });

  it('initializes previewDevice from query param and switches between devices', () => {
    const previewRoute = {
      snapshot: {
        paramMap: convertToParamMap({ slug: 'invitacion-prueba' }),
        queryParamMap: convertToParamMap({ preview: 'true', device: 'tablet' })
      }
    };
    const api = {
      getInvitationPreview: jasmine.createSpy().and.returnValue(throwError(() => ({}))),
      getPublicInvitation: jasmine.createSpy().and.returnValue(throwError(() => ({})))
    };
    const component = new NewPublicInvitationComponent(previewRoute as any, api as any, {} as any, {} as any, {} as any, {} as any);
    component.ngOnInit();

    expect(component.isPreviewMode).toBeTrue();
    expect(component.previewDevice).toBe('tablet');

    component.setPreviewDevice('mobile');
    expect(component.previewDevice).toBe('mobile');

    component.setPreviewDevice('desktop');
    expect(component.previewDevice).toBe('desktop');
  });

  it('computes ambient theme color from visual design theme or template fallbacks', () => {
    const component = new NewPublicInvitationComponent(route as any, {} as any, {} as any, {} as any, {} as any, {} as any);
    component.invitation = {
      content: {
        visualDesign: {
          theme: { backgroundColor: '#5c0d18' }
        }
      }
    } as any;

    expect(component.ambientThemeColor).toBe('#5c0d18');
  });
});

