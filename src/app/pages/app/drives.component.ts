import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { usePageTitle } from '@app/core/page-title';
import { DealerService } from '@app/core/services/dealer.service';
import { UiService } from '@app/core/services/ui.service';
import { dayKey } from '@app/core/data/mock';
import {
  customerById,
  driveConflict,
  drivesOfDay,
  sellerById,
  vehicleById,
  vehicleLabel,
} from '@app/core/data/query';
import { formatDate } from '@app/lib/format';
import { activeLang } from '@app/lib/lang';
import { usePlural } from '@app/lib/i18n';
import { PageHeaderComponent } from '@app/components/app/page-header.component';
import { EmptyStateComponent } from '@app/components/ui/empty-state.component';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { AvatarComponent } from '@app/components/ui/avatar.component';
import { type Crumb } from '@app/components/ui/breadcrumb.component';
import { DriveStatusPillComponent } from '@app/components/dl/stock-pill.component';
import type { DriveStatus } from '@app/core/data/types';

const RANGE = 14;

interface DayVm {
  offset: number;
  hint: string;
  label: string;
  count: number;
}

interface RowVm {
  id: number;
  vehicleId?: number;
  hours: string;
  vehicleName: string;
  customerName: string;
  sellerName: string;
  sellerAvatar?: string;
  cnhOk: boolean;
  status: DriveStatus;
  vehicleClash?: string;
  sellerClash?: string;
  hasClash: boolean;
}

