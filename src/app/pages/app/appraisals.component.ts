import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { usePageTitle } from '@app/core/page-title';
import { DealerService } from '@app/core/services/dealer.service';
import { UiService } from '@app/core/services/ui.service';
import { NowService } from '@app/core/services/now.service';
import { appraiseTradeIn, customerById, modelLabel } from '@app/core/data/query';
import { formatCurrency, formatDate, formatNumber } from '@app/lib/format';
import { activeLang } from '@app/lib/lang';
import { PageHeaderComponent } from '@app/components/app/page-header.component';
import { EmptyStateComponent } from '@app/components/ui/empty-state.component';
import { FilterBarComponent } from '@app/components/ui/filter-bar.component';
import { FilterSelectComponent } from '@app/components/ui/filter-select.component';
import { DrawerComponent } from '@app/components/ui/drawer.component';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { type Crumb } from '@app/components/ui/breadcrumb.component';
import { AppraisalBreakdownComponent } from '@app/components/dl/appraisal-breakdown.component';
import { ConditionPillComponent } from '@app/components/dl/stock-pill.component';
import type { Condition, TradeIn } from '@app/core/data/types';

interface RowVm {
  tradeIn: TradeIn;
  customerName: string;
  createdText: string;
  modelName: string;
  kmText: string;
  condition: Condition;
  valueText: string;
  dealId: number | null;
  accepted: boolean;
}

