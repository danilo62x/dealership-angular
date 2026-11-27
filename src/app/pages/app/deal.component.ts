import { ChangeDetectionStrategy, Component, computed, effect, inject, input, linkedSignal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { setLiteralTitle } from '@app/core/page-title';
import { DealerService } from '@app/core/services/dealer.service';
import { UiService } from '@app/core/services/ui.service';
import { NowService } from '@app/core/services/now.service';
import { dlImage } from '@app/core/data/mock';
import {
  appraiseTradeIn,
  commission,
  commissionRate,
  customerById,
  dealById,
  margin,
  marginPct,
  modelLabel,
  sellerById,
  simulate,
  tradeInById,
  vehicleById,
  vehicleLabel,
  yearLabel,
} from '@app/core/data/query';
import { formatCurrency, formatDate, formatNumber, formatPercent } from '@app/lib/format';
import { activeLang } from '@app/lib/lang';
import { PageHeaderComponent } from '@app/components/app/page-header.component';
import { EmptyStateComponent } from '@app/components/ui/empty-state.component';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { AvatarComponent } from '@app/components/ui/avatar.component';
import { type Crumb } from '@app/components/ui/breadcrumb.component';
import { FinanceMemoComponent } from '@app/components/dl/finance-memo.component';
import { AppraisalBreakdownComponent } from '@app/components/dl/appraisal-breakdown.component';
import { ConditionPillComponent, DealStagePillComponent } from '@app/components/dl/stock-pill.component';

const CONTROL = 'focus-ring w-full rounded-lg border border-themed bg-transparent px-3 py-2.5 text-sm text-body';

@Component({
  selector: 'app-deal-page',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    TranslocoModule,
    PageHeaderComponent,
    EmptyStateComponent,
    IconComponent,
    AvatarComponent,
    FinanceMemoComponent,
    AppraisalBreakdownComponent,
    ConditionPillComponent,
    DealStagePillComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div *transloco="let t">
      @if (deal(); as d) {
        @if (vehicle(); as v) {
          <app-page-header [title]="title()" [subtitle]="subtitle()" [crumbs]="crumbs()">
            <a
              routerLink="/app/propostas"
              class="focus-ring flex h-11 items-center gap-2 rounded-lg border border-themed px-5 text-sm font-medium text-body"
            >
              <app-icon name="arrow-right" [size]="16" class="rotate-180" />
              {{ t('deal.backToBoard') }}
            </a>
          </app-page-header>

          <div class="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
            <div class="min-w-0 space-y-5">
              <!-- ---- Veículo ---- -->
              <section class="surface-card rounded-2xl border p-5 md:p-6">
                <h2 class="mb-4 font-semibold text-heading">{{ t('deal.vehicleSection') }}</h2>
                <div class="flex flex-col gap-4 sm:flex-row">
                  <img
                    [src]="photo()"
                    [alt]="label()"
                    class="h-32 w-full shrink-0 rounded-xl object-cover sm:w-48"
                  />
                  <div class="min-w-0 flex-1">
                    <a
                      [routerLink]="['/app/veiculo', v.id]"
                      class="font-semibold text-heading hover:text-brand-600"
                    >
                      {{ label() }}
                    </a>
                    <p class="mt-0.5 text-sm text-muted">
                      {{ yearText() }} · {{ kmText() }} km · {{ v.color }}
                    </p>
                    <div class="mt-3 flex flex-wrap items-center gap-3">
                      <dl-deal-stage-pill [stage]="d.stage" />
                      <span class="text-sm font-bold text-heading">{{ money(v.price) }}</span>
                    </div>
                    @if (d.stage === 'perdida' && d.lostReason) {
                      <p class="mt-3 flex items-center gap-2 text-xs text-error-600 dark:text-error-500">
                        <app-icon name="ban" [size]="14" />
                        {{ t('deals.lostReason') }}: {{ d.lostReason }}
                      </p>
                    }
                  </div>
                </div>
              </section>

              <!-- ---- Financiamento ---- -->
              <section class="surface-card rounded-2xl border p-5 md:p-6">
                <h2 class="mb-4 font-semibold text-heading">{{ t('deal.financeSection') }}</h2>
                @if (simulation(); as sim) {
                  <dl class="mb-4 grid gap-3 sm:grid-cols-4">
                    <div class="rounded-xl border border-themed p-3.5">
                      <dt class="text-xs text-muted">{{ t('finance.down') }}</dt>
                      <dd class="mt-1 text-sm font-semibold text-heading">{{ money(sim.down) }}</dd>
                    </div>
                    <div class="rounded-xl border border-themed p-3.5">
                      <dt class="text-xs text-muted">{{ t('finance.months') }}</dt>
                      <dd class="mt-1 text-sm font-semibold text-heading">
                        {{ t('finance.monthsUnit', { months: sim.months }) }}
                      </dd>
                    </div>
                    <div class="rounded-xl border border-themed p-3.5">
                      <dt class="text-xs text-muted">{{ t('finance.installment') }}</dt>
                      <dd class="mt-1 text-sm font-semibold text-brand-600 dark:text-brand-400">
                        {{ money(sim.installment) }}
                      </dd>
                    </div>
                    <div class="rounded-xl border border-themed p-3.5">
                      <dt class="text-xs text-muted">{{ t('finance.cet') }}</dt>
                      <dd class="mt-1 text-sm font-semibold text-heading">{{ pct(sim.cet) }}</dd>
                    </div>
                  </dl>
                  <dl-finance-memo [simulation]="sim" [bare]="true" />
                } @else {
                  <p class="text-sm text-muted">{{ t('deal.noFinance') }}</p>
                }
              </section>

              <!-- ---- Troca ---- -->
              <section class="surface-card rounded-2xl border p-5 md:p-6">
                <h2 class="mb-4 font-semibold text-heading">{{ t('deal.tradeSection') }}</h2>
                @if (tradeIn(); as trade) {
                  @if (appraisal(); as appr) {
                    <div class="mb-4 flex flex-wrap items-center gap-3 text-sm">
                      <span class="font-medium text-heading">{{ tradeModelName() }}</span>
                      <span class="text-muted">{{ trade.year }} · {{ tradeKmText() }} km</span>
                      <dl-condition-pill [condition]="trade.condition" />
                      <span
                        [class]="
                          'rounded-full px-2.5 py-1 text-xs font-medium ' +
                          (trade.accepted
                            ? 'bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-500'
                            : 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300')
                        "
                      >
                        {{ trade.accepted ? t('appraisal.accepted') : t('appraisal.pending') }}
                      </span>
                    </div>

                    <dl-appraisal-breakdown [appraisal]="appr" [bare]="true" />

                    <div class="mt-4 flex flex-wrap gap-2">
                      <button
                        type="button"
                        (click)="toggleTrade(trade.id, !trade.accepted)"
                        class="focus-ring rounded-lg border border-themed px-4 py-2 text-sm font-medium text-body"
                      >
                        {{ trade.accepted ? t('deal.rejectTrade') : t('deal.acceptTrade') }}
                      </button>
                    </div>
                    <p class="mt-3 text-xs text-muted">{{ t('appraisal.applyToDeal') }}</p>
                  }
                } @else {
                  <p class="text-sm text-muted">{{ t('deal.noTrade') }}</p>
                }
              </section>
            </div>

            <!-- ---- Desconto e aprovação ---- -->
            <aside class="min-w-0 space-y-5">
              <section class="surface-card rounded-2xl border p-5 md:p-6">
                <h2 class="mb-4 font-semibold text-heading">{{ t('deal.approvalSection') }}</h2>

                <div class="mb-4 flex items-center gap-3">
                  <app-avatar [src]="sellerAvatar()" [name]="sellerName()" size="sm" />
                  <div class="min-w-0">
                    <p class="truncate text-sm font-medium text-heading">{{ sellerName() }}</p>
                    <p class="truncate text-xs text-muted">{{ customerName() }}</p>
                  </div>
                </div>

                <label class="mb-1.5 block text-sm font-medium text-heading" for="d-discount">
                  {{ t('deal.discount') }}
                </label>
                <input
                  id="d-discount"
                  type="number"
                  min="0"
                  [max]="v.price"
                  step="100"
                  [ngModel]="discount()"
                  (ngModelChange)="discount.set(Math.max(0, +$event))"
                  [class]="control"
                />

                <dl class="mt-4 space-y-2.5 text-sm">
                  <div class="flex items-center justify-between gap-3 border-t border-themed pt-2.5">
                    <dt class="text-muted">{{ t('deal.finalPrice') }}</dt>
                    <dd class="font-semibold text-heading">{{ money(finalPrice()) }}</dd>
                  </div>
                  <div class="flex items-center justify-between gap-3 border-t border-themed pt-2.5">
                    <dt class="text-muted">{{ t('deal.marginAfter') }}</dt>
                    <dd
                      [class]="
                        'font-semibold ' +
                        (marginValue() < 0
                          ? 'text-error-600 dark:text-error-500'
                          : 'text-success-600 dark:text-success-500')
                      "
                    >
                      {{ money(marginValue()) }}<span class="ml-1 text-xs font-normal text-muted">{{ percent(marginPctValue()) }}</span>
                    </dd>
                  </div>
                  <div class="flex items-center justify-between gap-3 border-t border-themed pt-2.5">
                    <dt class="text-muted">{{ t('deal.commission') }}</dt>
                    <dd class="font-semibold text-heading">
                      {{ money(commissionValue()) }}<span class="ml-1 text-xs font-normal text-muted">{{ percent(commissionRateValue()) }}</span>
                    </dd>
                  </div>
                </dl>

                <div class="mt-5 flex flex-col gap-2">
                  <button
                    type="button"
                    (click)="applyDiscount()"
                    class="focus-ring flex h-11 items-center justify-center gap-2 rounded-lg border border-themed text-sm font-medium text-body"
                  >
                    <app-icon name="edit" [size]="16" />
                    {{ t('common.save') }}
                  </button>
                  <button
                    type="button"
                    (click)="approve()"
                    [disabled]="d.stage === 'aprovada'"
                    class="focus-ring flex h-11 items-center justify-center gap-2 rounded-lg bg-success-500 text-sm font-medium text-white transition hover:bg-success-600 disabled:opacity-50"
                  >
                    <app-icon name="check-circle" [size]="16" />
                    {{ t('deal.approve') }}
                  </button>
                  <button
                    type="button"
                    (click)="close()"
                    [disabled]="d.stage !== 'aprovada'"
                    class="focus-ring flex h-11 items-center justify-center gap-2 rounded-lg bg-brand-500 text-sm font-medium text-white transition hover:bg-brand-600 disabled:opacity-50"
                  >
                    <app-icon name="dollar" [size]="16" />
                    {{ t('deal.closeSale') }}
                  </button>
                  <button
                    type="button"
                    (click)="lose()"
                    [disabled]="d.stage === 'perdida'"
                    class="focus-ring flex h-11 items-center justify-center gap-2 rounded-lg border border-error-200 text-sm font-medium text-error-600 transition hover:bg-error-50 disabled:opacity-50 dark:border-error-500/30 dark:hover:bg-error-500/10"
                  >
                    <app-icon name="ban" [size]="16" />
                    {{ t('deal.lose') }}
                  </button>
                </div>

                <p class="mt-4 text-xs text-muted">{{ t('deals.approvedNote') }}</p>
              </section>
            </aside>
          </div>
        }
      } @else {
        <div class="surface-card rounded-2xl border">
          <app-empty-state icon="handshake" [title]="t('deal.notFound')">
            <a
              routerLink="/app/propostas"
              class="focus-ring rounded-lg bg-brand-500 px-5 py-2.5 text-sm font-medium text-white"
            >
              {{ t('deal.backToBoard') }}
            </a>
          </app-empty-state>
        </div>
      }
    </div>
  `,
})
export class DealPageComponent {
  readonly id = input('');

  private store = inject(DealerService);
  private ui = inject(UiService);
  private transloco = inject(TranslocoService);
  private now = inject(NowService).attach();
  private lang = activeLang();

  protected control = CONTROL;
  protected Math = Math;

  protected deal = computed(() => dealById(this.store.deals(), Number(this.id())));
  protected vehicle = computed(() => {
    const d = this.deal();
    return d ? vehicleById(this.store.vehicles(), d.vehicleId) : undefined;
  });

  protected label = computed(() => {
    const v = this.vehicle();
    return v
      ? vehicleLabel(this.store.models(), this.store.brands(), v)
      : this.transloco.translate('deal.notFound');
  });

  // selectTranslate espera o JSON do idioma carregar — translate() puro devolveria
  // a própria chave no primeiro render e ela vazaria para o <title>.
  private dealWord = toSignal(this.transloco.selectTranslate('deal.title'), { initialValue: '' });
  protected title = computed(() => `${this.dealWord()} #${this.id()}`.trim());
  protected subtitle = computed(() => {
    const d = this.deal();
    if (!d) return '';
    return `${customerById(this.store.customers(), d.customerId)?.name ?? '—'} · ${formatDate(
      d.createdAt,
      this.lang()
    )}`;
  });

  protected crumbs = computed<Crumb[]>(() => [
    { label: this.transloco.translate('appNav.dashboard'), href: '/app', icon: 'dashboard' },
    { label: this.transloco.translate('deals.title'), href: '/app/propostas' },
    { label: `#${this.id()}` },
  ]);

  protected tradeIn = computed(() => {
    const d = this.deal();
    return d?.tradeInId ? tradeInById(this.store.tradeIns(), d.tradeInId) : undefined;
  });

  protected appraisal = computed(() => {
    const trade = this.tradeIn();
    return trade ? appraiseTradeIn(trade, this.store.models(), this.store.rules(), this.now()) : null;
  });

  private tradeValue = computed(() => {
    const trade = this.tradeIn();
    const appr = this.appraisal();
    return trade?.accepted && appr ? appr.value : 0;
  });

  protected discount = linkedSignal(() => this.deal()?.discount ?? 0);

  protected simulation = computed(() => {
    const d = this.deal();
    const v = this.vehicle();
    if (!d?.finance || !v) return null;
    return simulate(
      {
        price: Math.max(0, v.price - this.discount()),
        down: d.finance.down,
        months: d.finance.months,
        rate: d.finance.monthlyRate,
        tradeIn: this.tradeValue(),
      },
      this.store.rules()
    );
  });

  protected finalPrice = computed(() => Math.max(0, (this.vehicle()?.price ?? 0) - this.discount()));
  protected marginValue = computed(() => {
    const v = this.vehicle();
    return v ? margin(v, this.finalPrice()) : 0;
  });
  protected marginPctValue = computed(() => {
    const v = this.vehicle();
    return v ? marginPct(v, this.finalPrice()) : 0;
  });
  protected commissionValue = computed(() => commission(this.marginValue(), this.store.rules()));
  protected commissionRateValue = computed(() => commissionRate(this.marginValue(), this.store.rules()));

  protected photo = computed(() => {
    const v = this.vehicle();
    return v ? dlImage(v.photoSeeds[0] ?? v.slug, 320, 220) : '';
  });
  protected yearText = computed(() => {
    const v = this.vehicle();
    return v ? yearLabel(v) : '';
  });
  protected kmText = computed(() => formatNumber(this.vehicle()?.km ?? 0, this.lang()));
  protected tradeKmText = computed(() => formatNumber(this.tradeIn()?.km ?? 0, this.lang()));
  protected tradeModelName = computed(() => {
    const trade = this.tradeIn();
    return trade ? modelLabel(this.store.models(), this.store.brands(), trade.modelId) : '';
  });

  protected sellerName = computed(() => {
    const d = this.deal();
    return d ? (sellerById(this.store.sellers(), d.sellerId)?.name ?? '—') : '—';
  });
  protected sellerAvatar = computed(() => {
    const d = this.deal();
    return d ? sellerById(this.store.sellers(), d.sellerId)?.avatar : undefined;
  });
  protected customerName = computed(() => {
    const d = this.deal();
    return d ? (customerById(this.store.customers(), d.customerId)?.name ?? '—') : '—';
  });

  constructor() {
    effect(() => setLiteralTitle(this.title()));
  }

  protected money(value: number) {
    return formatCurrency(value, this.lang());
  }
  protected percent(value: number) {
    return formatPercent(value, this.lang());
  }
  protected pct(value: number) {
    return `${(value * 100).toFixed(2).replace('.', ',')}%`;
  }

  toggleTrade(id: number, accepted: boolean) {
    this.store.setTradeInAccepted(id, accepted);
    this.ui.notify(this.transloco.translate('appraisals.updated'), 'success');
  }

  applyDiscount() {
    const d = this.deal();
    if (!d) return;
    this.store.saveDeal({ id: d.id, discount: this.discount() });
    this.ui.notify(this.transloco.translate('vehicleAdmin.saved'), 'success');
  }

  approve() {
    const d = this.deal();
    if (!d) return;
    this.store.moveDeal(d.id, 'aprovada');
    this.ui.notify(this.transloco.translate('deals.reserved', { name: this.label() }), 'warning');
  }

  close() {
    const d = this.deal();
    if (!d) return;
    this.store.closeSale(d.id);
    this.ui.notify(this.transloco.translate('deal.closed'), 'success');
  }

  lose() {
    const d = this.deal();
    if (!d) return;
    this.store.moveDeal(d.id, 'perdida', 'Desistiu da compra');
    this.ui.notify(this.transloco.translate('deals.released', { name: this.label() }), 'info');
  }
}
