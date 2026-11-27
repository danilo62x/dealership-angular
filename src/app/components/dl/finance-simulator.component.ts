import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  output,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoModule } from '@jsverse/transloco';
import { DealerService } from '@app/core/services/dealer.service';
import { minDown, simulate } from '@app/core/data/query';
import { formatCurrency, formatPercent } from '@app/lib/format';
import { activeLang } from '@app/lib/lang';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { FinanceMemoComponent } from './finance-memo.component';
import type { Simulation } from '@app/core/data/types';

const TERMS = [24, 36, 48, 60];

const CONTROL =
  'focus-ring w-full rounded-lg border border-themed bg-transparent px-3 py-2.5 text-sm font-medium text-body';

interface ComparisonRow {
  months: number;
  sim: Simulation;
}

/**
 * Simulador ao vivo. Mexer na entrada, no prazo ou na taxa recalcula na hora,
 * e a entrada nunca desce da mínima do estoque — a tela diz por quê.
 */
@Component({
  selector: 'dl-finance-simulator',
  standalone: true,
  imports: [FormsModule, TranslocoModule, IconComponent, FinanceMemoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-5" *transloco="let t">
      <div class="surface-card rounded-2xl border p-5 md:p-6">
        <div class="grid gap-5 lg:grid-cols-[1fr_1fr]">
          <div class="space-y-4">
            <div>
              <label
                class="mb-1.5 flex items-center justify-between text-sm font-medium text-heading"
                for="sim-down"
              >
                {{ t('finance.down') }}
                <span class="text-xs font-normal text-muted">{{
                  t('finance.minDown', { value: floorText() })
                }}</span>
              </label>
              <input
                id="sim-down"
                type="number"
                [min]="floor()"
                [max]="price()"
                step="500"
                [ngModel]="down()"
                (ngModelChange)="down.set(+$event)"
                [class]="control"
              />
              <input
                type="range"
                [min]="floor()"
                [max]="price()"
                step="500"
                [ngModel]="effectiveDown()"
                (ngModelChange)="down.set(+$event)"
                class="mt-2 w-full"
                [attr.aria-label]="t('finance.down')"
              />
              @if (belowFloor()) {
                <p class="mt-1.5 flex items-start gap-1.5 text-xs text-warning-600 dark:text-warning-500">
                  <app-icon name="alert-triangle" [size]="14" class="mt-0.5" />
                  {{ t('finance.minDownHint', { pct: maxFinancedPctText() }) }}
                </p>
              }
              @if (tradeIn() > 0) {
                <p class="mt-1.5 flex items-start gap-1.5 text-xs text-success-600 dark:text-success-500">
                  <app-icon name="check-circle" [size]="14" class="mt-0.5" />
                  {{ t('finance.tradeInApplied', { value: tradeInText() }) }}
                </p>
              }
            </div>

            <div>
              <span class="mb-1.5 block text-sm font-medium text-heading">{{ t('finance.months') }}</span>
              <div class="flex flex-wrap gap-2">
                @for (n of terms; track n) {
                  <button
                    type="button"
                    (click)="months.set(n)"
                    [class]="
                      'focus-ring rounded-lg border px-4 py-2 text-sm font-medium transition ' +
                      (months() === n
                        ? 'border-brand-500 bg-brand-500 text-white'
                        : 'border-themed text-body hover:text-heading')
                    "
                  >
                    {{ t('finance.monthsUnit', { months: n }) }}
                  </button>
                }
              </div>
            </div>

            <div>
              <label class="mb-1.5 block text-sm font-medium text-heading" for="sim-rate">
                {{ t('finance.rate') }}
              </label>
              <div class="flex items-center gap-3">
                <input
                  id="sim-rate"
                  type="range"
                  min="0.005"
                  max="0.035"
                  step="0.0005"
                  [ngModel]="rate()"
                  (ngModelChange)="rate.set(+$event)"
                  class="w-full"
                />
                <span class="w-20 shrink-0 text-right text-sm font-semibold text-heading">{{ rateText() }}</span>
              </div>
            </div>
          </div>

          <div class="rounded-2xl bg-brand-50 p-5 dark:bg-brand-500/10">
            <p class="text-xs uppercase tracking-wider text-muted">{{ t('finance.installment') }}</p>
            <p class="mt-1 text-title-sm font-bold text-brand-600 dark:text-brand-400">
              {{ money(simulation().installment) }}
              <span class="text-base font-medium text-muted">{{ t('common.perMonth') }}</span>
            </p>

            <dl class="mt-5 space-y-2.5 text-sm">
              <div class="flex items-center justify-between gap-3 border-t border-themed pt-2.5">
                <dt class="text-muted">{{ t('finance.financed') }}</dt>
                <dd class="font-medium text-heading">{{ money(simulation().financed) }}</dd>
              </div>
              <div class="flex items-center justify-between gap-3 border-t border-themed pt-2.5">
                <dt class="text-muted">{{ t('finance.total') }}</dt>
                <dd class="font-medium text-heading">{{ money(simulation().total) }}</dd>
              </div>
              <div class="flex items-center justify-between gap-3 border-t border-themed pt-2.5">
                <dt class="text-muted">{{ t('finance.interest') }}</dt>
                <dd class="font-medium text-heading">{{ money(simulation().interest) }}</dd>
              </div>
              <div class="flex items-center justify-between gap-3 border-t border-themed pt-2.5">
                <dt class="text-muted">{{ t('finance.cet') }}</dt>
                <dd class="font-bold text-heading">{{ pct(simulation().cet) }}</dd>
              </div>
            </dl>
          </div>
        </div>
      </div>

      @if (showCompare()) {
        <div class="surface-card rounded-2xl border p-5 md:p-6">
          <h3 class="font-semibold text-heading">{{ t('finance.compare.title') }}</h3>
          <p class="mt-1 text-xs text-muted">{{ t('finance.compare.subtitle') }}</p>

          <div class="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            @for (row of comparison(); track row.months) {
              <button
                type="button"
                (click)="months.set(row.months)"
                [class]="
                  'rounded-xl border p-4 text-left transition ' +
                  (months() === row.months
                    ? 'border-brand-500 bg-brand-50 dark:bg-brand-500/10'
                    : 'border-themed hover:border-brand-300')
                "
              >
                <p class="text-xs font-medium text-muted">{{ t('finance.monthsUnit', { months: row.months }) }}</p>
                <p class="mt-1 text-lg font-bold text-heading">{{ money(row.sim.installment) }}</p>
                <p class="mt-1 text-xs text-muted">{{ t('finance.total') }}: {{ money(row.sim.total) }}</p>
                <p class="text-xs text-muted">{{ t('finance.cet') }}: {{ pct(row.sim.cet) }}</p>
                @if (row.months === cheapest()?.months) {
                  <span
                    class="mt-2 inline-flex items-center gap-1 rounded-full bg-success-50 px-2 py-0.5 text-[11px] font-semibold text-success-700 dark:bg-success-500/15 dark:text-success-500"
                  >
                    <app-icon name="check" [size]="11" [strokeWidth]="2.5" />
                    {{ t('finance.compare.cheapest') }}
                  </span>
                }
              </button>
            }
          </div>
        </div>
      }

      @if (showMemo()) {
        <dl-finance-memo [simulation]="simulation()" />
      }
    </div>
  `,
})
export class FinanceSimulatorComponent {
  readonly price = input.required<number>();
  /** Valor da troca já aprovada — abate a entrada do carro novo. */
  readonly tradeIn = input(0);
  /** Mostra a memória do cálculo embaixo dos números. */
  readonly showMemo = input(true);
  /** Mostra a comparação dos quatro prazos lado a lado. */
  readonly showCompare = input(false);
  readonly changed = output<Simulation>();

  private store = inject(DealerService);
  private lang = activeLang();

  protected control = CONTROL;
  protected terms = TERMS;

  protected floor = computed(() => minDown(this.price(), this.store.rules()));

  // O preço muda quando o visitante troca de veículo: a entrada volta ao piso.
  protected down = linkedSignal(() => this.floor());
  protected months = signal(48);
  protected rate = linkedSignal(() => this.store.rules().defaultMonthlyRate);

  protected effectiveDown = computed(() => Math.max(this.floor(), Math.min(this.down(), this.price())));
  protected belowFloor = computed(() => this.down() < this.floor());

  protected simulation = computed(() =>
    simulate(
      {
        price: this.price(),
        down: this.effectiveDown(),
        months: this.months(),
        rate: this.rate(),
        tradeIn: this.tradeIn(),
      },
      this.store.rules()
    )
  );

  protected comparison = computed<ComparisonRow[]>(() =>
    TERMS.map((n) => ({
      months: n,
      sim: simulate(
        {
          price: this.price(),
          down: this.effectiveDown(),
          months: n,
          rate: this.rate(),
          tradeIn: this.tradeIn(),
        },
        this.store.rules()
      ),
    }))
  );

  protected cheapest = computed(() =>
    this.comparison().reduce<ComparisonRow | undefined>(
      (best, row) => (!best || row.sim.total < best.sim.total ? row : best),
      undefined
    )
  );

  protected floorText = computed(() => formatCurrency(this.floor(), this.lang()));
  protected tradeInText = computed(() => formatCurrency(this.tradeIn(), this.lang()));
  protected rateText = computed(() => `${(this.rate() * 100).toFixed(2).replace('.', ',')}%`);
  protected maxFinancedPctText = computed(() =>
    formatPercent(1 - this.store.rules().minDownPct, this.lang())
  );

  constructor() {
    effect(() => this.changed.emit(this.simulation()));
  }

  protected money(value: number) {
    return formatCurrency(value, this.lang());
  }

  protected pct(value: number) {
    return `${(value * 100).toFixed(2).replace('.', ',')}%`;
  }
}
