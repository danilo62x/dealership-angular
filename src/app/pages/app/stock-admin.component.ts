import {
  ChangeDetectionStrategy,
  Component,
  TemplateRef,
  ViewChild,
  computed,
  inject,
  input,
  linkedSignal,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { usePageTitle } from '@app/core/page-title';
import { DealerService } from '@app/core/services/dealer.service';
import { UiService } from '@app/core/services/ui.service';
import { NowService } from '@app/core/services/now.service';
import { OPTION_CATALOG } from '@app/core/data/mock';
import {
  brandById,
  daysInStock,
  filterStock,
  margin,
  marginPct,
  slowMovers,
  vehicleLabel,
  yearLabel,
} from '@app/core/data/query';
import { formatCurrency, formatNumber, formatPercent } from '@app/lib/format';
import { activeLang } from '@app/lib/lang';
import { usePlural } from '@app/lib/i18n';
import { PageHeaderComponent } from '@app/components/app/page-header.component';
import { DataTableComponent, type DataColumn } from '@app/components/ui/data-table.component';
import { FilterBarComponent } from '@app/components/ui/filter-bar.component';
import { FilterSelectComponent } from '@app/components/ui/filter-select.component';
import { ModalComponent } from '@app/components/ui/modal.component';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { EmptyStateComponent } from '@app/components/ui/empty-state.component';
import { StockPillComponent } from '@app/components/dl/stock-pill.component';
import { type Crumb } from '@app/components/ui/breadcrumb.component';
import type { Fuel, StockState, Transmission, Vehicle } from '@app/core/data/types';

const STATES: StockState[] = ['disponivel', 'reservado', 'vendido', 'preparacao'];
const TRANSMISSIONS: Transmission[] = ['manual', 'automatico', 'cvt', 'automatizado'];
const FUELS: Fuel[] = ['flex', 'gasolina', 'diesel', 'hibrido', 'eletrico'];

const CONTROL = 'focus-ring w-full rounded-lg border border-themed bg-transparent px-3 py-2.5 text-sm text-body';

interface FormState {
  modelId: number;
  version: string;
  year: number;
  modelYear: number;
  km: number;
  color: string;
  plateEnd: string;
  transmission: Transmission;
  fuel: Fuel;
  doors: number;
  acquisitionCost: number;
  prepCost: number;
  price: number;
  state: StockState;
  options: string[];
}

@Component({
  selector: 'app-stock-admin-page',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    TranslocoModule,
    PageHeaderComponent,
    DataTableComponent,
    FilterBarComponent,
    FilterSelectComponent,
    ModalComponent,
    IconComponent,
    EmptyStateComponent,
    StockPillComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div *transloco="let t">
      <app-page-header
        [title]="t('stockAdmin.title')"
        [subtitle]="t('stockAdmin.subtitle')"
        [crumbs]="crumbs()"
      >
        <button
          type="button"
          (click)="open.set(true)"
          class="focus-ring flex h-11 items-center gap-2 rounded-lg bg-brand-500 px-5 text-sm font-medium text-white transition hover:bg-brand-600"
        >
          <app-icon name="plus" [size]="16" />
          {{ t('stockAdmin.new') }}
        </button>
      </app-page-header>

      <app-filter-bar
        [search]="term()"
        (searchChange)="term.set($event)"
        [searchPlaceholder]="t('stockAdmin.searchPlaceholder')"
      >
        <app-filter-select [value]="state()" (valueChange)="state.set($event)" [label]="t('common.status')">
          <option value="">{{ t('common.all') }}</option>
          @for (s of states; track s) {
            <option [value]="s">{{ t('status.stock.' + s) }}</option>
          }
        </app-filter-select>
        <label class="flex items-center gap-2 text-sm text-muted">
          <input
            type="checkbox"
            [ngModel]="onlySlow()"
            (ngModelChange)="onlySlow.set($event)"
            class="h-4 w-4 rounded border-themed accent-brand-500"
          />
          {{ t('stockAdmin.onlySlow') }}
        </label>
      </app-filter-bar>

      @if (rows().length) {
        <app-data-table [columns]="columns()" [data]="rows()" [pageSize]="12" [searchable]="false" />
      } @else {
        <div class="surface-card rounded-2xl border">
          <app-empty-state
            icon="car"
            [title]="t('stockAdmin.empty')"
            [description]="t('stockAdmin.emptyDesc')"
          />
        </div>
      }

      <app-modal
        [open]="open()"
        (closed)="close()"
        [title]="t('stockAdmin.form.title')"
        size="xl"
        [hasFooter]="true"
      >
        <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div class="sm:col-span-2 lg:col-span-1">
            <label class="mb-1.5 block text-sm font-medium text-heading" for="v-model">
              {{ t('stockAdmin.form.model') }}
            </label>
            <select
              id="v-model"
              [ngModel]="form().modelId"
              (ngModelChange)="set('modelId', +$event)"
              [class]="control"
            >
              @for (m of store.models(); track m.id) {
                <option [value]="m.id">{{ brandName(m.brandId) }} {{ m.name }}</option>
              }
            </select>
          </div>
          <div>
            <label class="mb-1.5 block text-sm font-medium text-heading" for="v-version">
              {{ t('stockAdmin.form.version') }}
            </label>
            <input
              id="v-version"
              [ngModel]="form().version"
              (ngModelChange)="set('version', $event)"
              [class]="control"
            />
          </div>
          <div>
            <label class="mb-1.5 block text-sm font-medium text-heading" for="v-color">
              {{ t('stockAdmin.form.color') }}
            </label>
            <input id="v-color" [ngModel]="form().color" (ngModelChange)="set('color', $event)" [class]="control" />
          </div>
          <div>
            <label class="mb-1.5 block text-sm font-medium text-heading" for="v-year">
              {{ t('stockAdmin.form.year') }}
            </label>
            <input
              id="v-year"
              type="number"
              [ngModel]="form().year"
              (ngModelChange)="set('year', +$event)"
              [class]="control"
            />
          </div>
          <div>
            <label class="mb-1.5 block text-sm font-medium text-heading" for="v-myear">
              {{ t('stockAdmin.form.modelYear') }}
            </label>
            <input
              id="v-myear"
              type="number"
              [ngModel]="form().modelYear"
              (ngModelChange)="set('modelYear', +$event)"
              [class]="control"
            />
          </div>
          <div>
            <label class="mb-1.5 block text-sm font-medium text-heading" for="v-km">
              {{ t('stockAdmin.form.km') }}
            </label>
            <input
              id="v-km"
              type="number"
              [ngModel]="form().km"
              (ngModelChange)="set('km', +$event)"
              [class]="control"
            />
          </div>
          <div>
            <label class="mb-1.5 block text-sm font-medium text-heading" for="v-tr">
              {{ t('stockAdmin.form.transmission') }}
            </label>
            <select
              id="v-tr"
              [ngModel]="form().transmission"
              (ngModelChange)="set('transmission', $event)"
              [class]="control"
            >
              @for (tr of transmissions; track tr) {
                <option [value]="tr">{{ t('spec.transmission.' + tr) }}</option>
              }
            </select>
          </div>
          <div>
            <label class="mb-1.5 block text-sm font-medium text-heading" for="v-fuel">
              {{ t('stockAdmin.form.fuel') }}
            </label>
            <select id="v-fuel" [ngModel]="form().fuel" (ngModelChange)="set('fuel', $event)" [class]="control">
              @for (f of fuels; track f) {
                <option [value]="f">{{ t('spec.fuel.' + f) }}</option>
              }
            </select>
          </div>
          <div>
            <label class="mb-1.5 block text-sm font-medium text-heading" for="v-doors">
              {{ t('stockAdmin.form.doors') }}
            </label>
            <input
              id="v-doors"
              type="number"
              min="2"
              max="5"
              [ngModel]="form().doors"
              (ngModelChange)="set('doors', +$event)"
              [class]="control"
            />
          </div>
          <div>
            <label class="mb-1.5 block text-sm font-medium text-heading" for="v-plate">
              {{ t('stockAdmin.form.plateEnd') }}
            </label>
            <input
              id="v-plate"
              [ngModel]="form().plateEnd"
              (ngModelChange)="set('plateEnd', $event)"
              [class]="control"
            />
          </div>
          <div>
            <label class="mb-1.5 block text-sm font-medium text-heading" for="v-acq">
              {{ t('stockAdmin.form.acquisitionCost') }}
            </label>
            <input
              id="v-acq"
              type="number"
              [ngModel]="form().acquisitionCost"
              (ngModelChange)="set('acquisitionCost', +$event)"
              [class]="control"
            />
          </div>
          <div>
            <label class="mb-1.5 block text-sm font-medium text-heading" for="v-prep">
              {{ t('stockAdmin.form.prepCost') }}
            </label>
            <input
              id="v-prep"
              type="number"
              [ngModel]="form().prepCost"
              (ngModelChange)="set('prepCost', +$event)"
              [class]="control"
            />
          </div>
          <div>
            <label class="mb-1.5 block text-sm font-medium text-heading" for="v-price">
              {{ t('stockAdmin.form.price') }}
            </label>
            <input
              id="v-price"
              type="number"
              [ngModel]="form().price"
              (ngModelChange)="set('price', +$event)"
              [class]="control"
            />
          </div>
          <div>
            <label class="mb-1.5 block text-sm font-medium text-heading" for="v-state">
              {{ t('stockAdmin.form.state') }}
            </label>
            <select id="v-state" [ngModel]="form().state" (ngModelChange)="set('state', $event)" [class]="control">
              @for (s of states; track s) {
                <option [value]="s">{{ t('status.stock.' + s) }}</option>
              }
            </select>
          </div>
        </div>

        <div class="mt-4">
          <span class="mb-1.5 block text-sm font-medium text-heading">{{ t('vehicle.options') }}</span>
          <div class="flex flex-wrap gap-2">
            @for (opt of catalog; track opt) {
              <button
                type="button"
                (click)="toggleOption(opt)"
                [class]="
                  'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition ' +
                  (form().options.includes(opt)
                    ? 'border-brand-500 bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-400'
                    : 'border-themed text-muted hover:text-body')
                "
              >
                @if (form().options.includes(opt)) {
                  <app-icon name="check" [size]="12" [strokeWidth]="2.5" />
                }
                {{ opt }}
              </button>
            }
          </div>
        </div>

        <p
          [class]="
            'mt-4 rounded-xl border p-3.5 text-sm ' +
            (formMargin() < 0
              ? 'border-error-200 bg-error-50 text-error-700 dark:border-error-500/30 dark:bg-error-500/10 dark:text-error-500'
              : 'border-success-200 bg-success-50 text-success-700 dark:border-success-500/30 dark:bg-success-500/10 dark:text-success-500')
          "
        >
          {{
            t('stockAdmin.form.marginPreview', { value: money(formMargin()), pct: percent(formMarginPct()) })
          }}
        </p>

        <ng-container modalFooter>
          <button
            type="button"
            (click)="close()"
            class="focus-ring rounded-lg border border-themed px-4 py-2 text-sm font-medium text-body"
          >
            {{ t('common.cancel') }}
          </button>
          <button
            type="button"
            (click)="submit()"
            class="focus-ring rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-600"
          >
            {{ t('common.save') }}
          </button>
        </ng-container>
      </app-modal>

    </div>

    <!-- ---- Células ricas da tabela ---- -->
    <ng-template #vehicleCell let-row>
      <a [routerLink]="['/app/veiculo', row.id]" class="font-medium text-heading hover:text-brand-600">
        {{ label(row) }}
      </a>
    </ng-template>
    <ng-template #priceCell let-row>
      <span class="font-medium text-heading">{{ money(row.price) }}</span>
    </ng-template>
    <ng-template #marginCell let-row>
      <span
        [class]="
          marginOf(row) < 0
            ? 'font-medium text-error-600 dark:text-error-500'
            : 'font-medium text-success-600 dark:text-success-500'
        "
      >
        {{ money(marginOf(row)) }}<span class="ml-1 text-xs font-normal text-muted">{{ percent(marginPctOf(row)) }}</span>
      </span>
    </ng-template>
    <ng-template #daysCell let-row>
      <span [class]="slowIds().has(row.id) ? 'font-semibold text-warning-600 dark:text-warning-500' : ''">
        {{ pl('common.daysCount', daysOf(row)) | transloco: { count: daysOf(row) } }}
      </span>
    </ng-template>
    <ng-template #stateCell let-row>
      <dl-stock-pill [state]="row.state" />
    </ng-template>
  `,
})
export class StockAdminPageComponent {
  // Ligados aos parâmetros de rota por `withComponentInputBinding()`.
  readonly giro = input<string | undefined>(undefined);
  readonly novo = input<string | undefined>(undefined);

  protected store = inject(DealerService);
  private ui = inject(UiService);
  private router = inject(Router);
  private transloco = inject(TranslocoService);
  private now = inject(NowService).attach();
  private lang = activeLang();

  @ViewChild('vehicleCell', { static: true }) private vehicleCell!: TemplateRef<{ $implicit: Vehicle }>;
  @ViewChild('priceCell', { static: true }) private priceCell!: TemplateRef<{ $implicit: Vehicle }>;
  @ViewChild('marginCell', { static: true }) private marginCell!: TemplateRef<{ $implicit: Vehicle }>;
  @ViewChild('daysCell', { static: true }) private daysCell!: TemplateRef<{ $implicit: Vehicle }>;
  @ViewChild('stateCell', { static: true }) private stateCell!: TemplateRef<{ $implicit: Vehicle }>;

  protected control = CONTROL;
  protected states = STATES;
  protected transmissions = TRANSMISSIONS;
  protected fuels = FUELS;
  protected catalog = OPTION_CATALOG;
  protected pl = usePlural(this.lang);

  protected term = signal('');
  protected state = signal('');
  protected onlySlow = linkedSignal(() => this.giro() === 'lento');
  protected open = linkedSignal(() => this.novo() === '1');

  protected form = signal<FormState>({
    modelId: this.store.models()[0]?.id ?? 1,
    version: '1.0 Turbo',
    year: new Date().getFullYear() - 2,
    modelYear: new Date().getFullYear() - 1,
    km: 24000,
    color: 'Branco',
    plateEnd: '7',
    transmission: 'automatico',
    fuel: 'flex',
    doors: 4,
    acquisitionCost: 62000,
    prepCost: 2400,
    price: 74900,
    state: 'preparacao',
    options: ['Ar-condicionado', 'Central multimídia'],
  });

  protected crumbs = computed<Crumb[]>(() => {
    this.lang();
    return [
      { label: this.transloco.translate('appNav.dashboard'), href: '/app', icon: 'dashboard' },
      { label: this.transloco.translate('stockAdmin.title') },
    ];
  });

  protected slowIds = computed(
    () => new Set(slowMovers(this.store.vehicles(), this.now(), this.store.rules()).map((r) => r.vehicle.id))
  );

  protected rows = computed(() => {
    let list = filterStock(this.store.vehicles(), this.store.models(), this.store.brands(), {
      term: this.term(),
    });
    if (this.state()) list = list.filter((v) => v.state === this.state());
    if (this.onlySlow()) list = list.filter((v) => this.slowIds().has(v.id));
    return [...list].sort((a, b) => daysInStock(b, this.now()) - daysInStock(a, this.now()));
  });

  protected columns = computed<DataColumn<Vehicle>[]>(() => {
    this.lang();
    const t = (key: string) => this.transloco.translate(key);
    return [
      { key: 'vehicle', header: t('stockAdmin.columns.vehicle'), accessor: (v) => this.label(v), cell: this.vehicleCell },
      { key: 'year', header: t('stockAdmin.columns.year'), accessor: (v) => v.modelYear, format: (_v, row) => yearLabel(row) },
      { key: 'km', header: t('stockAdmin.columns.km'), accessor: (v) => v.km, format: (value) => `${formatNumber(Number(value), this.lang())} km` },
      {
        key: 'cost',
        header: t('stockAdmin.columns.cost'),
        accessor: (v) => v.acquisitionCost + v.prepCost,
        format: (value) => this.money(Number(value)),
      },
      { key: 'price', header: t('stockAdmin.columns.price'), accessor: (v) => v.price, cell: this.priceCell },
      {
        key: 'margin',
        header: t('stockAdmin.columns.margin'),
        accessor: (v) => margin(v, v.price),
        cell: this.marginCell,
      },
      {
        key: 'days',
        header: t('stockAdmin.columns.days'),
        accessor: (v) => daysInStock(v, this.now()),
        cell: this.daysCell,
      },
      { key: 'state', header: t('stockAdmin.columns.state'), accessor: (v) => v.state, cell: this.stateCell },
    ];
  });

  protected formMargin = computed(() => {
    const f = this.form();
    return f.price - f.acquisitionCost - f.prepCost;
  });
  protected formMarginPct = computed(() => {
    const f = this.form();
    return f.price > 0 ? this.formMargin() / f.price : 0;
  });

  constructor() {
    usePageTitle('stockAdmin.title');
  }

  protected label(vehicle: Vehicle) {
    return vehicleLabel(this.store.models(), this.store.brands(), vehicle);
  }
  protected marginOf(vehicle: Vehicle) {
    return margin(vehicle, vehicle.price);
  }
  protected marginPctOf(vehicle: Vehicle) {
    return marginPct(vehicle, vehicle.price);
  }
  protected daysOf(vehicle: Vehicle) {
    return daysInStock(vehicle, this.now());
  }
  protected brandName(brandId: number) {
    return brandById(this.store.brands(), brandId)?.name ?? '';
  }
  protected money(value: number) {
    return formatCurrency(value, this.lang());
  }
  protected percent(value: number) {
    return formatPercent(value, this.lang());
  }

  set<K extends keyof FormState>(key: K, value: FormState[K]) {
    this.form.update((f) => ({ ...f, [key]: value }));
  }

  toggleOption(opt: string) {
    this.form.update((f) => ({
      ...f,
      options: f.options.includes(opt) ? f.options.filter((o) => o !== opt) : [...f.options, opt],
    }));
  }

  close() {
    this.open.set(false);
  }

  submit() {
    this.store.saveVehicle(this.form());
    this.open.set(false);
    this.router.navigate(['/app/estoque'], { queryParams: {} });
    this.ui.notifySuccess(this.transloco.translate('stockAdmin.saved'));
  }
}
