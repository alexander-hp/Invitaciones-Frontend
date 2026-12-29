import { HostListener, Injectable, Component, OnInit, OnDestroy, Optional, ViewChild, ElementRef, AfterViewInit } from '@angular/core';
import { ActivatedRoute, CanDeactivate, Router } from '@angular/router';
import { firstValueFrom, forkJoin, from, of } from 'rxjs';
import { mergeMap, toArray } from 'rxjs/operators';
import * as JSZip from 'jszip';
import { ApiService } from '../../core/api.service';
import { BackgroundTasksService } from '../../core/background-tasks.service';
import { ConfirmDialogService } from '../../core/confirm-dialog.service';
import { EventTutorialService } from '../../core/event-tutorial.service';
import { PlanPermissionsService } from '../../core/plan-permissions.service';
import { AutoAssignStrategy, AutoAssignTablesResponse, EventModel, EventTableModel, GuestModel, GuestStatus, PlanDefinition, TableAutoAssignStrategy, TableShape } from '../../core/models';

import { Box, bounds, decor, freePosition, isFixture, translation } from './layout';
import { MousePointer2, Hand, SquareDashedMousePointer, Magnet, Group, Ungroup, Ruler, Maximize, Minimize, Scan, Plus, Minus } from 'lucide-angular';