@Component({
  selector: 'app-appraisals-page',
  standalone: true,
  imports: [
    RouterLink,
    TranslocoModule,
    PageHeaderComponent,
    EmptyStateComponent,
    FilterBarComponent,
    FilterSelectComponent,
    DrawerComponent,
    IconComponent,
    AppraisalBreakdownComponent,
    ConditionPillComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div *transloco="let t">
      <app-page-header
        [title]="t('appraisals.title')"
        [subtitle]="t('appraisals.subtitle')"
        [crumbs]="crumbs()"
      />

      <app-filter-bar
        [search]="term()"
        (searchChange)="term.set($event)"
        [searchPlaceholder]="t('common.search')"
      >
        <app-filter-select [value]="status()" (valueChange)="status.set($event)" [label]="t('common.status')">
          <option value="">{{ t('common.all') }}</option>
          <option value="accepted">{{ t('appraisal.accepted') }}</option>
          <option value="pending">{{ t('appraisal.pending') }}</option>
        </app-filter-select>
      </app-filter-bar>

      @if (rows().length) {
        <div class="surface-card overflow-hidden rounded-2xl border">
          <div class="overflow-x-auto">
            <table class="w-full text-left text-sm">
              <thead>
                <tr class="border-b border-themed text-xs text-muted">
                  <th class="px-5 py-3 font-medium">{{ t('appraisals.columns.customer') }}</th>
                  <th class="px-5 py-3 font-medium">{{ t('appraisals.columns.model') }}</th>
                  <th class="px-5 py-3 font-medium">{{ t('appraisals.columns.year') }}</th>
                  <th class="px-5 py-3 font-medium">{{ t('appraisals.columns.km') }}</th>
                  <th class="px-5 py-3 font-medium">{{ t('appraisals.columns.condition') }}</th>
                  <th class="px-5 py-3 font-medium">{{ t('appraisals.columns.value') }}</th>
                  <th class="px-5 py-3 font-medium">{{ t('appraisals.columns.deal') }}</th>
                  <th class="px-5 py-3 font-medium">{{ t('appraisals.columns.accepted') }}</th>
                </tr>
              </thead>
              <tbody>
                @for (row of rows(); track row.tradeIn.id) {
                  <tr
                    class="cursor-pointer border-b border-themed last:border-0 hover:bg-gray-50 dark:hover:bg-white/5"
                    (click)="selected.set(row.tradeIn)"
                  >
                    <td class="px-5 py-3 font-medium text-heading">
                      {{ row.customerName }}
                      <span class="block text-xs font-normal text-muted">{{ row.createdText }}</span>
                    </td>
                    <td class="px-5 py-3 text-body">{{ row.modelName }}</td>
                    <td class="px-5 py-3 text-body">{{ row.tradeIn.year }}</td>
                    <td class="px-5 py-3 text-body">{{ row.kmText }}</td>
                    <td class="px-5 py-3"><dl-condition-pill [condition]="row.condition" /></td>
                    <td class="px-5 py-3 font-semibold text-heading">{{ row.valueText }}</td>
                    <td class="px-5 py-3 text-body">
                      @if (row.dealId) {
                        <a
                          [routerLink]="['/app/proposta', row.dealId]"
                          (click)="$event.stopPropagation()"
                          class="text-brand-500 hover:text-brand-600"
                        >
                          #{{ row.dealId }}
                        </a>
                      } @else {
                        <span class="text-muted">{{ t('appraisals.standalone') }}</span>
                      }
                    </td>
                    <td class="px-5 py-3">
                      <span
                        [class]="
                          'rounded-full px-2.5 py-1 text-xs font-medium ' +
                          (row.accepted
                            ? 'bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-500'
                            : 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300')
                        "
                      >
                        {{ row.accepted ? t('appraisal.accepted') : t('appraisal.pending') }}
                      </span>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      } @else {
        <div class="surface-card rounded-2xl border">
          <app-empty-state
            icon="calculator"
            [title]="t('appraisals.empty')"
            [description]="t('appraisals.emptyDesc')"
          />
        </div>
      }

      <app-drawer
        [open]="!!selected()"
        (closed)="selected.set(null)"
        [title]="t('appraisals.detail')"
        [subtitle]="selectedModelName()"
        width="max-w-lg"
        [hasFooter]="!!selected()"
      >
        @if (selected(); as trade) {
          @if (detail(); as appr) {
            <div class="space-y-4">
              <dl class="grid grid-cols-2 gap-3 text-sm">
                <div class="rounded-xl border border-themed p-3">
                  <dt class="text-xs text-muted">{{ t('appraisals.columns.customer') }}</dt>
                  <dd class="mt-0.5 font-medium text-heading">{{ selectedCustomerName() }}</dd>
                </div>
                <div class="rounded-xl border border-themed p-3">
                  <dt class="text-xs text-muted">{{ t('appraisals.columns.year') }}</dt>
                  <dd class="mt-0.5 font-medium text-heading">{{ trade.year }}</dd>
                </div>
                <div class="rounded-xl border border-themed p-3">
                  <dt class="text-xs text-muted">{{ t('appraisals.columns.km') }}</dt>
                  <dd class="mt-0.5 font-medium text-heading">{{ selectedKmText() }} km</dd>
                </div>
                <div class="rounded-xl border border-themed p-3">
                  <dt class="text-xs text-muted">{{ t('appraisals.columns.condition') }}</dt>
                  <dd class="mt-1"><dl-condition-pill [condition]="trade.condition" /></dd>
                </div>
              </dl>

              @if (trade.options.length > 0) {
                <div>
                  <p class="mb-1.5 text-xs text-muted">{{ t('vehicle.options') }}</p>
                  <ul class="flex flex-wrap gap-1.5">
                    @for (opt of trade.options; track opt) {
                      <li class="rounded-full border border-themed px-2.5 py-1 text-xs text-body">{{ opt }}</li>
                    }
                  </ul>
                </div>
              }

              <dl-appraisal-breakdown [appraisal]="appr" [bare]="true" />
            </div>
          }

        }

        @if (selected(); as trade) {
          <div drawerFooter class="flex gap-2">
            <button
              type="button"
              (click)="decide(trade.id, true)"
              class="focus-ring flex h-11 flex-1 items-center justify-center gap-2 rounded-lg bg-success-500 text-sm font-medium text-white transition hover:bg-success-600"
            >
              <app-icon name="check" [size]="16" />
              {{ t('appraisals.accept') }}
            </button>
            <button
              type="button"
              (click)="decide(trade.id, false)"
              class="focus-ring flex h-11 flex-1 items-center justify-center gap-2 rounded-lg border border-themed text-sm font-medium text-body"
            >
              <app-icon name="x" [size]="16" />
              {{ t('appraisals.reject') }}
            </button>
          </div>
        }
      </app-drawer>
    </div>
  `,
})
export class AppraisalsPageComponent {
  private store = inject(DealerService);
  private ui = inject(UiService);
  private transloco = inject(TranslocoService);
  private now = inject(NowService).attach();
  private lang = activeLang();

  protected term = signal('');
  protected status = signal('');
  protected selected = signal<TradeIn | null>(null);

  protected crumbs = computed<Crumb[]>(() => {
    this.lang();
    return [
      { label: this.transloco.translate('appNav.dashboard'), href: '/app', icon: 'dashboard' },
      { label: this.transloco.translate('appraisals.title') },
    ];
  });

  protected rows = computed<RowVm[]>(() => {
    const lang = this.lang();
    const lower = this.term().trim().toLowerCase();
    const status = this.status();
    const customers = this.store.customers();
    const models = this.store.models();
    const brands = this.store.brands();
    const rules = this.store.rules();
    const now = this.now();

    return this.store
      .tradeIns()
      .filter((tradeIn) => {
        if (status === 'accepted' && !tradeIn.accepted) return false;
        if (status === 'pending' && tradeIn.accepted) return false;
        if (!lower) return true;
        const customer = customerById(customers, tradeIn.customerId);
        const model = modelLabel(models, brands, tradeIn.modelId);
        return `${customer?.name ?? ''} ${model}`.toLowerCase().includes(lower);
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 30)
      .map((tradeIn) => ({
        tradeIn,
        customerName: customerById(customers, tradeIn.customerId)?.name ?? '—',
        createdText: formatDate(tradeIn.createdAt, lang),
        modelName: modelLabel(models, brands, tradeIn.modelId),
        kmText: formatNumber(tradeIn.km, lang),
        condition: tradeIn.condition,
        valueText: formatCurrency(appraiseTradeIn(tradeIn, models, rules, now).value, lang),
        dealId: tradeIn.dealId,
        accepted: tradeIn.accepted,
      }));
  });

  protected detail = computed(() => {
    const trade = this.selected();
    return trade ? appraiseTradeIn(trade, this.store.models(), this.store.rules(), this.now()) : null;
  });

  protected selectedModelName = computed(() => {
    const trade = this.selected();
    return trade ? modelLabel(this.store.models(), this.store.brands(), trade.modelId) : undefined;
  });
  protected selectedCustomerName = computed(() => {
    const trade = this.selected();
    return trade ? (customerById(this.store.customers(), trade.customerId)?.name ?? '—') : '—';
  });
  protected selectedKmText = computed(() => formatNumber(this.selected()?.km ?? 0, this.lang()));

  constructor() {
    usePageTitle('appraisals.title');
  }

  decide(id: number, accepted: boolean) {
    this.store.setTradeInAccepted(id, accepted);
    this.ui.notifySuccess(this.transloco.translate('appraisals.updated'));
    this.selected.set(null);
  }
}
