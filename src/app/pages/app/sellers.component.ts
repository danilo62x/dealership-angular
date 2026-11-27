import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import type { ApexOptions } from 'apexcharts';
import { usePageTitle } from '@app/core/page-title';
import { DealerService } from '@app/core/services/dealer.service';
import { NowService } from '@app/core/services/now.service';
import { sellerPerformance } from '@app/core/data/query';
import { formatCurrency, formatDate, formatPercent } from '@app/lib/format';
import { activeLang } from '@app/lib/lang';
import { PageHeaderComponent } from '@app/components/app/page-header.component';
import { ApexChartComponent } from '@app/components/ui/apex-chart.component';
import { AvatarComponent } from '@app/components/ui/avatar.component';
import { type Crumb } from '@app/components/ui/breadcrumb.component';
import { CommissionTableComponent } from '@app/components/dl/commission-table.component';

interface RowVm {
  id: number;
  name: string;
  avatar: string;
  sinceText: string;
  sales: number;
  goal: number;
  goalPct: number;
  goalWidth: number;
  revenueText: string;
  margin: number;
  marginText: string;
  commissionText: string;
  commissionPctText: string;
}

@Component({
  selector: 'app-sellers-page',
  standalone: true,
  imports: [
    TranslocoModule,
    PageHeaderComponent,
    ApexChartComponent,
    AvatarComponent,
    CommissionTableComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div *transloco="let t">
      <app-page-header [title]="t('sellers.title')" [subtitle]="t('sellers.subtitle')" [crumbs]="crumbs()" />

      <div class="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
        <div class="surface-card overflow-hidden rounded-2xl border">
          <div class="overflow-x-auto">
            <table class="w-full text-left text-sm">
              <thead>
                <tr class="border-b border-themed text-xs text-muted">
                  <th class="px-5 py-3 font-medium">{{ t('sellers.columns.seller') }}</th>
                  <th class="px-5 py-3 font-medium">{{ t('sellers.columns.sales') }}</th>
                  <th class="px-5 py-3 font-medium">{{ t('sellers.columns.goal') }}</th>
                  <th class="px-5 py-3 font-medium">{{ t('sellers.columns.revenue') }}</th>
                  <th class="px-5 py-3 font-medium">{{ t('sellers.columns.margin') }}</th>
                  <th class="px-5 py-3 font-medium">{{ t('sellers.columns.commission') }}</th>
                </tr>
              </thead>
              <tbody>
                @for (row of rows(); track row.id) {
                  <tr class="border-b border-themed last:border-0">
                    <td class="px-5 py-3">
                      <div class="flex items-center gap-3">
                        <app-avatar [src]="row.avatar" [name]="row.name" size="sm" />
                        <div class="min-w-0">
                          <span class="block truncate font-medium text-heading">{{ row.name }}</span>
                          <span class="block truncate text-xs text-muted">
                            {{ t('sellers.since', { date: row.sinceText }) }}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td class="px-5 py-3 font-semibold text-heading">{{ row.sales }}</td>
                    <td class="px-5 py-3">
                      <span class="text-xs text-muted">
                        {{ t('sellers.goalProgress', { done: row.sales, goal: row.goal }) }}
                      </span>
                      <span class="mt-1 block h-2 w-24 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
                        <span
                          [class]="'block h-full rounded-full ' + (row.goalPct >= 1 ? 'bg-success-500' : 'bg-brand-500')"
                          [style.width.%]="row.goalWidth"
                        ></span>
                      </span>
                    </td>
                    <td class="px-5 py-3 text-body">{{ row.revenueText }}</td>
                    <td class="px-5 py-3">
                      <span
                        [class]="
                          row.margin < 0
                            ? 'font-medium text-error-600 dark:text-error-500'
                            : 'font-medium text-success-600 dark:text-success-500'
                        "
                      >
                        {{ row.marginText }}
                      </span>
                    </td>
                    <td class="px-5 py-3 font-semibold text-brand-600 dark:text-brand-400">
                      {{ row.commissionText }}@if (row.margin > 0) {<span class="ml-1 text-xs font-normal text-muted">{{ row.commissionPctText }}</span>}
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>

        <div class="space-y-5">
          <div class="surface-card rounded-2xl border p-5 md:p-6">
            <h2 class="font-semibold text-heading">{{ t('sellers.columns.commission') }}</h2>
            <div class="mt-3">
              <app-apex-chart type="bar" [height]="260" [series]="chartSeries()" [options]="chartOptions()" />
            </div>
          </div>

          <dl-commission-table />
        </div>
      </div>
    </div>
  `,
})
export class SellersPageComponent {
  private store = inject(DealerService);
  private transloco = inject(TranslocoService);
  private now = inject(NowService).attach();
  private lang = activeLang();

  protected crumbs = computed<Crumb[]>(() => {
    this.lang();
    return [
      { label: this.transloco.translate('appNav.dashboard'), href: '/app', icon: 'dashboard' },
      { label: this.transloco.translate('sellers.title') },
    ];
  });

  private performance = computed(() =>
    sellerPerformance(this.store.sellers(), this.store.deals(), this.store.vehicles(), this.now(), this.store.rules())
  );

  protected rows = computed<RowVm[]>(() => {
    const lang = this.lang();
    return this.performance().map((row) => ({
      id: row.seller.id,
      name: row.seller.name,
      avatar: row.seller.avatar,
      sinceText: formatDate(row.seller.since, lang),
      sales: row.sales,
      goal: row.goal,
      goalPct: row.goalPct,
      goalWidth: Math.min(100, Math.round(row.goalPct * 100)),
      revenueText: formatCurrency(row.revenue, lang),
      margin: row.margin,
      marginText: formatCurrency(row.margin, lang),
      commissionText: formatCurrency(row.commission, lang),
      commissionPctText: row.margin > 0 ? formatPercent(row.commission / row.margin, lang) : '',
    }));
  });

  protected chartSeries = computed(() => [
    {
      name: this.transloco.translate('sellers.columns.commission'),
      data: this.performance().map((r) => r.commission),
    },
  ]);

  protected chartOptions = computed<ApexOptions>(() => ({
    xaxis: { categories: this.performance().map((r) => r.seller.name.split(' ')[0]) },
    plotOptions: { bar: { borderRadius: 6, columnWidth: '50%' } },
  }));

  constructor() {
    usePageTitle('sellers.title');
  }
}
