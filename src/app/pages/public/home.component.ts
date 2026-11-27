import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { TranslocoModule } from '@jsverse/transloco';
import { usePageTitle } from '@app/core/page-title';
import { DealerService } from '@app/core/services/dealer.service';
import { STORE, dlImage } from '@app/core/data/mock';
import { availableStock, countByCategory, freshArrivals, weeklyHighlights } from '@app/core/data/query';
import { formatCurrency, formatNumber } from '@app/lib/format';
import { activeLang } from '@app/lib/lang';
import { usePlural } from '@app/lib/i18n';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { EmptyStateComponent } from '@app/components/ui/empty-state.component';
import { VehicleCardComponent } from '@app/components/dl/vehicle-card.component';
import type { ModelCategory } from '@app/core/data/types';

const CATEGORIES: { key: ModelCategory; icon: string }[] = [
  { key: 'hatch', icon: 'car' },
  { key: 'sedan', icon: 'car' },
  { key: 'suv', icon: 'truck' },
  { key: 'picape', icon: 'truck' },
  { key: 'utilitario', icon: 'package' },
];

const WHY = [
  { key: 'a', icon: 'calculator' },
  { key: 'b', icon: 'refresh-cw' },
  { key: 'c', icon: 'calendar' },
];

const PRICE_STEPS = [60000, 90000, 130000, 200000];

const CONTROL = 'focus-ring w-full rounded-lg border border-themed bg-transparent px-3 py-2.5 text-sm text-body';

