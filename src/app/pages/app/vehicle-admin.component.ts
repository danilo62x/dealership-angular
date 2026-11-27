import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { setLiteralTitle } from '@app/core/page-title';
import { DealerService } from '@app/core/services/dealer.service';
import { UiService } from '@app/core/services/ui.service';
import { NowService } from '@app/core/services/now.service';
import { dlImage } from '@app/core/data/mock';
import {
  commission,
  commissionRate,
  customerById,
  daysInStock,
  dealPrice,
  dealsOfVehicle,
  drivesOfVehicle,
  margin,
  marginPct,
  sellerById,
  suggestedDiscountPct,
  vehicleById,
  vehicleLabel,
  yearLabel,
} from '@app/core/data/query';
import { formatCurrency, formatDate, formatNumber, formatPercent } from '@app/lib/format';
import { activeLang } from '@app/lib/lang';
import { usePlural } from '@app/lib/i18n';
import { PageHeaderComponent } from '@app/components/app/page-header.component';
import { TabsComponent, type TabItem } from '@app/components/ui/tabs.component';
import { EmptyStateComponent } from '@app/components/ui/empty-state.component';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { AvatarComponent } from '@app/components/ui/avatar.component';
import { type Crumb } from '@app/components/ui/breadcrumb.component';
import { SpecGridComponent } from '@app/components/dl/spec-grid.component';
import {
  DealStagePillComponent,
  DriveStatusPillComponent,
  StockPillComponent,
} from '@app/components/dl/stock-pill.component';
import type { DealStage, DriveStatus, StockState } from '@app/core/data/types';

const STATES: StockState[] = ['disponivel', 'reservado', 'vendido', 'preparacao'];

interface DealVm {
  id: number;
  stage: DealStage;
  customerName: string;
  sellerName: string;
  priceText: string;
  movedText: string;
}

interface DriveVm {
  id: number;
  dateText: string;
  hours: string;
  sellerName?: string;
  sellerAvatar?: string;
  customerName: string;
  cnhOk: boolean;
  status: DriveStatus;
}

