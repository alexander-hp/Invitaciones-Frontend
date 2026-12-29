import { throwError } from 'rxjs';
import { NewInvitationEditorComponent } from './new-invitation-editor.component';

describe('Invitation draft reconnection', () => {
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
