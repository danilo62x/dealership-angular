import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { usePageTitle } from '@app/core/page-title';
import { DealerService } from '@app/core/services/dealer.service';
import { UiService } from '@app/core/services/ui.service';
import { NowService } from '@app/core/services/now.service';
import {
  cnhValid,
  dealPrice,
  dealsOfCustomer,
  modelLabel,
  tradeInsOfCustomer,
  vehicleById,
  vehicleLabel,
} from '@app/core/data/query';
import { formatCurrency, formatDate } from '@app/lib/format';
import { activeLang } from '@app/lib/lang';
import { PageHeaderComponent } from '@app/components/app/page-header.component';
import { EmptyStateComponent } from '@app/components/ui/empty-state.component';
import { FilterBarComponent } from '@app/components/ui/filter-bar.component';
import { DrawerComponent } from '@app/components/ui/drawer.component';
import { ModalComponent } from '@app/components/ui/modal.component';
import { PaginationComponent } from '@app/components/ui/pagination.component';
import { AvatarComponent } from '@app/components/ui/avatar.component';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { type Crumb } from '@app/components/ui/breadcrumb.component';
import { DealStagePillComponent } from '@app/components/dl/stock-pill.component';
import type { Customer, DealStage } from '@app/core/data/types';

const PAGE_SIZE = 12;
const CONTROL = 'focus-ring w-full rounded-lg border border-themed bg-transparent px-3 py-2.5 text-sm text-body';

interface CnhVm {
  missing: boolean;
  valid: boolean;
  text: string;
}

interface RowVm {
  customer: Customer;
  cnh: CnhVm;
  dealCount: number;
  sinceText: string;
}

interface HistoryVm {
  id: number;
  stage: DealStage;
  vehicleName: string;
  movedText: string;
  priceText: string;
}

interface TradeVm {
  id: number;
  label: string;
  createdText: string;
}