@Component({
  selector: 'app-home-page',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    TranslocoModule,
    IconComponent,
    EmptyStateComponent,
    VehicleCardComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div *transloco="let t">
      <!-- ---- Vitrine em destaque ---- -->
      <section class="relative isolate overflow-hidden border-b border-themed">
        <img [src]="cover" alt="" class="absolute inset-0 h-full w-full object-cover" />
        <div class="absolute inset-0 bg-gray-900/80 backdrop-blur-sm"></div>

        <div class="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <div class="grid items-start gap-10 lg:grid-cols-[1.15fr_1fr]">
            <div class="min-w-0">
              <p
                class="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-white/90 backdrop-blur"
              >
                <app-icon name="shield-check" [size]="13" />
                {{ t('home.hero.eyebrow') }}
              </p>
              <h1 class="mt-5 text-3xl font-bold text-white sm:text-title-md lg:text-title-lg">
                {{ t('home.hero.title') }}
              </h1>
              <p class="mt-4 max-w-2xl text-base text-white/80">{{ t('home.hero.subtitle') }}</p>

              <div class="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-white/70">
                <span class="inline-flex items-center gap-1.5">
                  <app-icon name="car" [size]="15" />
                  {{ showcaseCountText() }} {{ t('home.hero.available') }}
                </span>
                <span class="inline-flex items-center gap-1.5">
                  <app-icon name="tag" [size]="15" />
                  {{ brandCountText() }} {{ t('home.hero.brands') }}
                </span>
                <span class="inline-flex items-center gap-1.5">
                  <app-icon name="dollar" [size]="15" />
                  {{ t('home.hero.fromPrice') }} {{ cheapestText() }}
                </span>
              </div>

              <div class="mt-7 flex flex-wrap items-center gap-3">
                <a
                  routerLink="/estoque"
                  class="inline-flex h-11 items-center gap-2 rounded-lg bg-brand-500 px-5 text-sm font-medium text-white transition hover:bg-brand-600"
                >
                  <app-icon name="car" [size]="16" />
                  {{ t('home.hero.cta') }}
                </a>
                <a
                  routerLink="/financiamento"
                  class="inline-flex h-11 items-center gap-2 rounded-lg border border-white/30 px-5 text-sm font-medium text-white transition hover:bg-white/10"
                >
                  {{ t('home.hero.secondary') }}
                </a>
              </div>
            </div>

            <!-- ---- Busca rápida ---- -->
            <div class="min-w-0 rounded-2xl border border-white/15 bg-white/10 p-6 backdrop-blur">
              <p class="text-xs uppercase tracking-wider text-white/60">{{ t('home.quick.title') }}</p>
              <div class="mt-4 space-y-3">
                <div>
                  <label class="mb-1 block text-xs text-white/70" for="q-brand">{{ t('home.quick.brand') }}</label>
                  <select
                    id="q-brand"
                    [ngModel]="brandId()"
                    (ngModelChange)="brandId.set($event)"
                    [class]="control + ' border-white/20 text-white'"
                  >
                    <option value="" class="text-gray-900">{{ t('home.quick.anyBrand') }}</option>
                    @for (b of store.brands(); track b.id) {
                      <option [value]="b.id" class="text-gray-900">{{ b.name }}</option>
                    }
                  </select>
                </div>

                <div>
                  <label class="mb-1 block text-xs text-white/70" for="q-cat">{{ t('home.quick.category') }}</label>
                  <select
                    id="q-cat"
                    [ngModel]="category()"
                    (ngModelChange)="category.set($event)"
                    [class]="control + ' border-white/20 text-white'"
                  >
                    <option value="" class="text-gray-900">{{ t('home.quick.anyCategory') }}</option>
                    @for (c of categories; track c.key) {
                      <option [value]="c.key" class="text-gray-900">{{ t('spec.category.' + c.key) }}</option>
                    }
                  </select>
                </div>

                <div>
                  <label class="mb-1 block text-xs text-white/70" for="q-price">{{ t('home.quick.priceMax') }}</label>
                  <select
                    id="q-price"
                    [ngModel]="priceMax()"
                    (ngModelChange)="priceMax.set($event)"
                    [class]="control + ' border-white/20 text-white'"
                  >
                    <option value="" class="text-gray-900">{{ t('home.quick.anyPrice') }}</option>
                    @for (p of priceSteps(); track p.value) {
                      <option [value]="p.value" class="text-gray-900">{{ p.label }}</option>
                    }
                  </select>
                </div>

                <button
                  type="button"
                  (click)="search()"
                  class="focus-ring flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-brand-500 text-sm font-medium text-white transition hover:bg-brand-600"
                >
                  <app-icon name="search" [size]="16" />
                  {{ t('home.quick.cta') }}
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- ---- Destaques da semana ---- -->
      <section class="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div class="flex flex-wrap items-end justify-between gap-3">
          <div class="min-w-0">
            <h2 class="text-title-sm font-bold text-heading">{{ t('home.highlights.title') }}</h2>
            <p class="mt-1 text-sm text-muted">{{ t('home.highlights.subtitle') }}</p>
          </div>
          <a
            routerLink="/estoque"
            class="inline-flex items-center gap-1 text-sm font-medium text-brand-500 hover:text-brand-600"
          >
            {{ t('common.viewAll') }}
            <app-icon name="arrow-right" [size]="15" />
          </a>
        </div>

        @if (highlights().length) {
          <div class="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            @for (vehicle of highlights(); track vehicle.id) {
              <dl-vehicle-card [vehicle]="vehicle" />
            }
          </div>
        } @else {
          <div class="surface-card mt-6 rounded-2xl border">
            <app-empty-state icon="car" [title]="t('stock.empty')" [description]="t('stock.emptyDesc')" />
          </div>
        }
      </section>

      <!-- ---- Chegou agora ---- -->
      <section class="border-y border-themed bg-gray-50 py-14 dark:bg-gray-900/40">
        <div class="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <h2 class="text-title-sm font-bold text-heading">{{ t('home.arrivals.title') }}</h2>
          <p class="mt-1 text-sm text-muted">{{ t('home.arrivals.subtitle') }}</p>
          <div class="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            @for (vehicle of arrivals(); track vehicle.id) {
              <dl-vehicle-card [vehicle]="vehicle" [compact]="true" />
            }
          </div>
        </div>
      </section>

      <!-- ---- Por categoria ---- -->
      <section class="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <h2 class="text-title-sm font-bold text-heading">{{ t('home.categories.title') }}</h2>
        <p class="mt-1 text-sm text-muted">{{ t('home.categories.subtitle') }}</p>
        <div class="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          @for (row of categoryRows(); track row.key) {
            <a
              routerLink="/estoque"
              [queryParams]="{ segmento: row.key }"
              class="surface-card group flex items-center gap-4 rounded-2xl border p-5 transition hover:shadow-theme-md"
            >
              <span
                class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-500 transition group-hover:bg-brand-500 group-hover:text-white dark:bg-brand-500/15"
              >
                <app-icon [name]="row.icon" [size]="20" />
              </span>
              <span class="min-w-0">
                <span class="block truncate font-semibold text-heading">{{ t('spec.category.' + row.key) }}</span>
                <span class="block text-xs text-muted">
                  {{ pl('common.vehiclesCount', row.count) | transloco: { count: row.count } }}
                </span>
              </span>
            </a>
          }
        </div>
      </section>

      <!-- ---- Por que comprar aqui ---- -->
      <section class="border-t border-themed bg-gray-50 py-14 dark:bg-gray-900/40">
        <div class="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <h2 class="text-title-sm font-bold text-heading">{{ t('home.why.title') }}</h2>
          <p class="mt-1 text-sm text-muted">{{ t('home.why.subtitle') }}</p>

          <div class="mt-6 grid gap-4 lg:grid-cols-3">
            @for (item of why; track item.key) {
              <div class="surface-card rounded-2xl border p-5">
                <span
                  class="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-500 dark:bg-brand-500/15"
                >
                  <app-icon [name]="item.icon" [size]="20" />
                </span>
                <h3 class="mt-4 font-semibold text-heading">{{ t('home.why.' + item.key + '.title') }}</h3>
                <p class="mt-1.5 text-sm text-muted">{{ t('home.why.' + item.key + '.text') }}</p>
              </div>
            }
          </div>

          <!-- ---- Chamada da troca ---- -->
          <div
            class="surface-card mt-10 flex flex-col items-start justify-between gap-5 rounded-2xl border p-6 sm:flex-row sm:items-center md:p-8"
          >
            <div class="min-w-0">
              <h3 class="text-lg font-semibold text-heading">{{ t('home.sell.title') }}</h3>
              <p class="mt-1 max-w-xl text-sm text-muted">{{ t('home.sell.text') }}</p>
            </div>
            <a
              routerLink="/vender-meu-carro"
              class="inline-flex h-11 shrink-0 items-center gap-2 rounded-lg bg-brand-500 px-5 text-sm font-medium text-white transition hover:bg-brand-600"
            >
              <app-icon name="calculator" [size]="16" />
              {{ t('home.sell.cta') }}
            </a>
          </div>
        </div>
      </section>
    </div>
  `,
})
export class HomePageComponent {
  protected store = inject(DealerService);
  private router = inject(Router);
  private lang = activeLang();

  protected control = CONTROL;
  protected categories = CATEGORIES;
  protected why = WHY;
  protected pl = usePlural(this.lang);
  protected cover = dlImage(STORE.coverSeed, 1600, 900);

  protected brandId = signal('');
  protected category = signal('');
  protected priceMax = signal('');

  private showcase = computed(() => availableStock(this.store.vehicles()));

  protected highlights = computed(() => weeklyHighlights(this.store.vehicles(), 4));
  protected arrivals = computed(() => freshArrivals(this.store.vehicles(), 8).slice(0, 4));

  protected showcaseCountText = computed(() => formatNumber(this.showcase().length, this.lang()));
  protected brandCountText = computed(() => formatNumber(this.store.brands().length, this.lang()));
  protected cheapestText = computed(() => {
    const list = this.showcase();
    const cheapest = list.reduce((min, v) => (v.price < min ? v.price : min), list[0]?.price ?? 0);
    return formatCurrency(cheapest, this.lang());
  });

  protected priceSteps = computed(() =>
    PRICE_STEPS.map((value) => ({ value, label: formatCurrency(value, this.lang()) }))
  );

  protected categoryRows = computed(() =>
    CATEGORIES.map((c) => ({
      ...c,
      count: countByCategory(this.showcase(), this.store.models(), c.key),
    }))
  );

  constructor() {
    usePageTitle();
  }

  search() {
    const queryParams: Record<string, string> = {};
    if (this.brandId()) queryParams['marca'] = this.brandId();
    if (this.category()) queryParams['segmento'] = this.category();
    if (this.priceMax()) queryParams['preco'] = this.priceMax();
    this.router.navigate(['/estoque'], { queryParams });
  }
}
