import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { TranslocoModule } from '@jsverse/transloco';
import { usePageTitle } from '@app/core/page-title';
import { DealerService } from '@app/core/services/dealer.service';
import { UiService } from '@app/core/services/ui.service';
import { availableStock, filterStock, sortStock } from '@app/core/data/query';
import { formatCurrency, formatNumber } from '@app/lib/format';
import { activeLang } from '@app/lib/lang';
import { usePlural } from '@app/lib/i18n';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { EmptyStateComponent } from '@app/components/ui/empty-state.component';
import { PaginationComponent } from '@app/components/ui/pagination.component';
import { VehicleCardComponent } from '@app/components/dl/vehicle-card.component';
import { FuelBadgeComponent } from '@app/components/dl/fuel-badge.component';
import type { Fuel, ModelCategory, StockSort, Transmission } from '@app/core/data/types';

const PAGE_SIZE = 12;
const CATEGORIES: ModelCategory[] = ['hatch', 'sedan', 'suv', 'picape', 'utilitario'];
const TRANSMISSIONS: Transmission[] = ['manual', 'automatico', 'cvt', 'automatizado'];
const FUELS: Fuel[] = ['flex', 'gasolina', 'diesel', 'hibrido', 'eletrico'];
const PRICE_STEPS = [50000, 80000, 110000, 150000, 220000];
const KM_STEPS = [20000, 50000, 80000, 120000];

const SORTS: { value: StockSort; key: string }[] = [
  { value: 'recent', key: 'stock.sort.recent' },
  { value: 'price-asc', key: 'stock.sort.priceAsc' },
  { value: 'price-desc', key: 'stock.sort.priceDesc' },
  { value: 'km-asc', key: 'stock.sort.kmAsc' },
  { value: 'year-desc', key: 'stock.sort.yearDesc' },
];

const CONTROL = 'focus-ring w-full rounded-lg border border-themed bg-transparent px-3 py-2 text-sm text-body';