@Component({
  selector: 'app-customers-page',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    TranslocoModule,
    PageHeaderComponent,
    EmptyStateComponent,
    FilterBarComponent,
    DrawerComponent,
    ModalComponent,
    PaginationComponent,
    AvatarComponent,
    IconComponent,
    DealStagePillComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div *transloco="let t">
      <app-page-header
        [title]="t('customers.title')"
        [subtitle]="t('customers.subtitle')"
        [crumbs]="crumbs()"
      >
        <button
          type="button"
          (click)="open.set(true)"
          class="focus-ring flex h-11 items-center gap-2 rounded-lg bg-brand-500 px-5 text-sm font-medium text-white transition hover:bg-brand-600"
        >
          <app-icon name="plus" [size]="16" />
          {{ t('customers.new') }}
        </button>
      </app-page-header>

      <app-filter-bar
        [search]="term()"
        (searchChange)="term.set($event)"
        [searchPlaceholder]="t('customers.searchPlaceholder')"
      >
        <label class="flex items-center gap-2 text-sm text-muted">
          <input
            type="checkbox"
            [ngModel]="onlyExpired()"
            (ngModelChange)="onlyExpired.set($event)"
            class="h-4 w-4 rounded border-themed accent-brand-500"
          />
          {{ t('customers.onlyExpired') }}
        </label>
      </app-filter-bar>

      @if (pageItems().length) {
        <div class="surface-card overflow-hidden rounded-2xl border">
          <div class="overflow-x-auto">
            <table class="w-full text-left text-sm">
              <thead>
                <tr class="border-b border-themed text-xs text-muted">
                  <th class="px-5 py-3 font-medium">{{ t('customers.columns.name') }}</th>
                  <th class="px-5 py-3 font-medium">{{ t('customers.columns.contact') }}</th>
                  <th class="px-5 py-3 font-medium">{{ t('customers.columns.document') }}</th>
                  <th class="px-5 py-3 font-medium">{{ t('customers.columns.cnh') }}</th>
                  <th class="px-5 py-3 font-medium">{{ t('customers.columns.deals') }}</th>
                  <th class="px-5 py-3 font-medium">{{ t('customers.columns.since') }}</th>
                  <th class="px-5 py-3 font-medium"></th>
                </tr>
              </thead>
              <tbody>
                @for (row of pageItems(); track row.customer.id) {
                  <tr
                    class="cursor-pointer border-b border-themed last:border-0 hover:bg-gray-50 dark:hover:bg-white/5"
                    (click)="selected.set(row.customer)"
                  >
                    <td class="px-5 py-3">
                      <div class="flex items-center gap-3">
                        <app-avatar [src]="row.customer.avatar" [name]="row.customer.name" size="sm" />
                        <span class="font-medium text-heading">{{ row.customer.name }}</span>
                      </div>
                    </td>
                    <td class="px-5 py-3 text-body">
                      <span class="block truncate text-xs">{{ row.customer.email }}</span>
                      <span class="block text-xs text-muted">{{ row.customer.phone }}</span>
                    </td>
                    <td class="px-5 py-3 text-xs text-muted">{{ row.customer.document }}</td>
                    <td class="px-5 py-3">
                      @if (row.cnh.missing) {
                        <span class="text-xs text-muted">{{ t('customers.cnhMissing') }}</span>
                      } @else {
                        <span
                          [class]="
                            'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ' +
                            (row.cnh.valid
                              ? 'bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-500'
                              : 'bg-error-50 text-error-600 dark:bg-error-500/15 dark:text-error-500')
                          "
                        >
                          <app-icon [name]="row.cnh.valid ? 'check' : 'ban'" [size]="11" />
                          {{ row.cnh.text }}
                        </span>
                      }
                    </td>
                    <td class="px-5 py-3 text-body">{{ row.dealCount }}</td>
                    <td class="px-5 py-3 text-xs text-muted">{{ row.sinceText }}</td>
                    <td class="px-5 py-3 text-right">
                      <button
                        type="button"
                        [title]="t('common.remove')"
                        (click)="remove($event, row.customer.id)"
                        class="text-muted transition hover:text-error-600"
                      >
                        <app-icon name="trash" [size]="16" />
                      </button>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>

        <div class="mt-6">
          <app-pagination [page]="page()" [totalPages]="totalPages()" (onChange)="page.set($event)" />
        </div>
      } @else {
        <div class="surface-card rounded-2xl border">
          <app-empty-state icon="users" [title]="t('customers.empty')" [description]="t('customers.emptyDesc')" />
        </div>
      }

      <!-- ---- Histórico ---- -->
      <app-drawer
        [open]="!!selected()"
        (closed)="selected.set(null)"
        [title]="t('customers.historyTitle')"
        [subtitle]="selected()?.name"
        width="max-w-lg"
      >
        @if (selected(); as customer) {
          <div class="space-y-5">
            <div class="flex items-center gap-3">
              <app-avatar [src]="customer.avatar" [name]="customer.name" size="lg" />
              <div class="min-w-0">
                <p class="truncate font-semibold text-heading">{{ customer.name }}</p>
                <p class="truncate text-xs text-muted">{{ customer.email }}</p>
                <p class="mt-1">
                  @if (selectedCnh().missing) {
                    <span class="text-xs text-muted">{{ t('customers.cnhMissing') }}</span>
                  } @else {
                    <span
                      [class]="
                        'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ' +
                        (selectedCnh().valid
                          ? 'bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-500'
                          : 'bg-error-50 text-error-600 dark:bg-error-500/15 dark:text-error-500')
                      "
                    >
                      <app-icon [name]="selectedCnh().valid ? 'check' : 'ban'" [size]="11" />
                      {{ selectedCnh().text }}
                    </span>
                  }
                </p>
              </div>
            </div>

            <div>
              <h4 class="mb-2 text-sm font-semibold text-heading">{{ t('customers.bought') }}</h4>
              @if (bought().length) {
                <ul class="divide-y divide-themed">
                  @for (deal of bought(); track deal.id) {
                    <li class="flex items-center justify-between gap-3 py-2.5">
                      <a
                        [routerLink]="['/app/proposta', deal.id]"
                        class="min-w-0 flex-1 truncate text-sm text-heading hover:text-brand-600"
                      >
                        {{ deal.vehicleName }}
                      </a>
                      <span class="shrink-0 text-sm font-semibold text-heading">{{ deal.priceText }}</span>
                    </li>
                  }
                </ul>
              } @else {
                <p class="text-sm text-muted">{{ t('customers.noHistory') }}</p>
              }
            </div>

            <div>
              <h4 class="mb-2 text-sm font-semibold text-heading">{{ t('deals.title') }}</h4>
              @if (history().length) {
                <ul class="divide-y divide-themed">
                  @for (deal of history(); track deal.id) {
                    <li class="flex items-center gap-3 py-2.5">
                      <dl-deal-stage-pill [stage]="deal.stage" />
                      <a
                        [routerLink]="['/app/proposta', deal.id]"
                        class="min-w-0 flex-1 truncate text-sm text-body hover:text-brand-600"
                      >
                        {{ deal.vehicleName }}
                      </a>
                      <span class="shrink-0 text-xs text-muted">{{ deal.movedText }}</span>
                    </li>
                  }
                </ul>
              } @else {
                <p class="text-sm text-muted">{{ t('customers.noHistory') }}</p>
              }
            </div>

            @if (trades().length > 0) {
              <div>
                <h4 class="mb-2 text-sm font-semibold text-heading">{{ t('appraisals.title') }}</h4>
                <ul class="divide-y divide-themed">
                  @for (trade of trades(); track trade.id) {
                    <li class="flex items-center justify-between gap-3 py-2.5">
                      <span class="min-w-0 flex-1 truncate text-sm text-body">{{ trade.label }}</span>
                      <span class="shrink-0 text-xs text-muted">{{ trade.createdText }}</span>
                    </li>
                  }
                </ul>
              </div>
            }
          </div>
        }
      </app-drawer>

      <!-- ---- Novo cliente ---- -->
      <app-modal [open]="open()" (closed)="open.set(false)" [title]="t('customers.new')" [hasFooter]="true">
        <div class="space-y-4">
          <div>
            <label class="mb-1.5 block text-sm font-medium text-heading" for="c-name">
              {{ t('customers.columns.name') }}
            </label>
            <input id="c-name" [ngModel]="form().name" (ngModelChange)="set('name', $event)" [class]="control" />
          </div>
          <div class="grid gap-4 sm:grid-cols-2">
            <div>
              <label class="mb-1.5 block text-sm font-medium text-heading" for="c-email">{{ t('auth.email') }}</label>
              <input
                id="c-email"
                type="email"
                [ngModel]="form().email"
                (ngModelChange)="set('email', $event)"
                [class]="control"
              />
            </div>
            <div>
              <label class="mb-1.5 block text-sm font-medium text-heading" for="c-phone">
                {{ t('drive.yourPhone') }}
              </label>
              <input id="c-phone" [ngModel]="form().phone" (ngModelChange)="set('phone', $event)" [class]="control" />
            </div>
            <div>
              <label class="mb-1.5 block text-sm font-medium text-heading" for="c-doc">
                {{ t('customers.columns.document') }}
              </label>
              <input
                id="c-doc"
                [ngModel]="form().document"
                (ngModelChange)="set('document', $event)"
                [class]="control"
              />
            </div>
            <div>
              <label class="mb-1.5 block text-sm font-medium text-heading" for="c-cnh">{{ t('drive.cnh') }}</label>
              <input
                id="c-cnh"
                type="date"
                [ngModel]="form().cnhUntil"
                (ngModelChange)="set('cnhUntil', $event)"
                [class]="control"
              />
            </div>
          </div>
        </div>

        <ng-container modalFooter>
          <button
            type="button"
            (click)="open.set(false)"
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
  `,
})
export class CustomersPageComponent {
  private store = inject(DealerService);
  private ui = inject(UiService);
  private transloco = inject(TranslocoService);
  private now = inject(NowService).attach();
  private lang = activeLang();

  protected control = CONTROL;

  protected term = signal('');
  protected onlyExpired = signal(false);
  protected selected = signal<Customer | null>(null);
  protected open = signal(false);
  protected form = signal({ name: '', email: '', phone: '', document: '', cnhUntil: '' });

  private today = computed(() => new Date(this.now()).toISOString().slice(0, 10));

  protected crumbs = computed<Crumb[]>(() => {
    this.lang();
    return [
      { label: this.transloco.translate('appNav.dashboard'), href: '/app', icon: 'dashboard' },
      { label: this.transloco.translate('customers.title') },
    ];
  });

  private filtered = computed(() => {
    const lower = this.term().trim().toLowerCase();
    const today = this.today();
    return this.store.customers().filter((c) => {
      if (this.onlyExpired() && cnhValid(c, today)) return false;
      if (!lower) return true;
      return `${c.name} ${c.email} ${c.phone}`.toLowerCase().includes(lower);
    });
  });

  protected page = linkedSignal<number>(() => {
    this.term();
    this.onlyExpired();
    return 1;
  });

  protected totalPages = computed(() => Math.max(1, Math.ceil(this.filtered().length / PAGE_SIZE)));

  protected pageItems = computed<RowVm[]>(() => {
    const lang = this.lang();
    const deals = this.store.deals();
    return this.filtered()
      .slice((this.page() - 1) * PAGE_SIZE, this.page() * PAGE_SIZE)
      .map((customer) => ({
        customer,
        cnh: this.cnhOf(customer),
        dealCount: dealsOfCustomer(deals, customer.id).length,
        sinceText: formatDate(customer.createdAt, lang),
      }));
  });

  protected selectedCnh = computed(() => {
    const customer = this.selected();
    return customer ? this.cnhOf(customer) : { missing: true, valid: false, text: '' };
  });

  protected history = computed<HistoryVm[]>(() => {
    const customer = this.selected();
    if (!customer) return [];
    const lang = this.lang();
    const vehicles = this.store.vehicles();
    const models = this.store.models();
    const brands = this.store.brands();
    return dealsOfCustomer(this.store.deals(), customer.id)
      .slice(0, 10)
      .map((deal) => {
        const vehicle = vehicleById(vehicles, deal.vehicleId);
        return {
          id: deal.id,
          stage: deal.stage,
          vehicleName: vehicle ? vehicleLabel(models, brands, vehicle) : '—',
          movedText: formatDate(deal.movedAt, lang),
          priceText: formatCurrency(dealPrice(deal, vehicle), lang),
        };
      });
  });

  protected bought = computed<HistoryVm[]>(() => {
    const customer = this.selected();
    if (!customer) return [];
    const lang = this.lang();
    const vehicles = this.store.vehicles();
    const models = this.store.models();
    const brands = this.store.brands();
    return dealsOfCustomer(this.store.deals(), customer.id)
      .filter((d) => d.stage === 'aprovada')
      .map((deal) => {
        const vehicle = vehicleById(vehicles, deal.vehicleId);
        return {
          id: deal.id,
          stage: deal.stage,
          vehicleName: vehicle ? vehicleLabel(models, brands, vehicle) : '—',
          movedText: formatDate(deal.movedAt, lang),
          priceText: formatCurrency(dealPrice(deal, vehicle), lang),
        };
      });
  });

  protected trades = computed<TradeVm[]>(() => {
    const customer = this.selected();
    if (!customer) return [];
    const lang = this.lang();
    const models = this.store.models();
    const brands = this.store.brands();
    return tradeInsOfCustomer(this.store.tradeIns(), customer.id)
      .slice(0, 6)
      .map((trade) => ({
        id: trade.id,
        label: `${modelLabel(models, brands, trade.modelId)} · ${trade.year}`,
        createdText: formatDate(trade.createdAt, lang),
      }));
  });

  constructor() {
    usePageTitle('customers.title');
  }

  private cnhOf(customer: Customer): CnhVm {
    if (!customer.cnhUntil) return { missing: true, valid: false, text: '' };
    const valid = cnhValid(customer, this.today());
    const date = formatDate(customer.cnhUntil, this.lang());
    return {
      missing: false,
      valid,
      text: valid
        ? this.transloco.translate('customers.cnhValid', { date })
        : this.transloco.translate('customers.cnhExpired', { date }),
    };
  }

  set(key: 'name' | 'email' | 'phone' | 'document' | 'cnhUntil', value: string) {
    this.form.update((f) => ({ ...f, [key]: value }));
  }

  remove(event: Event, id: number) {
    event.stopPropagation();
    this.store.removeCustomer(id);
    this.ui.notifySuccess(this.transloco.translate('customers.removed'));
  }

  submit() {
    const f = this.form();
    this.store.saveCustomer({
      name: f.name,
      email: f.email,
      phone: f.phone,
      document: f.document,
      cnhUntil: f.cnhUntil ? new Date(`${f.cnhUntil}T12:00:00`).toISOString() : null,
    });
    this.open.set(false);
    this.form.set({ name: '', email: '', phone: '', document: '', cnhUntil: '' });
    this.ui.notifySuccess(this.transloco.translate('customers.saved'));
  }
}