@Component({
  selector: 'app-vehicle-admin-page',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    TranslocoModule,
    PageHeaderComponent,
    TabsComponent,
    EmptyStateComponent,
    IconComponent,
    AvatarComponent,
    SpecGridComponent,
    StockPillComponent,
    DealStagePillComponent,
    DriveStatusPillComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div *transloco="let t">
      @if (vehicle(); as v) {
        <app-page-header [title]="label()" [subtitle]="subtitle()" [crumbs]="crumbs()">
          <a
            routerLink="/app/estoque"
            class="focus-ring flex h-11 items-center gap-2 rounded-lg border border-themed px-5 text-sm font-medium text-body"
          >
            <app-icon name="arrow-right" [size]="16" class="rotate-180" />
            {{ t('vehicleAdmin.backToList') }}
          </a>
        </app-page-header>

        <div class="surface-card rounded-2xl border p-5 md:p-6">
          <app-tabs [tabs]="tabs()" [value]="tab()" (onChange)="tab.set($event)">
            <!-- ---- Ficha ---- -->
            @if (tab() === 0) {
              <div class="space-y-5">
                <div class="grid gap-5 lg:grid-cols-[260px_1fr]">
                  <img [src]="photo()" [alt]="label()" class="aspect-[3/2] w-full rounded-2xl object-cover" />
                  <div class="min-w-0">
                    <div class="flex flex-wrap items-center gap-2">
                      <dl-stock-pill [state]="v.state" />
                      <span class="text-xs text-muted">{{ yearText() }} · {{ kmText() }} km</span>
                    </div>
                    <p class="mt-3 text-title-sm font-bold text-heading">{{ money(v.price) }}</p>
                    <p class="mt-1 text-sm text-muted">
                      {{ t('vehicle.arrived') }}: {{ arrivedText() }} ·
                      {{ pl('common.daysCount', days()) | transloco: { count: days() } }}
                    </p>

                    <div class="mt-5">
                      <span class="mb-1.5 block text-sm font-medium text-heading">{{ t('common.status') }}</span>
                      <div class="flex flex-wrap gap-2">
                        @for (s of states; track s) {
                          <button
                            type="button"
                            (click)="changeState(v.id, s)"
                            [class]="
                              'focus-ring rounded-lg border px-3.5 py-2 text-sm font-medium transition ' +
                              (v.state === s
                                ? 'border-brand-500 bg-brand-500 text-white'
                                : 'border-themed text-body')
                            "
                          >
                            {{ t('status.stock.' + s) }}
                          </button>
                        }
                      </div>
                    </div>
                  </div>
                </div>

                <dl-spec-grid [vehicle]="v" />

                <div>
                  <h3 class="mb-2 text-sm font-semibold text-heading">{{ t('vehicle.options') }}</h3>
                  @if (v.options.length) {
                    <ul class="flex flex-wrap gap-2">
                      @for (opt of v.options; track opt) {
                        <li class="rounded-full border border-themed px-3 py-1.5 text-xs text-body">{{ opt }}</li>
                      }
                    </ul>
                  } @else {
                    <p class="text-sm text-muted">{{ t('vehicle.noOptions') }}</p>
                  }
                </div>
              </div>
            }

            <!-- ---- Custos ---- -->
            @if (tab() === 1) {
              <div class="space-y-5">
                <dl class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <div class="rounded-xl border border-themed p-4">
                    <dt class="text-xs text-muted">{{ t('vehicleAdmin.costs.acquisition') }}</dt>
                    <dd class="mt-1 text-lg font-semibold text-heading">{{ money(v.acquisitionCost) }}</dd>
                  </div>
                  <div class="rounded-xl border border-themed p-4">
                    <dt class="text-xs text-muted">{{ t('vehicleAdmin.costs.prep') }}</dt>
                    <dd class="mt-1 text-lg font-semibold text-heading">{{ money(v.prepCost) }}</dd>
                  </div>
                  <div class="rounded-xl border border-themed p-4">
                    <dt class="text-xs text-muted">{{ t('vehicleAdmin.costs.totalCost') }}</dt>
                    <dd class="mt-1 text-lg font-semibold text-heading">{{ money(totalCost()) }}</dd>
                  </div>
                  <div class="rounded-xl border border-themed p-4">
                    <dt class="text-xs text-muted">{{ t('vehicleAdmin.costs.price') }}</dt>
                    <dd class="mt-1 text-lg font-semibold text-heading">{{ money(v.price) }}</dd>
                  </div>
                </dl>

                <div class="grid gap-5 lg:grid-cols-2">
                  <div class="rounded-2xl border border-themed p-5">
                    <h3 class="text-sm font-semibold text-heading">{{ t('vehicleAdmin.costs.margin') }}</h3>
                    <p
                      [class]="
                        'mt-2 text-title-sm font-bold ' +
                        (marginValue() < 0
                          ? 'text-error-600 dark:text-error-500'
                          : 'text-success-600 dark:text-success-500')
                      "
                    >
                      {{ money(marginValue()) }}
                    </p>
                    <p class="mt-1 text-sm text-muted">
                      {{ t('vehicleAdmin.costs.marginPct') }}: {{ percent(marginPctValue()) }}
                    </p>
                    <p class="mt-3 font-mono text-xs text-muted">
                      {{ money(v.price) }} − {{ money(v.acquisitionCost) }} − {{ money(v.prepCost) }}
                    </p>
                    @if (marginValue() < 0) {
                      <p class="mt-3 flex items-center gap-2 text-xs text-error-600 dark:text-error-500">
                        <app-icon name="alert-triangle" [size]="14" />
                        {{ t('vehicleAdmin.costs.loss') }}
                      </p>
                    }
                  </div>

                  <div class="rounded-2xl border border-themed p-5">
                    <h3 class="text-sm font-semibold text-heading">{{ t('vehicleAdmin.costs.commission') }}</h3>
                    <p class="mt-2 text-title-sm font-bold text-brand-600 dark:text-brand-400">
                      {{ money(commissionValue()) }}
                    </p>
                    <p class="mt-1 text-sm text-muted">
                      {{ t('vehicleAdmin.costs.commissionHint', { pct: percent(rate()) }) }}
                    </p>

                    <div class="mt-4 border-t border-themed pt-3">
                      <p class="text-xs text-muted">{{ t('vehicle.daysInStock') }}</p>
                      <p class="mt-0.5 text-sm font-semibold text-heading">
                        {{ pl('common.daysCount', days()) | transloco: { count: days() } }}
                      </p>
                      @if (suggested() > 0) {
                        <p class="mt-1 text-xs text-warning-600 dark:text-warning-500">
                          {{ t('dashboard.suggested') }}: −{{ percent(suggested()) }} = {{ suggestedPriceText() }}
                        </p>
                      }
                      <p class="mt-2 text-xs text-muted">{{ t('vehicleAdmin.costs.daysNote') }}</p>
                    </div>
                  </div>
                </div>

                <div class="rounded-2xl border border-themed p-5">
                  <div class="grid gap-4 sm:grid-cols-3">
                    <div>
                      <label class="mb-1.5 block text-sm font-medium text-heading" for="c-acq">
                        {{ t('stockAdmin.form.acquisitionCost') }}
                      </label>
                      <input
                        id="c-acq"
                        type="number"
                        [ngModel]="v.acquisitionCost"
                        (ngModelChange)="patch(v.id, { acquisitionCost: +$event })"
                        class="focus-ring w-full rounded-lg border border-themed bg-transparent px-3 py-2.5 text-sm text-body"
                      />
                    </div>
                    <div>
                      <label class="mb-1.5 block text-sm font-medium text-heading" for="c-prep">
                        {{ t('stockAdmin.form.prepCost') }}
                      </label>
                      <input
                        id="c-prep"
                        type="number"
                        [ngModel]="v.prepCost"
                        (ngModelChange)="patch(v.id, { prepCost: +$event })"
                        class="focus-ring w-full rounded-lg border border-themed bg-transparent px-3 py-2.5 text-sm text-body"
                      />
                    </div>
                    <div>
                      <label class="mb-1.5 block text-sm font-medium text-heading" for="c-price">
                        {{ t('stockAdmin.form.price') }}
                      </label>
                      <input
                        id="c-price"
                        type="number"
                        [ngModel]="v.price"
                        (ngModelChange)="patch(v.id, { price: +$event })"
                        class="focus-ring w-full rounded-lg border border-themed bg-transparent px-3 py-2.5 text-sm text-body"
                      />
                    </div>
                  </div>
                </div>
              </div>
            }

            <!-- ---- Propostas ---- -->
            @if (tab() === 2) {
              @if (vehicleDeals().length) {
                <ul class="divide-y divide-themed">
                  @for (deal of vehicleDeals(); track deal.id) {
                    <li class="flex flex-wrap items-center gap-3 py-3">
                      <dl-deal-stage-pill [stage]="deal.stage" />
                      <a
                        [routerLink]="['/app/proposta', deal.id]"
                        class="min-w-0 flex-1 text-sm font-medium text-heading hover:text-brand-600"
                      >
                        {{ deal.customerName }}
                      </a>
                      <span class="text-xs text-muted">{{ deal.sellerName }}</span>
                      <span class="text-sm font-semibold text-heading">{{ deal.priceText }}</span>
                      <span class="text-xs text-muted">{{ deal.movedText }}</span>
                    </li>
                  }
                </ul>
              } @else {
                <app-empty-state icon="handshake" [title]="t('vehicleAdmin.noDeals')" />
              }
            }

            <!-- ---- Test-drives ---- -->
            @if (tab() === 3) {
              @if (vehicleDrives().length) {
                <ul class="divide-y divide-themed">
                  @for (drive of vehicleDrives(); track drive.id) {
                    <li class="flex flex-wrap items-center gap-3 py-3">
                      <span class="w-28 shrink-0 text-sm font-medium text-heading">{{ drive.dateText }}</span>
                      <span class="w-24 shrink-0 text-sm text-muted">{{ drive.hours }}</span>
                      <div class="flex min-w-0 flex-1 items-center gap-2">
                        <app-avatar [src]="drive.sellerAvatar" [name]="drive.sellerName" size="xs" />
                        <span class="truncate text-sm text-body">{{ drive.customerName }}</span>
                      </div>
                      @if (!drive.cnhOk) {
                        <span
                          class="rounded-full bg-error-50 px-2 py-0.5 text-[11px] font-medium text-error-600 dark:bg-error-500/15 dark:text-error-500"
                        >
                          {{ t('drives.cnhMissing') }}
                        </span>
                      }
                      <dl-drive-status-pill [status]="drive.status" />
                    </li>
                  }
                </ul>
              } @else {
                <app-empty-state icon="steering" [title]="t('vehicleAdmin.noDrives')" />
              }
            }
          </app-tabs>
        </div>
      } @else {
        <div class="surface-card rounded-2xl border">
          <app-empty-state icon="car" [title]="t('vehicle.notFound')" [description]="t('vehicle.notFoundDesc')">
            <a
              routerLink="/app/estoque"
              class="focus-ring rounded-lg bg-brand-500 px-5 py-2.5 text-sm font-medium text-white"
            >
              {{ t('vehicleAdmin.backToList') }}
            </a>
          </app-empty-state>
        </div>
      }
    </div>
  `,
})
export class VehicleAdminPageComponent {
  readonly id = input('');

  private store = inject(DealerService);
  private ui = inject(UiService);
  private transloco = inject(TranslocoService);
  private now = inject(NowService).attach();
  private lang = activeLang();

  protected states = STATES;
  protected pl = usePlural(this.lang);
  protected tab = signal(0);

  protected vehicle = computed(() => vehicleById(this.store.vehicles(), Number(this.id())));

  // selectTranslate espera o carregamento do idioma: sem isso a chave crua
  // apareceria no <title> antes do JSON chegar.
  private notFoundWord = toSignal(this.transloco.selectTranslate('vehicle.notFound'), { initialValue: '' });

  protected label = computed(() => {
    const v = this.vehicle();
    return v
      ? vehicleLabel(this.store.models(), this.store.brands(), v)
      : this.notFoundWord();
  });

  protected subtitle = computed(() => {
    const v = this.vehicle();
    if (!v) return '';
    return `${yearLabel(v)} · ${formatNumber(v.km, this.lang())} km · ${v.color}`;
  });

  protected crumbs = computed<Crumb[]>(() => [
    { label: this.transloco.translate('appNav.dashboard'), href: '/app', icon: 'dashboard' },
    { label: this.transloco.translate('stockAdmin.title'), href: '/app/estoque' },
    { label: this.label() },
  ]);

  protected tabs = computed<TabItem[]>(() => {
    this.lang();
    return [
      { label: this.transloco.translate('vehicleAdmin.tabs.spec'), icon: 'file-text' },
      { label: this.transloco.translate('vehicleAdmin.tabs.costs'), icon: 'dollar' },
      { label: this.transloco.translate('vehicleAdmin.tabs.deals'), icon: 'handshake' },
      { label: this.transloco.translate('vehicleAdmin.tabs.drives'), icon: 'steering' },
    ];
  });

  protected photo = computed(() => {
    const v = this.vehicle();
    return v ? dlImage(v.photoSeeds[0] ?? v.slug, 520, 360) : '';
  });

  protected yearText = computed(() => {
    const v = this.vehicle();
    return v ? yearLabel(v) : '';
  });
  protected kmText = computed(() => formatNumber(this.vehicle()?.km ?? 0, this.lang()));
  protected arrivedText = computed(() => {
    const v = this.vehicle();
    return v ? formatDate(v.arrivedAt, this.lang()) : '—';
  });

  protected days = computed(() => {
    const v = this.vehicle();
    return v ? daysInStock(v, this.now()) : 0;
  });
  protected totalCost = computed(() => {
    const v = this.vehicle();
    return v ? v.acquisitionCost + v.prepCost : 0;
  });
  protected marginValue = computed(() => {
    const v = this.vehicle();
    return v ? margin(v, v.price) : 0;
  });
  protected marginPctValue = computed(() => {
    const v = this.vehicle();
    return v ? marginPct(v, v.price) : 0;
  });
  protected rate = computed(() => commissionRate(this.marginValue(), this.store.rules()));
  protected commissionValue = computed(() => commission(this.marginValue(), this.store.rules()));
  protected suggested = computed(() => suggestedDiscountPct(this.days(), this.store.rules()));
  protected suggestedPriceText = computed(() => {
    const v = this.vehicle();
    if (!v) return '';
    return formatCurrency(Math.round((v.price * (1 - this.suggested())) / 100) * 100, this.lang());
  });

  protected vehicleDeals = computed<DealVm[]>(() => {
    const v = this.vehicle();
    if (!v) return [];
    const lang = this.lang();
    const customers = this.store.customers();
    const sellers = this.store.sellers();
    return dealsOfVehicle(this.store.deals(), v.id).map((deal) => ({
      id: deal.id,
      stage: deal.stage,
      customerName: customerById(customers, deal.customerId)?.name ?? '—',
      sellerName: sellerById(sellers, deal.sellerId)?.name ?? '—',
      priceText: formatCurrency(dealPrice(deal, v), lang),
      movedText: formatDate(deal.movedAt, lang),
    }));
  });

  protected vehicleDrives = computed<DriveVm[]>(() => {
    const v = this.vehicle();
    if (!v) return [];
    const lang = this.lang();
    const customers = this.store.customers();
    const sellers = this.store.sellers();
    return drivesOfVehicle(this.store.drives(), v.id).map((drive) => {
      const seller = sellerById(sellers, drive.sellerId);
      return {
        id: drive.id,
        dateText: formatDate(`${drive.date}T12:00:00`, lang),
        hours: `${drive.from}–${drive.to}`,
        sellerName: seller?.name,
        sellerAvatar: seller?.avatar,
        customerName: customerById(customers, drive.customerId)?.name ?? '—',
        cnhOk: drive.cnhOk,
        status: drive.status,
      };
    });
  });

  constructor() {
    effect(() => setLiteralTitle(this.label()));
  }

  protected money(value: number) {
    return formatCurrency(value, this.lang());
  }
  protected percent(value: number) {
    return formatPercent(value, this.lang());
  }

  changeState(id: number, state: StockState) {
    this.store.setVehicleState(id, state);
    this.ui.notifySuccess(this.transloco.translate('vehicleAdmin.saved'));
  }

  patch(id: number, patch: { acquisitionCost?: number; prepCost?: number; price?: number }) {
    this.store.saveVehicle({ id, ...patch });
  }
}
