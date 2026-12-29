import { fakeAsync, tick } from '@angular/core/testing';
import { throwError } from 'rxjs';
import { NewInvitationEditorComponent } from './new-invitation-editor.component';

describe('Invitation draft reconnection', () => {
  it('ignores focus, read-only clicks and duplicate change events without delaying a real save', fakeAsync(() => {
    const editor = new NewInvitationEditorComponent(null!, null!, null!, null!, null!);
    const state = editor as any;
    state.invitation = { content: { headline: 'Inicial' } };
    state.editorReady = true;
    spyOn(state, 'invitationUpdatePayload').and.callFake(() => state.invitation.content);
    spyOn(state, 'flushLocalDraft');
    const save = spyOn(state, 'runAutoSave');
    state.captureAutoSaveBaseline();
    const input = document.createElement('input');
    const button = document.createElement('button');
    for (const target of [input, button]) editor.onEditorInteraction({ type: 'click', target } as unknown as Event);
    expect(editor.autoSaveStatus).toBe('idle');
    expect(editor.previewChange).toBe(0);
    state.invitation.content.headline = 'Cambio';
    editor.onEditorInteraction({ type: 'input', target: input } as unknown as Event);
    tick(600);
    editor.onEditorInteraction({ type: 'change', target: input } as unknown as Event);
    editor.onEditorInteraction({ type: 'click', target: button } as unknown as Event);
    tick(300);
    expect(editor.previewChange).toBe(1);
    expect(save).toHaveBeenCalledTimes(1);
    state.invitation.content.headline = 'Cambio desde botón';
    editor.onEditorInteraction({ type: 'click', target: button } as unknown as Event);
    tick(900);
    expect(save).toHaveBeenCalledTimes(2);
  }));

  it('requires a nonblank shared PIN only for private invitations using an event PIN', () => {
    const editor = new NewInvitationEditorComponent(null!, null!, null!, null!, null!);
    const gate = {requirePin:true, pinMode:'event', eventPin:'  '};
    editor.invitation = {accessMode:'guest_list',content:{accessScreen:gate}} as any;
    expect(editor.accessPinError).toBeTruthy();
    gate.eventPin = '5432';
    expect(editor.accessPinError).toBe('');
    gate.eventPin = '';
    gate.pinMode = 'individual';
    expect(editor.accessPinError).toBe('');
    gate.pinMode = 'event';
    editor.invitation!.accessMode = 'public';
    expect(editor.accessPinError).toBe('');
  });

  function failedSave(status: number) {
    const api = { saveEditorDraft: () => throwError(() => ({ status, error: {} })) };
    const editor = new NewInvitationEditorComponent(null!, null!, api as any, null!, null!);
    const state = editor as any;
    state.invitation = { content: {} };
    state.editorReady = true;
    spyOn(state, 'snapshot').and.returnValue({payload: {content: {headline:'Nueva'}},event: {}});
    spyOn(state, 'backup');
    spyOn(state, 'getFriendlyErrorMessage').and.returnValue('Error');
    const schedule = spyOn(editor, 'scheduleAutoSave');
    state.syncDraft('manual');
    return { editor, schedule };
  }

  it('queues one draft save on reconnection after a network failure', () => {
    const { editor, schedule } = failedSave(0);
    editor.resumeDraftSync();
    editor.resumeDraftSync();
    expect(schedule).toHaveBeenCalledTimes(1);
  });

  it('does not retry conflicts, validation failures or expired sessions', () => {
    for (const code of [409, 400, 401]) {
      const { editor, schedule } = failedSave(code);
      editor.resumeDraftSync();
      expect(schedule).not.toHaveBeenCalled();
    }
  });
});
