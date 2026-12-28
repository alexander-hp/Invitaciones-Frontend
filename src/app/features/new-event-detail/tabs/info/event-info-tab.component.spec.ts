import { of, throwError } from 'rxjs';
import { PlanPermissionsService } from '../../../../core/plan-permissions.service';
import { EventModel, EventMemberModel } from '../../../../core/models';
import { SimpleChange } from '@angular/core';
import { EventInfoTabComponent } from './event-info-tab.component';

describe('EventInfoTabComponent overview', () => {
  const create = () => {
    const page = new EventInfoTabComponent({} as any, {} as any, new PlanPermissionsService({} as any));
    page.event = {
      _id: 'event-1', title: 'Evento', type: 'boda', date: '2026-12-01',
      hosts: [], venue: {}, status: 'draft', mode: 'invitation',
      access: { owner: true, permissions: [] }
    } as EventModel;
    return page;
  };

  it('separa los movimientos por evento y ordena los más recientes primero', () => {
    const page = create();
    page.payments = [
      {event:'event-1', package:'essential',status:'paid',createdAt:'2026-10-12'},
      {event:'otro',package:'signature',status:'failed',createdAt:'2026-12-02'},
      {event:'event-1',package:'signature',status:'pending',createdAt:'2026-10-20'}
    ];
    expect(page.eventTransactions.map(row => row.status)).toEqual(['pending','paid']);
    expect(page.hasPendingPayment('signature')).toBeTrue();
    page.paymentFilter='paid';
    expect(page.matchingTransactions.length).toBe(1);
    expect(page.latestTransaction?.status).toBe('pending');
  });

  it('toma la tarifa y el periodo del catálogo sin convertir un pago único en suscripción', () => {
    const page = create();
    const plan = page.definitionFor('essential');
    expect(page.billingLabel(plan)).toBe('Pago único');
    expect(page.planValidity({...plan,durationMonths:9})).toBe('9 meses');
    page.plans=[{...plan,amount:12050}];
    expect(page.getPlanPrice('essential')).toContain('120.5');
    expect(page.paymentAmount({amount:12050,currency:'mxn'} as any)).toBe('120.50 MXN');
    expect(page.paymentAmount({amount:0} as any)).toBe('0.00 MXN');
    expect(page.paymentAmount({} as any)).toBe('Sin importe');
  });

  it('no inicia cobro con permiso de lectura, consulta incompleta, doble clic o pago en curso',()=>{
    const page=create();
    (page as any).apiService={createCheckout:jasmine.createSpy()};
    page.currentPlan=page.definitionFor('free');
    page.paymentState='unavailable';
    page.checkoutPlan('essential');
    page.paymentState='ready';
    page.checkoutLoading='essential';
    page.checkoutPlan('essential');
    page.checkoutLoading='';
    page.payments=[{event:'event-1',package:'essential',status:'pending'}];
    page.checkoutPlan('essential');
    page.payments=[];
    page.event.access={owner:false,permissions:['view_payments']};
    expect(page.canViewPlan).toBeTrue();
    page.checkoutPlan('essential');
    expect((page as any).apiService.createCheckout).not.toHaveBeenCalled();
  });

  it('keeps the invitation action visible and secondary settings collapsed', () => {
    const page = create();

    expect(page.collapsedCards['invitations']).toBeFalse();
    expect(page.collapsedCards['details']).toBeTrue();
    expect(page.collapsedCards['cover']).toBeTrue();
    expect(page.collapsedCards['team']).toBeTrue();
    expect(page.collapsedCards['external']).toBeTrue();
    expect(page.collapsedCards['plans']).toBeTrue();
  });

  it('opens event details when editing starts', () => {
    const page = create();

    page.openEditDetails();

    expect(page.editingDetails).toBeTrue();
    expect(page.collapsedCards['details']).toBeFalse();
    expect(page.editDetailsForm.title).toBe('Evento');
  });

  it('expands the section addressed by the event search', () => {
    const page = create();
    page.focusSection = 'cover';

    page.ngOnChanges({ focusSection: new SimpleChange('', 'cover', false) });

    expect(page.collapsedCards['cover']).toBeFalse();
    expect(page.collapsedCards['team']).toBeTrue();
  });
});

describe('Equipo y accesos del evento', () => {
  it('distingue el historial del cupo ocupado y busca por rol', () => {
    const tab = new EventInfoTabComponent({} as any, {} as any, {} as any);
    tab.eventAccessLinks = [
      {role:'dj',url:'/demo',expiresAt:'2030-01-01'},
      {role:'guest_portal',url:'/old',expiresAt:'2001-01-01'},
      {role:'dj',url:'/revoked',expiresAt:'2001-01-01',revokedAt:'2000-01-01'}
    ];
    spyOn(Date,'now').and.returnValue(Date.parse('2027-01-01'));
    expect(tab.activeLinksCount).toBe(1);
    expect(tab.expiredLinksCount).toBe(1);
    expect(tab.revokedLinksCount).toBe(1);
    expect(tab.unrevokedCount).toBe(2);
    tab.linkQuery='dj';
    expect(tab.visibleLinks.map(link=>link.url)).toEqual(['/demo']);
    tab.linkFilter='expired';
    expect(tab.visibleLinks.length).toBe(0);
    tab.linkQuery='';
    expect(tab.visibleLinks[0].url).toBe('/old');
  });

  it('solo muestra permisos confirmados por el servicio', () => {
    const member: EventMemberModel = {_id:'m',email:'prueba@example.test',role:'staff',permissions:['view_event'],status:'active'};
    const updateEventMember = jasmine.createSpy().and.returnValues(
      throwError(() => new Error('Sin conexión')),
      of({member:{...member,permissions:['view_event','check_in']}})
    );
    const tab = new EventInfoTabComponent({updateEventMember} as any,{} as any,{} as any);
    tab.event = {_id:'evt'} as any;
    spyOn(tab,'showSuccess');
    spyOn(tab,'showError');
    tab.toggleExistingMemberPermission(member,'check_in',true);
    expect(tab.permissionsBusy).toBeFalse();
    expect(member.permissions).toEqual(['view_event']);
    tab.toggleExistingMemberPermission(member,'check_in',true);
    expect(member.permissions).toEqual(['view_event','check_in']);
  });
});
