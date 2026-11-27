import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { DealerService } from '@app/core/services/dealer.service';
import { UiService } from '@app/core/services/ui.service';
import {
  STAGES,
  customerById,
  dealPrice,
  dealsOfStage,
  sellerById,
  vehicleById,
  vehicleLabel,
} from '@app/core/data/query';
import { formatCurrency } from '@app/lib/format';
import { activeLang } from '@app/lib/lang';
import { AvatarComponent } from '@app/components/ui/avatar.component';
import { IconComponent } from '@app/components/ui/icon-base.component';
import type { DealStage } from '@app/core/data/types';

const STAGE_TONE: Record<DealStage, string> = {
  contato: 'bg-gray-400',
  proposta: 'bg-brand-500',
  negociacao: 'bg-warning-500',
  aprovada: 'bg-success-500',
  perdida: 'bg-error-500',
};

interface CardVm {
  id: number;
  vehicleName: string;
  priceText: string;
  discount: number;
  discountText: string;
  sellerAvatar?: string;
  sellerName?: string;
  customerName: string;
  hasTradeIn: boolean;
  hasFinance: boolean;
}

interface ColumnVm {
  stage: DealStage;
  tone: string;
  totalText: string;
  cards: CardVm[];
}

/**
 * Funil arrastável. A coluna `aprovada` não é só um rótulo: soltar um card
 * nela reserva o veículo e ele sai da vitrine; tirar de lá devolve o carro,
 * sem zerar os dias em estoque.
 */
