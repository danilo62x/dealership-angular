import { ChangeDetectionStrategy, Component, computed, effect, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { setLiteralTitle } from '@app/core/page-title';
import { DealerService } from '@app/core/services/dealer.service';
import { UiService } from '@app/core/services/ui.service';
import { NowService } from '@app/core/services/now.service';
import { daysInStock, similarVehicles, vehicleBySlug, vehicleLabel, yearLabel } from '@app/core/data/query';
import { formatCurrency, formatDate, formatNumber } from '@app/lib/format';
import { activeLang } from '@app/lib/lang';
import { usePlural } from '@app/lib/i18n';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { EmptyStateComponent } from '@app/components/ui/empty-state.component';
import { BreadcrumbComponent, type Crumb } from '@app/components/ui/breadcrumb.component';
import { VehicleGalleryComponent } from '@app/components/dl/vehicle-gallery.component';
import { SpecGridComponent } from '@app/components/dl/spec-grid.component';
import { FinanceSimulatorComponent } from '@app/components/dl/finance-simulator.component';
import { FuelBadgeComponent } from '@app/components/dl/fuel-badge.component';
import { StockPillComponent } from '@app/components/dl/stock-pill.component';
import { VehicleCardComponent } from '@app/components/dl/vehicle-card.component';

@Component({
  selector: 'app-vehicle-page',
  standalone: true,
  imports: [
    RouterLink,
    TranslocoModule,
    IconComponent,
    EmptyStateComponent,
    BreadcrumbComponent,
    VehicleGalleryComponent,
    SpecGridComponent,
    FinanceSimulatorComponent,
    FuelBadgeComponent,
    StockPillComponent,
    VehicleCardComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div *transloco="let t">
      @if (vehicle(); as v) {
        <div class="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <app-breadcrumb [items]="crumbs()" />

          <div class="mt-5 grid gap-8 lg:grid-cols-[1.4fr_1fr]">
            <div class="min-w-0">
              <dl-vehicle-gallery [seeds]="v.photoSeeds" [alt]="label()" />

              <div class="mt-6">
                <h2 class="text-lg font-semibold text-heading">{{ t('vehicle.specs') }}</h2>
                <div class="mt-3">
                  <dl-spec-grid [vehicle]="v" />
                </div>
              </div>

              <div class="mt-6">
                <h2 class="text-lg font-semibold text-heading">{{ t('vehicle.options') }}</h2>
                @if (v.options.length) {
                  <ul class="mt-3 flex flex-wrap gap-2">
                    @for (opt of v.options; track opt) {
                      <li
                        class="inline-flex items-center gap-1.5 rounded-full border border-themed px-3 py-1.5 text-xs font-medium text-body"
                      >
                        <app-icon name="check" [size]="12" [strokeWidth]="2.5" class="text-success-500" />
                        {{ opt }}
                      </li>
                    }
                  </ul>
                } @else {
                  <p class="mt-3 text-sm text-muted">{{ t('vehicle.noOptions') }}</p>
                }
              </div>
            </div>

            <!-- ---- Coluna de compra ---- -->
            <aside class="min-w-0 space-y-5">
              <div class="surface-card rounded-2xl border p-5 md:p-6">
                <div class="flex flex-wrap items-center gap-2">
                  <dl-stock-pill [state]="v.state" />
                  <dl-fuel-badge [fuel]="v.fuel" />
                </div>
                <h1 class="mt-3 text-2xl font-bold text-heading">{{ label() }}</h1>
                <p class="mt-1 text-sm text-muted">
                  {{ yearText() }} · {{ kmText() }} km · {{ v.color }}
                </p>

                <p class="mt-5 text-title-sm font-bold text-brand-600 dark:text-brand-400">{{ priceText() }}</p>

                <dl class="mt-4 space-y-2 text-sm">
                  <div class="flex items-center justify-between gap-3 border-t border-themed pt-2">
                    <dt class="text-muted">{{ t('vehicle.arrived') }}</dt>
                    <dd class="font-medium text-heading">{{ arrivedText() }}</dd>
                  </div>
                  <div class="flex items-center justify-between gap-3 border-t border-themed pt-2">
                    <dt class="text-muted">{{ t('vehicle.daysInStock') }}</dt>
                    <dd class="font-medium text-heading">
                      {{ pl('common.daysCount', days()) | transloco: { count: days() } }}
                    </dd>
                  </div>
                </dl>

                @if (v.state === 'preparacao') {
                  <p
                    class="mt-4 flex items-start gap-2 rounded-xl border border-warning-200 bg-warning-50 p-3 text-xs text-warning-700 dark:border-warning-500/30 dark:bg-warning-500/10 dark:text-warning-500"
                  >
                    <app-icon name="alert-triangle" [size]="14" class="mt-0.5" />
                    {{ t('vehicle.inPrep') }}
                  </p>
                }

                <div class="mt-5 flex flex-col gap-2">
                  <a
                    routerLink="/test-drive"
                    [state]="{ vehicleId: v.id }"
                    class="focus-ring flex h-11 items-center justify-center gap-2 rounded-lg bg-brand-500 text-sm font-medium text-white transition hover:bg-brand-600"
                  >
                    <app-icon name="steering" [size]="16" />
                    {{ t('vehicle.scheduleDrive') }}
                  </a>
                  <button
                    type="button"
                    (click)="sendOffer()"
                    class="focus-ring flex h-11 items-center justify-center gap-2 rounded-lg border border-themed text-sm font-medium text-body transition hover:bg-gray-50 dark:hover:bg-gray-800"
                  >
                    <app-icon name="handshake" [size]="16" />
                    {{ t('vehicle.makeOffer') }}
                  </button>
                </div>
              </div>

              <!-- ---- Simulador embutido ---- -->
              <div>
                <h2 class="mb-3 flex items-center gap-2 text-lg font-semibold text-heading">
                  <app-icon name="calculator" [size]="18" class="text-brand-500" />
                  {{ t('vehicle.simulate') }}
                </h2>
                <dl-finance-simulator [price]="v.price" [showMemo]="true" />
              </div>
            </aside>
          </div>

          <!-- ---- Parecidos ---- -->
          @if (similar().length > 0) {
            <section class="mt-14">
              <h2 class="text-title-sm font-bold text-heading">{{ t('vehicle.similar') }}</h2>
              <div class="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                @for (other of similar(); track other.id) {
                  <dl-vehicle-card [vehicle]="other" [compact]="true" />
                }
              </div>
            </section>
          }
        </div>
      } @else {
        <div class="mx-auto max-w-3xl px-4 py-16 sm:px-6 lg:px-8">
          <div class="surface-card rounded-2xl border">
            <app-empty-state icon="car" [title]="t('vehicle.notFound')" [description]="t('vehicle.notFoundDesc')">
              <a
                routerLink="/estoque"
                class="focus-ring rounded-lg bg-brand-500 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-brand-600"
              >
                {{ t('nav.stock') }}
              </a>
            </app-empty-state>
          </div>
        </div>
      }
    </div>
  `,
})
export class VehiclePageComponent {
  readonly slug = input('');

  private store = inject(DealerService);
  private ui = inject(UiService);
  private transloco = inject(TranslocoService);
  private now = inject(NowService).attach();
  private lang = activeLang();

  protected pl = usePlural(this.lang);

  protected vehicle = computed(() => vehicleBySlug(this.store.vehicles(), this.slug()));

  // selectTranslate espera o carregamento do idioma: sem isso a chave crua
  // apareceria no <title> antes do JSON chegar.
  private notFoundWord = toSignal(this.transloco.selectTranslate('vehicle.notFound'), { initialValue: '' });

  protected label = computed(() => {
    const v = this.vehicle();
    return v
      ? vehicleLabel(this.store.models(), this.store.brands(), v)
      : this.notFoundWord();
  });

  protected crumbs = computed<Crumb[]>(() => [
    { label: this.transloco.translate('nav.home'), href: '/', icon: 'home' },
    { label: this.transloco.translate('nav.stock'), href: '/estoque' },
    { label: this.label() },
  ]);

  protected similar = computed(() => {
    const v = this.vehicle();
    return v ? similarVehicles(this.store.vehicles(), this.store.models(), v, 4) : [];
  });

  protected days = computed(() => {
    const v = this.vehicle();
    return v ? daysInStock(v, this.now()) : 0;
  });

  protected yearText = computed(() => {
    const v = this.vehicle();
    return v ? yearLabel(v) : '';
  });
  protected kmText = computed(() => formatNumber(this.vehicle()?.km ?? 0, this.lang()));
  protected priceText = computed(() => formatCurrency(this.vehicle()?.price ?? 0, this.lang()));
  protected arrivedText = computed(() => {
    const v = this.vehicle();
    return v ? formatDate(v.arrivedAt, this.lang()) : '—';
  });

  constructor() {
    effect(() => setLiteralTitle(this.label()));
  }

  sendOffer() {
    this.ui.notifySuccess(this.transloco.translate('vehicle.offerSent'));
  }
}