@Component({
  selector: 'app-drives-page',
  standalone: true,
  imports: [
    RouterLink,
    TranslocoModule,
    PageHeaderComponent,
    EmptyStateComponent,
    IconComponent,
    AvatarComponent,
    DriveStatusPillComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div *transloco="let t">
      <app-page-header [title]="t('drives.title')" [subtitle]="t('drives.subtitle')" [crumbs]="crumbs()">
        @if (conflictCount() > 0) {
          <span
            class="inline-flex items-center gap-2 rounded-lg bg-error-50 px-4 py-2.5 text-sm font-medium text-error-600 dark:bg-error-500/15 dark:text-error-500"
          >
            <app-icon name="alert-triangle" [size]="16" />
            {{ pl('drives.conflictsCount', conflictCount()) | transloco: { count: conflictCount() } }}
          </span>
        }
      </app-page-header>

      <!-- ---- Régua de dias ---- -->
      <div class="surface-card no-scrollbar mb-5 flex gap-2 overflow-x-auto rounded-2xl border p-3">
        @for (day of days(); track day.offset) {
          <button
            type="button"
            (click)="offset.set(day.offset)"
            [class]="
              'shrink-0 rounded-xl border px-3.5 py-2.5 text-center transition ' +
              (offset() === day.offset
                ? 'border-brand-500 bg-brand-500 text-white'
                : 'border-themed text-body hover:border-brand-300')
            "
          >
            <span class="block text-[11px] opacity-80">{{ day.hint }}</span>
            <span class="block text-sm font-semibold">{{ day.label }}</span>
            <span class="block text-[11px] opacity-80">{{ day.count }}</span>
          </button>
        }
      </div>

      @if (rows().length) {
        <div class="surface-card overflow-hidden rounded-2xl border">
          <ul class="divide-y divide-themed">
            @for (row of rows(); track row.id) {
              <li [class]="'p-4 ' + (row.hasClash ? 'bg-error-50/60 dark:bg-error-500/5' : '')">
                <div class="flex flex-wrap items-center gap-3">
                  <span class="w-24 shrink-0 text-sm font-semibold text-heading">{{ row.hours }}</span>

                  <div class="min-w-0 flex-1">
                    <p class="truncate text-sm font-medium text-heading">
                      @if (row.vehicleId) {
                        <a [routerLink]="['/app/veiculo', row.vehicleId]" class="hover:text-brand-600">
                          {{ row.vehicleName }}
                        </a>
                      } @else {
                        —
                      }
                    </p>
                    <p class="truncate text-xs text-muted">{{ row.customerName }}</p>
                  </div>

                  <div class="flex shrink-0 items-center gap-2">
                    <app-avatar [src]="row.sellerAvatar" [name]="row.sellerName" size="xs" />
                    <span class="hidden text-xs text-muted sm:block">{{ row.sellerName }}</span>
                  </div>

                  @if (!row.cnhOk) {
                    <span
                      class="inline-flex items-center gap-1 rounded-full bg-error-50 px-2 py-0.5 text-[11px] font-medium text-error-600 dark:bg-error-500/15 dark:text-error-500"
                    >
                      <app-icon name="ban" [size]="11" />
                      {{ t('drives.cnhMissing') }}
                    </span>
                  }

                  <dl-drive-status-pill [status]="row.status" />

                  <div class="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      [title]="t('drives.markDone')"
                      (click)="setStatus(row.id, 'realizado')"
                      class="flex h-8 w-8 items-center justify-center rounded-lg border border-themed text-muted hover:text-success-600"
                    >
                      <app-icon name="check" [size]="15" />
                    </button>
                    <button
                      type="button"
                      [title]="t('drives.markNoShow')"
                      (click)="setStatus(row.id, 'faltou')"
                      class="flex h-8 w-8 items-center justify-center rounded-lg border border-themed text-muted hover:text-warning-600"
                    >
                      <app-icon name="user" [size]="15" />
                    </button>
                    <button
                      type="button"
                      [title]="t('drives.cancelDrive')"
                      (click)="setStatus(row.id, 'cancelado')"
                      class="flex h-8 w-8 items-center justify-center rounded-lg border border-themed text-muted hover:text-error-600"
                    >
                      <app-icon name="x" [size]="15" />
                    </button>
                  </div>
                </div>

                <!-- Os dois conflitos aparecem separados: veículo e vendedor. -->
                @if (row.hasClash) {
                  <div class="mt-3 flex flex-wrap gap-2 pl-0 sm:pl-24">
                    @if (row.vehicleClash) {
                      <span
                        class="inline-flex items-center gap-1.5 rounded-lg bg-error-50 px-2.5 py-1 text-xs font-medium text-error-600 dark:bg-error-500/15 dark:text-error-500"
                      >
                        <app-icon name="car" [size]="12" />
                        {{ t('drives.conflictVehicle') }} · {{ row.vehicleClash }}
                      </span>
                    }
                    @if (row.sellerClash) {
                      <span
                        class="inline-flex items-center gap-1.5 rounded-lg bg-warning-50 px-2.5 py-1 text-xs font-medium text-warning-700 dark:bg-warning-500/15 dark:text-warning-500"
                      >
                        <app-icon name="user" [size]="12" />
                        {{ t('drives.conflictSeller') }} · {{ row.sellerClash }}
                      </span>
                    }
                  </div>
                }
              </li>
            }
          </ul>
        </div>
      } @else {
        <div class="surface-card rounded-2xl border">
          <app-empty-state icon="calendar" [title]="t('drives.empty')" [description]="t('drives.emptyDesc')" />
        </div>
      }
    </div>
  `,
})
export class DrivesPageComponent {
  private store = inject(DealerService);
  private ui = inject(UiService);
  private transloco = inject(TranslocoService);
  private lang = activeLang();

  protected pl = usePlural(this.lang);
  protected offset = signal(0);

  protected crumbs = computed<Crumb[]>(() => {
    this.lang();
    return [
      { label: this.transloco.translate('appNav.dashboard'), href: '/app', icon: 'dashboard' },
      { label: this.transloco.translate('drives.title') },
    ];
  });

  protected days = computed<DayVm[]>(() => {
    const lang = this.lang();
    const drives = this.store.drives();
    return Array.from({ length: RANGE }, (_, i) => {
      const offset = i - 3;
      return {
        offset,
        hint:
          offset === 0
            ? this.transloco.translate('common.today')
            : offset === 1
              ? this.transloco.translate('common.tomorrow')
              : '',
        label: formatDate(`${dayKey(offset)}T12:00:00`, lang),
        count: drivesOfDay(drives, dayKey(offset)).length,
      };
    });
  });

  protected rows = computed<RowVm[]>(() => {
    const lang = this.lang();
    const drives = this.store.drives();
    const vehicles = this.store.vehicles();
    const models = this.store.models();
    const brands = this.store.brands();
    const customers = this.store.customers();
    const sellers = this.store.sellers();
    const date = dayKey(this.offset());

    return drivesOfDay(drives, date).map((drive) => {
      const vehicle = vehicleById(vehicles, drive.vehicleId);
      const seller = sellerById(sellers, drive.sellerId);
      const clash = driveConflict(drive, drives);
      return {
        id: drive.id,
        vehicleId: vehicle?.id,
        hours: `${drive.from}–${drive.to}`,
        vehicleName: vehicle ? vehicleLabel(models, brands, vehicle) : '—',
        customerName: customerById(customers, drive.customerId)?.name ?? '—',
        sellerName: seller?.name ?? '—',
        sellerAvatar: seller?.avatar,
        cnhOk: drive.cnhOk,
        status: drive.status,
        vehicleClash: clash.vehicle ? `${clash.vehicle.from}–${clash.vehicle.to}` : undefined,
        sellerClash: clash.seller ? (sellerById(sellers, clash.seller.sellerId)?.name ?? '—') : undefined,
        hasClash: Boolean(clash.vehicle || clash.seller),
      };
    });
  });

  protected conflictCount = computed(() => this.rows().filter((r) => r.hasClash).length);

  constructor() {
    usePageTitle('drives.title');
  }

  setStatus(id: number, status: DriveStatus) {
    this.store.setDriveStatus(id, status);
    this.ui.notifySuccess(this.transloco.translate('drives.updated'));
  }
}
