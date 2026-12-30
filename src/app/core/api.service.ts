import { Injectable } from '@angular/core';
import { changesSince, sendDraft } from './invitation-draft';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, from, of, throwError } from 'rxjs';
import { map, catchError, switchMap, tap } from 'rxjs/operators';
import { environment } from '../../environments/environment';
import { optimizeImageForUpload } from './utils/image-optimizer';
import {
  AlbumAssetModel,
  AssetFolder,
  AuthResponse,
  AutoAssignTablesPayload,
  AutoAssignTablesResponse,
  CheckoutResponse,
  ContactPayload,
  CustomTemplateSubmission,
  AiTemplateGenerateRequest,
  AiTemplateRefineRequest,
  AiTemplateResponse,
  AiTemplatePromptPreviewResponse,
  AiTemplateResult,
  DashboardMetrics,
  DedicationModel,
  DedicationStatus,
  EmailBulkResponse,
  EmailSendResponse,
  EventModel,
  EventMemberModel,
  EventMemberPayload,
  EventMemberRole,
  EventMemberStatus,
  EventPermission,
  EventAccessLinkModel,
  EventAccessRole,
  EventAccessSession,
  ExternalAccessSections,
  EventLogModel,
  EventLogResponse,
  EventPayload,
  SongRequestSettings,
  EventTableModel,
  EventType,
  EmbedManifestResponse,
  ExternalAssetsResponse,
  ExternalConfigResponse,
  ExternalGuestStatusResponse,
  GuestPortalActivityResponse,
  GuestModel,
  GuestAccessResponse,
  GuestCommunicationStatus,
  GuestMessageChannel,
  GuestMessageType,
  GuestPayload,
  ImportGuestsResponse,
  IntegrationGuidePreviewResponse,
  IntegrationTemplateModel,
  IntegrationTemplatePayload,
  InvitationModel,
  InvitationPayload,
  MessageResponse,
  PaymentPackage,
  PaymentStatusResponse,
  PlaceSearchResult,
  PlanDefinition,
  RsvpModel,
  RsvpPayload,
  RsvpResponse,
  ServiceRequestModel,
  ServiceRequestStatus,
  SocialLoginPayload,
  SongRequestPayload,
  SongRequestModel,
  SongRequestPriority,
  SongRequestStatus,
  SongPromotionPayload,
  SongLookupResponse,
  StaffCheckInSession,
  TemplateModel,
  TemplateTier,
  UploadUrlResponse,
  VisualDesignTemplateModel,
  VisualDesignTemplatePayload,
  VisualDesignRevisionModel,
  VisualTemplateUsageModel,
  VisualTemplateUsageSummary,
  User,
  WhatsAppBulkResponse,
  WhatsAppMediaInspection,
  WhatsAppMediaAssetModel,
  WebImageSearchResult,
  WhatsAppMediaPayload,
  WhatsAppSendResponse,
  WhatsAppStatusResponse
} from './models';

export interface InvitationAccessRequest {
  _id: string;
  name: string;
  email: string;
  phone?: string;
  companions: number;
}

@Injectable({ providedIn: 'root' })
export class ApiService {
  textDraft(id: string, template: string) {
    return this.http.get<TextDraftState>(`${this.apiUrl}/invitations/${id}/text-drafts/${encodeURIComponent(template)}`);
  }

  storeTextDraft(id: string, payload: Pick<TextDraftState,'template'|'revision'|'entries'> & { checkpoint: boolean; label: string }) {
    return this.http.put<TextDraftState>(`${this.apiUrl}/invitations/${id}/text-drafts`, payload);
  }

  readonly apiUrl = environment.apiUrl;

  constructor(private http: HttpClient) { }

  listVisualDesignTemplates(): Observable<{ templates: VisualDesignTemplateModel[] }> {
    return this.http.get<{ templates: VisualDesignTemplateModel[] }>(`${this.apiUrl}/visual-design-templates`);
  }

  listCatalogVisualDesignTemplates(params?: { eventType?: string; search?: string; contentFilter?: string; sort?: string }): Observable<{ templates: VisualDesignTemplateModel[]; total: number; creatorRewardPolicy?: { percent: number; description: string } }> {
    let httpParams = new HttpParams();
    if (params?.eventType) httpParams = httpParams.set('eventType', params.eventType);
    if (params?.search) httpParams = httpParams.set('search', params.search);
    if (params?.contentFilter) httpParams = httpParams.set('contentFilter', params.contentFilter);
    if (params?.sort) httpParams = httpParams.set('sort', params.sort);
    return this.http.get<{ templates: VisualDesignTemplateModel[]; total: number; creatorRewardPolicy?: { percent: number; description: string } }>(
      `${this.apiUrl}/visual-design-templates/catalog`,
      { params: httpParams }
    );
  }

  useVisualDesignTemplate(
    id: string,
    context?: { invitationId?: string; eventId?: string }
  ): Observable<{ template: VisualDesignTemplateModel; rewardNotice?: string }> {
    return this.http.post<{ template: VisualDesignTemplateModel; rewardNotice?: string }>(
      `${this.apiUrl}/visual-design-templates/${id}/use`,
      context || {}
    );
  }

  createVisualDesignTemplate(payload: VisualDesignTemplatePayload): Observable<{ template: VisualDesignTemplateModel }> {
    return this.http.post<{ template: VisualDesignTemplateModel }>(`${this.apiUrl}/visual-design-templates`, payload);
  }

  deleteVisualDesignTemplate(id: string): Observable<MessageResponse> {
    return this.http.delete<MessageResponse>(`${this.apiUrl}/visual-design-templates/${id}`);
  }

  getTemplateManagementSettings(): Observable<{ settings: { autoApproveTemplates: boolean } }> {
    return this.http.get<{ settings: { autoApproveTemplates: boolean } }>(`${this.apiUrl}/visual-design-templates/admin/settings`);
  }

  updateTemplateManagementSettings(payload: { autoApproveTemplates: boolean }): Observable<{ settings: { autoApproveTemplates: boolean }; message: string }> {
    return this.http.put<{ settings: { autoApproveTemplates: boolean }; message: string }>(`${this.apiUrl}/visual-design-templates/admin/settings`, payload);
  }

  listAdminVisualTemplates(params?: { status?: string; search?: string; eventType?: string; sort?: string }): Observable<{ templates: VisualDesignTemplateModel[]; counts: { total: number; pending: number; published: number; featured: number; rejected: number; draft: number }; total: number }> {
    let httpParams = new HttpParams();
    if (params?.status) httpParams = httpParams.set('status', params.status);
    if (params?.search) httpParams = httpParams.set('search', params.search);
    if (params?.eventType) httpParams = httpParams.set('eventType', params.eventType);
    if (params?.sort) httpParams = httpParams.set('sort', params.sort);
    return this.http.get<{ templates: VisualDesignTemplateModel[]; counts: { total: number; pending: number; published: number; featured: number; rejected: number; draft: number }; total: number }>(
      `${this.apiUrl}/visual-design-templates/admin/manage`,
      { params: httpParams }
    );
  }

  updateVisualTemplateModeration(id: string, payload: { status: 'pending' | 'published' | 'featured' | 'rejected' | 'draft'; adminFeedback?: string }): Observable<{ template: VisualDesignTemplateModel; message: string }> {
    return this.http.patch<{ template: VisualDesignTemplateModel; message: string }>(
      `${this.apiUrl}/visual-design-templates/admin/${id}/status`,
      payload
    );
  }

  listAdminVisualTemplateUsages(params?: { payoutStatus?: string; search?: string; templateId?: string }): Observable<{ usages: VisualTemplateUsageModel[]; summary: VisualTemplateUsageSummary; total: number }> {
    let httpParams = new HttpParams();
    if (params?.payoutStatus) httpParams = httpParams.set('payoutStatus', params.payoutStatus);
    if (params?.search) httpParams = httpParams.set('search', params.search);
    if (params?.templateId) httpParams = httpParams.set('templateId', params.templateId);
    return this.http.get<{ usages: VisualTemplateUsageModel[]; summary: VisualTemplateUsageSummary; total: number }>(
      `${this.apiUrl}/visual-design-templates/admin/usages`,
      { params: httpParams }
    );
  }

  updateVisualTemplateUsagePayout(
    usageId: string,
    payload: { payoutStatus: 'pending' | 'paid' | 'not_applicable'; payoutNote?: string }
  ): Observable<{ usage: VisualTemplateUsageModel; message: string }> {
    return this.http.patch<{ usage: VisualTemplateUsageModel; message: string }>(
      `${this.apiUrl}/visual-design-templates/admin/usages/${usageId}/payout`,
      payload
    );
  }

  listVisualDesignRevisions(invitationId: string): Observable<{ revisions: VisualDesignRevisionModel[] }> {
    return this.http.get<{ revisions: VisualDesignRevisionModel[] }>(`${this.apiUrl}/invitations/${invitationId}/visual-revisions`);
  }

  createVisualDesignRevision(invitationId: string, payload: { label: string; design: VisualDesignRevisionModel['design'] }): Observable<{ revision: VisualDesignRevisionModel }> {
    return this.http.post<{ revision: VisualDesignRevisionModel }>(`${this.apiUrl}/invitations/${invitationId}/visual-revisions`, payload);
  }

  restoreVisualDesignRevision(invitationId: string, revisionId: string): Observable<{ invitation: InvitationModel; revision: VisualDesignRevisionModel }> {
    return this.http.post<{ invitation: InvitationModel; revision: VisualDesignRevisionModel }>(`${this.apiUrl}/invitations/${invitationId}/visual-revisions/${revisionId}/restore`, {});
  }

  deleteVisualDesignRevision(invitationId: string, revisionId: string): Observable<MessageResponse> {
    return this.http.delete<MessageResponse>(`${this.apiUrl}/invitations/${invitationId}/visual-revisions/${revisionId}`);
  }

  searchWebImages(query: string, orientation?: 'landscape' | 'portrait' | 'squarish'): Observable<{ images: WebImageSearchResult[]; total: number; totalPages: number }> {
    let params = new HttpParams().set('q', query);
    if (orientation) params = params.set('orientation', orientation);
    return this.http.get<{ images: WebImageSearchResult[]; total: number; totalPages: number }>(`${this.apiUrl}/assets/search-images`, { params });
  }

  trackWebImage(downloadLocation: string): Observable<{ tracked: boolean }> {
    return this.http.post<{ tracked: boolean }>(`${this.apiUrl}/assets/track-web-image`, { downloadLocation });
  }

