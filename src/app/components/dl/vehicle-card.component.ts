import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoModule } from '@jsverse/transloco';
import { DealerService } from '@app/core/services/dealer.service';
import { dlImage } from '@app/core/data/mock';
import { minDown, pmt, vehicleLabel, yearLabel } from '@app/core/data/query';
import { formatCurrency, formatNumber } from '@app/lib/format';
import { activeLang } from '@app/lib/lang';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { FuelBadgeComponent } from './fuel-badge.component';
import { StockPillComponent } from './stock-pill.component';
import type { Vehicle } from '@app/core/data/types';

/**
 * Card da vitrine. A parcela "a partir de" NÃO é um campo gravado: sai do
 * mesmo `pmt()` do simulador, com a entrada mínima da loja e o prazo máximo.
 */
@Component({
  selector: 'dl-vehicle-card',
  standalone: true,
  imports: [RouterLink, TranslocoModule, IconComponent, FuelBadgeComponent, StockPillComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article
      class="surface-card group flex flex-col overflow-hidden rounded-2xl border transition hover:shadow-theme-md"
      *transloco="let t"
    >
      <a [routerLink]="['/veiculo', vehicle().slug]" class="relative block overflow-hidden">
        <img
          [src]="photo()"
          [alt]="label()"
          loading="lazy"
          [class]="
            'w-full object-cover transition duration-500 group-hover:scale-105 ' +
            (compact() ? 'aspect-[16/10]' : 'aspect-[3/2]')
          "
        />
        @if (showState()) {
          <span class="absolute left-3 top-3">
            <dl-stock-pill [state]="vehicle().state" />
          </span>
        }
        <span class="absolute right-3 top-3">
          <dl-fuel-badge [fuel]="vehicle().fuel" />
        </span>
      </a>

      <div class="flex flex-1 flex-col p-4">
        <h3 class="line-clamp-1 font-semibold text-heading">
          <a
            [routerLink]="['/veiculo', vehicle().slug]"
            class="transition group-hover:text-brand-600 dark:group-hover:text-brand-400"
          >
            {{ label() }}
          </a>
        </h3>
        <p class="mt-0.5 line-clamp-1 text-xs text-muted">
          {{ yearText() }} · {{ kmText() }} km · {{ vehicle().color }}
        </p>

        <div class="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
          <span class="inline-flex items-center gap-1">
            <app-icon name="settings" [size]="13" />
            {{ t('spec.transmission.' + vehicle().transmission) }}
          </span>
          <span class="inline-flex items-center gap-1">
            <app-icon name="gauge" [size]="13" />
            {{ kmText() }} km
          </span>
        </div>

        <div class="mt-auto pt-4">
          <p class="text-lg font-bold text-heading">{{ priceText() }}</p>
          <p class="text-xs text-muted">
            {{ t('vehicle.fromInstallment', { value: installmentText() + t('common.perMonth') }) }}
          </p>
        </div>
      </div>
    </article>
  `,
})
export class VehicleCardComponent {
  readonly vehicle = input.required<Vehicle>();
  /** Mostra a situação do estoque — só faz sentido na área logada. */
  readonly showState = input(false);
  readonly compact = input(false);

  private store = inject(DealerService);
  private lang = activeLang();

  protected label = computed(() =>
    vehicleLabel(this.store.models(), this.store.brands(), this.vehicle())
  );
  protected photo = computed(() => dlImage(this.vehicle().photoSeeds[0] ?? this.vehicle().slug, 640, 420));
  protected yearText = computed(() => yearLabel(this.vehicle()));
  protected kmText = computed(() => formatNumber(this.vehicle().km, this.lang()));
  protected priceText = computed(() => formatCurrency(this.vehicle().price, this.lang()));

  protected installmentText = computed(() => {
    const rules = this.store.rules();
    const price = this.vehicle().price;
    const down = minDown(price, rules);
    return formatCurrency(pmt(price - down, rules.defaultMonthlyRate, 48), this.lang());
  });
}
