import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import type { ApexOptions } from 'apexcharts';
import { usePageTitle } from '@app/core/page-title';
import { DealerService } from '@app/core/services/dealer.service';
import { NowService } from '@app/core/services/now.service';
import { TODAY_KEY } from '@app/core/data/mock';
import {
  customerById,
  drivesOfDay,
  funnel,
  salesByDay,
  sellerById,
  slowMovers,
  stockKpis,
  vehicleById,
  vehicleLabel,
} from '@app/core/data/query';
import { formatCurrency, formatCurrencyCompact, formatPercent } from '@app/lib/format';
import { activeLang } from '@app/lib/lang';
import { usePlural } from '@app/lib/i18n';
import { PageHeaderComponent } from '@app/components/app/page-header.component';
import { ApexChartComponent } from '@app/components/ui/apex-chart.component';
import { EmptyStateComponent } from '@app/components/ui/empty-state.component';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { KpiCardComponent } from '@app/components/dl/kpi-card.component';
import { DriveStatusPillComponent } from '@app/components/dl/stock-pill.component';
import type { DealStage, DriveStatus } from '@app/core/data/types';

const STAGE_COLORS = ['#98a2b3', '#0aa295', '#f79009', '#12b76a', '#f04438'];

interface FunnelVm {
  stage: DealStage;
  count: number;
  valueText: string;
  width: number;
  color: string;
}

interface SlowVm {
  id: number;
  name: string;
  days: number;
  priceText: string;
  discountText: string;
  suggestedText: string;
}

interface AgendaVm {
  id: number;
  from: string;
  vehicleName: string;
  people: string;
  status: DriveStatus;
}

