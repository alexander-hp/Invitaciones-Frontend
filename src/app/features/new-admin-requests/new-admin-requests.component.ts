import { Component, OnInit } from '@angular/core';
import { ApiService } from '../../core/api.service';
import {
  PaymentPackage,
  ServiceRequestCategory,
  ServiceRequestModel,
  ServiceRequestStatus
} from '../../core/models';
import { PlanPermissionsService } from '../../core/plan-permissions.service';

interface StripeConfigRow {
  packageKey: Exclude<PaymentPackage, 'free'>;
  stripePriceId: string;
  mode: 'subscription' | 'payment';
  configured: boolean;
}

@Component({
  selector: 'app-new-admin-requests',
  templateUrl: './new-admin-requests.component.html',
  styleUrls: ['./new-admin-requests.component.css']
})
export class NewAdminRequestsComponent implements OnInit {
  sidebarOpen = false;
  loading = true;
  backendSynced = false;
  message = '';
  error = '';
  busyId = '';

  requests: ServiceRequestModel[] = [];
  searchQuery = '';
  filterCategory: '' | ServiceRequestCategory = '';
  filterStatus: '' | ServiceRequestStatus = '';
  showStripeStatus = false;

  editingNotesId = '';
  adminNotesDraft = '';

  stripeRows: StripeConfigRow[] = [];

  constructor(
    private api: ApiService,
    public planPermissions: PlanPermissionsService
  ) {}

  ngOnInit(): void {
    this.loadRequests();
    this.api.listPlans().subscribe({
      next: ({ checkoutItems }) => this.stripeRows = (checkoutItems || []).map(item => ({
        packageKey: item.packageKey as Exclude<PaymentPackage, 'free'>,
        stripePriceId: item.priceSource === 'stripe_price' ? 'Precio del servidor' : item.priceSource === 'catalog' ? 'Catalogo del servidor' : '',
        mode: item.mode,
        configured: item.priceSource !== 'disabled'
      })),
      error: () => this.stripeRows = []
    });
  }

  loadRequests(): void {
    this.loading = true;
    this.error = '';

    const localRows = this.planPermissions.getLocalAdminRequests();

    this.api.listAdminServiceRequests().subscribe({
      next: ({ requests }) => {
        this.backendSynced = true;
        const mergedMap = new Map<string, ServiceRequestModel>();
        for (const row of requests || []) {
          const id = row._id || row.id;
          if (id) mergedMap.set(id, { ...row, id, source: 'backend' });
        }
        for (const row of localRows) {
          const id = row._id || row.id;
          if (id && !mergedMap.has(id)) {
            mergedMap.set(id, { ...row, id, source: 'local' });
          }
        }
        this.requests = Array.from(mergedMap.values()).sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
        this.loading = false;
      },
      error: () => {
        this.backendSynced = false;
        this.requests = localRows.sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
        this.loading = false;
      }
    });
  }

  get filteredRequests(): ServiceRequestModel[] {
    const q = this.searchQuery.trim().toLowerCase();
    return this.requests.filter(req => {
      if (this.filterCategory && req.category !== this.filterCategory) return false;
      if (this.filterStatus && req.status !== this.filterStatus) return false;
      if (q) {
        const hay = [
          req.itemName,
          req.packageKey,
          req.userName,
          req.userEmail,
          req.eventTitle,
          req.eventId,
          req.notes,
          req.adminNotes
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  get pendingCount(): number {
    return this.requests.filter(r => r.status === 'pending').length;
  }

  get inProgressCount(): number {
    return this.requests.filter(r => r.status === 'in_progress').length;
  }

  get completedCount(): number {
    return this.requests.filter(r => r.status === 'completed').length;
  }

  get totalEstimatedAmount(): number {
    return this.requests
      .filter(r => r.status !== 'canceled')
      .reduce((acc, r) => acc + (Number(r.price) || 0), 0);
  }

  get configuredStripeCount(): number {
    return this.stripeRows.filter(r => r.configured).length;
  }

  categoryLabel(cat: ServiceRequestCategory): string {
    switch (cat) {
      case 'concierge': return 'Concierge';
      case 'service': return 'Servicio';
      case 'addon': return 'Complemento';
      case 'product': return 'Producto';
      case 'plan': return 'Plan';
      default: return cat;
    }
  }

  statusLabel(status: ServiceRequestStatus): string {
    switch (status) {
      case 'pending': return 'Pendiente';
      case 'in_progress': return 'En proceso';
      case 'completed': return 'Completado';
      case 'canceled': return 'Cancelado';
      default: return status;
    }
  }

  paymentStatusLabel(status?: ServiceRequestModel['paymentStatus']): string {
    switch (status) {
      case 'paid': return 'Pagado (Stripe)';
      case 'checkout_started': return 'Checkout Stripe';
      case 'dev_simulated': return 'Modo pruebas';
      default: return 'Por cotizar / cobrar';
    }
  }

  updateStatus(req: ServiceRequestModel, newStatus: ServiceRequestStatus): void {
    const id = req._id || req.id;
    if (!id || this.busyId) return;

    if (req.source === 'local' || !this.backendSynced) {
      this.planPermissions.updateLocalAdminRequest(id, { status: newStatus });
      req.status = newStatus;
      this.flash(`Estado actualizado a «${this.statusLabel(newStatus)}».`);
      return;
    }

    this.busyId = id;
    this.api.updateAdminServiceRequest(id, { status: newStatus }).subscribe({
      next: ({ request }) => {
        req.status = request?.status || newStatus;
        this.busyId = '';
        this.flash(`Estado actualizado a «${this.statusLabel(newStatus)}».`);
      },
      error: err => {
        this.busyId = '';
        this.error = err?.error?.message || 'No se pudo actualizar el estado.';
      }
    });
  }

  startEditNotes(req: ServiceRequestModel): void {
    this.editingNotesId = req._id || req.id;
    this.adminNotesDraft = req.adminNotes || '';
  }

  cancelEditNotes(): void {
    this.editingNotesId = '';
    this.adminNotesDraft = '';
  }

  saveAdminNotes(req: ServiceRequestModel): void {
    const id = req._id || req.id;
    const notes = this.adminNotesDraft.trim();
    if (!id) return;

    if (req.source === 'local' || !this.backendSynced) {
      this.planPermissions.updateLocalAdminRequest(id, { adminNotes: notes });
      req.adminNotes = notes;
      this.cancelEditNotes();
      this.flash('Notas internas guardadas.');
      return;
    }

    this.busyId = id;
    this.api.updateAdminServiceRequest(id, { adminNotes: notes }).subscribe({
      next: () => {
        req.adminNotes = notes;
        this.busyId = '';
        this.cancelEditNotes();
        this.flash('Notas internas guardadas.');
      },
      error: err => {
        this.busyId = '';
        this.error = err?.error?.message || 'No se pudieron guardar las notas.';
      }
    });
  }

  removeLocalEntry(req: ServiceRequestModel): void {
    const id = req._id || req.id;
    if (!id || req.source !== 'local') return;
    this.planPermissions.deleteLocalAdminRequest(id);
    this.requests = this.requests.filter(item => (item._id || item.id) !== id);
    this.flash('Registro local eliminado.');
  }

  private flash(msg: string): void {
    this.message = msg;
    setTimeout(() => {
      if (this.message === msg) this.message = '';
    }, 3500);
  }
}