@Component({
  selector: 'app-stock-page',
  standalone: true,
  imports: [
    FormsModule,
    TranslocoModule,
    IconComponent,
    EmptyStateComponent,
    PaginationComponent,
    VehicleCardComponent,
    FuelBadgeComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8" *transloco="let t">
      <header class="mb-6">
        <h1 class="text-title-sm font-bold text-heading">{{ t('stock.title') }}</h1>
        <p class="mt-1 text-sm text-muted">{{ t('stock.subtitle') }}</p>
      </header>

      <div class="grid gap-6 lg:grid-cols-[280px_1fr]">
        <!-- ---- Filtros ---- -->
        <aside class="surface-card h-fit rounded-2xl border p-5">
          <div class="flex items-center justify-between">
            <h2 class="flex items-center gap-2 text-sm font-semibold text-heading">
              <app-icon name="filter" [size]="16" />
              {{ t('common.filters') }}
            </h2>
            <button type="button" (click)="clear()" class="text-xs font-medium text-brand-500 hover:text-brand-600">
              {{ t('common.clearFilters') }}
            </button>
          </div>

          <div class="mt-4 space-y-3.5">
            <div>
              <label class="mb-1 block text-xs font-medium text-muted" for="f-term">{{ t('common.search') }}</label>
              <input
                id="f-term"
                [ngModel]="term()"
                (ngModelChange)="term.set($event)"
                [placeholder]="t('stock.searchPlaceholder')"
                [class]="control"
              />
            </div>

            <div>
              <label class="mb-1 block text-xs font-medium text-muted" for="f-brand">{{ t('stock.brand') }}</label>
              <select id="f-brand" [ngModel]="brandId()" (ngModelChange)="brandId.set($event)" [class]="control">
                <option value="">{{ t('common.all') }}</option>
                @for (b of store.brands(); track b.id) {
                  <option [value]="b.id">{{ b.name }}</option>
                }
              </select>
            </div>

            <div>
              <label class="mb-1 block text-xs font-medium text-muted" for="f-model">{{ t('stock.model') }}</label>
              <select
                id="f-model"
                [ngModel]="category()"
                (ngModelChange)="category.set($event)"
                [class]="control"
                [attr.aria-label]="t('stock.category')"
              >
                <option value="">{{ t('common.all') }}</option>
                @for (c of categories; track c) {
                  <option [value]="c">{{ t('spec.category.' + c) }}</option>
                }
              </select>
              <p class="mt-1 text-[11px] text-muted">
                {{ pl('common.vehiclesCount', brandModelCount()) | transloco: { count: brandModelCount() } }}
              </p>
            </div>

            <div class="grid grid-cols-2 gap-3">
              <div>
                <label class="mb-1 block text-xs font-medium text-muted" for="f-year">{{ t('stock.yearMin') }}</label>
                <select id="f-year" [ngModel]="yearMin()" (ngModelChange)="yearMin.set($event)" [class]="control">
                  <option value="">{{ t('common.all') }}</option>
                  @for (y of years(); track y) {
                    <option [value]="y">{{ y }}</option>
                  }
                </select>
              </div>
              <div>
                <label class="mb-1 block text-xs font-medium text-muted" for="f-km">{{ t('stock.kmMax') }}</label>
                <select id="f-km" [ngModel]="kmMax()" (ngModelChange)="kmMax.set($event)" [class]="control">
                  <option value="">{{ t('common.all') }}</option>
                  @for (k of kmSteps(); track k.value) {
                    <option [value]="k.value">{{ k.label }}</option>
                  }
                </select>
              </div>
            </div>

            <div>
              <label class="mb-1 block text-xs font-medium text-muted" for="f-price">{{ t('stock.priceMax') }}</label>
              <select id="f-price" [ngModel]="priceMax()" (ngModelChange)="priceMax.set($event)" [class]="control">
                <option value="">{{ t('common.all') }}</option>
                @for (p of priceSteps(); track p.value) {
                  <option [value]="p.value">{{ p.label }}</option>
                }
              </select>
            </div>

            <div>
              <label class="mb-1 block text-xs font-medium text-muted" for="f-tr">{{ t('stock.transmission') }}</label>
              <select
                id="f-tr"
                [ngModel]="transmission()"
                (ngModelChange)="transmission.set($event)"
                [class]="control"
              >
                <option value="">{{ t('common.all') }}</option>
                @for (tr of transmissions; track tr) {
                  <option [value]="tr">{{ t('spec.transmission.' + tr) }}</option>
                }
              </select>
            </div>

            <div>
              <span class="mb-1 block text-xs font-medium text-muted">{{ t('stock.fuel') }}</span>
              <div class="flex flex-wrap gap-1.5">
                @for (f of fuels; track f) {
                  <button
                    type="button"
                    (click)="toggleFuel(f)"
                    [class]="
                      'rounded-full transition ' +
                      (fuel() === f ? 'ring-2 ring-brand-500' : 'opacity-70 hover:opacity-100')
                    "
                  >
                    <dl-fuel-badge [fuel]="f" />
                  </button>
                }
              </div>
            </div>

            <div>
              <label class="mb-1 block text-xs font-medium text-muted" for="f-color">{{ t('stock.color') }}</label>
              <select id="f-color" [ngModel]="color()" (ngModelChange)="color.set($event)" [class]="control">
                <option value="">{{ t('common.all') }}</option>
                @for (c of colors(); track c) {
                  <option [value]="c">{{ c }}</option>
                }
              </select>
            </div>
          </div>
        </aside>

        <!-- ---- Resultados ---- -->
        <div class="min-w-0">
          <div class="surface-card mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5">
            <p class="text-sm text-muted">
              {{ pl('common.resultsCount', filtered().length) | transloco: { count: filtered().length } }}
            </p>
            <div class="flex items-center gap-2">
              <select
                [ngModel]="sort()"
                (ngModelChange)="sort.set($event)"
                [attr.aria-label]="t('common.sortBy')"
                class="focus-ring rounded-lg border border-themed bg-transparent px-3 py-2 text-sm text-body"
              >
                @for (s of sorts; track s.value) {
                  <option [value]="s.value">{{ t(s.key) }}</option>
                }
              </select>
              <div class="flex overflow-hidden rounded-lg border border-themed">
                <button
                  type="button"
                  (click)="ui.setStockView('grid')"
                  [attr.aria-label]="t('common.grid')"
                  [class]="
                    'flex h-9 w-9 items-center justify-center ' +
                    (ui.stockView() === 'grid' ? 'bg-brand-500 text-white' : 'text-muted')
                  "
                >
                  <app-icon name="grid" [size]="16" />
                </button>
                <button
                  type="button"
                  (click)="ui.setStockView('list')"
                  [attr.aria-label]="t('common.list')"
                  [class]="
                    'flex h-9 w-9 items-center justify-center ' +
                    (ui.stockView() === 'list' ? 'bg-brand-500 text-white' : 'text-muted')
                  "
                >
                  <app-icon name="list" [size]="16" />
                </button>
              </div>
            </div>
          </div>

          @if (pageItems().length) {
            <div
              [class]="
                ui.stockView() === 'grid' ? 'grid gap-5 sm:grid-cols-2 xl:grid-cols-3' : 'grid gap-4 sm:grid-cols-2'
              "
            >
              @for (vehicle of pageItems(); track vehicle.id) {
                <dl-vehicle-card [vehicle]="vehicle" [compact]="ui.stockView() === 'list'" />
              }
            </div>
            <div class="mt-8">
              <app-pagination [page]="page()" [totalPages]="totalPages()" (onChange)="page.set($event)" />
            </div>
          } @else {
            <div class="surface-card rounded-2xl border">
              <app-empty-state icon="car" [title]="t('stock.empty')" [description]="t('stock.emptyDesc')">
                <button
                  type="button"
                  (click)="clear()"
                  class="focus-ring rounded-lg bg-brand-500 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-brand-600"
                >
                  {{ t('common.clearFilters') }}
                </button>
              </app-empty-state>
            </div>
          }
        </div>
      </div>
    </div>
  `,
})
export class StockPageComponent {
  // Ligadas aos parâmetros de rota por `withComponentInputBinding()`.
  readonly marca = input<string | undefined>(undefined);
  readonly segmento = input<string | undefined>(undefined);
  readonly preco = input<string | undefined>(undefined);

  protected store = inject(DealerService);
  protected ui = inject(UiService);
  private router = inject(Router);
  private lang = activeLang();

  protected control = CONTROL;
  protected categories = CATEGORIES;
  protected transmissions = TRANSMISSIONS;
  protected fuels = FUELS;
  protected sorts = SORTS;
  protected pl = usePlural(this.lang);

  protected term = signal('');
  protected brandId = linkedSignal(() => this.marca() ?? '');
  protected category = linkedSignal(() => this.segmento() ?? '');
  protected priceMax = linkedSignal(() => this.preco() ?? '');
  protected transmission = signal('');
  protected fuel = signal('');
  protected color = signal('');
  protected yearMin = signal('');
  protected kmMax = signal('');
  protected sort = signal<StockSort>('recent');

  private showcase = computed(() => availableStock(this.store.vehicles()));

  protected colors = computed(() => Array.from(new Set(this.showcase().map((v) => v.color))).sort());
  protected years = computed(() =>
    Array.from(new Set(this.showcase().map((v) => v.modelYear))).sort((a, b) => b - a)
  );
  protected brandModelCount = computed(() => {
    const models = this.store.models();
    return this.brandId() ? models.filter((m) => m.brandId === Number(this.brandId())).length : models.length;
  });

  protected priceSteps = computed(() =>
    PRICE_STEPS.map((value) => ({ value, label: formatCurrency(value, this.lang()) }))
  );
  protected kmSteps = computed(() =>
    KM_STEPS.map((value) => ({ value, label: formatNumber(value, this.lang()) }))
  );

  protected filtered = computed(() =>
    sortStock(
      filterStock(this.showcase(), this.store.models(), this.store.brands(), {
        term: this.term(),
        brandId: this.brandId() ? Number(this.brandId()) : null,
        category: this.category(),
        transmission: this.transmission(),
        fuel: this.fuel(),
        color: this.color(),
        yearMin: this.yearMin() ? Number(this.yearMin()) : null,
        priceMax: this.priceMax() ? Number(this.priceMax()) : null,
        kmMax: this.kmMax() ? Number(this.kmMax()) : null,
      }),
      this.sort()
    )
  );

  // Mexer em qualquer filtro devolve a listagem para a primeira página.
  protected page = linkedSignal<number>(() => {
    this.term();
    this.brandId();
    this.category();
    this.transmission();
    this.fuel();
    this.color();
    this.yearMin();
    this.priceMax();
    this.kmMax();
    this.sort();
    return 1;
  });

  protected totalPages = computed(() => Math.max(1, Math.ceil(this.filtered().length / PAGE_SIZE)));
  protected pageItems = computed(() =>
    this.filtered().slice((this.page() - 1) * PAGE_SIZE, this.page() * PAGE_SIZE)
  );

  constructor() {
    usePageTitle('stock.title');
  }

  toggleFuel(f: Fuel) {
    this.fuel.update((cur) => (cur === f ? '' : f));
  }

  clear() {
    this.term.set('');
    this.brandId.set('');
    this.category.set('');
    this.transmission.set('');
    this.fuel.set('');
    this.color.set('');
    this.yearMin.set('');
    this.priceMax.set('');
    this.kmMax.set('');
    this.router.navigate(['/estoque'], { queryParams: {} });
  }
}
