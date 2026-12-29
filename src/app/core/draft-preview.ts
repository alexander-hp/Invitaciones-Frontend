export interface PreviewOptions {
  device?: string;
  tpl?: string;
  mode?: 'visual'|'texts'|'template'|'explore';
  section?: 'access'|'invitation';
  tab?: string;
  page?: string;
  clean?: '1';
  subId?: string;
  editMode?: 'true';
  _v?: string;
}

export function draftPreviewUrl(id: string, options: PreviewOptions): string {
  const params = new URLSearchParams({preview:'true'});
  for (const [key,value] of Object.entries(options)) {
    if (value) params.set(key,value);
  }
  return '/new/invitations/'+encodeURIComponent(id)+'/preview?'+params.toString();
}
