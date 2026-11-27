import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoModule } from '@jsverse/transloco';
import { usePageTitle } from '@app/core/page-title';
import { DealerService } from '@app/core/services/dealer.service';
import { availableStock, minDown, vehicleLabel } from '@app/core/data/query';
import { formatCurrency, formatPercent } from '@app/lib/format';
import { activeLang } from '@app/lib/lang';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { FinanceSimulatorComponent } from '@app/components/dl/finance-simulator.component';

const FREE_VALUE = -1;
const CONTROL = 'focus-ring w-full rounded-lg border border-themed bg-transparent px-3 py-2.5 text-sm text-body';

@Component({
  selector: 'app-finance-page',
  standalone: true,
  imports: [FormsModule, TranslocoModule, IconComponent, FinanceSimulatorComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8" *transloco="let t">
      <header class="mb-6">
        <h1 class="text-title-sm font-bold text-heading">{{ t('finance.title') }}</h1>
        <p class="mt-1 max-w-2xl text-sm text-muted">{{ t('finance.subtitle') }}</p>
      </header>

      <div class="surface-card mb-5 rounded-2xl border p-5 md:p-6">
        <div class="grid gap-4 sm:grid-cols-2">
          <div>
            <label class="mb-1.5 block text-sm font-medium text-heading" for="fin-vehicle">
              {{ t('finance.pickVehicle') }}
            </label>
            <select
              id="fin-vehicle"
              [ngModel]="vehicleId()"
              (ngModelChange)="vehicleId.set(+$event)"
              [class]="control"
            >
              <option [value]="freeValue">{{ t('finance.freeValue') }}</option>
              @for (row of options(); track row.id) {
                <option [value]="row.id">{{ row.label }}</option>
              }
            </select>
            @if (selected(); as v) {
              <p class="mt-1.5 text-xs text-muted">
                {{ t('finance.ofVehicle', { name: vehicleName(v.id) }) }}
              </p>
            }
          </div>

          <div>
            <label class="mb-1.5 block text-sm font-medium text-heading" for="fin-price">
              {{ t('finance.price') }}
            </label>
            <input
              id="fin-price"
              type="number"
              min="10000"
              step="1000"
              [ngModel]="price()"
              [disabled]="!!selected()"
              (ngModelChange)="freePrice.set(Math.max(10000, +$event))"
              [class]="control + ' disabled:opacity-60'"
            />
            <p class="mt-1.5 text-xs text-muted">
              {{ t('finance.minDown', { value: minDownText() }) }} · {{ t('finance.rate') }} {{ rateText() }}
            </p>
          </div>
        </div>
      </div>

      <dl-finance-simulator [price]="price()" [showMemo]="true" [showCompare]="true" />

      <section class="surface-card mt-5 rounded-2xl border p-5 md:p-6">
        <h2 class="flex items-center gap-2 font-semibold text-heading">
          <app-icon name="info" [size]="18" class="text-brand-500" />
          {{ t('finance.cet') }}
        </h2>
        <p class="mt-2 max-w-3xl text-sm text-muted">{{ t('finance.cetHint') }}</p>
        <dl class="mt-4 grid gap-3 sm:grid-cols-3">
          <div class="rounded-xl border border-themed p-3.5">
            <dt class="text-xs text-muted">{{ t('finance.fee') }}</dt>
            <dd class="mt-1 text-sm font-semibold text-heading">{{ feeText() }}</dd>
          </div>
          <div class="rounded-xl border border-themed p-3.5">
            <dt class="text-xs text-muted">{{ t('finance.iof') }}</dt>
            <dd class="mt-1 text-sm font-semibold text-heading">{{ iofText() }}</dd>
          </div>
          <div class="rounded-xl border border-themed p-3.5">
            <dt class="text-xs text-muted">{{ t('settings.rules.minDownPct') }}</dt>
            <dd class="mt-1 text-sm font-semibold text-heading">{{ minDownPctText() }}</dd>
          </div>
        </dl>
      </section>
    </div>
  `,
})
export class FinancePageComponent {
  private store = inject(DealerService);
  private lang = activeLang();

  protected control = CONTROL;
  protected freeValue = FREE_VALUE;
  protected Math = Math;

  private showcase = computed(() => availableStock(this.store.vehicles()).slice(0, 40));

  protected vehicleId = signal<number>(FREE_VALUE);
  protected freePrice = signal(90000);

  protected options = computed(() =>
    this.showcase().map((v) => ({
      id: v.id,
      label: `${vehicleLabel(this.store.models(), this.store.brands(), v)} · ${v.modelYear} · ${formatCurrency(
        v.price,
        this.lang()
      )}`,
    }))
  );

  protected selected = computed(() => this.showcase().find((v) => v.id === this.vehicleId()));
  protected price = computed(() => this.selected()?.price ?? this.freePrice());

  protected minDownText = computed(() =>
    formatCurrency(minDown(this.price(), this.store.rules()), this.lang())
  );
  protected rateText = computed(() => formatPercent(this.store.rules().defaultMonthlyRate, this.lang()));
  protected feeText = computed(() => formatCurrency(this.store.rules().registrationFee, this.lang()));
  protected iofText = computed(() => formatPercent(this.store.rules().iocPct, this.lang()));
  protected minDownPctText = computed(() => formatPercent(this.store.rules().minDownPct, this.lang()));

  constructor() {
    usePageTitle('finance.title');
    // Abre no primeiro veículo da vitrine, como a referência React.
    const first = this.showcase()[0]?.id;
    if (first !== undefined) this.vehicleId.set(first);
  }

  protected vehicleName(id: number) {
    const vehicle = this.showcase().find((v) => v.id === id);
    return vehicle ? vehicleLabel(this.store.models(), this.store.brands(), vehicle) : '';
  }
}
