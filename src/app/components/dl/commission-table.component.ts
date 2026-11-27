import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { TranslocoModule } from '@jsverse/transloco';
import { DealerService } from '@app/core/services/dealer.service';
import { commission } from '@app/core/data/query';
import { formatCurrency, formatPercent } from '@app/lib/format';
import { activeLang } from '@app/lib/lang';
import { IconComponent } from '@app/components/ui/icon-base.component';

/** Exemplo de margem usado em cada faixa, para a conta não ficar abstrata. */
const EXAMPLE_OFFSET = 2500;

interface TierRow {
  min: number;
  minText: string;
  pctText: string;
  exampleText: string;
  exampleValueText: string;
}

/**
 * As faixas de comissão, com o exemplo de quanto o vendedor leva em cada uma.
 * A comissão é uma fatia da margem, então uma venda com margem maior sobe de
 * faixa e paga proporcionalmente mais.
 */
@Component({
  selector: 'dl-commission-table',
  standalone: true,
  imports: [TranslocoModule, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="surface-card rounded-2xl border p-5 md:p-6" *transloco="let t">
      <h3 class="flex items-center gap-2 font-semibold text-heading">
        <app-icon name="percent" [size]="18" class="text-brand-500" />
        {{ t('sellers.tiersTitle') }}
      </h3>
      <p class="mt-1 text-xs text-muted">{{ t('sellers.tiersSubtitle') }}</p>

      <div class="mt-4 overflow-x-auto">
        <table class="w-full text-left text-sm">
          <thead>
            <tr class="border-b border-themed text-xs text-muted">
              <th class="py-2 pr-4 font-medium">{{ t('sellers.tierFrom') }}</th>
              <th class="py-2 pr-4 font-medium">{{ t('sellers.tierPct') }}</th>
              <th class="py-2 font-medium">{{ t('common.details') }}</th>
            </tr>
          </thead>
          <tbody>
            @for (row of rows(); track row.min) {
              <tr class="border-b border-themed last:border-0">
                <td class="py-2.5 pr-4 font-medium text-heading">{{ row.minText }}</td>
                <td class="py-2.5 pr-4 text-body">{{ row.pctText }}</td>
                <td class="py-2.5 text-xs text-muted">
                  {{ t('sellers.tierExample', { margin: row.exampleText, value: row.exampleValueText }) }}
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </div>
  `,
})
export class CommissionTableComponent {
  private store = inject(DealerService);
  private lang = activeLang();

  protected rows = computed<TierRow[]>(() => {
    const rules = this.store.rules();
    const lang = this.lang();
    return rules.commissionTiers.map(([min, pct]) => {
      const example = min + EXAMPLE_OFFSET;
      return {
        min,
        minText: formatCurrency(min, lang),
        pctText: formatPercent(pct, lang),
        exampleText: formatCurrency(example, lang),
        exampleValueText: formatCurrency(commission(example, rules), lang),
      };
    });
  });
}