@Component({
  selector: 'dl-deal-board',
  standalone: true,
  imports: [RouterLink, TranslocoModule, AvatarComponent, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div *transloco="let t">
      <p class="mb-3 flex items-center gap-1.5 text-xs text-muted">
        <app-icon name="info" [size]="14" />
        {{ t('deals.approvedNote') }}
      </p>

      <div class="no-scrollbar flex gap-4 overflow-x-auto pb-2">
        @for (column of columns(); track column.stage) {
          <section
            (dragover)="onDragOver($event, column.stage)"
            (dragleave)="onDragLeave(column.stage)"
            (drop)="drop(column.stage)"
            [class]="
              'flex w-72 shrink-0 flex-col rounded-2xl border p-3 transition ' +
              (over() === column.stage ? 'border-brand-500 bg-brand-50/70 dark:bg-brand-500/10' : 'surface-card')
            "
          >
            <header class="mb-3 flex items-center gap-2">
              <span [class]="'h-2.5 w-2.5 rounded-full ' + column.tone"></span>
              <h3 class="text-sm font-semibold text-heading">{{ t('status.deal.' + column.stage) }}</h3>
              <span
                class="ml-auto rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-semibold text-gray-600 dark:bg-gray-800 dark:text-gray-300"
              >
                {{ column.cards.length }}
              </span>
            </header>
            <p class="mb-3 text-[11px] text-muted">{{ t('deals.stageValue') }}: {{ column.totalText }}</p>

            <ul class="flex max-h-[62vh] flex-col gap-2 overflow-y-auto pr-0.5">
              @for (card of column.cards; track card.id) {
                <li
                  draggable="true"
                  (dragstart)="dragging.set(card.id)"
                  (dragend)="dragging.set(null)"
                  [class]="
                    'surface-card cursor-grab rounded-xl border p-3 transition active:cursor-grabbing ' +
                    (dragging() === card.id ? 'opacity-40' : 'hover:shadow-theme-sm')
                  "
                >
                  <a [routerLink]="['/app/proposta', card.id]" class="block">
                    <p class="line-clamp-2 text-sm font-medium text-heading">{{ card.vehicleName }}</p>
                    <p class="mt-1 text-sm font-bold text-brand-600 dark:text-brand-400">{{ card.priceText }}</p>
                    @if (card.discount > 0) {
                      <p class="text-[11px] text-muted">{{ t('deal.discount') }}: {{ card.discountText }}</p>
                    }
                  </a>

                  <div class="mt-3 flex items-center gap-2 border-t border-themed pt-2.5">
                    <app-avatar [src]="card.sellerAvatar" [name]="card.sellerName" size="xs" />
                    <span class="min-w-0 flex-1 truncate text-[11px] text-muted">{{ card.customerName }}</span>
                    @if (card.hasTradeIn) {
                      <app-icon name="refresh-cw" [size]="12" class="text-brand-500" />
                    }
                    @if (card.hasFinance) {
                      <app-icon name="credit-card" [size]="12" class="text-muted" />
                    }
                  </div>
                </li>
              } @empty {
                <li class="rounded-xl border border-dashed border-themed px-3 py-6 text-center text-xs text-muted">
                  {{ t('deals.emptyColumn') }}
                </li>
              }
            </ul>
          </section>
        }
      </div>
    </div>
  `,
})
export class DealBoardComponent {
  private store = inject(DealerService);
  private ui = inject(UiService);
  private transloco = inject(TranslocoService);
  private lang = activeLang();

  protected dragging = signal<number | null>(null);
  protected over = signal<DealStage | null>(null);

  protected columns = computed<ColumnVm[]>(() => {
    const lang = this.lang();
    const deals = this.store.deals();
    const vehicles = this.store.vehicles();
    const customers = this.store.customers();
    const sellers = this.store.sellers();
    const models = this.store.models();
    const brands = this.store.brands();

    return STAGES.map((stage) => {
      const rows = dealsOfStage(deals, stage);
      const total = rows.reduce((sum, d) => sum + dealPrice(d, vehicleById(vehicles, d.vehicleId)), 0);
      return {
        stage,
        tone: STAGE_TONE[stage],
        totalText: formatCurrency(total, lang),
        cards: rows.map((deal) => {
          const vehicle = vehicleById(vehicles, deal.vehicleId);
          const customer = customerById(customers, deal.customerId);
          const seller = sellerById(sellers, deal.sellerId);
          return {
            id: deal.id,
            vehicleName: vehicle ? vehicleLabel(models, brands, vehicle) : '—',
            priceText: formatCurrency(dealPrice(deal, vehicle), lang),
            discount: deal.discount,
            discountText: formatCurrency(deal.discount, lang),
            sellerAvatar: seller?.avatar,
            sellerName: seller?.name,
            customerName: customer?.name ?? '—',
            hasTradeIn: deal.tradeInId !== null,
            hasFinance: deal.finance !== null,
          };
        }),
      };
    });
  });

  onDragOver(event: DragEvent, stage: DealStage) {
    event.preventDefault();
    this.over.set(stage);
  }

  onDragLeave(stage: DealStage) {
    if (this.over() === stage) this.over.set(null);
  }

  drop(stage: DealStage) {
    this.over.set(null);
    const id = this.dragging();
    if (id === null) return;
    const deal = this.store.deals().find((d) => d.id === id);
    this.dragging.set(null);
    if (!deal || deal.stage === stage) return;

    const vehicle = vehicleById(this.store.vehicles(), deal.vehicleId);
    const name = vehicle
      ? vehicleLabel(this.store.models(), this.store.brands(), vehicle)
      : this.transloco.translate('common.vehicle');
    const previousStage = deal.stage;
    const vehicleState = vehicle?.state;

    this.store.moveDeal(deal.id, stage);
    this.ui.notify(
      this.transloco.translate('deals.moved', { stage: this.transloco.translate(`status.deal.${stage}`) }),
      'info'
    );

    if (stage === 'aprovada' && vehicleState === 'disponivel') {
      this.ui.notify(this.transloco.translate('deals.reserved', { name }), 'warning');
    }
    if (previousStage === 'aprovada' && stage !== 'aprovada' && vehicleState === 'reservado') {
      this.ui.notify(this.transloco.translate('deals.released', { name }), 'success');
    }
  }
}