@Component({ selector: 'app-seating-chart', templateUrl: './seating-chart.component.html', styleUrls:['./seating-chart.component.css'] })
export class SeatingChartComponent implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('svgCanvas') svgCanvas!: ElementRef<SVGSVGElement>;

  event?: EventModel;
  currentPlan?: PlanDefinition;
  invitationSlug = '';
  exportingAsset = false;
  tables: EventTableModel[] = [];
  guests: GuestModel[] = [];
  loading = true;
  error = '';
  message = '';

  // Canvas state
  viewBox = { x: 0, y: 0, w: 1200, h: 800 };
  zoom = 1;
  selectedTable?: EventTableModel;

  // Create modal
  showCreateModal = false;
  showAdvancedDimensions = false;
  createTab: 'single' | 'batch' = 'single';
  newTable: { name: string; capacity: number; shape: TableShape; width: number; height: number; floor?: number } = { name: '', capacity: 8, shape: 'round' as TableShape, width: 1.2, height: 1.2, floor: 1 };
  batchForm = {
    quantity: 10,
    capacity: 8,
    floor: 1,
    shape: 'round' as TableShape,
    prefix: 'Mesa',
    width: 1.2,
    height: 1.2
  };
  creating = false;
  createError = '';

  // Auto-assign modal
  showAutoAssignModal = false;
  autoAssigning = false;
  autoAssignError = '';
  autoAssignResult?: AutoAssignTablesResponse;
  autoAssignForm = {
    strategy: 'by_group' as AutoAssignStrategy,
    includeConfirmed: true,
    includePending: false,
    includeDeclined: false,
    overwrite: true
  };

  clearingTables = false;
  deletingAllTables = false;

  // Guest Detail Modal
  showGuestDetailModal = false;
  loadingGuestDetail = false;
  selectedGuestForDetail: GuestModel | null = null;

  // Guest panel
  guestSearch = '';
  guestStatusFilter: 'all' | GuestStatus = 'all';
  guestGroupFilter = '';
  draggedGuest?: GuestModel;

  autoAssignStrategy: TableAutoAssignStrategy = 'by_group';
  autoAssignStatuses: Record<GuestStatus, boolean> = { confirmed: true, pending: false, declined: false };
  autoAssignOverwrite = false;
  autoAssignSummary?: { assigned: number; skipped: number };

  // Venue dimensions (in meters)
  venueWidth = 12;
  venueHeight = 8;

  // Floor / Level Management
  activeFloor = 1;
  floorsList: Array<{ id: number; name: string }> = [
    { id: 1, name: 'Planta Baja' }
  ];
  showAddFloorModal = false;
  newFloorName = '';

  get visibleTables(): EventTableModel[] {
    return this.tables.filter(t => (t.floor || 1) === this.activeFloor);
  }

  get assignedCount():number {
    return this.guests.filter(guest=>guest.tableName?.trim()).length;
  }

  get activeFloorObject(): { id: number; name: string } {
    return this.floorsList.find(f => f.id === this.activeFloor) || { id: this.activeFloor, name: `Piso ${this.activeFloor}` };
  }

  selectFloor(floorId: number): void {
    this.activeFloor = floorId;
    this.clearSelection();
  }

  openAddFloorModal(): void {
    if (!this.planPermissions.hasFeature(this.currentPlan, 'multi_floor')) {
      this.planPermissions.openUpgradeModal({
        featureKey: 'multi_floor',
        featureLabel: 'Croquis de múltiples pisos',
        currentPlan: this.currentPlan,
        eventId: this.event?._id || this.event?.id,
        eventTitle: this.event?.title
      });
      return;
    }
    const nextId = this.floorsList.length + 1;
    this.newFloorName = nextId === 2 ? 'Segundo Piso' : `Piso ${nextId}`;
    this.showAddFloorModal = true;
  }

  addFloor(): void {
    if (!this.planPermissions.hasFeature(this.currentPlan, 'multi_floor')) {
      this.showAddFloorModal = false;
      this.openAddFloorModal();
      return;
    }
    if (!this.newFloorName.trim()) return;
    const nextId = Math.max(0, ...this.floorsList.map(f => f.id)) + 1;
    const newFloor = { id: nextId, name: this.newFloorName.trim() };
    this.floorsList = [...this.floorsList, newFloor];
    this.selectFloor(nextId);
    this.showAddFloorModal = false;
    this.message = `Nivel "${newFloor.name}" agregado.`;
    setTimeout(() => this.message = '', 3000);
  }

  deleteFloor(floorId: number, event?: Event): void {
    if (event) {
      event.stopPropagation();
      event.preventDefault();
    }
    if (this.floorsList.length <= 1) {
      this.error = 'Debe haber al menos un nivel en el recinto.';
      setTimeout(() => this.error = '', 3000);
      return;
    }
    const floorObj = this.floorsList.find(f => f.id === floorId);
    if (!floorObj) return;

    const count = this.floorTableCount(floorId);
    const confirmMsg = count > 0
      ? `¿Eliminar el nivel "${floorObj.name}"? Sus ${count} mesa(s) se moverán automáticamente a Planta Baja.`
      : `¿Estás seguro de eliminar el nivel "${floorObj.name}"?`;

    this.confirmDialogService.confirm({
      title: 'Eliminar Nivel',
      message: confirmMsg,
      confirmText: 'Sí, eliminar',
      cancelText: 'Cancelar',
      type: 'danger'
    }).then(confirmed => {
      if (!confirmed) return;

      const tablesOnFloor = this.tables.filter(t => (t.floor || 1) === floorId);
      if (tablesOnFloor.length > 0 && this.eventId) {
        const requests = tablesOnFloor.map(t =>
          this.api.updateTable(this.eventId, this.getTableId(t), { floor: 1, floorName: 'Planta Baja' } as any)
        );
        from(requests).pipe(
          mergeMap(req => req, 3),
          toArray()
        ).subscribe({
          next: () => {
            this.tables.forEach(t => {
              if ((t.floor || 1) === floorId) {
                t.floor = 1;
                t.floorName = 'Planta Baja';
              }
            });
            this.finishFloorDeletion(floorId, floorObj.name);
          },
          error: (err) => {
            this.error = err.error?.message || 'Error al reubicar mesas del nivel.';
          }
        });
      } else {
        this.finishFloorDeletion(floorId, floorObj.name);
      }
    });
  }

  private finishFloorDeletion(floorId: number, floorName: string): void {
    this.floorsList = this.floorsList.filter(f => f.id !== floorId);
    if (this.activeFloor === floorId) {
      this.selectFloor(1);
    }
    this.message = `Nivel "${floorName}" eliminado correctamente.`;
    setTimeout(() => this.message = '', 3000);
  }

  setTableFloor(table: EventTableModel, floorId: number): void {
    const tableId = this.getTableId(table);
    if (!this.eventId || !tableId) return;
    const floorObj = this.floorsList.find(f => f.id === floorId) || { id: floorId, name: `Piso ${floorId}` };

    this.api.updateTable(this.eventId, tableId, { floor: floorId, floorName: floorObj.name }).subscribe({
      next: () => {
        table.floor = floorId;
        table.floorName = floorObj.name;
        this.message = `"${table.name}" movida a ${floorObj.name}.`;
        this.loadTables(this.eventId!);
        setTimeout(() => this.message = '', 3000);
      },
      error: (err) => {
        this.error = err.error?.message || 'Error al cambiar piso de la mesa.';
      }
    });
  }

  floorTableCount(floorId: number): number {
    return this.tables.filter(t => (t.floor || 1) === floorId).length;
  }

  shapes: { value: TableShape; label: string; icon: string; category: 'table' | 'element' }[] = [
    ...decor.map(d=>({value:d.value,label:d.label,icon:'',category:'element' as const})),
    // Mesas de invitados
    { value: 'round', label: 'Mesa Redonda', icon: '⭕', category: 'table' },
    { value: 'rect', label: 'Mesa Rectangular', icon: '⬜', category: 'table' },
    { value: 'oval', label: 'Mesa Ovalada', icon: '🔵', category: 'table' },
    { value: 'square', label: 'Mesa Cuadrada', icon: '🟩', category: 'table' },

    // Elementos del Salón / Evento
    { value: 'dance_floor', label: '💃 Pista de Baile', icon: '💃', category: 'element' },
    { value: 'stage_dj', label: '🎧 Escenario / DJ', icon: '🎧', category: 'element' },
    { value: 'bar', label: '🍸 Barra de Bebidas', icon: '🍸', category: 'element' },
    { value: 'gift_table', label: '🎁 Mesa de Regalos', icon: '🎁', category: 'element' },
    { value: 'cake_table', label: '🎂 Mesa de Pastel', icon: '🎂', category: 'element' },
    { value: 'photobooth', label: '📷 Photocall / Photo Booth', icon: '📷', category: 'element' },
    { value: 'entrance', label: '🚪 Entrada / Acceso', icon: '🚪', category: 'element' }
  ];

  eventTypeIcon(type?: string): string {
    switch (type) {
      case 'boda': return '💍';
      case 'xv': return '👑';
      case 'bautizo': return '🕊️';
      case 'cumpleanos': return '🎂';
      case 'graduacion': return '🎓';
      case 'baby_shower': return '🍼';
      case 'corporativo': return '💼';
      default: return '🎉';
    }
  }

  formatDate(dateStr?: string): string {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return dateStr;
    return date.toLocaleDateString('es-ES', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
  }

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private api: ApiService,
    private confirmDialogService: ConfirmDialogService,
    private backgroundTasks: BackgroundTasksService,
    public planPermissions: PlanPermissionsService,
    @Optional() private tutorialService?: EventTutorialService
  ) { }

  hasPlanFeature(featureKey: string): boolean {
    return this.planPermissions.hasFeature(this.currentPlan || this.event?.plan, featureKey);
  }

  openTutorial(): void {
    void this.tutorialService?.runPageTour('seating-chart');
  }

  ngOnDestroy(): void {
    clearTimeout(this.timer);
    this.tutorialService?.stopTour();
  }

  ngOnInit(): void {
    this.load();
  }

  ngAfterViewInit(): void { }

  load(): void {
    const eventId = this.route.snapshot.paramMap.get('id') || '';
    this.loading = true;
    this.api.getPaymentStatus(eventId).subscribe({
      next: res => {
        this.currentPlan = this.planPermissions.resolvePlanDefinition(res.eventPlanDefinition || res.planDefinition);
      },
      error: () => {
        this.currentPlan = this.planPermissions.resolvePlanDefinition(this.event?.plan || 'free');
      }
    });
    this.api.getEvent(eventId).subscribe({
      next: (res: any) => {
        const event = res.event;
        this.event = event;
        this.invitationSlug = res.invitation?.slug || res.event?.invitationSlug || '';
        if (event.venue?.width) {
          this.venueWidth = event.venue.width;
        }
        if (event.venue?.height) {
          this.venueHeight = event.venue.height;
        }
        this.loadTables(eventId);
        this.loadGuests(eventId);
      },
      error: (err) => { this.error = err.error?.message || 'Evento no encontrado'; this.loading = false; }
    });
  }

  private loadTables(eventId: string): void {
    this.api.listTables(eventId).subscribe({
      next: ({ tables, seatingSize }) => {
        if (this.loading) {
          this.venueWidth=seatingSize?.width || this.venueWidth;
          this.venueHeight=seatingSize?.height || this.venueHeight;
          this.resetDimensions();
          this.resetView();
        }
        this.tables = tables.map((t, i) => ({
          ...t,
          floor: t.floor || 1,
          floorName: t.floorName || (t.floor === 2 ? 'Segundo Piso' : (t.floor && t.floor > 1 ? `Piso ${t.floor}` : 'Planta Baja')),
          x: t.x ?? (100 + (i % 5) * 200),
          y: t.y ?? (100 + Math.floor(i / 5) * 200),
          shape: t.shape || 'round',
          width: t.width || 120,
          height: t.height || 120,
          ...this.queued.get(this.getTableId(t))
        }));
        // Legacy list imports use (0,0) for every item. Preserve the first real corner position.
        const origins=new Set<number>();
        this.suggested.clear();
        for (const table of this.tables) {
          if (table.x!==0 || table.y!==0) continue;
          const floor=table.floor || 1;
          if (origins.has(floor) && !table.layoutGroup && !this.queued.has(this.getTableId(table))) {
            const occupied=this.tables.filter(t=>t!==table && t.floor===floor).map(bounds);
            const box=bounds(table);
            const pos=freePosition(occupied,box.width,box.height,this.venueWidth*100,this.venueHeight*100);
            if (pos) {
              Object.assign(table,pos);
              this.suggested.set(this.getTableId(table),pos);
            }
          }
          origins.add(floor);
        }
        if (this.selectedTable) {
          this.selectedTable=this.visibleTables.find(t=>this.getTableId(t)===this.getTableId(this.selectedTable!));
          if (!this.selectedTable) this.clearSelection();
        }

        // Rebuild floorsList dynamically from existing tables
        const floorMap = new Map<number, string>();
        floorMap.set(1, 'Planta Baja');
        this.tables.forEach(t => {
          const fId = t.floor || 1;
          const fName = t.floorName || (fId === 1 ? 'Planta Baja' : `Piso ${fId}`);
          floorMap.set(fId, fName);
        });

        this.floorsList = Array.from(floorMap.entries())
          .sort(([a], [b]) => a - b)
          .map(([id, name]) => ({ id, name }));

        this.loading = false;
      },
      error: () => { this.loading=false; this.error='No se pudo cargar el croquis. Recarga para reintentar.'; }
    });
  }

  private loadGuests(eventId: string): void {
    this.api.listGuests(eventId).subscribe({ next: ({ guests }) => this.guests = guests, error: () => { } });
  }

  get eventId(): string { return this.event?._id || this.event?.id || ''; }

  get unassignedGuests(): GuestModel[] {
    const search = this.guestSearch.toLowerCase().trim();
    return this.guests.filter(g => {
      if (g.tableName) return false;
      if (search && !g.name.toLowerCase().includes(search)) return false;
      if (this.guestStatusFilter !== 'all' && g.status !== this.guestStatusFilter) return false;
      if (this.guestGroupFilter && (g.group || '') !== this.guestGroupFilter) return false;
      return true;
    });
  }

  get groups(): string[] {
    return Array.from(new Set(this.guests.map(g => g.group).filter(Boolean) as string[])).sort((a, b) => a.localeCompare(b));
  }

  get selectedAutoAssignStatuses(): GuestStatus[] {
    return (Object.keys(this.autoAssignStatuses) as GuestStatus[]).filter(status => this.autoAssignStatuses[status]);
  }

  get missingTables(): Array<{ name: string; guests: number; seats: number }> {
    const tableNames = new Set(this.tables.map(t => t.name.trim().toLowerCase()));
    const missingMap = new Map<string, { name: string; guests: number; seats: number }>();

    this.guests.forEach(g => {
      if (g.tableName && g.tableName.trim()) {
        const nameTrimmed = g.tableName.trim();
        const nameLower = nameTrimmed.toLowerCase();
        if (!tableNames.has(nameLower)) {
          const current = missingMap.get(nameLower) || { name: nameTrimmed, guests: 0, seats: 0 };
          current.guests += 1;
          current.seats += 1 + (g.allowedCompanions || 0);
          missingMap.set(nameLower, current);
        }
      }
    });

    return Array.from(missingMap.values()).sort((a, b) => a.name.localeCompare(b.name));
  }

  getTableId(t: EventTableModel): string { return (t as any)._id || (t as any).id || ''; }
  getGuestId(g: GuestModel): string { return (g as any)._id || (g as any).id || ''; }

  tableColor(t: EventTableModel): string {
    const occupied = t.occupied || 0;
    if (occupied > t.capacity) return 'var(--nw-danger)';    // Red (over capacity)
    if (occupied === t.capacity) return 'var(--nw-success)'; // Green (full/complete)
    return 'var(--nw-info)';                                 // Blue (has empty seats / gaps)
  }

  tableFill(t: EventTableModel): string {
    const occupied = t.occupied || 0;
    if (occupied > t.capacity) return 'rgba(248,113,113,.15)';    // Translucent Red
    if (occupied === t.capacity) return 'rgba(52,211,153,.15)';   // Translucent Green
    return 'rgba(96,165,250,.12)';                                // Translucent Blue
  }

  occupancyPercent(t: EventTableModel): number {
    return t.capacity ? Math.min(100, ((t.occupied || 0) / t.capacity) * 100) : 0;
  }

  isElementShape(shape?: string): boolean {
    return isFixture(shape);
  }

  onShapeSelect(shape: TableShape): void {
    this.newTable.shape = shape;
    const fixture = decor.find(d=>d.value===shape);
    if (fixture) {
      this.newTable.width=fixture.defaultWidth;
      this.newTable.height=fixture.defaultHeight;
      this.newTable.capacity=0;
      let n=1;
      while (this.tables.some(t=>t.name===fixture.label+' '+n)) n++;
      this.newTable.name=fixture.label+' '+n;
      this.showAdvancedDimensions=true;
      return;
    }
    switch (shape) {
      case 'dance_floor':
        this.newTable.name = 'Pista de Baile';
        this.newTable.capacity = 0;
        this.newTable.width = 4.0;
        this.newTable.height = 4.0;
        break;
      case 'stage_dj':
        this.newTable.name = 'Escenario / DJ';
        this.newTable.capacity = 0;
        this.newTable.width = 3.2;
        this.newTable.height = 1.8;
        break;
      case 'bar':
        this.newTable.name = 'Barra de Bebidas';
        this.newTable.capacity = 0;
        this.newTable.width = 3.0;
        this.newTable.height = 1.2;
        break;
      case 'gift_table':
        this.newTable.name = 'Mesa de Regalos';
        this.newTable.capacity = 0;
        this.newTable.width = 2.2;
        this.newTable.height = 1.2;
        break;
      case 'cake_table':
        this.newTable.name = 'Mesa de Pastel';
        this.newTable.capacity = 0;
        this.newTable.width = 1.6;
        this.newTable.height = 1.6;
        break;
      case 'photobooth':
        this.newTable.name = 'Photo Booth';
        this.newTable.capacity = 0;
        this.newTable.width = 2.4;
        this.newTable.height = 1.6;
        break;
      case 'entrance':
        this.newTable.name = 'Entrada Principal';
        this.newTable.capacity = 0;
        this.newTable.width = 2.4;
        this.newTable.height = 1.0;
        break;
      default:
        const diningTables = this.tables.filter(t => !this.isElementShape(t.shape));
        this.newTable.name = `Mesa ${diningTables.length + 1}`;
        this.newTable.capacity = 8;
        this.newTable.width = 1.2;
        this.newTable.height = 1.2;
        break;
    }
  }

  onBatchShapeSelect(shape: TableShape): void {
    this.batchForm.shape = shape;
    switch (shape) {
      case 'rect':
        this.batchForm.width = 2.0;
        this.batchForm.height = 1.0;
        break;
      case 'oval':
        this.batchForm.width = 2.2;
        this.batchForm.height = 1.2;
        break;
      case 'square':
        this.batchForm.width = 1.5;
        this.batchForm.height = 1.5;
        break;
      case 'round':
      default:
        this.batchForm.width = 1.2;
        this.batchForm.height = 1.2;
        break;
    }
  }

  // ── Create Table / Element ──
  openCreateModal(): void {
    const diningTables = this.tables.filter(t => !this.isElementShape(t.shape));
    this.newTable = {
      name: `Mesa ${diningTables.length + 1}`,
      capacity: 8,
      shape: 'round',
      width: 1.2,
      height: 1.2,
      floor: this.activeFloor
    };
    this.batchForm = {
      quantity: 10,
      capacity: 8,
      floor: this.activeFloor,
      shape: 'round',
      prefix: 'Mesa',
      width: 1.2,
      height: 1.2
    };
    this.createTab = 'single';
    this.showAdvancedDimensions = false;
    this.createError = '';
    this.showCreateModal = true;
  }

  createTable(): void {
    if (!this.newTable.name.trim()) { this.createError = 'Nombre requerido'; return; }
    this.creating = true;
    this.createError = '';

    const targetFloorId = Number(this.newTable.floor || this.activeFloor);
    const floorObj = this.floorsList.find(f => f.id === targetFloorId) || { id: targetFloorId, name: `Piso ${targetFloorId}` };

    // Position in empty area of selected floor
    const floorTables = this.tables.filter(t => (t.floor || 1) === targetFloorId);
    const width = Math.round(this.newTable.width*100);
    const height = this.newTable.shape==='square' ? width : Math.round(this.newTable.height*100);
    if (![width,height].every(n=>n>=10 && n<=1200)) {
      this.creating=false;
      this.createError='Las medidas deben estar entre 0.1 y 12 m.';
      return;
    }
    const pos=freePosition(floorTables.map(bounds),width,height,this.venueWidth*100,this.venueHeight*100);
    if (!pos) {
      this.creating=false;
      this.createError='No hay espacio libre. Amplía las medidas del salón o reduce el tamaño del objeto.';
      return;
    }
    const {x,y}=pos;
    this.api.createTable(this.eventId, {
      name: this.newTable.name.trim(),
      capacity: this.isElementShape(this.newTable.shape) ? 0 : Math.max(1, Number(this.newTable.capacity || 1)),
      shape: this.newTable.shape,
      width, height,
      floor: targetFloorId,
      floorName: floorObj.name,
      x, y, order: this.tables.length
    }).subscribe({
      next: ({ table }) => {
        this.tables = [...this.tables, {
          ...table,
          x: table.x || x,
          y: table.y || y,
          shape: table.shape || this.newTable.shape,
          width: table.width || Math.round(this.newTable.width * 100),
          height: table.height || Math.round(this.newTable.height * 100),
          floor: table.floor || targetFloorId,
          floorName: table.floorName || floorObj.name,
          guests: []
        }];
        this.selectFloor(targetFloorId);
        this.selectItem(this.tables[this.tables.length-1]);
        this.showCreateModal = false;
        this.creating = false;
        this.markSaved();
        this.message = `Se agregó "${table.name}" en ${floorObj.name}`;
        setTimeout(() => this.message = '', 3000);
      },
      error: (err) => { this.createError = err.error?.message || 'Error creando mesa'; this.creating = false; }
    });
  }

  createBatchTables(): void {
    const qty = Math.max(1, Math.min(50, Number(this.batchForm.quantity || 1)));
    const cap = Math.max(1, Math.min(100, Number(this.batchForm.capacity || 1)));
    const targetFloorId = Number(this.batchForm.floor || this.activeFloor);
    const floorObj = this.floorsList.find(f => f.id === targetFloorId) || { id: targetFloorId, name: `Piso ${targetFloorId}` };
    const shape = this.batchForm.shape || 'round';
    const prefix = (this.batchForm.prefix || 'Mesa').trim();

    this.creating = true;
    this.createError = '';

    const existingNames = new Set(this.tables.map(t => t.name.toLowerCase()));

    let startNumber = 1;
    const prefixLower = prefix.toLowerCase();
    const regex = new RegExp(`^${prefixLower}\\s*(\\d+)$`, 'i');
    for (const t of this.tables) {
      const match = t.name.match(regex);
      if (match) {
        const num = parseInt(match[1], 10);
        if (!isNaN(num) && num >= startNumber) {
          startNumber = num + 1;
        }
      }
    }

    const occupied = this.tables.filter(t => (t.floor || 1) === targetFloorId).map(bounds);

    const payloadList: Array<{ name: string; capacity: number; shape: string; width: number; height: number; floor: number; floorName: string; x: number; y: number; order: number }> = [];

    let currentNum = startNumber;
    for (let i = 0; i < qty; i++) {
      let tableName = `${prefix} ${currentNum}`;
      while (existingNames.has(tableName.toLowerCase())) {
        currentNum++;
        tableName = `${prefix} ${currentNum}`;
      }
      existingNames.add(tableName.toLowerCase());

      const widthPx = Math.min(1200, Math.max(40, Math.round((this.batchForm.width || 1.2) * 100)));
      const heightPx = Math.min(1200, Math.max(40, Math.round((this.batchForm.height || 1.2) * 100)));

      const pos=freePosition(occupied,widthPx,heightPx,this.venueWidth*100,this.venueHeight*100);
      if (!pos) {
        this.creating=false;
        this.createError='No cabe el lote completo. Amplía el salón o reduce la cantidad.';
        return;
      }
      const {x,y}=pos;
      occupied.push({...pos,width:widthPx,height:heightPx});
      payloadList.push({
        name: tableName,
        capacity: cap,
        shape,
        width: widthPx,
        height: heightPx,
        floor: targetFloorId,
        floorName: floorObj.name,
        x,
        y,
        order: this.tables.length + i
      });
      currentNum++;
    }

    const applyTablesSuccess = (tables: EventTableModel[]) => {
      this.tables = [...this.tables, ...tables];
      this.markSaved();
      this.selectFloor(targetFloorId);
      this.showCreateModal = false;
      this.creating = false;
      this.message = `¡Se crearon ${tables.length} mesas exitosamente en ${floorObj.name}!`;
      setTimeout(() => this.message = '', 4000);
    };

    this.api.createTablesBatch(this.eventId, payloadList).subscribe({
      next: ({ tables }) => {
        const mappedTables = tables.map((table, idx) => ({
          ...table,
          x: table.x || payloadList[idx].x,
          y: table.y || payloadList[idx].y,
          shape: table.shape || shape,
          width: table.width || 120,
          height: table.height || 120,
          floor: table.floor || targetFloorId,
          floorName: table.floorName || floorObj.name,
          guests: []
        }));
        applyTablesSuccess(mappedTables);
      },
      error: () => {
        // Fallback: parallel single table creation if batch route is not reached
        const requests = payloadList.map(p => this.api.createTable(this.eventId, p));
        from(requests).pipe(
          mergeMap(req => req, 3),
          toArray()
        ).subscribe({
          next: (results) => {
            const mappedTables = results.map((res, idx) => ({
              ...res.table,
              x: res.table.x || payloadList[idx].x,
              y: res.table.y || payloadList[idx].y,
              shape: res.table.shape || shape,
              width: res.table.width || 120,
              height: res.table.height || 120,
              floor: res.table.floor || targetFloorId,
              floorName: res.table.floorName || floorObj.name,
              guests: []
            }));
            applyTablesSuccess(mappedTables);
          },
          error: (err) => {
            this.createError = err.error?.message || 'Error al generar mesas en lote.';
            this.creating = false;
          }
        });
      }
    });
  }

  openAutoAssignModal(): void {
    if (!this.hasPlanFeature('auto_seating')) {
      this.planPermissions.openUpgradeModal({
        featureKey: 'auto_seating',
        featureLabel: 'Asignación automática de mesas',
        currentPlan: this.currentPlan,
        eventId: this.route.snapshot.paramMap.get('id') || undefined,
        eventTitle: this.event?.title
      });
      return;
    }
    this.showAutoAssignModal = true;
    this.autoAssignError = '';
    this.autoAssignResult = undefined;
  }

  runAutoAssign(): void {
    const eventId = this.route.snapshot.paramMap.get('id') || '';
    if (!eventId) return;

    const includeStatuses: string[] = [];
    if (this.autoAssignForm.includeConfirmed) includeStatuses.push('confirmed');
    if (this.autoAssignForm.includePending) includeStatuses.push('pending');
    if (this.autoAssignForm.includeDeclined) includeStatuses.push('declined');

    if (includeStatuses.length === 0) {
      this.autoAssignError = 'Debes seleccionar al menos un estado de invitado a incluir.';
      return;
    }

    this.autoAssigning = true;
    this.autoAssignError = '';
    this.autoAssignResult = undefined;

    this.api.autoAssignTables(eventId, {
      strategy: this.autoAssignForm.strategy,
      includeStatuses,
      overwrite: this.autoAssignForm.overwrite
    }).subscribe({
      next: (res) => {
        this.autoAssigning = false;
        this.autoAssignResult = res;
        this.message = `Asignación automática completada: ${res.assigned.length} invitados asignados.`;
        this.loadTables(eventId);
        this.loadGuests(eventId);
        setTimeout(() => this.message = '', 4000);
      },
      error: (err) => {
        this.autoAssigning = false;
        this.autoAssignError = err.error?.message || 'Error al ejecutar la asignación automática de mesas.';
      }
    });
  }

  get hasAssignedGuests(): boolean {
    return this.guests.some(g => !!g.tableName);
  }

  clearAssignments(): void {
    const assigned = this.guests.filter(g => !!g.tableName && !!(g._id || g.id));
    if (assigned.length === 0) {
      this.message = 'No hay invitados con mesa asignada.';
      setTimeout(() => this.message = '', 3000);
      return;
    }

    this.confirmDialogService.confirm({
      title: 'Limpiar Asignaciones',
      message: `¿Estás seguro de que deseas desasignar a los ${assigned.length} invitados de sus mesas?`,
      confirmText: 'Sí, desasignar',
      cancelText: 'Cancelar',
      type: 'warning'
    }).then(confirmed => {
      if (!confirmed) return;

      const eventId = this.route.snapshot.paramMap.get('id') || '';
      this.clearingTables = true;
      const requests = assigned.map(g => this.api.updateGuest((g._id || g.id)!, { tableName: '', seatLabel: '' } as any));

      from(requests).pipe(
        mergeMap(req => req, 3),
        toArray()
      ).subscribe({
        next: () => {
          this.clearingTables = false;
          this.message = `Se desasignaron ${assigned.length} invitados de sus mesas.`;
          if (eventId) {
            this.loadTables(eventId);
            this.loadGuests(eventId);
          }
          setTimeout(() => this.message = '', 4000);
        },
        error: (err) => {
          this.clearingTables = false;
          this.error = err.error?.message || 'Error al limpiar asignaciones de mesas.';
        }
      });
    });
  }

  createMissingTable(name: string, capacity: number): void {
    this.creating = true;
    const x = 80 + (this.tables.length % 5) * 180;
    const y = 80 + Math.floor(this.tables.length / 5) * 180;

    // Use default capacity of 8, or dynamic capacity if more seats are needed
    const defaultCapacity = Math.max(8, capacity);

    this.api.createTable(this.eventId, {
      name: name,
      capacity: defaultCapacity,
      shape: 'round',
      width: 120,
      height: 120,
      x, y, order: this.tables.length
    }).subscribe({
      next: ({ table }) => {
        this.tables = [...this.tables, {
          ...table,
          x: table.x || x,
          y: table.y || y,
          shape: table.shape || 'round',
          width: table.width || 120,
          height: table.height || 120,
          guests: []
        }];
        this.creating = false;
        // Reload to recalculate occupancies and assigned guests lists
        this.loadTables(this.eventId);
        this.loadGuests(this.eventId);
        this.message = `Mesa "${name}" colocada en el croquis`;
        setTimeout(() => this.message = '', 3000);
      },
      error: (err) => {
        this.error = err.error?.message || 'Error al colocar mesa faltante';
        this.creating = false;
      }
    });
  }

  autoAssignTables(): void {
    if (!this.eventId) return;
    const includeStatuses = this.selectedAutoAssignStatuses;
    if (!includeStatuses.length) {
      this.error = 'Selecciona al menos un estado para autoasignar.';
      return;
    }

    const executeAutoAssign = () => {
      this.autoAssigning = true;
      this.error = '';
      this.autoAssignSummary = undefined;
      this.api.autoAssignTables(this.eventId, {
        strategy: this.autoAssignStrategy,
        includeStatuses,
        overwrite: this.autoAssignOverwrite
      }).subscribe({
        next: ({ assigned, skipped, tables }) => {
          this.tables = tables;
          this.autoAssignSummary = { assigned: assigned.length, skipped: skipped.length };
          this.message = `Autoasignación lista: ${assigned.length} asignados, ${skipped.length} sin espacio.`;
          this.autoAssigning = false;
          this.loadGuests(this.eventId);
          setTimeout(() => this.message = '', 4000);
        },
        error: (err) => {
          this.error = err.error?.message || 'No se pudo autoasignar mesas.';
          this.autoAssigning = false;
        }
      });
    };

    if (this.autoAssignOverwrite) {
      this.confirmDialogService.confirm({
        title: 'Auto-asignación de Mesas',
        message: 'Esto puede reemplazar mesas ya asignadas para los estados seleccionados. ¿Deseas continuar?',
        confirmText: 'Sí, reemplazar',
        cancelText: 'Cancelar',
        type: 'warning'
      }).then(confirmed => {
        if (confirmed) executeAutoAssign();
      });
    } else {
      executeAutoAssign();
    }
  }

  changeProperty(t:EventTableModel, field:'width'|'height'|'name'|'shape'|'capacity', input:HTMLInputElement|HTMLSelectElement):void {
    const value=input.value.trim();
    if (!value || !input.checkValidity() || (field==='name' && this.tables.some(other=>other!==t && other.name.toLowerCase()===value.toLowerCase()))) {
      this.error='Revisa el valor y que el nombre no esté repetido.';
      input.value=String(field==='width'||field==='height' ? Number(t[field])/100 : t[field]);
      return;
    }
    const patch:Partial<EventTableModel>={};
    if (field==='name') patch.name=value;
    if (field==='shape') patch.shape=value as TableShape;
    if (field==='capacity') patch.capacity=Number(value);
    if (field==='width'||field==='height') patch[field]=Math.round(Number(value)*100);
    if ((patch.shape||t.shape)==='square') patch.height=patch.width||t.width;
    const box=bounds({...t,...patch});
    if (box.width>this.venueWidth*100 || box.height>this.venueHeight*100) {
      this.error='Ese tamaño supera el espacio del salón.';
      input.value=String(field==='width'||field==='height' ? Number(t[field])/100 : t[field]);
      return;
    }
    if (box.x+box.width>this.venueWidth*100) patch.x=Math.round(this.venueWidth*100-box.width);
    if (box.y+box.height>this.venueHeight*100) patch.y=Math.round(this.venueHeight*100-box.height);
    Object.assign(t,patch);
    t.available=t.capacity-(t.occupied||0);
    t.overCapacity=t.available<0;
    this.queue(t,patch);
  }

  deleteTable(t: EventTableModel): void {
    this.confirmDialogService.confirm({
      title: 'Eliminar Mesa',
      message: `¿Estás seguro de eliminar la mesa "${t.name}"?`,
      confirmText: 'Sí, eliminar',
      cancelText: 'Cancelar',
      type: 'danger'
    }).then(confirmed => {
      if (!confirmed) return;
      this.api.deleteTable(this.eventId, this.getTableId(t)).subscribe({
        next: () => {
          this.suggested.delete(this.getTableId(t));
          this.tables = this.tables.filter(table => this.getTableId(table) !== this.getTableId(t));
          this.clearSelection();
          this.message = 'Mesa eliminada';
          setTimeout(() => this.message = '', 3000);
        },
        error: (err) => this.error = err.error?.message || 'Error eliminando mesa'
      });
    });
  }

  deleteAllTables(): void {
    if (!this.eventId || this.tables.length === 0) return;
    const count = this.tables.length;
    this.confirmDialogService.confirm({
      title: 'Borrar Todas las Mesas',
      message: `⚠️ ¿Estás seguro de que deseas ELIMINAR TODAS LAS MESAS (${count})? Esta acción borrará todas las mesas del croquis.`,
      confirmText: 'Sí, borrar todas',
      cancelText: 'Cancelar',
      type: 'danger'
    }).then(confirmed => {
      if (!confirmed) return;

      this.deletingAllTables = true;
      const deleteRequests = this.tables.map(t => this.api.deleteTable(this.eventId!, this.getTableId(t)!));

      from(deleteRequests).pipe(
        mergeMap(req => req, 3),
        toArray()
      ).subscribe({
        next: () => {
          this.deletingAllTables = false;
          this.clearSelection();
          this.message = `Se eliminaron las ${count} mesas correctamente.`;
          if (this.eventId) {
            this.loadTables(this.eventId);
            this.loadGuests(this.eventId);
          }
          setTimeout(() => this.message = '', 3000);
        },
        error: (err) => {
          this.deletingAllTables = false;
          this.error = err.error?.message || 'Error al borrar las mesas.';
          if (this.eventId) {
            this.loadTables(this.eventId);
            this.loadGuests(this.eventId);
          }
        }
      });
    });
  }

  openGuestDetailModal(guestInput: GuestModel | { id?: string; _id?: string; name: string }): void {
    const guestId = guestInput._id || guestInput.id || '';
    const foundLocal = this.guests.find(g => (g._id || g.id) === guestId);

    this.selectedGuestForDetail = foundLocal || (guestInput as GuestModel);
    this.showGuestDetailModal = true;
    this.loadingGuestDetail = !!guestId;

    if (guestId) {
      this.api.getGuest(guestId).subscribe({
        next: ({ guest }) => {
          this.selectedGuestForDetail = guest;
          this.loadingGuestDetail = false;
        },
        error: () => {
          this.loadingGuestDetail = false;
        }
      });
    }
  }

  closeGuestDetailModal(): void {
    this.showGuestDetailModal = false;
    this.selectedGuestForDetail = null;
  }

  // ── Drag Tables ──
  mode: 'select'|'pan'|'multi' = 'select';
  readonly icons = {MousePointer2, Hand, SquareDashedMousePointer, Magnet, Group, Ungroup, Ruler, Maximize, Minimize, Scan, Plus, Minus};
  snap = true;
  expanded = false;
  private previousPanelOpen = false;
  toggleExpanded():void {
    if (!this.expanded) this.previousPanelOpen=this.panelOpen;
    this.expanded=!this.expanded;
    this.panelOpen=this.expanded ? false : this.previousPanelOpen;
  }
  panel: 'guests'|'properties'|'size' = 'guests';
  panelOpen = window.innerWidth >= 850;
  selected = new Set<string>();
  size = {width:12,height:8};
  saveError = '';
  saving = false;
  savedAt = '';
  private queued = new Map<string,Partial<EventTableModel>>();
  private suggested = new Map<string,{x:number;y:number}>();
  private resizePending = false;
  private timer?: ReturnType<typeof setTimeout>;
  private writing?: Promise<boolean>;
  private gesture?: {
    id:number; x:number; y:number; inverse:DOMMatrix; start:DOMPoint;
    pan?:{x:number;y:number}; moved:boolean;
    items:{table:EventTableModel; box:Box}[]; others:Box[];
  };

  get pending(): boolean { return this.resizePending || this.queued.size>0; }
  get saveLabel(): string {
    if (this.saving) return 'Guardando…';
    if (this.saveError) return 'Sin guardar';
    if (this.pending || this.gesture?.moved && !this.gesture.pan) return 'Pendiente';
    if (this.suggested.size) return 'Posiciones sugeridas';
    return this.savedAt ? 'Guardado · '+this.savedAt : 'Sin cambios';
  }

  togglePanel(panel: 'guests'|'properties'|'size'): void {
    this.panelOpen = !this.panelOpen || this.panel!==panel;
    this.panel = panel;
  }

  changeSize(): void {
    this.resizePending = true;
    this.schedule();
  }

  private queue(t: EventTableModel, patch: Partial<EventTableModel>): void {
    const id = this.getTableId(t);
    this.queued.set(id,{...this.suggested.get(id),...this.queued.get(id),...patch});
    this.suggested.delete(id);
    this.schedule();
  }

  private schedule(): void {
    clearTimeout(this.timer);
    this.saveError = '';
    this.timer=setTimeout(()=>this.saveLayout(),600);
  }

  private markSaved(): void {
    this.savedAt=new Date().toLocaleTimeString('es-MX',{hour:'2-digit',minute:'2-digit',hour12:false});
  }

  saveLayout(includeSuggestions=false): Promise<boolean> {
    if (includeSuggestions) {
      this.suggested.forEach((pos,id)=>this.queued.set(id,pos));
      this.suggested.clear();
    }
    clearTimeout(this.timer);
    if (this.writing) return this.writing;
    if (!this.pending) {
      if (!this.loading && includeSuggestions) this.markSaved();
      return Promise.resolve(true);
    }
    this.saving = true;
    this.saveError = '';
    this.writing = this.flushChanges().finally(()=>{
      this.writing=undefined;
      this.saving=false;
    });
    return this.writing;
  }

  // Keep edits made during a request in the queue; never acknowledge a newer edit by mistake.
  private async flushChanges(): Promise<boolean> {
    try {
      while (this.pending) {
        if (this.resizePending) {
          const {width,height}=this.size;
          if (![width,height].every(n=>Number.isFinite(n) && n>=4 && n<=100)) {
            this.saveError='Indica medidas del salón entre 4 y 100 m.';
            return false;
          }
          const outside = this.tables.some(t=>{
            const b=bounds(t);
            return (width<this.venueWidth && b.x+b.width>width*100) || (height<this.venueHeight && b.y+b.height>height*100);
          });
          if (outside) {
            this.saveError='Hay objetos fuera de esas medidas. Muévelos o amplía el salón.';
            return false;
          }
          const {seatingSize}=await firstValueFrom(this.api.resizeSeating(this.eventId,{width,height}));
          this.venueWidth=seatingSize.width;
          this.venueHeight=seatingSize.height;
          this.resizePending = width!==this.size.width || height!==this.size.height;
          this.resetView();
        }
        for (const [id,patch] of Array.from(this.queued)) {
          if (this.queued.get(id)!==patch) continue;
          await firstValueFrom(this.api.updateTable(this.eventId,id,patch));
          if (this.queued.get(id)===patch) this.queued.delete(id);
        }
      }
      this.markSaved();
      return true;
    } catch {
      this.saveError='No se pudo guardar. Revisa la conexión y pulsa Guardar para reintentar.';
      return false;
    }
  }

  resetDimensions(): void {
    this.resizePending=false;
    this.size={width:this.venueWidth,height:this.venueHeight};
    this.saveError='';
    if (this.pending) this.schedule();
  }

  @HostListener('window:beforeunload',['$event'])
  warnBeforeExit(e: BeforeUnloadEvent): void {
    if (this.pending || this.saving || this.creating) { e.preventDefault(); e.returnValue=''; }
  }

  async canLeave(): Promise<boolean> {
    if (this.creating || this.gesture) return false;
    if (await this.saveLayout()) return true;
    return window.confirm('Hay cambios sin guardar en el croquis. ¿Salir y descartarlos?');
  }

  @HostListener('window:keydown.escape')
  escape(): void {
    if (this.showCreateModal || this.showAddFloorModal || this.showGuestDetailModal || this.showAutoAssignModal) return;
    if (this.gesture) this.finishPointer(undefined,true);
    else if (this.expanded) this.toggleExpanded();
    else this.clearSelection();
  }

  clearSelection(): void {
    this.selected.clear();
    this.selectedTable=undefined;
    if (this.panel==='properties') this.panel='guests';
  }

  isSelected(t: EventTableModel): boolean {return this.selected.has(this.getTableId(t));}
  get hasGroup(): boolean {return this.visibleTables.some(t=>this.isSelected(t) && !!t.layoutGroup);}
  get canGroup(): boolean {
    return this.selected.size>1 && (!this.hasGroup ||
      new Set(this.visibleTables.filter(t=>this.isSelected(t)).map(t=>t.layoutGroup)).size>1);
  }

  group(join:boolean):void {
    if (join && !this.canGroup) return;
    const key=join ? Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-') : '';
    for (const t of this.visibleTables.filter(item=>this.isSelected(item))) {
      t.layoutGroup=key;
      this.queue(t,{layoutGroup:key});
    }
    this.mode='select';
    if (!join) this.clearSelection();
  }

  selectItem(t:EventTableModel, multi=false):void {
    const set=t.layoutGroup ? this.visibleTables.filter(b=>b.layoutGroup===t.layoutGroup) : [t];
    const remove=multi && this.isSelected(t);
    if (!multi) this.selected.clear();
    set.forEach(item=>remove ? this.selected.delete(this.getTableId(item)) : this.selected.add(this.getTableId(item)));
    this.selectedTable=remove ? this.visibleTables.find(item=>this.isSelected(item)) : t;
    if (!this.selectedTable) this.clearSelection();
    else this.panel='properties';
  }

  beginPointer(e:PointerEvent,t?:EventTableModel):void {
    e.stopPropagation();
    if (this.gesture || !e.isPrimary || e.button!==0) return;
    const svg=this.svgCanvas.nativeElement;
    const inverse=svg.getScreenCTM()?.inverse();
    if (!inverse) return;
    const pan=this.mode==='pan';
    if (!pan) {
      if (!t) {this.clearSelection();return;}
      if (this.mode==='multi'||e.shiftKey||e.ctrlKey||e.metaKey) {this.selectItem(t,true);return;}
      if (!this.isSelected(t)) this.selectItem(t);
      else {this.selectedTable=t; this.panel='properties';}
    }
    svg.setPointerCapture(e.pointerId);
    this.gesture={id:e.pointerId,x:e.clientX,y:e.clientY,inverse,
      start:new DOMPoint(e.clientX,e.clientY).matrixTransform(inverse),
      pan:pan?{x:this.viewBox.x,y:this.viewBox.y}:undefined,moved:false,
      items:pan?[]:this.visibleTables.filter(t=>this.isSelected(t)).map(table=>({table,box:bounds(table)})),
      others:this.visibleTables.filter(t=>!this.isSelected(t)).map(bounds)};
  }

  movePointer(e:PointerEvent):void {
    const g=this.gesture;
    if (!g || g.id!==e.pointerId) return;
    if (!g.moved && Math.hypot(e.clientX-g.x,e.clientY-g.y)<4) return;
    g.moved=true;
    const pt=new DOMPoint(e.clientX,e.clientY).matrixTransform(g.inverse);
    const dx=pt.x-g.start.x,dy=pt.y-g.start.y;
    if (g.pan) {
      this.viewBox.x=g.pan.x-dx;
      this.viewBox.y=g.pan.y-dy;
      return;
    }
    const delta=translation(g.items.map(i=>i.box),dx,dy,this.venueWidth*100,this.venueHeight*100,this.snap&&!e.altKey,g.others);
    for (const {table,box} of g.items) {
      table.x=box.x+delta.x;
      table.y=box.y+delta.y;
    }
  }

  finishPointer(e?:PointerEvent,cancel=false):void {
    const g=this.gesture;
    if (!g || (e && g.id!==e.pointerId)) return;
    this.gesture=undefined;
    const svg=this.svgCanvas.nativeElement;
    if (svg.hasPointerCapture(g.id)) svg.releasePointerCapture(g.id);
    if (!g.moved) return;
    for (const {table,box} of g.items) {
      if (cancel) {table.x=box.x;table.y=box.y;}
      else if (table.x!==box.x || table.y!==box.y) this.queue(table,{x:table.x,y:table.y});
    }
  }

  zoomIn(): void {
    this.zoom = Math.min(12, this.zoom * 1.25);
    this.updateViewBox();
  }

  zoomOut(): void {
    this.zoom = Math.max(0.3, this.zoom / 1.25);
    this.updateViewBox();
  }

  resetView(): void {
    this.zoom = 1;
    this.viewBox = { x: -30, y: -30, w: this.venueWidth * 100+60, h: this.venueHeight * 100+60 };
  }

  private updateViewBox(): void {
    const {w,h}=this.viewBox;
    this.viewBox.w = (this.venueWidth * 100+60) / this.zoom;
    this.viewBox.h = (this.venueHeight * 100+60) / this.zoom;
    const focus=this.selectedTable;
    this.viewBox.x=focus ? this.tableCx(focus)-this.viewBox.w/2 : this.viewBox.x+(w-this.viewBox.w)/2;
    this.viewBox.y=focus ? this.tableCy(focus)-this.viewBox.h/2 : this.viewBox.y+(h-this.viewBox.h)/2;
  }

  get viewBoxStr(): string {
    return `${this.viewBox.x} ${this.viewBox.y} ${this.viewBox.w} ${this.viewBox.h}`;
  }

  // ── Guest Assignment ──
  startDragGuest(event: DragEvent, guest: GuestModel): void {
    this.draggedGuest = guest;
    event.dataTransfer?.setData('text/plain', this.getGuestId(guest));
  }

  onTableDragOver(event: DragEvent): void {
    event.preventDefault();
  }

  onTableDrop(event: DragEvent, table: EventTableModel): void {
    event.preventDefault();
    if (this.draggedGuest) this.seatGuest(this.draggedGuest,table);
    this.draggedGuest=undefined;
  }

  async seatGuest(guest:GuestModel,table:EventTableModel):Promise<void> {
    if (this.isElementShape(table.shape) || !await this.saveLayout()) return;
    const guestId=this.getGuestId(guest);
    this.api.updateGuest(guestId, { tableName: table.name } as any).subscribe({
      next: () => {
        this.loadTables(this.eventId);
        this.loadGuests(this.eventId);
        this.message = `${guest.name} asignado a ${table.name}`;
        this.draggedGuest = undefined;
        setTimeout(() => this.message = '', 3000);
      },
      error: () => { this.error='No se pudo asignar al invitado.'; }
    });
  }

  unassignGuest(guest: { id: string; name: string }): void {
    this.api.updateGuest(guest.id, { tableName: '' } as any).subscribe({
      next: () => {
        this.loadTables(this.eventId);
        this.loadGuests(this.eventId);
        this.message = `${guest.name} desasignado`;
        setTimeout(() => this.message = '', 3000);
      },
      error: () => { }
    });
  }

  guestInitials(name: string): string {
    return name.split(' ').map(w => w.charAt(0)).join('').toUpperCase().slice(0, 2);
  }

  goBack(): void {
    this.router.navigate(['/new/events', this.eventId],{queryParams:{tab:'tables'}});
  }

  // ── SVG Shape Helpers ──
  tableCx(t: EventTableModel): number { return (t.x || 0) + (t.width || 120) / 2; }
  tableCy(t: EventTableModel): number { return (t.y || 0) + (t.height || 120) / 2; }
  tableRx(t: EventTableModel): number { return (t.width || 120) / 2; }
  tableRy(t: EventTableModel): number { return (t.height || 120) / 2; }

  get guestTables(): EventTableModel[] {
    return this.tables.filter(t => !this.isElementShape(t.shape));
  }

  getTableFloorName(table: EventTableModel): string {
    const floorId = table.floor || 1;
    return this.floorsList.find(f => f.id === floorId)?.name || `Nivel ${floorId}`;
  }

  private encodeBase64Url(obj: unknown): string {
    const json = JSON.stringify(obj);
    const bytes = new TextEncoder().encode(json);
    let binary = '';
    for (let i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  getTableQrTargetUrl(table: EventTableModel): string {
    const origin =
      typeof window !== 'undefined' &&
        window.location.origin &&
        window.location.protocol.startsWith('http')
        ? window.location.origin
        : 'https://velisse.app';
    const payload = {
      e: this.event?.title || 'Evento Especial',
      dt: this.event?.date ? this.formatDate(this.event.date) : '',
      v: this.event?.venue?.name || '',
      f: this.getTableFloorName(table),
      t: table.name,
      c: table.capacity,
      o: table.occupied || 0,
      s: this.invitationSlug || '',
      g: (table.guests || []).slice(0, 24).map((g) => ({
        n: g.name,
        s: g.seats || 1,
        ...(g.seatLabel ? { st: g.seatLabel } : {}),
        ...(g.group ? { gr: g.group } : {}),
        ...(g.checkedIn !== undefined ? { ci: g.checkedIn } : {})
      }))
    };
    const encoded = this.encodeBase64Url(payload);
    const tid = this.getTableId(table);
    const eid = this.eventId;
    const extra = eid && tid ? `&eid=${encodeURIComponent(eid)}&tid=${encodeURIComponent(tid)}` : '';
    return `${origin}/new/mesa?d=${encoded}${extra}`;
  }

  getTableQrImageUrl(table: EventTableModel, size = 320): string {
    return `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&margin=10&data=${encodeURIComponent(this.getTableQrTargetUrl(table))}`;
  }

  private sanitizeFilename(value: string): string {
    return (value || 'archivo').replace(/[^a-zA-Z0-9_\-\s]/g, '').trim().replace(/\s+/g, '_') || 'archivo';
  }

  private async renderTableQrCardBlob(table: EventTableModel): Promise<Blob> {
    const canvas = document.createElement('canvas');
    const W = 720;
    const H = 920;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d')!;

    // Background
    ctx.fillStyle = '#faf7f2';
    ctx.fillRect(0, 0, W, H);

    // Luxury border
    ctx.strokeStyle = '#c09c78';
    ctx.lineWidth = 4;
    ctx.strokeRect(26, 26, W - 52, H - 52);
    ctx.strokeStyle = 'rgba(192, 156, 120, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(38, 38, W - 76, H - 76);

    // Event title
    ctx.fillStyle = '#8b6f4e';
    ctx.font = '700 18px Inter, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText((this.event?.title || 'EVENTO ESPECIAL').toUpperCase(), W / 2, 92, W - 120);

    // Table Name
    ctx.fillStyle = '#1e1b18';
    ctx.font = '800 46px Georgia, serif';
    ctx.fillText(table.name, W / 2, 155, W - 120);

    // Floor & Capacity subtitle
    ctx.fillStyle = '#6b645b';
    ctx.font = '600 20px Inter, Arial, sans-serif';
    ctx.fillText(`${this.getTableFloorName(table)}  ·  ${table.occupied || 0}/${table.capacity} lugares`, W / 2, 195);

    // QR White Box
    const qrBoxSize = 410;
    const qrBoxX = (W - qrBoxSize) / 2;
    const qrBoxY = 235;
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = 'rgba(24, 20, 17, 0.12)';
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 8;
    ctx.fillRect(qrBoxX, qrBoxY, qrBoxSize, qrBoxSize);
    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = '#e6d9c6';
    ctx.lineWidth = 2;
    ctx.strokeRect(qrBoxX, qrBoxY, qrBoxSize, qrBoxSize);

    // Load QR image
    const qrImg = await new Promise<HTMLImageElement | null>((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = this.getTableQrImageUrl(table, 380);
    });

    if (qrImg) {
      ctx.drawImage(qrImg, qrBoxX + 20, qrBoxY + 20, qrBoxSize - 40, qrBoxSize - 40);
    }

    // Hint text
    ctx.fillStyle = '#475569';
    ctx.font = '600 20px Inter, Arial, sans-serif';
    ctx.fillText('Escanea el QR para ver los invitados de esta mesa', W / 2, 695);

    // Guests preview (up to 6 names)
    const assigned = (table.guests || []).map(g => g.name).filter(Boolean);
    if (assigned.length) {
      ctx.fillStyle = '#8b6f4e';
      ctx.font = '700 15px Inter, Arial, sans-serif';
      ctx.fillText(`INVITADOS EN ESTA MESA (${assigned.length})`, W / 2, 745);

      ctx.fillStyle = '#334155';
      ctx.font = '500 17px Inter, Arial, sans-serif';
      const maxLines = 4;
      const chunks: string[] = [];
      for (let i = 0; i < assigned.length && chunks.length < maxLines; i += 2) {
        const pair = assigned.slice(i, i + 2).join('  ·  ');
        chunks.push(pair);
      }
      if (assigned.length > maxLines * 2) {
        chunks[chunks.length - 1] += ` (+${assigned.length - maxLines * 2} más)`;
      }
      chunks.forEach((line, idx) => {
        ctx.fillText(line, W / 2, 778 + idx * 26, W - 120);
      });
    }

    return new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('No se pudo generar la imagen QR')), 'image/png');
    });
  }

  async downloadSingleTableQR(table: EventTableModel): Promise<void> {
    if (!this.hasPlanFeature('table_qr')) {
      this.planPermissions.openUpgradeModal({
        featureKey: 'table_qr',
        featureLabel: 'QR por mesa',
        currentPlan: this.currentPlan,
        eventId: this.route.snapshot.paramMap.get('id') || undefined,
        eventTitle: this.event?.title
      });
      return;
    }
    if (!table || this.isElementShape(table.shape) || this.exportingAsset) return;
    this.exportingAsset = true;
    try {
      const blob = await this.renderTableQrCardBlob(table);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `QR_${this.sanitizeFilename(table.name)}.png`;
      a.click();
      window.URL.revokeObjectURL(url);
      this.message = `QR de ${table.name} descargado.`;
      setTimeout(() => this.message = '', 3500);
    } catch {
      this.error = `No se pudo generar el QR de ${table.name}.`;
      setTimeout(() => this.error = '', 4000);
    } finally {
      this.exportingAsset = false;
    }
  }

  async downloadTableQRsZip(): Promise<void> {
    if (!this.hasPlanFeature('table_qr')) {
      this.planPermissions.openUpgradeModal({
        featureKey: 'table_qr',
        featureLabel: 'QR por mesa',
        currentPlan: this.currentPlan,
        eventId: this.route.snapshot.paramMap.get('id') || undefined,
        eventTitle: this.event?.title
      });
      return;
    }
    const tables = this.guestTables;
    const eventId = this.eventId || 'croquis';
    if (!tables.length) {
      this.error = 'No hay mesas creadas para generar códigos QR.';
      setTimeout(() => this.error = '', 3500);
      return;
    }
    if (this.backgroundTasks.isRunning(eventId, 'table_qrs_zip')) return;

    const eventTitle = this.event?.title || 'Evento';
    const taskId = this.backgroundTasks.beginCustomTask({
      eventId,
      title: 'QRs de Mesas en ZIP',
      subtitle: 'Generando tarjetas QR en segundo plano...',
      kind: 'table_qrs_zip',
      total: tables.length,
      unitLabel: 'mesas',
      initialStatusText: `Preparando ${tables.length} códigos QR de mesas...`
    });

    try {
      const zip = new JSZip();
      let generated = 0;
      for (const t of tables) {
        this.backgroundTasks.updateTaskProgress(taskId, generated, `Generando QR de ${t.name}...`);
        const blob = await this.renderTableQrCardBlob(t);
        zip.file(`QR_${this.sanitizeFilename(t.name)}.png`, blob);
        generated++;
        this.backgroundTasks.updateTaskProgress(taskId, generated, `QR de ${t.name} listo (${generated}/${tables.length})`);
      }

      this.backgroundTasks.updateTaskProgress(taskId, tables.length, 'Empaquetando archivo ZIP final...');
      const zipBlob = await zip.generateAsync({ type: 'blob' });
      const fileName = `QRs_Mesas_${this.sanitizeFilename(eventTitle)}.zip`;
      const url = window.URL.createObjectURL(zipBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      a.click();
      window.URL.revokeObjectURL(url);

      this.backgroundTasks.finishCustomTask(
        taskId,
        tables.length,
        0,
        `${fileName} descargado (${tables.length} mesas).`,
        false
      );
    } catch {
      this.backgroundTasks.finishCustomTask(
        taskId,
        0,
        tables.length,
        'Ocurrió un error al generar el ZIP de QRs de mesas.',
        true
      );
    }
  }

  exportTableQRsPDF(): void {
    if (!this.hasPlanFeature('table_qr')) {
      this.planPermissions.openUpgradeModal({
        featureKey: 'table_qr',
        featureLabel: 'QR por mesa',
        currentPlan: this.currentPlan,
        eventId: this.route.snapshot.paramMap.get('id') || undefined,
        eventTitle: this.event?.title
      });
      return;
    }
    const tables = this.guestTables;
    if (!tables.length) {
      this.error = 'No hay mesas creadas para exportar tarjetas QR.';
      setTimeout(() => this.error = '', 3500);
      return;
    }
    const printWin = window.open('', '_blank');
    if (!printWin) return;

    const eventTitle = this.event?.title || 'Evento Especial';
    const eventDateStr = this.formatDate(this.event?.date);
    const cardsHtml = tables.map((t) => {
      const qrUrl = this.getTableQrImageUrl(t, 280);
      const guestsHtml = (t.guests || []).length
        ? `<div class="qr-guests">${(t.guests || []).map(g => `<span>${g.name}</span>`).join('')}</div>`
        : `<div class="qr-guests empty">Sin invitados asignados aún</div>`;
      return `
        <article class="qr-card">
          <div class="qr-event">${eventTitle}</div>
          <h2 class="qr-table-name">${t.name}</h2>
          <div class="qr-meta">${this.getTableFloorName(t)} · ${t.occupied || 0}/${t.capacity} lugares</div>
          <div class="qr-box"><img src="${qrUrl}" alt="QR ${t.name}" /></div>
          <div class="qr-hint">Escanea para ver los invitados de esta mesa</div>
          ${guestsHtml}
        </article>
      `;
    }).join('');

    printWin.document.write(`<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <title>QRs de Mesas - ${eventTitle}</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; padding: 20px; font-family: 'Segoe UI', system-ui, sans-serif; background: #fff; color: #1e1b18; }
    .header { text-align: center; margin-bottom: 18px; }
    .header h1 { margin: 0; font-size: 20px; }
    .header p { margin: 4px 0 0; font-size: 12px; color: #64748b; }
    .grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 16px; }
    .qr-card {
      border: 2px solid #c09c78;
      border-radius: 14px;
      padding: 18px 16px;
      text-align: center;
      background: #faf7f2;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .qr-event { font-size: 10px; font-weight: 800; letter-spacing: 0.14em; text-transform: uppercase; color: #8b6f4e; }
    .qr-table-name { margin: 4px 0 2px; font-size: 24px; font-family: Georgia, serif; }
    .qr-meta { font-size: 11px; color: #6b645b; margin-bottom: 12px; }
    .qr-box { display: inline-flex; padding: 10px; background: #fff; border: 1px solid #e6d9c6; border-radius: 12px; margin-bottom: 8px; }
    .qr-box img { width: 170px; height: 170px; display: block; }
    .qr-hint { font-size: 11px; color: #475569; margin-bottom: 10px; }
    .qr-guests { display: flex; flex-wrap: wrap; justify-content: center; gap: 4px; font-size: 10px; color: #334155; }
    .qr-guests span { background: #fff; border: 1px solid #e2d8c8; border-radius: 999px; padding: 2px 8px; }
    .qr-guests.empty { color: #94a3b8; font-style: italic; }
    @media print { body { padding: 8mm; } .no-print { display: none; } }
  </style>
</head>
<body>
  <div class="header no-print">
    <h1>Tarjetas QR de Mesas — ${eventTitle}</h1>
    <p>${eventDateStr} · ${tables.length} mesas listas para imprimir</p>
  </div>
  <div class="grid">${cardsHtml}</div>
  <script>window.onload = function () { setTimeout(function () { window.print(); }, 500); };</script>
</body>
</html>`);
    printWin.document.close();
  }

  exportFloorPNG(): void {
    if (!this.hasPlanFeature('export_chart')) {
      this.planPermissions.openUpgradeModal({
        featureKey: 'export_chart',
        featureLabel: 'Exportación del croquis',
        currentPlan: this.currentPlan,
        eventId: this.route.snapshot.paramMap.get('id') || undefined,
        eventTitle: this.event?.title
      });
      return;
    }
    const svgEl = this.svgCanvas?.nativeElement;
    if (!svgEl) return;
    try {
      const clone = svgEl.cloneNode(true) as SVGSVGElement;
      const w = this.venueWidth * 100+60;
      const h = this.venueHeight * 100+60;
      clone.querySelectorAll('.selection').forEach(node=>node.remove());
      const vars=getComputedStyle(svgEl);
      for (const name of ['--nw-surface-2','--nw-surface-3','--nw-text','--nw-text-3','--nw-border-2','--nw-success','--nw-danger','--nw-info','--nw-accent']) clone.style.setProperty(name,vars.getPropertyValue(name));
      clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
      clone.setAttribute('viewBox', `-30 -30 ${w} ${h}`);
      clone.setAttribute('width', String(w));
      clone.setAttribute('height', String(h));

      const xml = new XMLSerializer().serializeToString(clone);
      const svgBlob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' });
      const url = window.URL.createObjectURL(svgBlob);

      const img = new Image();
      img.onload = () => {
        const scale = Math.min(2,4000/Math.max(w,h));
        const headerH = 72;
        const canvas = document.createElement('canvas');
        canvas.width = w * scale;
        canvas.height = (h + headerH) * scale;
        const ctx = canvas.getContext('2d')!;
        ctx.scale(scale, scale);

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h + headerH);

        ctx.fillStyle = '#1e1b18';
        ctx.font = '800 22px Inter, Arial, sans-serif';
        ctx.fillText(`${this.event?.title || 'Croquis de Mesas'} — ${this.activeFloorObject.name}`, 24, 34);
        ctx.fillStyle = '#64748b';
        ctx.font = '500 13px Inter, Arial, sans-serif';
        ctx.fillText(`${this.visibleTables.length} elementos · ${this.venueWidth}m × ${this.venueHeight}m`, 24, 56);

        ctx.drawImage(img, 0, headerH, w, h);
        window.URL.revokeObjectURL(url);

        canvas.toBlob((pngBlob) => {
          if (!pngBlob) return;
          const dlUrl = window.URL.createObjectURL(pngBlob);
          const a = document.createElement('a');
          a.href = dlUrl;
          a.download = `Croquis_${this.sanitizeFilename(this.event?.title || 'Evento')}_${this.sanitizeFilename(this.activeFloorObject.name)}.png`;
          a.click();
          window.URL.revokeObjectURL(dlUrl);
          this.message = `Imagen del croquis (${this.activeFloorObject.name}) descargada.`;
          setTimeout(() => this.message = '', 3500);
        }, 'image/png');
      };
      img.src = url;
    } catch {
      this.error = 'No se pudo exportar la imagen PNG del croquis.';
      setTimeout(() => this.error = '', 3500);
    }
  }

  exportGuestListCSV(): void {
    const escapeCsv = (val: any) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const rows: string[] = [
      ['Nivel', 'Mesa', 'Capacidad', 'Ocupados', 'Invitado', 'Lugares', 'Grupo', 'Estado', 'Asiento'].map(escapeCsv).join(',')
    ];

    for (const t of this.guestTables) {
      const floorName = this.getTableFloorName(t);
      const assigned = t.guests || [];
      if (!assigned.length) {
        rows.push([floorName, t.name, t.capacity, 0, '(Sin invitados)', 0, '', '', ''].map(escapeCsv).join(','));
      } else {
        for (const g of assigned) {
          const fullGuest = this.guests.find(item => (item._id || item.id) === g.id);
          rows.push([
            floorName,
            t.name,
            t.capacity,
            t.occupied || 0,
            g.name,
            g.seats || 1,
            g.group || fullGuest?.group || '',
            fullGuest?.status || (g.checkedIn ? 'checked_in' : 'assigned'),
            g.seatLabel || fullGuest?.seatLabel || ''
          ].map(escapeCsv).join(','));
        }
      }
    }

    for (const g of this.unassignedGuests) {
      rows.push([
        'Sin asignar',
        'Sin mesa',
        '',
        '',
        g.name,
        (g.allowedCompanions || 0) + 1,
        g.group || '',
        g.status || '',
        g.seatLabel || ''
      ].map(escapeCsv).join(','));
    }

    const blob = new Blob(['\uFEFF' + rows.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Lista_Mesas_${this.sanitizeFilename(this.event?.title || 'Evento')}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
    this.message = 'Lista de mesas e invitados (CSV / Excel) descargada.';
    setTimeout(() => this.message = '', 3500);
  }

  // ── Export Multi-Floor Plan PDF ──
  exportPDFPlan(): void {
    if (!this.hasPlanFeature('export_chart')) {
      this.planPermissions.openUpgradeModal({
        featureKey: 'export_chart',
        featureLabel: 'Exportación del croquis',
        currentPlan: this.currentPlan,
        eventId: this.route.snapshot.paramMap.get('id') || undefined,
        eventTitle: this.event?.title
      });
      return;
    }
    const printWin = window.open('', '_blank');
    if (!printWin) return;

    const eventTitle = this.event?.title || 'Evento';
    const eventDateStr = this.formatDate(this.event?.date);
    const venueName = this.event?.venue?.name || '';
    const hostsStr = this.event?.hosts?.join(', ') || '';

    const totalTablesCount = this.tables.length;
    const totalSeatsCount = this.tables.reduce((acc, t) => acc + (t.capacity || 0), 0);
    const totalOccupiedCount = this.tables.reduce((acc, t) => acc + (t.occupied || 0), 0);
    const unassignedCount = this.unassignedGuests.length;

    let floorsHtml = '';

    // Generar páginas por cada nivel / piso
    this.floorsList.forEach(floorObj => {
      const floorTables = this.tables.filter(t => (t.floor || 1) === floorObj.id);
      const floorSeatsCount = floorTables.reduce((acc, t) => acc + (t.capacity || 0), 0);
      const floorOccupiedCount = floorTables.reduce((acc, t) => acc + (t.occupied || 0), 0);

      // SVG graphics for this floor
      let svgTablesHtml = '';
      floorTables.forEach(t => {
        const cx = this.tableCx(t);
        const cy = this.tableCy(t);
        const rx = this.tableRx(t);
        const ry = this.tableRy(t);
        const w = t.width || 120;
        const h = t.height || 120;
        const isElem = this.isElementShape(t.shape);

        let shapeSvg = '';
        switch (t.shape) {
          case 'round':
            shapeSvg = `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="rgba(192, 156, 120, 0.14)" stroke="#c09c78" stroke-width="2.5"/>`;
            break;
          case 'oval':
            shapeSvg = `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry * 0.65}" fill="rgba(192, 156, 120, 0.14)" stroke="#c09c78" stroke-width="2.5"/>`;
            break;
          case 'rect':
          case 'square':
            shapeSvg = `<rect x="${t.x || 0}" y="${t.y || 0}" width="${w}" height="${t.shape === 'square' ? w : h}" rx="8" fill="rgba(192, 156, 120, 0.14)" stroke="#c09c78" stroke-width="2.5"/>`;
            break;
          case 'wall':
            shapeSvg=`<rect x="${t.x}" y="${t.y}" width="${w}" height="${h}" rx="3" fill="#566369"/>`;
            break;
          case 'flowers':
          case 'pillar':
            shapeSvg=`<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${t.shape==='flowers'?'#fae3e7':'#dfe3e4'}" stroke="#756467"/><text x="${cx}" y="${cy}" text-anchor="middle" dominant-baseline="middle">${t.shape==='flowers'?'Flores':'Pilar'}</text>`;
            break;
          case 'dance_floor':
            shapeSvg = `<g><rect x="${t.x || 0}" y="${t.y || 0}" width="${w}" height="${h}" rx="10" fill="rgba(139, 92, 246, 0.14)" stroke="#8b5cf6" stroke-width="2.5" stroke-dasharray="6 3"/><text x="${cx}" y="${cy}" text-anchor="middle" dominant-baseline="middle" fill="#7c3aed" font-size="14" font-weight="800">💃 PISTA DE BAILE</text></g>`;
            break;
          case 'stage_dj':
            shapeSvg = `<g><rect x="${t.x || 0}" y="${t.y || 0}" width="${w}" height="${h}" rx="10" fill="rgba(30, 41, 59, 0.92)" stroke="#6366f1" stroke-width="2.5"/><text x="${cx}" y="${cy}" text-anchor="middle" dominant-baseline="middle" fill="#ffffff" font-size="13" font-weight="800">🎧 ESCENARIO / DJ</text></g>`;
            break;
          case 'bar':
            shapeSvg = `<g><rect x="${t.x || 0}" y="${t.y || 0}" width="${w}" height="${h}" rx="10" fill="rgba(245, 158, 11, 0.16)" stroke="#f59e0b" stroke-width="2.5"/><text x="${cx}" y="${cy}" text-anchor="middle" dominant-baseline="middle" fill="#d97706" font-size="13" font-weight="800">🍸 BARRA DE BEBIDAS</text></g>`;
            break;
          case 'gift_table':
            shapeSvg = `<g><rect x="${t.x || 0}" y="${t.y || 0}" width="${w}" height="${h}" rx="10" fill="rgba(236, 72, 153, 0.16)" stroke="#ec4899" stroke-width="2.5"/><text x="${cx}" y="${cy}" text-anchor="middle" dominant-baseline="middle" fill="#db2777" font-size="13" font-weight="800">🎁 MESA DE REGALOS</text></g>`;
            break;
          case 'cake_table':
            shapeSvg = `<g><ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="rgba(244, 114, 182, 0.18)" stroke="#f472b6" stroke-width="2.5"/><text x="${cx}" y="${cy}" text-anchor="middle" dominant-baseline="middle" fill="#db2777" font-size="13" font-weight="800">🎂 PASTEL</text></g>`;
            break;
          case 'photobooth':
            shapeSvg = `<g><rect x="${t.x || 0}" y="${t.y || 0}" width="${w}" height="${h}" rx="10" fill="rgba(59, 130, 246, 0.16)" stroke="#3b82f6" stroke-width="2.5"/><text x="${cx}" y="${cy}" text-anchor="middle" dominant-baseline="middle" fill="#2563eb" font-size="13" font-weight="800">📷 PHOTO BOOTH</text></g>`;
            break;
          case 'entrance':
            shapeSvg = `<g><rect x="${t.x || 0}" y="${t.y || 0}" width="${w}" height="${h}" rx="8" fill="rgba(16, 185, 129, 0.16)" stroke="#10b981" stroke-width="2.5"/><text x="${cx}" y="${cy}" text-anchor="middle" dominant-baseline="middle" fill="#059669" font-size="13" font-weight="800">🚪 ENTRADA PRINCIPAL</text></g>`;
            break;
          default:
            shapeSvg = `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="rgba(192, 156, 120, 0.14)" stroke="#c09c78" stroke-width="2.5"/>`;
            break;
        }

        const seatsSvg = this.seatPositions(t).map((s, si) =>
          `<circle cx="${s.cx}" cy="${s.cy}" r="6" fill="${si < (t.occupied || 0) ? '#c09c78' : '#e2e8f0'}" stroke="#94a3b8" stroke-width="1.2"/>`
        ).join('');

        const labelText = !isElem ? `<text x="${cx}" y="${cy - 5}" text-anchor="middle" dominant-baseline="middle" fill="#1e293b" font-size="13" font-weight="800">${t.name}</text>` : '';
        const occText = !isElem ? `<text x="${cx}" y="${cy + 11}" text-anchor="middle" dominant-baseline="middle" fill="#64748b" font-size="11" font-weight="700">${t.occupied || 0}/${t.capacity} sillas</text>` : '';

        svgTablesHtml += `<g>${shapeSvg}${seatsSvg}${labelText}${occText}</g>`;
      });

      // Tarjetas de Montaje Operativo por Mesa
      let tablesBreakdownHtml = '';
      floorTables.forEach(t => {
        const isElem = this.isElementShape(t.shape);
        if (isElem) return; // No generar tarjeta de armar sillas para pista/escenario

        const guestsList = t.guests?.map(g =>
          `<li>
            <span class="chk-box">[ ]</span>
            <span class="guest-name"><strong>${g.name}</strong></span>
            <span class="guest-seats">(${g.seats} lugar${g.seats !== 1 ? 'es' : ''})</span>
            ${g.group ? `<span class="badge">🏷️ ${g.group}</span>` : ''}
          </li>`
        ).join('') || '<li class="empty"><span class="chk-box">[ ]</span> Sin invitados asignados a esta mesa</li>';

        const freeChairs = Math.max(0, (t.capacity || 0) - (t.occupied || 0));

        tablesBreakdownHtml += `
          <div class="table-card">
            <div class="table-card-header">
              <div class="table-card-title">
                <strong>🪑 ${t.name}</strong>
                <span class="table-shape-pill">${t.shape ? t.shape.toUpperCase() : 'MESA'}</span>
              </div>
              <div class="chair-count-badge">
                🪑 COLOCAR ${t.capacity} SILLAS
              </div>
            </div>
            <div class="table-card-sub">
              <span>Ocupación: <strong>${t.occupied || 0}/${t.capacity}</strong></span>
              ${freeChairs > 0 ? `<span class="free-text">(${freeChairs} libres)</span>` : '<span class="full-text">🟢 Completa</span>'}
            </div>
            <ul class="guest-list">
              ${guestsList}
            </ul>
          </div>
        `;
      });

      floorsHtml += `
        <!-- SECCIÓN 1: PLANO GRÁFICO DEL NIVEL -->
        <div class="pdf-page">
          <div class="page-header">
            <div>
              <span class="op-badge">GUÍA DE MONTAJE Y PLANO OPERATIVO</span>
              <h2>🏢 NIVEL: ${floorObj.name.toUpperCase()}</h2>
            </div>
            <div class="floor-stats">
              <span>Mesas: <strong>${floorTables.length}</strong></span>
              <span>Sillas a colocar: <strong>${floorSeatsCount}</strong></span>
              <span>Invitados: <strong>${floorOccupiedCount}</strong></span>
            </div>
          </div>

          <div class="svg-container">
            <svg viewBox="-30 -30 ${this.venueWidth * 100+60} ${this.venueHeight * 100+60}" width="100%" height="100%">
              <rect x="0" y="0" width="${this.venueWidth * 100}" height="${this.venueHeight * 100}" fill="#faf7f2" rx="10" stroke="#cbd5e1" stroke-width="2"/>
              <!-- Grid Background -->
              <pattern id="pdfGrid" width="40" height="40" patternUnits="userSpaceOnUse">
                <circle cx="20" cy="20" r="1" fill="#94a3b8" opacity="0.3" />
              </pattern>
              <rect width="${this.venueWidth * 100}" height="${this.venueHeight * 100}" fill="url(#pdfGrid)" />
              ${svgTablesHtml}
            </svg>
          </div>

          <!-- Leyenda de Simbología de Montaje -->
          <div class="legend-bar">
            <strong>Simbología:</strong>
            <span>🪑 Mesa & Sillas</span>
            <span>💃 Pista</span>
            <span>🎧 Escenario/DJ</span>
            <span>🍸 Barra</span>
            <span>🎁 Regalos</span>
            <span>🎂 Pastel</span>
            <span>📷 Photo Booth</span>
            <span>🚪 Entrada</span>
          </div>
        </div>

        <!-- SECCIÓN 2: HOJA DE MONTAJE Y ASIGNACIÓN DE MESAS PARA PERSONAL -->
        <div class="pdf-page">
          <div class="page-header">
            <div>
              <span class="op-badge">CHECKLIST PARA CAPITÁN Y HOSTESSES</span>
              <h2>📋 MONTAJE DE MESAS Y SILLAS - ${floorObj.name.toUpperCase()}</h2>
            </div>
            <span style="font-size:12px; color:#64748b;">Marque [ ] al colocar las sillas e instalar invitados</span>
          </div>

          <div class="tables-grid">
            ${tablesBreakdownHtml || '<p style="color:#94a3b8; font-style:italic;">No hay mesas de invitados registradas en este nivel.</p>'}
          </div>
        </div>
      `;
    });

    // Generar Directorio Alfabético de Invitados para Recepción / Hostesses
    const assignedGuestsSorted = [...this.guests]
      .filter(g => !!g.tableName)
      .sort((a, b) => (a.name || '').localeCompare(b.name || ''));

    let directoryRowsHtml = '';
    assignedGuestsSorted.forEach((g, idx) => {
      const guestSeatsCount = (g as any).seats || (1 + (g.allowedCompanions || 0));
      directoryRowsHtml += `
        <tr>
          <td style="width: 30px; text-align: center; font-weight: 600; color: #94a3b8;">${idx + 1}</td>
          <td><strong>${g.name}</strong></td>
          <td>${g.group ? `<span class="badge">🏷️ ${g.group}</span>` : '-'}</td>
          <td style="text-align: center;"><strong>${guestSeatsCount}</strong></td>
          <td style="color: #c09c78; font-weight: 800;">🪑 ${g.tableName}</td>
          <td>${g.seatLabel || '-'}</td>
          <td style="text-align: center; font-weight: 600;">[ ]</td>
        </tr>
      `;
    });

    const directoryPageHtml = `
      <div class="pdf-page">
        <div class="page-header">
          <div>
            <span class="op-badge">DIRECTORIO DE RECEPCIÓN & HOSTESSES</span>
            <h2>🔎 BÚSQUEDA RÁPIDA ALFABÉTICA DE INVITADOS</h2>
          </div>
          <span style="font-size:12px; color:#64748b;">Total Ubicados: <strong>${assignedGuestsSorted.length}</strong> invitados</span>
        </div>

        <table class="directory-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Nombre del Invitado</th>
              <th>Grupo / Familia</th>
              <th style="text-align: center;">Pases</th>
              <th>Mesa Asignada</th>
              <th>Silla / Nota</th>
              <th style="text-align: center;">Check [ ]</th>
            </tr>
          </thead>
          <tbody>
            ${directoryRowsHtml || '<tr><td colspan="7" style="text-align:center; color:#94a3b8;">No hay invitados asignados a mesas aún.</td></tr>'}
          </tbody>
        </table>
      </div>
    `;

    const fullHtml = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>Plano de Mesas y Guía de Montaje - ${eventTitle}</title>
        <style>
          @page { size: landscape A4; margin: 8mm; }
          body {
            font-family: 'Inter', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
            color: #1e293b;
            margin: 0;
            padding: 0;
            background: #ffffff;
            font-size: 12px;
          }
          
          .op-header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            border-bottom: 2px solid #c09c78;
            padding-bottom: 12px;
            margin-bottom: 16px;
          }
          .op-header h1 {
            margin: 0;
            font-size: 20px;
            color: #1e293b;
            font-weight: 800;
          }
          .op-header p {
            margin: 3px 0 0;
            font-size: 12px;
            color: #64748b;
          }
          .op-metrics {
            display: flex;
            gap: 12px;
          }
          .metric-box {
            background: #faf7f2;
            border: 1px solid #e2e8f0;
            border-left: 3px solid #c09c78;
            padding: 6px 12px;
            border-radius: 6px;
            text-align: center;
          }
          .metric-box label {
            font-size: 10px;
            text-transform: uppercase;
            color: #64748b;
            font-weight: 700;
            display: block;
          }
          .metric-box span {
            font-size: 14px;
            font-weight: 800;
            color: #1e293b;
          }

          .pdf-page {
            page-break-after: always;
            padding-bottom: 10px;
          }
          .pdf-page:last-child {
            page-break-after: avoid;
          }

          .page-header {
            display: flex;
            justify-content: space-between;
            align-items: flex-end;
            background: #f8fafc;
            padding: 8px 14px;
            border-radius: 6px;
            border-left: 4px solid #c09c78;
            margin-bottom: 12px;
          }
          .op-badge {
            font-size: 10px;
            font-weight: 800;
            color: #c09c78;
            letter-spacing: 0.05em;
            text-transform: uppercase;
          }
          .page-header h2 {
            margin: 2px 0 0;
            font-size: 16px;
            color: #1e293b;
          }
          .floor-stats {
            display: flex;
            gap: 12px;
            font-size: 12px;
            color: #475569;
          }

          .svg-container {
            width: 100%;
            height: 380px;
            background: #faf7f2;
            border: 1px solid #cbd5e1;
            border-radius: 8px;
            overflow: hidden;
            margin-bottom: 10px;
          }

          .legend-bar {
            display: flex;
            align-items: center;
            gap: 14px;
            background: #f1f5f9;
            padding: 6px 12px;
            border-radius: 6px;
            font-size: 11px;
            color: #475569;
            flex-wrap: wrap;
          }

          .tables-grid {
            display: grid;
            grid-template-columns: repeat(3, 1fr);
            gap: 10px;
          }

          .table-card {
            border: 1.5px solid #e2e8f0;
            border-radius: 8px;
            padding: 10px;
            background: #ffffff;
            page-break-inside: avoid;
            box-shadow: 0 1px 3px rgba(0,0,0,0.03);
          }
          .table-card-header {
            display: flex;
            justify-content: space-between;
            align-items: flex-start;
            border-bottom: 1px solid #f1f5f9;
            padding-bottom: 6px;
            margin-bottom: 6px;
          }
          .table-card-title strong {
            font-size: 13px;
            color: #1e293b;
          }
          .table-shape-pill {
            font-size: 9px;
            background: #f1f5f9;
            color: #64748b;
            padding: 1px 5px;
            border-radius: 4px;
            font-weight: 700;
            margin-left: 4px;
          }
          .chair-count-badge {
            background: #c09c78;
            color: #ffffff;
            font-size: 10px;
            font-weight: 800;
            padding: 3px 8px;
            border-radius: 6px;
            letter-spacing: 0.02em;
          }
          .table-card-sub {
            display: flex;
            justify-content: space-between;
            font-size: 11px;
            color: #64748b;
            margin-bottom: 6px;
          }
          .free-text { color: #d97706; font-weight: 700; }
          .full-text { color: #16a34a; font-weight: 700; }

          .guest-list {
            margin: 0;
            padding: 0;
            list-style: none;
            font-size: 11px;
          }
          .guest-list li {
            display: flex;
            align-items: center;
            gap: 6px;
            padding: 3px 0;
            border-bottom: 1px dashed #f1f5f9;
          }
          .guest-list li:last-child { border-bottom: none; }
          .chk-box { font-family: monospace; color: #94a3b8; font-weight: bold; }
          .guest-name { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
          .guest-seats { color: #64748b; font-size: 10px; }
          .badge {
            font-size: 9px;
            background: #eff6ff;
            color: #2563eb;
            padding: 1px 5px;
            border-radius: 4px;
            font-weight: 600;
          }
          .guest-list li.empty { color: #94a3b8; font-style: italic; }

          .directory-table {
            width: 100%;
            border-collapse: collapse;
            font-size: 11px;
            margin-top: 6px;
          }
          .directory-table th {
            background: #f1f5f9;
            color: #475569;
            font-weight: 700;
            text-align: left;
            padding: 6px 10px;
            border: 1px solid #e2e8f0;
          }
          .directory-table td {
            padding: 5px 10px;
            border: 1px solid #e2e8f0;
            color: #334155;
          }
          .directory-table tr:nth-child(even) {
            background: #faf7f2;
          }

          @media print {
            body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          }
        </style>
      </head>
      <body>
        <!-- ENCABEZADO DE GUÍA OPERATIVA DEL EVENTO -->
        <div class="op-header">
          <div>
            <h1>🪑 GUÍA OPERATIVA Y PLANO DE MONTAJE DE MESAS</h1>
            <p>
              <strong>Evento:</strong> ${eventTitle}
              ${eventDateStr ? ` · 🗓️ ${eventDateStr}` : ''}
              ${venueName ? ` · 📍 ${venueName}` : ''}
              ${hostsStr ? ` · 👤 ${hostsStr}` : ''}
            </p>
          </div>
          <div class="op-metrics">
            <div class="metric-box">
              <label>Niveles</label>
              <span>${this.floorsList.length}</span>
            </div>
            <div class="metric-box">
              <label>Mesas</label>
              <span>${totalTablesCount}</span>
            </div>
            <div class="metric-box">
              <label>Sillas Total</label>
              <span>${totalSeatsCount}</span>
            </div>
            <div class="metric-box">
              <label>Invitados Ubicados</label>
              <span>${totalOccupiedCount}</span>
            </div>
          </div>
        </div>

        ${floorsHtml}

        ${directoryPageHtml}

        <script>
          window.onload = function() {
            setTimeout(function() {
              window.print();
            }, 600);
          };
        </script>
      </body>
      </html>
    `;

    printWin.document.write(fullHtml);
    printWin.document.close();
  }

  // Generate seat positions around the table
  seatPositions(t: EventTableModel): Array<{ cx: number; cy: number }> {
    if (this.isElementShape(t.shape) || !t.capacity || t.capacity <= 0) {
      return [];
    }
    const seats: Array<{ cx: number; cy: number }> = [];
    const count = t.capacity;
    const shape = t.shape || 'round';

    if (shape === 'rect' || shape === 'square') {
      const x = t.x || 0;
      const y = t.y || 0;
      const w = t.width || 120;
      const h = shape === 'square' ? w : (t.height || 120);
      const offset = 14; // Distance from table edge to seat center (radius 8 + gap 6)

      // Total perimeter length of the table
      const L = 2 * w + 2 * h;
      const step = L / count;

      for (let i = 0; i < count; i++) {
        // Distribute seats evenly along the perimeter path
        const d = (i * step) + (step / 2);
        let cx = 0;
        let cy = 0;

        if (d <= w) {
          // Top edge
          cx = x + d;
          cy = y - offset;
        } else if (d <= w + h) {
          // Right edge
          cx = x + w + offset;
          cy = y + (d - w);
        } else if (d <= 2 * w + h) {
          // Bottom edge
          cx = x + w - (d - (w + h));
          cy = y + h + offset;
        } else {
          // Left edge
          cx = x - offset;
          cy = y + h - (d - (2 * w + h));
        }
        seats.push({ cx, cy });
      }
    } else {
      // Oval, round or default (ellipse distribution)
      const cx = this.tableCx(t);
      const cy = this.tableCy(t);
      const rx = this.tableRx(t) + 18;
      const ry = t.shape === 'oval' ? (this.tableRy(t) * 0.65) + 18 : this.tableRy(t) + 18;
      for (let i = 0; i < count; i++) {
        const angle = (2 * Math.PI * i) / count - Math.PI / 2;
        seats.push({ cx: cx + rx * Math.cos(angle), cy: cy + ry * Math.sin(angle) });
      }
    }
    return seats;
  }

  occupiedSeats(t: EventTableModel): number { return t.occupied || 0; }

  getGuestGroupOrRole(g: GuestModel): string {
    if (g.group && g.relationshipLabel) {
      return `${g.group} (${g.relationshipLabel})`;
    }
    if (g.group) return g.group;
    if (g.relationshipLabel) return g.relationshipLabel;
    if (g.roles && g.roles.length) return g.roles.join(', ');
    if (g.visibilityGroup) return g.visibilityGroup;
    return 'Sin grupo';
  }

  getTableTooltip(t: EventTableModel): string {
    if (!t.guests || t.guests.length === 0) return 'Sin invitados asignados';
    return t.guests.map(g => `• ${g.name}${g.group ? ' (' + g.group + ')' : ''} [${g.seats} lug.]`).join('\n');
  }

  createMissingAssignedTables(): void {
    const missing = this.missingTables;
    if (missing.length === 0) return;

    const missingNames = missing.map(m => m.name);

    this.confirmDialogService.confirm({
      title: 'Crear mesas auto-asignadas',
      message: `Se detectaron ${missing.length} mesas asignadas a invitados que no existen en el croquis: "${missingNames.join(', ')}". ¿Deseas crearlas automáticamente en el croquis con una capacidad por defecto de 8 personas?`,
      confirmText: 'Sí, crear mesas',
      cancelText: 'Cancelar'
    }).then((accepted: boolean) => {
      if (!accepted) return;

      this.loading = true;
      const requests = missingNames.map((tableName, index) => {
        return this.api.createTable(this.eventId, {
          name: tableName,
          capacity: 8,
          shape: 'round',
          width: 120, // default 1.2m
          height: 120, // default 1.2m
          floor: this.activeFloor,
          floorName: this.activeFloorObject.name,
          order: this.tables.length + index + 1
        });
      });

      forkJoin(requests).subscribe({
        next: () => {
          this.message = `✨ Se crearon con éxito las ${missing.length} mesas asignadas.`;
          setTimeout(() => this.message = '', 3000);
          this.loadTables(this.eventId);
          this.loadGuests(this.eventId);
        },
        error: err => {
          this.loading = false;
          this.error = err?.error?.message || 'Error al crear algunas mesas.';
          setTimeout(() => this.error = '', 3000);
        }
      });
    });
  }
}

@Injectable({providedIn:'root'})
export class SeatingExitGuard implements CanDeactivate<SeatingChartComponent> {
  canDeactivate(page:SeatingChartComponent):Promise<boolean> { return page.canLeave(); }
}
