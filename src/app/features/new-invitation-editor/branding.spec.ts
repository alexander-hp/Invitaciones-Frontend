import { NO_ERRORS_SCHEMA } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { PlanPermissionsService } from '../../core/plan-permissions.service';
import { EditorContentTabComponent } from './tabs/content/editor-content-tab.component';
import { LiveTemplateComponent } from './live-template.component';
import { NewInvitationEditorComponent } from './new-invitation-editor.component';

describe('Editor plan and branding', () => {
  const permissions = new PlanPermissionsService(null!);

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [FormsModule],
      declarations: [EditorContentTabComponent],
      providers: [{ provide: PlanPermissionsService, useValue: permissions }],
      schemas: [NO_ERRORS_SCHEMA]
    });
  });

  function contentTab(key: string, extra = false) {
    const fixture = TestBed.createComponent(EditorContentTabComponent);
    const tab = fixture.componentInstance;
    tab.invitation = { _id: 'inv', content: { brandLogoUrl: 'logo.png' } } as any;
    const plan = permissions.resolvePlanDefinition(key);
    tab.currentPlan = extra ? { ...plan, limits: { ...plan.limits, whiteLabel: true } } : plan;
    tab.canUseWhiteLabel = permissions.hasFeature(tab.currentPlan, 'white_label');
    fixture.detectChanges();
    return fixture;
  }

  for (const key of ['free', 'essential']) {
    it('waits for an explicit request before offering options on ' + key, () => {
      const prompt = spyOn(permissions, 'openUpgradeModal');
      const fixture = contentTab(key);
      const root: HTMLElement = fixture.nativeElement;
      const details = root.querySelector('.signature-options')!.closest('details')!;
      details.open = true;
      expect(prompt).not.toHaveBeenCalled();
      expect(root.querySelector('.signature-options input')).toBeNull();
      root.querySelector<HTMLButtonElement>('.signature-options button')!.click();
      expect(prompt).toHaveBeenCalledOnceWith(jasmine.objectContaining({
        featureKey: 'white_label', initialTab: key === 'essential' ? 'extras' : 'event'
      }));
      details.open = false;
      details.open = true;
      fixture.detectChanges();
      expect(prompt).toHaveBeenCalledTimes(1);
      expect(fixture.componentInstance.invitation.content.hideBranding).toBeUndefined();
    });
  }

  it('lets Essential with the extra switch the signature without removing the host logo', () => {
    const fixture = contentTab('essential', true);
    const input: HTMLInputElement = fixture.nativeElement.querySelector('.signature-action input');
    input.click();
    expect(fixture.componentInstance.invitation.content.hideBranding).toBeTrue();
    expect(fixture.componentInstance.invitation.content.brandLogoUrl).toBe('logo.png');
    input.click();
    expect(fixture.componentInstance.invitation.content.hideBranding).toBeFalse();
  });

  it('removes the signature toggle when a full refund revokes the extra without removing the logo', () => {
    const fixture = contentTab('essential', true);
    const tab = fixture.componentInstance;
    const root: HTMLElement = fixture.nativeElement;
    root.querySelector<HTMLInputElement>('.signature-action input')!.click();
    expect(tab.invitation.content.hideBranding).toBeTrue();
    tab.currentPlan = permissions.resolvePlanDefinition('essential');
    tab.canUseWhiteLabel = permissions.hasFeature(tab.currentPlan, 'white_label');
    fixture.detectChanges();
    expect(root.querySelector('.signature-options input')).toBeNull();
    expect(root.querySelector('.signature-options button')).not.toBeNull();
    expect(root.querySelector('.signature-options')!.textContent).not.toContain('quedará oculta');
    expect(tab.invitation.content.brandLogoUrl).toBe('logo.png');
  });

  it('does not send a stale branding entitlement to the live preview', () => {
    const live = new LiveTemplateComponent(null!, null!);
    const postMessage = jasmine.createSpy('post');
    live.frame = { nativeElement: { contentWindow: { postMessage } } } as any;
    live.invitation = { content: { hideBranding: true, brandLogoUrl: 'logo.png' } } as any;
    for (const allowed of [false, true]) {
      live.canHideBranding = allowed;
      (live as any).update();
      expect(postMessage.calls.mostRecent().args[0].fields).toEqual({ hideBranding: allowed, brandLogoUrl: 'logo.png' });
    }
    expect(live.invitation.content.hideBranding).toBeTrue();
  });

  it('lets the basic plan explore premium templates included in the catalog', () => {
    const editor = new NewInvitationEditorComponent(null!, null!, null!, null!, permissions);
    editor.invitation = { content: { template: 'original' } } as any;
    editor.currentPlan = permissions.resolvePlanDefinition('free');
    const prompt = spyOn(permissions, 'openUpgradeModal');
    editor.applyTemplate({ tier: 'premium', key: 'other' } as any);
    expect(prompt).not.toHaveBeenCalled();
    expect(editor.invitation?.content.template).toBe('other');
  });

  it('keeps the chosen design intact if the API explicitly restricts premium templates', () => {
    const editor = new NewInvitationEditorComponent(null!, null!, null!, null!, permissions);
    editor.invitation = { content: { template: 'original' } } as any;
    const plan = permissions.resolvePlanDefinition('free');
    editor.currentPlan = { ...plan, limits: { ...plan.limits, premium_templates: false, premiumTemplates: false } };
    const prompt = spyOn(permissions, 'openUpgradeModal');
    editor.applyTemplate({ tier: 'premium', key: 'other' } as any);
    expect(prompt).toHaveBeenCalledOnceWith(jasmine.objectContaining({ featureKey: 'premium_templates' }));
    expect(editor.invitation?.content.template).toBe('original');
  });
});
