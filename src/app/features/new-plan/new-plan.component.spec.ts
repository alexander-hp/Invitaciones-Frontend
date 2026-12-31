import { Subject } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { EventModel, PaymentModel, PaymentStatusResponse } from '../../core/models';
import { PlanPermissionsService } from '../../core/plan-permissions.service';
import { NewPlanComponent } from './new-plan.component';

describe('VEL-15 · pagos y permisos del evento', () => {
  function setup() {
    const responses = [new Subject<PaymentStatusResponse>(), new Subject<PaymentStatusResponse>()];
    const api = jasmine.createSpyObj<ApiService>('ApiService', ['getPaymentStatus']);
    api.getPaymentStatus.and.returnValues(...responses);
    const permissions = new PlanPermissionsService(api);
    const component = new NewPlanComponent(api, null!, null!, null!, null!, permissions);
    const white = component.addons.find(a => a.packageKey === 'addon_white_label')!;
    const plan = (active: boolean) => {
      const base = permissions.resolvePlanDefinition('essential');
      return { eventPlanDefinition: { ...base, limits: { ...base.limits, whiteLabel: active, white_label: active } } } as PaymentStatusResponse;
    };
    component.userEvents = ['a', 'b'].map(_id => ({ _id, plan: 'essential' } as EventModel));
    component.selectEvent(component.userEvents[0]);
    return { component, responses, white, plan };
  }

  it('evita recomprar el extra vigente y permite paquetes acumulables', () => {
    const { component, responses, white, plan } = setup();
    expect(component.canBuyAddon(white)).toBeFalse();
    responses[0].next(plan(true));
    expect(component.isAddonIncluded(white)).toBeTrue();
    expect(component.canBuyAddon(white)).toBeFalse();
    expect(component.canBuyAddon(component.addons.find(a => a.id === 'extra_guests')!)).toBeTrue();
  });

  it('ignora respuestas del evento anterior y permite comprar tras la revocación', () => {
    const { component, responses, white, plan } = setup();
    component.selectEvent(component.userEvents[1]);
    responses[1].next(plan(false));
    responses[0].next(plan(true));
    expect(component.canBuyAddon(white)).toBeTrue();
  });

  it('bloquea el cobro si no se pueden consultar los permisos', () => {
    const { component, responses, white } = setup();
    responses[0].error(new Error('offline'));
    expect(component.eventStatusError).toBeTrue();
    expect(component.canBuyAddon(white)).toBeFalse();
  });

  it('distingue una devolución parcial del estado pagado y conserva centavos', () => {
    const { component } = setup();
    const payment: PaymentModel = { package: 'addon_white_label', amount: 2000, currency: 'mxn', status: 'paid' };
    expect(component.paymentLabel(payment)).toBe('Pagado');
    payment.reconciliation = { state: 'partial_review', refundedAmount: 1005 };
    expect(component.formatAmount(payment)).toBe('$20 MXN');
    expect(component.formatAmount(payment, payment.reconciliation.refundedAmount)).toBe('$10.05 MXN');
    expect(component.paymentLabel(payment)).toBe('Devolución parcial');
    expect(component.needsReview(payment)).toBeTrue();
    payment.status = 'refunded';
    payment.reconciliation = { state: 'reconciled', refundedAmount: 2000 };
    expect(component.paymentLabel(payment)).toBe('Reembolsado');
    expect(component.needsReview(payment)).toBeFalse();
  });
});