@Component({
  selector: 'app-dashboard-page',
  standalone: true,
  imports: [
    RouterLink,
    TranslocoModule,
    PageHeaderComponent,
    ApexChartComponent,
    EmptyStateComponent,
    IconComponent,
    KpiCardComponent,
    DriveStatusPillComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div *transloco="let t">
      <app-page-header [title]="t('dashboard.title')" [subtitle]="t('dashboard.subtitle')" />

      <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <dl-kpi-card
          [title]="t('dashboard.kpi.sales')"
          [value]="pl('common.salesCount', kpis().sales) | transloco: { count: kpis().sales }"
          icon="handshake"
          accent="brand"
        />
        <dl-kpi-card
          [title]="t('dashboard.kpi.ticket')"
          [value]="money(kpis().avgTicket)"
          icon="dollar"
          accent="success"
        />
        <dl-kpi-card
          [title]="t('dashboard.kpi.margin')"
          [value]="money(kpis().totalMargin)"
          [hint]="marginHint()"
          icon="trending-up"
          accent="info"
        />
        <dl-kpi-card
          [title]="t('dashboard.kpi.turnover')"
          [value]="pl('common.daysCount', kpis().avgDays) | transloco: { count: kpis().avgDays }"
          [hint]="t('dashboard.kpi.turnoverHint')"
          icon="clock"
          accent="warning"
        />
      </div>

      <div class="mt-5 grid gap-5 xl:grid-cols-[1.5fr_1fr]">
        <!-- ---- Vendas por dia ---- -->
        <div class="surface-card rounded-2xl border p-5 md:p-6">
          <div class="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 class="font-semibold text-heading">{{ t('dashboard.chartTitle') }}</h2>
              <p class="mt-1 text-xs text-muted">{{ t('dashboard.chartSubtitle') }}</p>
            </div>
            <p class="text-sm font-semibold text-heading">{{ money(kpis().revenue) }}</p>
          </div>
          <div class="mt-4">
            <app-apex-chart type="area" [height]="280" [series]="chartSeries()" [options]="chartOptions()" />
          </div>
        </div>

        <!-- ---- Funil ---- -->
        <div class="surface-card rounded-2xl border p-5 md:p-6">
          <h2 class="font-semibold text-heading">{{ t('dashboard.funnelTitle') }}</h2>
          <p class="mt-1 text-xs text-muted">{{ t('dashboard.funnelSubtitle') }}</p>

          <ul class="mt-4 space-y-3">
            @for (row of funnelRows(); track row.stage) {
              <li>
                <div class="flex items-center justify-between gap-3 text-sm">
                  <span class="font-medium text-heading">{{ t('status.deal.' + row.stage) }}</span>
                  <span class="text-muted">
                    {{ pl('common.dealsCount', row.count) | transloco: { count: row.count } }} · {{ row.valueText }}
                  </span>
                </div>
                <div class="mt-1.5 h-2 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
                  <div
                    class="h-full rounded-full"
                    [style.width.%]="row.width"
                    [style.background-color]="row.color"
                  ></div>
                </div>
              </li>
            }
          </ul>

          <a
            routerLink="/app/propostas"
            class="mt-5 inline-flex items-center gap-1 text-sm font-medium text-brand-500 hover:text-brand-600"
          >
            {{ t('appNav.deals') }}
            <app-icon name="arrow-right" [size]="15" />
          </a>
        </div>
      </div>

      <div class="mt-5 grid gap-5 xl:grid-cols-2">
        <!-- ---- Giro lento ---- -->
        <div class="surface-card rounded-2xl border p-5 md:p-6">
          <div class="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 class="font-semibold text-heading">{{ t('dashboard.slowTitle') }}</h2>
              <p class="mt-1 text-xs text-muted">
                {{ t('dashboard.slowSubtitle', { days: store.rules().slowStockDays }) }}
              </p>
            </div>
            <span
              class="rounded-full bg-warning-50 px-2.5 py-1 text-xs font-semibold text-warning-700 dark:bg-warning-500/15 dark:text-warning-500"
            >
              {{ slow().length }}
            </span>
          </div>

          @if (slow().length) {
            <ul class="mt-4 divide-y divide-themed">
              @for (row of slowTop(); track row.id) {
                <li class="flex items-center gap-3 py-3">
                  <div class="min-w-0 flex-1">
                    <a
                      [routerLink]="['/app/veiculo', row.id]"
                      class="block truncate text-sm font-medium text-heading hover:text-brand-600"
                    >
                      {{ row.name }}
                    </a>
                    <p class="text-xs text-muted">
                      {{ pl('common.daysCount', row.days) | transloco: { count: row.days } }} · {{ row.priceText }}
                    </p>
                  </div>
                  <div class="shrink-0 text-right">
                    <p class="text-sm font-semibold text-warning-600 dark:text-warning-500">
                      −{{ row.discountText }}
                    </p>
                    <p class="text-xs text-muted">{{ t('dashboard.suggested') }}: {{ row.suggestedText }}</p>
                  </div>
                </li>
              }
            </ul>
          } @else {
            <p class="mt-6 text-sm text-muted">{{ t('dashboard.slowEmpty') }}</p>
          }
        </div>

        <!-- ---- Agenda de hoje ---- -->
        <div class="surface-card rounded-2xl border p-5 md:p-6">
          <div class="flex flex-wrap items-end justify-between gap-2">
            <h2 class="font-semibold text-heading">{{ t('dashboard.agendaTitle') }}</h2>
            <a routerLink="/app/test-drives" class="text-sm font-medium text-brand-500 hover:text-brand-600">
              {{ t('common.viewAll') }}
            </a>
          </div>

          @if (agenda().length) {
            <ul class="mt-4 divide-y divide-themed">
              @for (drive of agenda(); track drive.id) {
                <li class="flex items-center gap-3 py-3">
                  <span class="w-14 shrink-0 text-sm font-semibold text-heading">{{ drive.from }}</span>
                  <div class="min-w-0 flex-1">
                    <p class="truncate text-sm font-medium text-heading">{{ drive.vehicleName }}</p>
                    <p class="truncate text-xs text-muted">{{ drive.people }}</p>
                  </div>
                  <dl-drive-status-pill [status]="drive.status" />
                </li>
              }
            </ul>
          } @else {
            <app-empty-state icon="calendar" [title]="t('dashboard.agendaEmpty')" />
          }
        </div>
      </div>
    </div>
  `,
})
export class DashboardPageComponent {
  protected store = inject(DealerService);
  private transloco = inject(TranslocoService);
  private now = inject(NowService).attach();
  private lang = activeLang();

  protected pl = usePlural(this.lang);

  protected kpis = computed(() => stockKpis(this.store.vehicles(), this.now(), this.store.rules()));

  private series = computed(() => salesByDay(this.store.vehicles(), 30, this.now()));

  protected chartSeries = computed(() => [
    { name: this.transloco.translate('dashboard.chartSeries'), data: this.series().map((p) => p.value) },
  ]);

  protected chartOptions = computed<ApexOptions>(() => {
    const lang = this.lang();
    return {
      xaxis: { categories: this.series().map((p) => p.label), tickAmount: 8 },
      yaxis: { labels: { formatter: (v: number) => formatCurrencyCompact(v, lang) } },
      fill: { type: 'gradient', gradient: { shadeIntensity: 0.4, opacityFrom: 0.35, opacityTo: 0.02 } },
    };
  });

  protected funnelRows = computed<FunnelVm[]>(() => {
    const lang = this.lang();
    const rows = funnel(this.store.deals(), this.store.vehicles(), 90, this.now());
    const max = Math.max(1, ...rows.map((r) => r.count));
    return rows.map((row, i) => ({
      stage: row.stage,
      count: row.count,
      valueText: formatCurrencyCompact(row.value, lang),
      width: Math.round((row.count / max) * 100),
      color: STAGE_COLORS[i % STAGE_COLORS.length],
    }));
  });

  protected slow = computed(() => slowMovers(this.store.vehicles(), this.now(), this.store.rules()));

  protected slowTop = computed<SlowVm[]>(() => {
    const lang = this.lang();
    const models = this.store.models();
    const brands = this.store.brands();
    return this.slow()
      .slice(0, 6)
      .map((row) => ({
        id: row.vehicle.id,
        name: vehicleLabel(models, brands, row.vehicle),
        days: row.days,
        priceText: formatCurrency(row.vehicle.price, lang),
        discountText: formatPercent(row.suggestedDiscountPct, lang),
        suggestedText: formatCurrency(row.suggestedPrice, lang),
      }));
  });

  protected agenda = computed<AgendaVm[]>(() => {
    const vehicles = this.store.vehicles();
    const models = this.store.models();
    const brands = this.store.brands();
    const customers = this.store.customers();
    const sellers = this.store.sellers();
    return drivesOfDay(this.store.drives(), TODAY_KEY)
      .slice(0, 6)
      .map((drive) => {
        const vehicle = vehicleById(vehicles, drive.vehicleId);
        return {
          id: drive.id,
          from: drive.from,
          vehicleName: vehicle ? vehicleLabel(models, brands, vehicle) : '—',
          people: `${customerById(customers, drive.customerId)?.name ?? '—'} · ${
            sellerById(sellers, drive.sellerId)?.name ?? '—'
          }`,
          status: drive.status,
        };
      });
  });

  protected marginHint = computed(() => {
    const kpis = this.kpis();
    return kpis.revenue ? formatPercent(kpis.totalMargin / kpis.revenue, this.lang()) : undefined;
  });

  constructor() {
    usePageTitle('dashboard.title');
  }

  protected money(value: number) {
    return formatCurrency(value, this.lang());
  }
}