  register(payload: { name: string; email: string; password: string; role?: User['role']; accountType?: User['accountType'] }): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.apiUrl}/auth/register`, payload);
  }

  login(payload: { email: string; password: string }): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.apiUrl}/auth/login`, payload);
  }

  socialLogin(payload: SocialLoginPayload): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.apiUrl}/auth/social`, payload);
  }

  getSocialProviders(): Observable<{ googleClientId: string; facebookAppId: string; facebookGraphVersion: string }> {
    return this.http.get<{ googleClientId: string; facebookAppId: string; facebookGraphVersion: string }>(`${this.apiUrl}/auth/social/providers`);
  }

  me(): Observable<{ user: User }> {
    return this.http.get<{ user: User }>(`${this.apiUrl}/auth/me`);
  }

  requestPasswordReset(payload: { email: string }): Observable<MessageResponse> {
    return this.http.post<MessageResponse>(`${this.apiUrl}/auth/password-reset`, payload);
  }

  confirmPasswordReset(payload: { token: string; password: string }): Observable<MessageResponse> {
    return this.http.post<MessageResponse>(`${this.apiUrl}/auth/password-reset/confirm`, payload);
  }

  sendContact(payload: ContactPayload): Observable<MessageResponse> {
    return this.http.post<MessageResponse>(`${this.apiUrl}/contact`, payload);
  }

  createServiceRequest(payload: Partial<ServiceRequestModel>): Observable<{ request: ServiceRequestModel; message?: string }> {
    return this.http.post<{ request: ServiceRequestModel; message?: string }>(`${this.apiUrl}/service-requests`, payload);
  }

  listAdminServiceRequests(params?: { status?: string; category?: string; search?: string }): Observable<{ requests: ServiceRequestModel[] }> {
    let httpParams = new HttpParams();
    if (params?.status) httpParams = httpParams.set('status', params.status);
    if (params?.category) httpParams = httpParams.set('category', params.category);
    if (params?.search) httpParams = httpParams.set('search', params.search);
    return this.http.get<{ requests: ServiceRequestModel[] }>(`${this.apiUrl}/admin/service-requests`, { params: httpParams });
  }

  updateAdminServiceRequest(
    id: string,
    payload: { status?: ServiceRequestStatus; adminNotes?: string; paymentStatus?: ServiceRequestModel['paymentStatus'] }
  ): Observable<{ request: ServiceRequestModel; message?: string }> {
    return this.http.patch<{ request: ServiceRequestModel; message?: string }>(
      `${this.apiUrl}/admin/service-requests/${encodeURIComponent(id)}`,
      payload
    );
  }

  getDashboard(): Observable<{ metrics: DashboardMetrics }> {
    return this.http.get<{ metrics: DashboardMetrics }>(`${this.apiUrl}/dashboard/summary`);
  }

  getEventDashboard(eventId: string): Observable<{ metrics: Partial<DashboardMetrics> }> {
    return this.http.get<{ metrics: Partial<DashboardMetrics> }>(`${this.apiUrl}/dashboard/event/${eventId}`);
  }

  listEvents(): Observable<{ events: EventModel[] }> {
    return this.http.get<{ events: EventModel[] }>(`${this.apiUrl}/events`);
  }

  createEvent(payload: EventPayload): Observable<{ event: EventModel }> {
    return this.http.post<{ event: EventModel }>(`${this.apiUrl}/events`, payload);
  }

  getEvent(id: string): Observable<{ event: EventModel; access?: EventModel['access'] }> {
    return this.http.get<{ event: EventModel; access?: EventModel['access'] }>(`${this.apiUrl}/events/${id}`);
  }

  updateEvent(id: string, payload: Partial<EventPayload>): Observable<{ event: EventModel }> {
    return this.http.patch<{ event: EventModel }>(`${this.apiUrl}/events/${id}`, payload);
  }

  listEventLogs(eventId: string, filters?: { category?: string; search?: string; page?: number; limit?: number }): Observable<EventLogResponse> {
    let params = new HttpParams();
    if (filters?.category) params = params.set('category', filters.category);
    if (filters?.search) params = params.set('search', filters.search);
    if (filters?.page) params = params.set('page', String(filters.page));
    if (filters?.limit) params = params.set('limit', String(filters.limit));
    return this.http.get<EventLogResponse>(`${this.apiUrl}/events/${eventId}/logs`, { params });
  }

  listAllEventLogs(filters?: { eventId?: string; category?: string; search?: string; page?: number; limit?: number }): Observable<EventLogResponse> {
    let params = new HttpParams();
    if (filters?.eventId) params = params.set('eventId', filters.eventId);
    if (filters?.category) params = params.set('category', filters.category);
    if (filters?.search) params = params.set('search', filters.search);
    if (filters?.page) params = params.set('page', String(filters.page));
    if (filters?.limit) params = params.set('limit', String(filters.limit));
    return this.http.get<EventLogResponse>(`${this.apiUrl}/events/logs/activity/all`, { params });
  }

  getPublicExternalEvent(portalSlug: string): Observable<{ event: EventModel }> {
    return this.http.get<{ event: EventModel }>(`${this.apiUrl}/events/public/${portalSlug}`);
  }

  getExternalConfig(portalSlug: string): Observable<ExternalConfigResponse> {
    return this.http.get<ExternalConfigResponse>(`${this.apiUrl}/external/${portalSlug}/config`);
  }

  getExternalAssets(portalSlug: string, type: 'cover' | 'carousel' | 'gallery' | 'audio' | 'map' | 'all' = 'all'): Observable<ExternalAssetsResponse> {
    return this.http.get<ExternalAssetsResponse>(`${this.apiUrl}/external/${portalSlug}/assets`, { params: new HttpParams().set('type', type) });
  }

  getExternalGifts(portalSlug: string): Observable<{ gifts: { giftRegistry?: unknown[]; digitalEnvelope?: Record<string, unknown>; giftSettings?: Record<string, unknown> } }> {
    return this.http.get<{ gifts: { giftRegistry?: unknown[]; digitalEnvelope?: Record<string, unknown>; giftSettings?: Record<string, unknown> } }>(`${this.apiUrl}/external/${portalSlug}/gifts`);
  }

  identifyExternalGuest(portalSlug: string, payload: { email?: string; phone?: string; token?: string; pin?: string }): Observable<GuestAccessResponse> {
    return this.http.post<GuestAccessResponse>(`${this.apiUrl}/external/${portalSlug}/guest/identify`, payload);
  }

  getExternalGuestStatus(portalSlug: string, guestSessionToken: string): Observable<ExternalGuestStatusResponse> {
    return this.http.get<ExternalGuestStatusResponse>(`${this.apiUrl}/external/${portalSlug}/my-status`, {
      headers: { Authorization: `Bearer ${guestSessionToken}` }
    });
  }

  submitExternalApiRsvp(portalSlug: string, payload: RsvpPayload, guestSessionToken: string): Observable<{ rsvp: RsvpModel; updated?: boolean }> {
    return this.http.post<{ rsvp: RsvpModel; updated?: boolean }>(`${this.apiUrl}/external/${portalSlug}/rsvp`, payload, { headers: { Authorization: `Bearer ${guestSessionToken}` } });
  }

  lookupExternalSong(portalSlug: string, payload: { query?: string; url?: string; title?: string; artist?: string }): Observable<SongLookupResponse> {
    return this.http.post<SongLookupResponse>(`${this.apiUrl}/external/${portalSlug}/song-lookup`, payload);
  }

  createExternalSongRequest(portalSlug: string, payload: SongRequestPayload, guestSessionToken?: string): Observable<{ songRequest: SongRequestModel }> {
    const headers = guestSessionToken ? { Authorization: `Bearer ${guestSessionToken}` } : undefined;
    return this.http.post<{ songRequest: SongRequestModel }>(`${this.apiUrl}/external/${portalSlug}/song-requests`, payload, { headers });
  }

  listExternalDedications(portalSlug: string): Observable<{ dedications: DedicationModel[] }> {
    return this.http.get<{ dedications: DedicationModel[] }>(`${this.apiUrl}/external/${portalSlug}/dedications`);
  }

  createExternalDedication(portalSlug: string, payload: { guest?: string; publicName?: string; email?: string; message: string; type?: string; visibility?: string }, guestSessionToken?: string): Observable<{ dedication: DedicationModel }> {
    const options = guestSessionToken ? { headers: { Authorization: `Bearer ${guestSessionToken}` } } : {};
    return this.http.post<{ dedication: DedicationModel }>(`${this.apiUrl}/external/${portalSlug}/dedications`, payload, options);
  }

  getExternalEmbedManifest(portalSlug: string): Observable<EmbedManifestResponse> {
    return this.http.get<EmbedManifestResponse>(`${this.apiUrl}/external/${portalSlug}/embed-manifest`);
  }

  listIntegrationTemplates(): Observable<{ templates: IntegrationTemplateModel[] }> {
    return this.http.get<{ templates: IntegrationTemplateModel[] }>(`${this.apiUrl}/integration-templates`);
  }

  createIntegrationTemplate(payload: IntegrationTemplatePayload): Observable<{ template: IntegrationTemplateModel }> {
    return this.http.post<{ template: IntegrationTemplateModel }>(`${this.apiUrl}/integration-templates`, payload);
  }

  updateIntegrationTemplate(id: string, payload: IntegrationTemplatePayload): Observable<{ template: IntegrationTemplateModel }> {
    return this.http.patch<{ template: IntegrationTemplateModel }>(`${this.apiUrl}/integration-templates/${id}`, payload);
  }

  deleteIntegrationTemplate(id: string): Observable<MessageResponse> {
    return this.http.delete<MessageResponse>(`${this.apiUrl}/integration-templates/${id}`);
  }

  previewIntegrationGuide(payload: Omit<IntegrationTemplatePayload, 'name' | 'description'> & { eventId: string; templateId?: string }): Observable<IntegrationGuidePreviewResponse> {
    return this.http.post<IntegrationGuidePreviewResponse>(`${this.apiUrl}/integration-templates/preview`, payload);
  }

  listSongRequests(eventId: string): Observable<{ songRequests: SongRequestModel[] }> {
    return this.http.get<{ songRequests: SongRequestModel[] }>(`${this.apiUrl}/events/${eventId}/song-requests`);
  }

  createSongRequest(eventId: string, payload: SongRequestPayload): Observable<{ songRequest: SongRequestModel }> {
    return this.http.post<{ songRequest: SongRequestModel }>(`${this.apiUrl}/events/${eventId}/song-requests`, payload).pipe(
      catchError((err) => {
        if (err.status === 404 || err.status === 401 || err.status === 403) {
          return this.http.post<{ songRequest: SongRequestModel }>(`${this.apiUrl}/invitations/public/${eventId}/song-requests`, payload).pipe(
            catchError(() => this.http.post<{ songRequest: SongRequestModel }>(`${this.apiUrl}/external/${eventId}/song-requests`, payload))
          );
        }
        return throwError(() => err);
      })
    );
  }

  createPublicSongRequest(slug: string, payload: SongRequestPayload, guestSessionToken?: string): Observable<{ songRequest: SongRequestModel }> {
    const headers = guestSessionToken ? { Authorization: `Bearer ${guestSessionToken}` } : undefined;
    return this.http.post<{ songRequest: SongRequestModel }>(`${this.apiUrl}/invitations/public/${slug}/song-requests`, payload, { headers }).pipe(
      catchError((err) => {
        if (err.status === 404) {
          return this.http.post<{ songRequest: SongRequestModel }>(`${this.apiUrl}/external/${slug}/song-requests`, payload);
        }
        return throwError(() => err);
      })
    );
  }

  listPublicSongRequests(slug: string, guestSessionToken?: string): Observable<{ songRequests: SongRequestModel[] }> {
    const headers = guestSessionToken ? { Authorization: `Bearer ${guestSessionToken}` } : undefined;
    return this.http.get<{ songRequests: SongRequestModel[] }>(`${this.apiUrl}/invitations/public/${slug}/song-requests`, { headers }).pipe(
      catchError(() => of({ songRequests: [] }))
    );
  }

  lookupPublicSong(slug: string, query: string, guestSessionToken?: string): Observable<{ video?: { videoId: string; sourceUrl: string; thumbnailUrl: string; title: string; artist: string } }> {
    const headers = guestSessionToken ? { Authorization: `Bearer ${guestSessionToken}` } : undefined;
    return this.http.post<{ video?: { videoId: string; sourceUrl: string; thumbnailUrl: string; title: string; artist: string } }>(`${this.apiUrl}/invitations/public/${slug}/song-lookup`, { query }, { headers }).pipe(
      catchError(() => of({ video: undefined }))
    );
  }

  lookupYouTubeVideo(eventId: string, query: string): Observable<{ video?: { videoId: string; sourceUrl: string; thumbnailUrl: string; title: string; artist: string } }> {
    return this.http.post<{ video?: { videoId: string; sourceUrl: string; thumbnailUrl: string; title: string; artist: string } }>(`${this.apiUrl}/events/${eventId}/song-requests/lookup-youtube`, { query }).pipe(
      catchError(() => {
        return this.http.post<{ video?: { videoId: string; sourceUrl: string; thumbnailUrl: string; title: string; artist: string } }>(`${this.apiUrl}/invitations/public/${eventId}/song-lookup`, { query }).pipe(
          catchError(() => of({ video: undefined }))
        );
      })
    );
  }

  updateSongRequest(eventId: string, songRequestId: string, payload: SongRequestStatus | { status?: SongRequestStatus; sortOrder?: number; priority?: SongRequestPriority }): Observable<{ songRequest: SongRequestModel }> {
    const body = typeof payload === 'string' ? { status: payload } : payload;
    return this.http.patch<{ songRequest: SongRequestModel }>(`${this.apiUrl}/events/${eventId}/song-requests/${songRequestId}`, body);
  }

  getSongPromotionOptions(eventId: string): Observable<{ invitations: Array<{ _id: string; slug: string; status: string; content?: { headline?: string } }> }> {
    return this.http.get<{ invitations: Array<{ _id: string; slug: string; status: string; content?: { headline?: string } }> }>(`${this.apiUrl}/events/${eventId}/song-requests/promotion-options`);
  }

  promoteSongToInvitation(eventId: string, songRequestId: string, payload: SongPromotionPayload): Observable<{ songRequest: SongRequestModel; invitation: { id: string; slug: string; status: string } }> {
    return this.http.post<{ songRequest: SongRequestModel; invitation: { id: string; slug: string; status: string } }>(`${this.apiUrl}/events/${eventId}/song-requests/${songRequestId}/promote`, payload);
  }

  listDedications(eventId: string): Observable<{ dedications: DedicationModel[] }> {
    return this.http.get<{ dedications: DedicationModel[] }>(`${this.apiUrl}/events/${eventId}/dedications`);
  }

  updateDedication(eventId: string, dedicationId: string, status: DedicationStatus): Observable<{ dedication: DedicationModel }> {
    return this.http.patch<{ dedication: DedicationModel }>(`${this.apiUrl}/events/${eventId}/dedications/${dedicationId}`, { status });
  }

  checkExternalGuestAccess(portalSlug: string, payload: { email?: string; pin?: string }): Observable<GuestAccessResponse> {
    return this.http.post<GuestAccessResponse>(`${this.apiUrl}/events/public/${portalSlug}/guest-access`, payload);
  }

  getExternalGuestByToken(portalSlug: string, token: string): Observable<GuestAccessResponse> {
    return this.http.get<GuestAccessResponse>(`${this.apiUrl}/events/public/${portalSlug}/guest-token/${encodeURIComponent(token)}`);
  }

  listPublicExternalAlbum(portalSlug: string): Observable<{ assets: AlbumAssetModel[] }> {
    return this.http.get<{ assets: AlbumAssetModel[] }>(`${this.apiUrl}/external/${portalSlug}/album`);
  }

  uploadPublicExternalAlbumPhoto(portalSlug: string, payload: { file: File; name?: string; email?: string; guest?: string; guestSessionToken?: string }): Observable<{ asset: AlbumAssetModel }> {
    return from(optimizeImageForUpload(payload.file, { maxBytes: Math.floor(7.5 * 1024 * 1024), maxDimension: 2048 })).pipe(
      switchMap((optimizedFile) => {
        const formData = new FormData();
        formData.append('file', optimizedFile);
        if (payload.name) formData.append('name', payload.name);
        if (payload.email) formData.append('email', payload.email);
        if (payload.guest) formData.append('guest', payload.guest);
        const options = payload.guestSessionToken ? { headers: { Authorization: `Bearer ${payload.guestSessionToken}` } } : {};
        return this.http.post<{ asset: AlbumAssetModel }>(`${this.apiUrl}/external/${portalSlug}/album`, formData, options);
      })
    );
  }

  listEventAccessLinks(eventId: string): Observable<{ links: EventAccessLinkModel[] }> {
    return this.http.get<{ links: EventAccessLinkModel[] }>(`${this.apiUrl}/events/${eventId}/access-links`);
  }

  createEventAccessLink(eventId: string, payload: { role: EventAccessRole; label?: string; days?: number; sections?: ExternalAccessSections }): Observable<{ link: EventAccessLinkModel }> {
    return this.http.post<{ link: EventAccessLinkModel }>(`${this.apiUrl}/events/${eventId}/access-links`, payload);
  }

  updateEventAccessLink(eventId: string, linkId: string, payload: { label?: string; sections?: ExternalAccessSections | null }): Observable<{ link: EventAccessLinkModel }> {
    return this.http.patch<{ link: EventAccessLinkModel }>(`${this.apiUrl}/events/${eventId}/access-links/${linkId}`, payload);
  }

  revokeEventAccessLink(eventId: string, linkId: string): Observable<MessageResponse> {
    return this.http.delete<MessageResponse>(`${this.apiUrl}/events/${eventId}/access-links/${linkId}`);
  }

  listEventMembers(eventId: string): Observable<{ members: EventMemberModel[]; permissions: EventPermission[]; rolePermissions: Record<string, EventPermission[]> }> {
    return this.http.get<{ members: EventMemberModel[]; permissions: EventPermission[]; rolePermissions: Record<string, EventPermission[]> }>(`${this.apiUrl}/events/${eventId}/members`);
  }

  createEventMember(eventId: string, payload: EventMemberPayload): Observable<{ member: EventMemberModel; inviteEmailSent?: boolean; inviteEmailError?: string }> {
    return this.http.post<{ member: EventMemberModel; inviteEmailSent?: boolean; inviteEmailError?: string }>(`${this.apiUrl}/events/${eventId}/members`, payload);
  }

  getEventMemberInvite(token: string): Observable<{
    invite: {
      email: string;
      name?: string;
      role: EventMemberRole;
      permissions: EventPermission[];
      status: EventMemberStatus;
      acceptedAt?: string;
      hasAccount: boolean;
      event?: { id: string; title: string; date?: string };
    };
  }> {
    return this.http.get<{
      invite: {
        email: string;
        name?: string;
        role: EventMemberRole;
        permissions: EventPermission[];
        status: EventMemberStatus;
        acceptedAt?: string;
        hasAccount: boolean;
        event?: { id: string; title: string; date?: string };
      };
    }>(`${this.apiUrl}/events/member-invites/${encodeURIComponent(token)}`);
  }

  acceptEventMemberInvite(token: string): Observable<{ member: EventMemberModel; eventId: string }> {
    return this.http.post<{ member: EventMemberModel; eventId: string }>(`${this.apiUrl}/events/member-invites/${encodeURIComponent(token)}/accept`, {});
  }

  updateEventMember(eventId: string, memberId: string, payload: Partial<EventMemberPayload> & { status?: EventMemberModel['status'] }): Observable<{ member: EventMemberModel }> {
    return this.http.patch<{ member: EventMemberModel }>(`${this.apiUrl}/events/${eventId}/members/${memberId}`, payload);
  }

  removeEventMember(eventId: string, memberId: string): Observable<MessageResponse> {
    return this.http.delete<MessageResponse>(`${this.apiUrl}/events/${eventId}/members/${memberId}`);
  }

  getEventAccessSession(token: string): Observable<EventAccessSession> {
    return this.http.get<EventAccessSession>(`${this.apiUrl}/event-access/${token}`);
  }

  eventAccessCheckIn(token: string, code: string): Observable<{ guest: GuestModel }> {
    return this.http.post<{ guest: GuestModel }>(`${this.apiUrl}/event-access/${token}/check-in`, { code });
  }

  updateEventAccessAlbum(token: string, assetId: string, status: AlbumAssetModel['status']): Observable<{ asset: AlbumAssetModel }> {
    return this.http.patch<{ asset: AlbumAssetModel }>(`${this.apiUrl}/event-access/${token}/album/${assetId}`, { status });
  }

  uploadEventAccessAlbum(token: string, file: File, payload: { uploaderName?: string; uploaderEmail?: string; status?: 'pending' | 'approved' } = {}): Observable<{ asset: AlbumAssetModel }> {
    return from(optimizeImageForUpload(file, { maxBytes: Math.floor(7.5 * 1024 * 1024), maxDimension: 2048 })).pipe(
      switchMap((optimizedFile) => {
        const formData = new FormData();
        formData.append('file', optimizedFile);
        if (payload.uploaderName) formData.append('uploaderName', payload.uploaderName);
        if (payload.uploaderEmail) formData.append('uploaderEmail', payload.uploaderEmail);
        if (payload.status) formData.append('status', payload.status);
        return this.http.post<{ asset: AlbumAssetModel }>(`${this.apiUrl}/event-access/${token}/album`, formData);
      })
    );
  }

  updateEventAccessSong(token: string, songRequestId: string, payload: SongRequestStatus | { status?: SongRequestStatus; sortOrder?: number; priority?: SongRequestPriority }): Observable<{ songRequest: SongRequestModel }> {
    const body = typeof payload === 'string' ? { status: payload } : payload;
    return this.http.patch<{ songRequest: SongRequestModel }>(`${this.apiUrl}/event-access/${token}/song-requests/${songRequestId}`, body);
  }

  updateEventAccessSongRequest(token: string, songRequestId: string, status: SongRequestStatus): Observable<{ songRequest: SongRequestModel }> {
    return this.updateEventAccessSong(token, songRequestId, status);
  }

  addEventAccessSong(token: string, payload: { title?: string; artist?: string; sourceUrl?: string; query?: string; dedication?: string; requesterName?: string }): Observable<{ songRequest: SongRequestModel }> {
    return this.http.post<{ songRequest: SongRequestModel }>(`${this.apiUrl}/event-access/${token}/song-requests`, payload);
  }

  private buildEventAccessGuestHeaders(opts?: { guestSessionToken?: string; deviceToken?: string }): Record<string, string> {
    const headers: Record<string, string> = {};
    if (opts?.guestSessionToken) headers['Authorization'] = `Bearer ${opts.guestSessionToken}`;
    if (opts?.deviceToken) headers['x-guest-device'] = opts.deviceToken;
    return headers;
  }

  identifyEventAccessGuest(token: string, payload: { identifier?: string; pin?: string; guestToken?: string; deviceToken?: string }): Observable<{ message: string; guest: NonNullable<GuestPortalActivityResponse['guest']>; guestSessionToken: string }> {
    const headers = this.buildEventAccessGuestHeaders({ deviceToken: payload.deviceToken });
    return this.http.post<{ message: string; guest: NonNullable<GuestPortalActivityResponse['guest']>; guestSessionToken: string }>(
      `${this.apiUrl}/event-access/${token}/guest/identify`,
      payload,
      { headers }
    );
  }

  getEventAccessGuestMe(token: string, opts?: { guestSessionToken?: string; deviceToken?: string }): Observable<GuestPortalActivityResponse> {
    const headers = this.buildEventAccessGuestHeaders(opts);
    return this.http.get<GuestPortalActivityResponse>(`${this.apiUrl}/event-access/${token}/guest/me`, { headers });
  }

  uploadEventAccessGuestPhoto(
    token: string,
    file: File,
    opts: { uploaderName?: string; uploaderEmail?: string; guestSessionToken?: string; deviceToken?: string } = {}
  ): Observable<{ asset: AlbumAssetModel }> {
    return from(optimizeImageForUpload(file, { maxBytes: Math.floor(7.5 * 1024 * 1024), maxDimension: 2048 })).pipe(
      switchMap((optimizedFile) => {
        const formData = new FormData();
        formData.append('file', optimizedFile);
        if (opts.uploaderName) formData.append('uploaderName', opts.uploaderName);
        if (opts.uploaderEmail) formData.append('uploaderEmail', opts.uploaderEmail);
        if (opts.deviceToken) formData.append('deviceToken', opts.deviceToken);
        const headers = this.buildEventAccessGuestHeaders(opts);
        return this.http.post<{ asset: AlbumAssetModel }>(`${this.apiUrl}/event-access/${token}/guest/album`, formData, { headers });
      })
    );
  }

  removeEventAccessGuestPhoto(token: string, assetId: string, opts?: { guestSessionToken?: string; deviceToken?: string }): Observable<MessageResponse> {
    const headers = this.buildEventAccessGuestHeaders(opts);
    return this.http.delete<MessageResponse>(`${this.apiUrl}/event-access/${token}/guest/album/${assetId}`, { headers });
  }

  lookupEventAccessGuestSong(
    token: string,
    query: string,
    opts?: { guestSessionToken?: string; deviceToken?: string }
  ): Observable<{ video?: { videoId: string; sourceUrl: string; thumbnailUrl: string; title: string; artist: string } | null }> {
    const headers = this.buildEventAccessGuestHeaders(opts);
    return this.http.post<{ video?: { videoId: string; sourceUrl: string; thumbnailUrl: string; title: string; artist: string } | null }>(
      `${this.apiUrl}/event-access/${token}/guest/song-lookup`,
      { query },
      { headers }
    ).pipe(catchError(() => of({ video: null })));
  }

  createEventAccessGuestSong(
    token: string,
    payload: {
      title?: string;
      artist?: string;
      query?: string;
      sourceUrl?: string;
      thumbnailUrl?: string;
      dedication?: string;
      requesterName?: string;
      requesterEmail?: string;
      deviceToken?: string;
    },
    opts?: { guestSessionToken?: string; deviceToken?: string }
  ): Observable<{ songRequest: SongRequestModel }> {
    const headers = this.buildEventAccessGuestHeaders({ guestSessionToken: opts?.guestSessionToken, deviceToken: opts?.deviceToken || payload.deviceToken });
    return this.http.post<{ songRequest: SongRequestModel }>(`${this.apiUrl}/event-access/${token}/guest/song-requests`, payload, { headers });
  }

  removeEventAccessGuestSong(token: string, songRequestId: string, opts?: { guestSessionToken?: string; deviceToken?: string }): Observable<MessageResponse> {
    const headers = this.buildEventAccessGuestHeaders(opts);
    return this.http.delete<MessageResponse>(`${this.apiUrl}/event-access/${token}/guest/song-requests/${songRequestId}`, { headers });
  }

  createEventAccessGuestDedication(
    token: string,
    payload: { publicName?: string; email?: string; message: string; type?: string; visibility?: string; deviceToken?: string },
    opts?: { guestSessionToken?: string; deviceToken?: string }
  ): Observable<{ dedication: DedicationModel }> {
    const headers = this.buildEventAccessGuestHeaders({ guestSessionToken: opts?.guestSessionToken, deviceToken: opts?.deviceToken || payload.deviceToken });
    return this.http.post<{ dedication: DedicationModel }>(`${this.apiUrl}/event-access/${token}/guest/dedications`, payload, { headers });
  }

  updateEventAccessGuestDedication(
    token: string,
    dedicationId: string,
    payload: { publicName?: string; message: string; visibility?: string },
    opts?: { guestSessionToken?: string; deviceToken?: string }
  ): Observable<{ dedication: DedicationModel }> {
    const headers = this.buildEventAccessGuestHeaders(opts);
    return this.http.patch<{ dedication: DedicationModel }>(`${this.apiUrl}/event-access/${token}/guest/dedications/${dedicationId}`, payload, { headers });
  }

  removeEventAccessGuestDedication(token: string, dedicationId: string, opts?: { guestSessionToken?: string; deviceToken?: string }): Observable<MessageResponse> {
    const headers = this.buildEventAccessGuestHeaders(opts);
    return this.http.delete<MessageResponse>(`${this.apiUrl}/event-access/${token}/guest/dedications/${dedicationId}`, { headers });
  }

  createCheckInLink(eventId: string, payload: { label?: string; days?: number }): Observable<{ token: string; url: string; expiresAt: string }> {
    return this.http.post<{ token: string; url: string; expiresAt: string }>(`${this.apiUrl}/events/${eventId}/check-in-link`, payload);
  }

  listTables(eventId: string): Observable<{ tables: EventTableModel[]; seatingSize?: {width:number; height:number} }> {
    return this.http.get<{ tables: EventTableModel[]; seatingSize?: {width:number; height:number} }>(`${this.apiUrl}/events/${eventId}/tables`);
  }

  resizeSeating(eventId: string, size: {width:number; height:number}) {
    return this.http.patch<{seatingSize:{width:number; height:number}}>(`${this.apiUrl}/events/${eventId}/tables/layout`, size);
  }

  createTable(eventId: string, payload: { name: string; capacity: number; notes?: string; order?: number; x?: number; y?: number; shape?: string; width?: number; height?: number; floor?: number; floorName?: string }): Observable<{ table: EventTableModel }> {
    return this.http.post<{ table: EventTableModel }>(`${this.apiUrl}/events/${eventId}/tables`, payload);
  }

  createTablesBatch(eventId: string, tables: Array<{ name: string; capacity: number; notes?: string; order?: number; x?: number; y?: number; shape?: string; width?: number; height?: number; floor?: number; floorName?: string }>): Observable<{ tables: EventTableModel[] }> {
    return this.http.post<{ tables: EventTableModel[] }>(`${this.apiUrl}/events/${eventId}/tables/batch`, { tables });
  }

  updateTable(eventId: string, tableId: string, payload: Partial<EventTableModel>): Observable<{ table: EventTableModel }> {
    return this.http.patch<{ table: EventTableModel }>(`${this.apiUrl}/events/${eventId}/tables/${tableId}`, payload);
  }

  deleteTable(eventId: string, tableId: string): Observable<MessageResponse> {
    return this.http.delete<MessageResponse>(`${this.apiUrl}/events/${eventId}/tables/${tableId}`);
  }

  autoAssignTables(eventId: string, payload: AutoAssignTablesPayload): Observable<AutoAssignTablesResponse> {
    return this.http.post<AutoAssignTablesResponse>(`${this.apiUrl}/events/${eventId}/tables/auto-assign`, payload);
  }

  listAlbum(eventId: string): Observable<{ assets: AlbumAssetModel[]; usage?: { count: number; bytes: number } }> {
    return this.http.get<{ assets: AlbumAssetModel[]; usage?: { count: number; bytes: number } }>(`${this.apiUrl}/events/${eventId}/album`);
  }

  deleteAlbumAsset(eventId: string, assetId: string): Observable<{ message: string; usage: { count: number; bytes: number } }> {
    return this.http.delete<{ message: string; usage: { count: number; bytes: number } }>(`${this.apiUrl}/events/${eventId}/album/${assetId}`);
  }

  updateAlbumAsset(eventId: string, assetId: string, payload: AlbumAssetModel['status'] | { status?: AlbumAssetModel['status']; tags?: string[] }): Observable<{ asset: AlbumAssetModel }> {
    const body = typeof payload === 'string' ? { status: payload } : payload;
    return this.http.patch<{ asset: AlbumAssetModel }>(`${this.apiUrl}/events/${eventId}/album/${assetId}`, body);
  }

  listPublicAlbum(slug: string, guestSessionToken?: string): Observable<{ assets: AlbumAssetModel[] }> {
    const headers = guestSessionToken ? { Authorization: `Bearer ${guestSessionToken}` } : undefined;
    return this.http.get<{ assets: AlbumAssetModel[] }>(`${this.apiUrl}/invitations/public/${slug}/album`, { headers });
  }

  listPublicInvitationDedications(slug: string, guestSessionToken?: string): Observable<{ dedications: DedicationModel[] }> {
    const headers = guestSessionToken ? { Authorization: `Bearer ${guestSessionToken}` } : undefined;
    return this.http.get<{ dedications: DedicationModel[] }>(`${this.apiUrl}/invitations/public/${slug}/dedications`, { headers });
  }

  createPublicInvitationDedication(slug: string, payload: { guest?: string; publicName?: string; email?: string; message: string; type?: string; visibility?: string }, guestSessionToken?: string): Observable<{ dedication: DedicationModel }> {
    const headers = guestSessionToken ? { Authorization: `Bearer ${guestSessionToken}` } : undefined;
    return this.http.post<{ dedication: DedicationModel }>(`${this.apiUrl}/invitations/public/${slug}/dedications`, payload, { headers });
  }

  listInvitations(): Observable<{ invitations: InvitationModel[] }> {
    return this.http.get<{ invitations: InvitationModel[] }>(`${this.apiUrl}/invitations`);
  }

  createInvitation(payload: InvitationPayload): Observable<{ invitation: InvitationModel; publicUrl: string }> {
    const cleanPayload = this.sanitizeInvitationPayload(payload);
    return this.http.post<{ invitation: InvitationModel; publicUrl: string }>(`${this.apiUrl}/invitations`, cleanPayload);
  }

  saveEditorDraft(invitation: InvitationModel, base: string, payload: Partial<InvitationPayload>): Observable<{ invitation: InvitationModel }> {
    const id = invitation._id || invitation.id;
    if (!id || !invitation.updatedAt) return throwError(() => new Error('Falta la versión de la invitación.'));
    const next = JSON.parse(JSON.stringify(this.sanitizeInvitationPayload(payload)));
    const previous = this.sanitizeInvitationPayload(JSON.parse(base));
    const delta = changesSince(previous, next, invitation.updatedAt);
    if (!delta) return of({ invitation });
    return sendDraft(this.http, `${this.apiUrl}/invitations/${id}/draft`, delta);
  }

  updateEditorSchedule(id: string, payload: Pick<Partial<EventPayload>, 'date' | 'time'> & { revision?: string; songRequestSettings?: SongRequestSettings }): Observable<{ event: EventModel }> {
    return this.http.patch<{ event: EventModel }>(`${this.apiUrl}/events/${id}/invitation-schedule`, payload);
  }

  updateInvitation(id: string, payload: Partial<InvitationPayload>): Observable<{ invitation: InvitationModel }> {
    const cleanPayload = this.sanitizeInvitationPayload(payload);
    return this.http.patch<{ invitation: InvitationModel }>(`${this.apiUrl}/invitations/${id}`, cleanPayload);
  }

  private sanitizeInvitationPayload<T extends Partial<InvitationPayload>>(payload: T): T {
    if (!payload || typeof payload !== 'object') return payload;
    const cleaned = { ...payload } as any;
    delete cleaned.id;
    delete cleaned._id;
    if (cleaned.content && typeof cleaned.content === 'object') {
      const cleanContent = { ...cleaned.content };
      delete cleanContent.activeCustomTemplateId;
      delete cleanContent.sourceTemplateKey;
      delete cleanContent.editedTexts;
      delete cleanContent.id;
      delete cleanContent._id;
      cleaned.content = cleanContent;
    }
    if (cleaned.rsvpSettings && typeof cleaned.rsvpSettings === 'object') {
      const cleanRsvp = { ...cleaned.rsvpSettings };
      delete cleanRsvp.id;
      delete cleanRsvp._id;
      cleaned.rsvpSettings = cleanRsvp;
    }
    return cleaned as T;
  }

  publishInvitation(id: string, source: 'standard' | 'visual' = 'standard'): Observable<{ invitation: InvitationModel; publicUrl: string; message?: string; warning?: string }> {
    return this.http.post<{ invitation: InvitationModel; publicUrl: string; message?: string; warning?: string }>(`${this.apiUrl}/invitations/${id}/publish`, { source });
  }

  deleteInvitation(id: string): Observable<MessageResponse> {
    return this.http.delete<MessageResponse>(`${this.apiUrl}/invitations/${id}`);
  }

  getPublicInvitation(slug: string, guestSessionToken?: string): Observable<{ invitation: InvitationModel }> {
    const params = new HttpParams().set('_v', Date.now().toString());
    const headers = guestSessionToken ? { Authorization: `Bearer ${guestSessionToken}` } : undefined;
    return this.http.get<{ invitation: InvitationModel }>(`${this.apiUrl}/invitations/public/${slug}`, { params, headers });
  }

  getDraftPreview(id: string, visual: boolean): Observable<{ invitation: InvitationModel }> {
    const params = new HttpParams().set('mode', visual ? 'visual' : 'template');
    return this.http.get<{ invitation: InvitationModel }>(`${this.apiUrl}/invitations/${encodeURIComponent(id)}/preview`, { params });
  }

  getInvitationPreview(slug: string): Observable<{ invitation: InvitationModel }> {
    const params = new HttpParams().set('_v', Date.now().toString());
    return this.http.get<{ invitation: InvitationModel }>(`${this.apiUrl}/invitations/preview/${slug}`, { params });
  }

  checkGuestAccess(slug: string, payload: { email?: string; phone?: string; pin?: string }): Observable<{ message: string; guest?: GuestAccessResponse['guest']; guestSessionToken?: string }> {
    return this.http.post<{ message: string; guest?: GuestAccessResponse['guest']; guestSessionToken?: string }>(`${this.apiUrl}/invitations/public/${slug}/guest-access`, payload);
  }

  invitationRequests(id: string) {
    return this.http.get<{requests: InvitationAccessRequest[]}>(`${this.apiUrl}/invitations/${id}/access-requests`);
  }

  reviewInvitationRequest(id: string, request: string, approve: boolean) {
    return this.http.post<{approved:boolean}>(`${this.apiUrl}/invitations/${id}/access-requests/${request}`, {approve});
  }

  selfRegisterGuest(slug: string, payload: {
    name: string;
    phone?: string;
    email?: string;
    companions?: number;
    companionNames?: string[];
    notes?: string;
    group?: string;
    status?: string;
  }) {
    return this.http.post<{ ok: boolean; pending?: boolean; isNew?: boolean; guest?: GuestAccessResponse['guest']; guestSessionToken?: string; message: string }>(
      `${this.apiUrl}/invitations/public/${slug}/self-register-guest`,
      payload
    );
  }

  getInvitationGuestStatus(slug: string, guestSessionToken: string): Observable<ExternalGuestStatusResponse> {
    return this.http.get<ExternalGuestStatusResponse>(`${this.apiUrl}/invitations/public/${slug}/my-status`, {
      headers: { Authorization: `Bearer ${guestSessionToken}` }
    });
  }

  updateInvitationGuestRsvp(slug: string, guestSessionToken: string, payload: { response: RsvpResponse; companions?: number; companionNames?: string[]; message?: string; declineConfirmed?: boolean }): Observable<{ rsvp: RsvpModel; updated?: boolean }> {
    return this.http.patch<{ rsvp: RsvpModel; updated?: boolean }>(`${this.apiUrl}/invitations/public/${slug}/my-status/rsvp`, payload, { headers: { Authorization: `Bearer ${guestSessionToken}` } });
  }

  removeInvitationGuestPhoto(slug: string, assetId: string, guestSessionToken: string): Observable<MessageResponse> {
    return this.http.delete<MessageResponse>(`${this.apiUrl}/invitations/public/${slug}/my-status/album/${assetId}`, { headers: { Authorization: `Bearer ${guestSessionToken}` } });
  }

  removeInvitationGuestSong(slug: string, songRequestId: string, guestSessionToken: string): Observable<MessageResponse> {
    return this.http.delete<MessageResponse>(`${this.apiUrl}/invitations/public/${slug}/my-status/song/${songRequestId}`, { headers: { Authorization: `Bearer ${guestSessionToken}` } });
  }

  updateInvitationGuestDedication(slug: string, dedicationId: string, guestSessionToken: string, payload: { publicName?: string; message: string; visibility?: 'public' | 'hosts_only' }): Observable<{ dedication: DedicationModel }> {
    return this.http.patch<{ dedication: DedicationModel }>(`${this.apiUrl}/invitations/public/${slug}/my-status/dedication/${dedicationId}`, payload, { headers: { Authorization: `Bearer ${guestSessionToken}` } });
  }

  removeInvitationGuestDedication(slug: string, dedicationId: string, guestSessionToken: string): Observable<MessageResponse> {
    return this.http.delete<MessageResponse>(`${this.apiUrl}/invitations/public/${slug}/my-status/dedication/${dedicationId}`, { headers: { Authorization: `Bearer ${guestSessionToken}` } });
  }

  getGuestByToken(slug: string, token: string): Observable<GuestAccessResponse> {
    return this.http.get<GuestAccessResponse>(`${this.apiUrl}/invitations/public/${slug}/guest-token/${encodeURIComponent(token)}`);
  }

  uploadPublicAlbumPhoto(slug: string, payload: { file: File; name?: string; email?: string; guest?: string; guestSessionToken?: string }): Observable<{ asset: { id: string; status: string } }> {
    return from(optimizeImageForUpload(payload.file, { maxBytes: Math.floor(7.5 * 1024 * 1024), maxDimension: 2048 })).pipe(
      switchMap((optimizedFile) => {
        const formData = new FormData();
        formData.append('file', optimizedFile);
        if (payload.name) formData.append('name', payload.name);
        if (payload.email) formData.append('email', payload.email);
        if (payload.guest) formData.append('guest', payload.guest);
        const options = payload.guestSessionToken ? { headers: { Authorization: `Bearer ${payload.guestSessionToken}` } } : {};
        return this.http.post<{ asset: { id: string; status: string } }>(`${this.apiUrl}/invitations/public/${slug}/album-upload`, formData, options);
      })
    );
  }

  getStaffCheckInSession(token: string): Observable<StaffCheckInSession> {
    return this.http.get<StaffCheckInSession>(`${this.apiUrl}/check-in/${token}`);
  }

  staffCheckIn(token: string, code: string): Observable<{ guest: GuestModel }> {
    return this.http.post<{ guest: GuestModel }>(`${this.apiUrl}/check-in/${token}`, { code });
  }

  listGuests(eventId: string, filters?: { search?: string; status?: string; communicationStatus?: string; group?: string }): Observable<{ guests: GuestModel[] }> {
    let params = new HttpParams();
    if (filters?.search) params = params.set('search', filters.search);
    if (filters?.status) params = params.set('status', filters.status);
    if (filters?.communicationStatus) params = params.set('communicationStatus', filters.communicationStatus);
    if (filters?.group) params = params.set('group', filters.group);
    return this.http.get<{ guests: GuestModel[] }>(`${this.apiUrl}/guests/event/${eventId}`, { params });
  }

  listRsvps(eventId: string): Observable<{ rsvps: RsvpModel[] }> {
    return this.http.get<{ rsvps: RsvpModel[] }>(`${this.apiUrl}/rsvps/event/${eventId}`);
  }

  createGuest(payload: GuestPayload): Observable<{ guest: GuestModel }> {
    return this.http.post<{ guest: GuestModel }>(`${this.apiUrl}/guests`, payload);
  }

  getGuest(id: string): Observable<{ guest: GuestModel }> {
    return this.http.get<{ guest: GuestModel }>(`${this.apiUrl}/guests/${id}`);
  }

  updateGuest(id: string, payload: Partial<GuestPayload>): Observable<{ guest: GuestModel }> {
    return this.http.patch<{ guest: GuestModel }>(`${this.apiUrl}/guests/${id}`, payload);
  }

  deleteGuest(id: string): Observable<MessageResponse> {
    return this.http.delete<MessageResponse>(`${this.apiUrl}/guests/${id}`);
  }

  checkInGuest(code: string): Observable<{ guest: GuestModel }> {
    return this.http.post<{ guest: GuestModel }>(`${this.apiUrl}/guests/check-in`, { code });
  }

  markGuestCommunication(id: string, payload: { communicationStatus: GuestCommunicationStatus; messageType?: GuestMessageType; channel?: GuestMessageChannel }): Observable<{ guest: GuestModel }> {
    return this.http.patch<{ guest: GuestModel }>(`${this.apiUrl}/guests/${id}/communication`, payload);
  }

  getWhatsAppStatus(): Observable<WhatsAppStatusResponse> {
    return this.http.get<WhatsAppStatusResponse>(`${this.apiUrl}/guests/whatsapp/status`);
  }

  getWhatsAppPassStatus(eventId: string): Observable<{ sentGuestIds: string[] }> {
    return this.http.get<{ sentGuestIds: string[] }>(`${this.apiUrl}/guests/event/${eventId}/whatsapp/pass-status`);
  }

  sendGuestWhatsApp(id: string, payload: { messageType: GuestMessageType; text?: string; messageBody?: string; externalUrl?: string; externalLinkLabel?: string; media?: WhatsAppMediaPayload; attachPass?: boolean }): Observable<WhatsAppSendResponse> {
    return this.http.post<WhatsAppSendResponse>(`${this.apiUrl}/guests/${id}/whatsapp`, payload);
  }

  sendBulkWhatsApp(eventId: string, payload: { confirm: boolean; messageType: GuestMessageType; messageBody?: string; externalUrl?: string; externalLinkLabel?: string; media?: WhatsAppMediaPayload; attachPass?: boolean; guestIds?: string[]; filters?: { search?: string; status?: string; communicationStatus?: string; group?: string } }): Observable<WhatsAppBulkResponse> {
    return this.http.post<WhatsAppBulkResponse>(`${this.apiUrl}/guests/event/${eventId}/whatsapp/bulk`, payload);
  }

  downloadGuestPassImage(id: string): Observable<Blob> {
    return this.http.get(`${this.apiUrl}/guests/${id}/pass-image`, { responseType: 'blob' });
  }

  downloadAllPassesZip(eventId: string): Observable<Blob> {
    return this.http.get(`${this.apiUrl}/guests/event/${eventId}/pass-images/zip`, { responseType: 'blob' });
  }

  sendGuestEmail(id: string, payload: { messageType?: GuestMessageType; messageBody?: string; externalUrl?: string; externalLinkLabel?: string; customSubject?: string; attachPass?: boolean }): Observable<EmailSendResponse> {
    return this.http.post<EmailSendResponse>(`${this.apiUrl}/guests/${id}/send-email`, payload);
  }

  sendBulkEmail(eventId: string, payload: { confirm: boolean; messageType?: GuestMessageType; messageBody?: string; externalUrl?: string; externalLinkLabel?: string; customSubject?: string; guestIds?: string[]; attachPass?: boolean }): Observable<EmailBulkResponse> {
    return this.http.post<EmailBulkResponse>(`${this.apiUrl}/events/${eventId}/send-email`, payload);
  }

  importGuests(eventId: string, file: File): Observable<ImportGuestsResponse> {
    const formData = new FormData();
    formData.append('event', eventId);
    formData.append('file', file);
    return this.http.post<ImportGuestsResponse>(`${this.apiUrl}/guests/import`, formData);
  }

  exportGuests(eventId: string, filters?: { search?: string; status?: string; communicationStatus?: string; group?: string }): Observable<Blob> {
    let params = new HttpParams();
    if (filters?.search) params = params.set('search', filters.search);
    if (filters?.status) params = params.set('status', filters.status);
    if (filters?.communicationStatus) params = params.set('communicationStatus', filters.communicationStatus);
    if (filters?.group) params = params.set('group', filters.group);
    return this.http.get(`${this.apiUrl}/guests/event/${eventId}/export`, { params, responseType: 'blob' });
  }

  exportRsvps(eventId: string): Observable<Blob> {
    return this.http.get(`${this.apiUrl}/rsvps/event/${eventId}/export`, { responseType: 'blob' });
  }

  listTemplates(eventType?: EventType, tier?: TemplateTier): Observable<{ templates: TemplateModel[] }> {
    let params = new HttpParams();
    if (eventType) params = params.set('eventType', eventType);
    if (tier) params = params.set('tier', tier);
    return this.http.get<{ templates: TemplateModel[] }>(`${this.apiUrl}/templates`, { params }).pipe(
      catchError(() => of({ templates: [] }))
    );
  }

  createTemplate(payload: Partial<TemplateModel>): Observable<{ template: TemplateModel }> {
    return this.http.post<{ template: TemplateModel }>(`${this.apiUrl}/templates`, payload);
  }

  updateTemplate(id: string, payload: Partial<TemplateModel>): Observable<{ template: TemplateModel }> {
    return this.http.patch<{ template: TemplateModel }>(`${this.apiUrl}/templates/${id}`, payload);
  }

  deleteTemplate(id: string): Observable<MessageResponse> {
    return this.http.delete<MessageResponse>(`${this.apiUrl}/templates/${id}`);
  }

  // -------------------------------------------------------------
  // CUSTOM HTML/CSS TEMPLATES & HOSTING MANAGEMENT
  // -------------------------------------------------------------
  public getLocalCustomSubmissions(): CustomTemplateSubmission[] {
    try {
      const raw = localStorage.getItem('kyndra_custom_template_submissions');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  public saveLocalCustomSubmissions(list: CustomTemplateSubmission[]): void {
    try {
      localStorage.setItem('kyndra_custom_template_submissions', JSON.stringify(list));
    } catch { }
  }

  listCustomTemplateSubmissions(status?: string): Observable<{ submissions: CustomTemplateSubmission[] }> {
    return this.http.get<{ submissions: CustomTemplateSubmission[] }>(`${this.apiUrl}/templates/custom-submissions`, {
      params: status && status !== 'all' ? new HttpParams().set('status', status) : undefined
    }).pipe(
      catchError(() => {
        let subs = this.getLocalCustomSubmissions();
        if (status && status !== 'all') {
          subs = subs.filter(s => s.status === status);
        }
        return of({ submissions: subs });
      })
    );
  }

  getCustomTemplateSubmission(id: string): Observable<{ submission: CustomTemplateSubmission }> {
    return this.http.get<{ submission: CustomTemplateSubmission }>(`${this.apiUrl}/templates/custom-submissions/${id}`).pipe(
      catchError(() => {
        const subs = this.getLocalCustomSubmissions();
        const found = subs.find(s => s.id === id || s._id === id);
        if (found) return of({ submission: found });
        throw new Error('Plantilla personalizada no encontrada');
      })
    );
  }

  submitCustomTemplate(payload: Partial<CustomTemplateSubmission>, options: { requireServer?: boolean } = {}): Observable<{ submission: CustomTemplateSubmission }> {
    const cleanPayload = { ...payload };
    const generatedId = cleanPayload.id || (cleanPayload as any)._id || `custom_tpl_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    cleanPayload.id = generatedId;

    return this.http.post<{ submission: CustomTemplateSubmission }>(`${this.apiUrl}/templates/custom-submissions`, cleanPayload).pipe(
      tap(res => {
        if (!res.submission?._id && !res.submission?.id && options.requireServer) throw new Error('Falta confirmación del servidor.');
        const subId = res.submission?._id || res.submission?.id || generatedId;
        const list = this.getLocalCustomSubmissions();
        if (payload.eventSlug && payload.editedTexts && payload.sourceTemplateKey) {
          try {
            localStorage.setItem(`inv_edited_texts_${payload.eventSlug}_${subId}`, JSON.stringify(payload.editedTexts));
            localStorage.setItem(`inv_source_tpl_${payload.eventSlug}_${subId}`, payload.sourceTemplateKey);
          } catch { /* The server already accepted this submission. */ }
        }
        const mergedSub: CustomTemplateSubmission = {
          ...cleanPayload,
          ...(res.submission || {}),
          id: subId,
          sourceTemplateKey: payload.sourceTemplateKey,
          editedTexts: payload.editedTexts
        } as CustomTemplateSubmission;

        const idx = list.findIndex(s => (s.id && s.id === subId) || (s._id && s._id === subId));
        if (idx >= 0) {
          list[idx] = { ...list[idx], ...mergedSub };
        } else {
          list.unshift(mergedSub);
        }
        this.saveLocalCustomSubmissions(list);
        console.log('test edit: [API] submitCustomTemplate tap: saved merged submission to localStorage list, ID:', subId);
      }),
      catchError(err => {
        if (options.requireServer || err.status === 409) return throwError(() => err);
        const fallbackSub: CustomTemplateSubmission = {
          id: generatedId,
          eventId: payload.eventId,
          eventTitle: payload.eventTitle || 'Evento Especial',
          eventSlug: payload.eventSlug || 'invitacion-especial',
          eventType: payload.eventType || 'otro',
          invitationId: payload.invitationId,
          name: payload.name || 'Plantilla HTML / CSS Personalizada',
          description: payload.description,
          htmlCode: payload.htmlCode || '',
          cssCode: payload.cssCode || '',
          authorName: payload.authorName || 'Anfitrión',
          authorEmail: payload.authorEmail || '',
          notes: payload.notes || '',
          sourceTemplateKey: payload.sourceTemplateKey,
          editedTexts: payload.editedTexts,
          status: 'pending',
          score: payload.score || 90,
          submittedAt: new Date().toISOString()
        };
        const existing = this.getLocalCustomSubmissions();
        const idx = existing.findIndex(s => s.id === generatedId);
        if (idx >= 0) {
          existing[idx] = fallbackSub;
        } else {
          existing.unshift(fallbackSub);
        }
        this.saveLocalCustomSubmissions(existing);
        console.log('test edit: [API] submitCustomTemplate fallback: saved to localStorage list:', fallbackSub);
        return of({ submission: fallbackSub });
      })
    );
  }

  approveCustomTemplateSubmission(id: string, feedback?: string): Observable<{ submission: CustomTemplateSubmission; publicUrl: string; invitation?: InvitationModel }> {
    const list = this.getLocalCustomSubmissions();
    const sub = list.find(s => s.id === id || s._id === id);

    console.log('test edit: [API] approveCustomTemplateSubmission called for ID:', id, ', sub found:', sub);

    if (sub) {
      sub.status = 'approved';
      sub.reviewedAt = new Date().toISOString();
      if (feedback) sub.adminFeedback = feedback;
      const slug = sub.eventSlug || 'invitacion-especial';
      sub.publicUrl = `${window.location.origin}/new/i/${slug}?subId=${sub.id || sub._id}`;
      this.saveLocalCustomSubmissions(list);

      const isTextOverlay = Boolean(sub.editedTexts && Object.keys(sub.editedTexts).length > 0 && sub.sourceTemplateKey);
      console.log('test edit: [API] approveCustomTemplateSubmission - isTextOverlay:', isTextOverlay);
      console.log('test edit: [API] approveCustomTemplateSubmission - sub.sourceTemplateKey:', sub.sourceTemplateKey);
      console.log('test edit: [API] approveCustomTemplateSubmission - sub.editedTexts:', sub.editedTexts);
      console.log('test edit: [API] approveCustomTemplateSubmission - slug:', slug);

      if (isTextOverlay) {
        // TEXT OVERLAY MODE: Store texts keyed to this version and base slug
        localStorage.setItem(`inv_edited_texts_${slug}`, JSON.stringify(sub.editedTexts));
        localStorage.setItem(`inv_source_tpl_${slug}`, sub.sourceTemplateKey!);
        localStorage.setItem(`inv_tpl_${slug}`, sub.sourceTemplateKey!);
        localStorage.setItem(`inv_edited_texts_${slug}_${sub.id}`, JSON.stringify(sub.editedTexts));
        localStorage.setItem(`inv_source_tpl_${slug}_${sub.id}`, sub.sourceTemplateKey!);
        console.log('test edit: [API] TEXT OVERLAY APPROVED for submission ID:', sub.id);
      } else {
        // FULL CUSTOM-HTML MODE: Store code keyed to this version and base slug
        localStorage.setItem(`inv_custom_html_${slug}`, sub.htmlCode);
        localStorage.setItem(`inv_custom_css_${slug}`, sub.cssCode || '');
        localStorage.setItem(`custom_template_html_${slug}`, sub.htmlCode);
        localStorage.setItem(`custom_template_css_${slug}`, sub.cssCode || '');
        localStorage.setItem(`inv_tpl_${slug}`, 'custom-html');
        localStorage.setItem(`inv_custom_html_${slug}_${sub.id}`, sub.htmlCode);
        localStorage.setItem(`inv_custom_css_${slug}_${sub.id}`, sub.cssCode || '');
        localStorage.setItem(`inv_tpl_${slug}_${sub.id}`, 'custom-html');
        console.log('test edit: [API] FULL CUSTOM-HTML APPROVED for submission ID:', sub.id);
      }
    }

    return this.http.post<{ submission: CustomTemplateSubmission; publicUrl: string; invitation?: InvitationModel }>(
      `${this.apiUrl}/templates/custom-submissions/${id}/approve`,
      { feedback }
    ).pipe(
      tap(res => {
        console.log('test edit: [API] approveCustomTemplateSubmission HTTP success response:', res);
        if (res.submission) {
          const resSlug = res.submission.eventSlug || sub?.eventSlug;
          const resSub = res.submission;
          const isResTextOverlay = Boolean(
            (resSub.editedTexts && Object.keys(resSub.editedTexts).length > 0) ||
            (sub?.editedTexts && Object.keys(sub.editedTexts).length > 0)
          ) && (resSub.sourceTemplateKey || sub?.sourceTemplateKey);

          if (resSlug) {
            if (isResTextOverlay) {
              const texts = resSub.editedTexts || sub?.editedTexts || {};
              const srcTpl = resSub.sourceTemplateKey || sub?.sourceTemplateKey || 'classic-vertical';
              localStorage.setItem(`inv_edited_texts_${resSlug}`, JSON.stringify(texts));
              localStorage.setItem(`inv_source_tpl_${resSlug}`, srcTpl);
              localStorage.setItem(`inv_tpl_${resSlug}`, srcTpl);
              console.log('test edit: [API] HTTP tap: persisted text overlay for slug:', resSlug, 'tpl:', srcTpl);
            } else {
              const htmlCode = resSub.htmlCode || sub?.htmlCode || '';
              const cssCode = resSub.cssCode || sub?.cssCode || '';
              localStorage.setItem(`inv_custom_html_${resSlug}`, htmlCode);
              localStorage.setItem(`inv_custom_css_${resSlug}`, cssCode);
              localStorage.setItem(`custom_template_html_${resSlug}`, htmlCode);
              localStorage.setItem(`custom_template_css_${resSlug}`, cssCode);
              localStorage.setItem(`inv_tpl_${resSlug}`, 'custom-html');
              console.log('test edit: [API] HTTP tap: persisted custom-html for slug:', resSlug);
            }
          }
        }
      }),
      catchError(err => {
        console.warn('test edit: [API] approveCustomTemplateSubmission HTTP error, using local fallback:', err);
        if (!sub) throw new Error('Plantilla no encontrada');
        const fallbackSlug = sub.eventSlug || 'invitacion-especial';
        if (sub.htmlCode) {
          localStorage.setItem(`inv_custom_html_${fallbackSlug}`, sub.htmlCode);
          localStorage.setItem(`inv_custom_css_${fallbackSlug}`, sub.cssCode || '');
          localStorage.setItem(`custom_template_html_${fallbackSlug}`, sub.htmlCode);
          localStorage.setItem(`custom_template_css_${fallbackSlug}`, sub.cssCode || '');
          localStorage.setItem(`inv_tpl_${fallbackSlug}`, 'custom-html');
        }
        return of({
          submission: sub,
          publicUrl: sub.publicUrl || `${window.location.origin}/new/i/${fallbackSlug}`
        });
      })
    );
  }


  rejectCustomTemplateSubmission(id: string, feedback?: string): Observable<{ submission: CustomTemplateSubmission }> {
    const list = this.getLocalCustomSubmissions();
    const sub = list.find(s => s.id === id || s._id === id);

    if (sub) {
      sub.status = 'rejected';
      sub.reviewedAt = new Date().toISOString();
      sub.adminFeedback = feedback || 'Se requieren ajustes en la estructura del código HTML/CSS.';
      this.saveLocalCustomSubmissions(list);
    }

    return this.http.post<{ submission: CustomTemplateSubmission }>(`${this.apiUrl}/templates/custom-submissions/${id}/reject`, { feedback }).pipe(
      catchError(() => {
        if (!sub) throw new Error('Plantilla no encontrada');
        return of({ submission: sub });
      })
    );
  }

  deleteCustomTemplateSubmission(id: string): Observable<MessageResponse> {
    const list = this.getLocalCustomSubmissions().filter(s => s.id !== id && s._id !== id);
    this.saveLocalCustomSubmissions(list);
    return this.http.delete<MessageResponse>(`${this.apiUrl}/templates/custom-submissions/${id}`).pipe(
      catchError(() => of({ message: 'Plantilla eliminada correctamente' }))
    );
  }

  // ── AI Template Generation (Gemini / OpenAI / ChatGPT) ──

  previewAiTemplatePrompt(payload: AiTemplateGenerateRequest): Observable<AiTemplatePromptPreviewResponse> {
    return this.http.post<AiTemplatePromptPreviewResponse>(`${this.apiUrl}/templates/ai/preview-prompt`, payload);
  }

  generateAiTemplate(payload: AiTemplateGenerateRequest): Observable<AiTemplateResponse> {
    return this.http.post<AiTemplateResponse>(`${this.apiUrl}/templates/ai/generate`, payload);
  }

  refineAiTemplate(payload: AiTemplateRefineRequest): Observable<AiTemplateResponse> {
    return this.http.post<AiTemplateResponse>(`${this.apiUrl}/templates/ai/refine`, payload);
  }

  saveAiTemplate(payload: { invitationId?: string; eventId?: string; name: string; htmlCode: string; cssCode: string; description?: string }): Observable<{ success: boolean; message: string; publicUrl: string; invitation?: InvitationModel }> {
    return this.http.post<{ success: boolean; message: string; publicUrl: string; invitation?: InvitationModel }>(
      `${this.apiUrl}/templates/ai/save`,
      payload
    ).pipe(
      tap(res => {
        if (res.invitation?.slug) {
          const slug = res.invitation.slug;
          localStorage.setItem(`inv_custom_html_${slug}`, payload.htmlCode);
          localStorage.setItem(`inv_custom_css_${slug}`, payload.cssCode || '');
          localStorage.setItem(`custom_template_html_${slug}`, payload.htmlCode);
          localStorage.setItem(`custom_template_css_${slug}`, payload.cssCode || '');
          localStorage.setItem(`inv_tpl_${slug}`, 'custom-html');
        }
      })
    );
  }

  createUploadUrl(payload: { fileName: string; contentType: string; folder: AssetFolder; event?: string; size?: number }): Observable<UploadUrlResponse> {
    return this.http.post<UploadUrlResponse>(`${this.apiUrl}/assets/upload-url`, payload);
  }

  inspectAssetUrl(url: string): Observable<WhatsAppMediaInspection> {
    return this.http.post<WhatsAppMediaInspection>(`${this.apiUrl}/assets/inspect-url`, { url });
  }

  exportAssetImage(url: string): Observable<Blob> {
    return this.http.get(`${this.apiUrl}/assets/export-image`, { params: { url }, responseType: 'blob' });
  }

  uploadAsset(uploadUrl: string, file: File): Observable<unknown> {
    return this.http.put(uploadUrl, file, { headers: { 'Content-Type': file.type } });
  }

  uploadOptimizedAsset(
    file: File,
    options: { folder: AssetFolder; event?: string; maxBytes?: number; maxDimension?: number; preferWebp?: boolean }
  ): Observable<UploadUrlResponse & { file: File }> {
    const isWhatsApp = options.folder === 'whatsapp-media';
    const maxBytes = options.maxBytes ?? Math.floor(4.5 * 1024 * 1024);
    return from(
      optimizeImageForUpload(file, {
        maxBytes,
        maxDimension: options.maxDimension ?? 2048,
        preferWebp: options.preferWebp ?? !isWhatsApp
      })
    ).pipe(
      switchMap((optimizedFile) =>
        this.createUploadUrl({
          fileName: optimizedFile.name,
          contentType: optimizedFile.type || file.type || 'application/octet-stream',
          folder: options.folder,
          event: options.event,
          size: optimizedFile.size
        }).pipe(
          switchMap((upload) =>
            this.uploadAsset(upload.uploadUrl, optimizedFile).pipe(
              map(() => ({ ...upload, file: optimizedFile }))
            )
          )
        )
      )
    );
  }

  listWhatsAppMedia(eventId: string): Observable<{ assets: WhatsAppMediaAssetModel[] }> {
    return this.http.get<{ assets: WhatsAppMediaAssetModel[] }>(`${this.apiUrl}/assets/events/${eventId}/whatsapp-media`);
  }

  createWhatsAppMedia(eventId: string, payload: {
    key: string;
    url: string;
    type: WhatsAppMediaPayload['type'];
    fileName: string;
    mimetype: string;
    size?: number;
    caption?: string;
  }): Observable<{ asset: WhatsAppMediaAssetModel }> {
    return this.http.post<{ asset: WhatsAppMediaAssetModel }>(`${this.apiUrl}/assets/events/${eventId}/whatsapp-media`, payload);
  }

  deleteWhatsAppMedia(eventId: string, assetId: string): Observable<{ asset: WhatsAppMediaAssetModel }> {
    return this.http.delete<{ asset: WhatsAppMediaAssetModel }>(`${this.apiUrl}/assets/events/${eventId}/whatsapp-media/${assetId}`);
  }

  listPlans(): Observable<{ plans: PlanDefinition[]; checkoutItems?: { packageKey: string; mode: 'subscription' | 'payment'; priceSource: 'disabled' | 'stripe_price' | 'catalog' }[] }> {
    return this.http.get<{ plans: PlanDefinition[]; checkoutItems?: { packageKey: string; mode: 'subscription' | 'payment'; priceSource: 'disabled' | 'stripe_price' | 'catalog' }[] }>(`${this.apiUrl}/payments/plans`);
  }

  getPaymentStatus(eventId?: string): Observable<PaymentStatusResponse> {
    const options = eventId ? { params: new HttpParams().set('eventId', eventId) } : {};
    return this.http.get<PaymentStatusResponse>(`${this.apiUrl}/payments/status`, options);
  }

  openBillingPortal(): Observable<{ url: string }> {
    return this.http.post<{ url: string }>(`${this.apiUrl}/payments/billing-portal`, {});
  }

  createCheckout(payload: {
    package: Exclude<PaymentPackage, 'free'>;
    event?: string;
    billingCycle?: 'monthly' | 'yearly';
    invitation?: string;
  }): Observable<CheckoutResponse> {
    return this.http.post<CheckoutResponse>(`${this.apiUrl}/payments/checkout`, payload);
  }

  confirmCheckoutSession(sessionId?: string): Observable<{
    confirmed: boolean;
    count?: number;
    package?: string;
    createdEventId?: string;
    message?: string;
  }> {
    return this.http.post<{
      confirmed: boolean;
      count?: number;
      package?: string;
      createdEventId?: string;
      message?: string;
    }>(
      `${this.apiUrl}/payments/confirm-session`,
      sessionId ? { sessionId } : {}
    );
  }

  updatePlannerSlot(eventId: string, covered: boolean): Observable<{
    event: EventModel;
    plannerUsage?: PaymentStatusResponse['plannerUsage'];
    eventPlanDefinition?: PlanDefinition;
    message?: string;
  }> {
    return this.http.post<{
      event: EventModel;
      plannerUsage?: PaymentStatusResponse['plannerUsage'];
      eventPlanDefinition?: PlanDefinition;
      message?: string;
    }>(`${this.apiUrl}/payments/planner-slots`, { eventId, covered });
  }

  devSwitchPlan(payload: { package: PaymentPackage; event?: string; billingCycle?: 'monthly' | 'yearly'; invitation?: string }): Observable<CheckoutResponse> {
    return this.http.post<CheckoutResponse>(`${this.apiUrl}/payments/dev-switch-plan`, payload);
  }

  submitRsvp(slug: string, payload: RsvpPayload, guestSessionToken?: string): Observable<{ rsvp: RsvpModel; updated?: boolean }> {
    const headers = guestSessionToken ? { Authorization: `Bearer ${guestSessionToken}` } : undefined;
    return this.http.post<{ rsvp: RsvpModel; updated?: boolean }>(`${this.apiUrl}/rsvps/public/${slug}`, payload, { headers });
  }

  submitExternalRsvp(portalSlug: string, payload: RsvpPayload, guestSessionToken: string): Observable<{ rsvp: RsvpModel; updated?: boolean }> {
    return this.http.post<{ rsvp: RsvpModel; updated?: boolean }>(`${this.apiUrl}/rsvps/public-event/${portalSlug}`, payload, { headers: { Authorization: `Bearer ${guestSessionToken}` } });
  }

  searchPlaces(query: string): Observable<PlaceSearchResult[]> {
    const trimmed = query.trim();
    if (trimmed.length < 3) return of([]);
    return this.http.get<{ places: PlaceSearchResult[] }>(`${this.apiUrl}/locations/search`, { params: new HttpParams().set('q', trimmed) }).pipe(
      map(({ places }) => places || []),
      catchError(() => of([]))
    );
  }

  reverseGeocode(lat: number, lon: number): Observable<{ name?: string; address: string }> {
    const url = `https://www.google.com/maps/search/?api=1&query=${lat},${lon}`;
    return this.http.post<{ location: { name?: string; address?: string } }>(`${this.apiUrl}/locations/inspect-map-url`, { url }).pipe(
      map(({ location }) => ({ name: location?.name, address: location?.address || '' })),
      catchError(() => of({ address: '' }))
    );
  }

  async parseGoogleMapsUrl(mapUrl: string): Promise<{
    name?: string;
    address?: string;
    type?: string;
    lat?: number;
    lon?: number;
    mapUrl?: string;
    wazeUrl?: string;
    phone?: string;
    websiteUrl?: string;
    schedule?: string[];
  }> {
    const trimmed = mapUrl.trim();
    if (!trimmed) return {};
    const response = await this.http.post<{
      location: {
        name?: string;
        address?: string;
        type?: string;
        lat?: number;
        lon?: number;
        mapUrl?: string;
        wazeUrl?: string;
        phone?: string;
        websiteUrl?: string;
        schedule?: string[];
      }
    }>(
      `${this.apiUrl}/locations/inspect-map-url`,
      { url: trimmed }
    ).toPromise();
    return response?.location || {};
  }

  // ── Admin: Almacenamiento y Vigencia ──
  getAdminStorageOverview(params?: { status?: string; search?: string }): Observable<{
    summary: {
      totalEvents: number;
      expiredEvents: number;
      expiringSoonEvents: number;
      activeEvents: number;
      totalAlbumPhotos: number;
      totalGalleryPhotos: number;
      totalWhatsappMedia: number;
      totalStorageBytes: number;
      expiredStorageBytes: number;
      s3BucketBytes: number;
      s3TotalObjects: number;
      s3Connected: boolean;
      s3BucketName: string;
    };
    events: Array<{
      _id: string;
      title: string;
      type: string;
      date: string;
      createdAt: string;
      status: string;
      mode: string;
      owner: { _id: string; name: string; email: string };
      eventPlanKey: string;
      effectivePlanKey: string;
      effectivePlanName: string;
      expiresAt: string;
      daysRemaining: number;
      validityStatus: 'expired' | 'expiring_soon' | 'active';
      billingSource: 'planner_subscription' | 'event_plan' | 'free_trial';
      albumCount: number;
      galleryCount: number;
      whatsappMediaCount: number;
      invitationsCount: number;
      guestsCount: number;
      albumBytes: number;
      galleryBytes: number;
      whatsappBytes: number;
      totalBytes: number;
      albumStorageLimitLabel: string;
      albumStorageLimitBytes: number;
      isEstimated: boolean;
    }>;
  }> {
    let httpParams = new HttpParams();
    if (params?.status && params.status !== 'all') httpParams = httpParams.set('status', params.status);
    if (params?.search?.trim()) httpParams = httpParams.set('search', params.search.trim());
    return this.http.get<any>(`${this.apiUrl}/admin/storage/overview`, { params: httpParams });
  }

  adminPurgeEventMedia(eventId: string): Observable<{
    eventId: string;
    eventTitle: string;
    deletedAlbumAssets: number;
    deletedWhatsappAssets: number;
    clearedGalleryItems: number;
    deletedS3Objects: number;
    freedBytes: number;
    message: string;
  }> {
    return this.http.delete<any>(`${this.apiUrl}/admin/storage/events/${eventId}/media`);
  }

  adminDeleteEvent(eventId: string): Observable<{
    deletedEventId: string;
    deletedEventTitle: string;
    deletedS3Objects: number;
    freedBytes: number;
    message: string;
  }> {
    return this.http.delete<any>(`${this.apiUrl}/admin/storage/events/${eventId}`);
  }

  adminExtendEventValidity(eventId: string, days: number): Observable<{
    eventId: string;
    planExpiresAt: string;
    message: string;
  }> {
    return this.http.post<any>(`${this.apiUrl}/admin/storage/events/${eventId}/extend`, { days });
  }
}

export type TextEntry = [string, string];
export interface TextDraftState {
  shared?: Partial<Pick<InvitationModel['content'],'headline'|'subheadline'|'storyTitle'|'storyBody'>>;
  template: string;
  revision: string;
  entries: TextEntry[];
  versions: {time: string; label: string; entries: TextEntry[]}[];
}

