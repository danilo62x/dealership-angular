import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { formatCurrency } from '@app/lib/format';
import { activeLang } from '@app/lib/lang';
import { IconComponent } from '@app/components/ui/icon-base.component';
import type { Adjustment, Appraisal } from '@app/core/data/types';

/**
 * Cada ajuste da avaliação em UMA linha, com o valor em reais — positivo ou
 * negativo. Sem essa abertura o cliente só veria o número final e teria de
 * acreditar nele.
 */
@Component({
  selector: 'dl-appraisal-breakdown',
  standalone: true,
  imports: [TranslocoModule, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div [class]="bare() ? '' : 'surface-card rounded-2xl border p-5 md:p-6'" *transloco="let t">
      @if (!bare()) {
        <h3 class="mb-4 flex items-center gap-2 font-semibold text-heading">
          <app-icon name="calculator" [size]="18" class="text-brand-500" />
          {{ t('appraisal.breakdown') }}
        </h3>
      }

      <ul class="divide-y divide-themed overflow-hidden rounded-xl border border-themed">
        <li class="flex items-center justify-between gap-4 bg-gray-50 px-4 py-3 dark:bg-white/5">
          <span class="text-sm font-medium text-heading">{{ t('appraisal.reference') }}</span>
          <span class="text-sm font-semibold text-heading">{{ money(appraisal().reference) }}</span>
        </li>
        @for (adj of appraisal().adjustments; track adj.key) {
          <li class="flex items-center justify-between gap-4 px-4 py-3">
            <span class="min-w-0 text-sm text-body">{{ label(adj) }}</span>
            <span
              [class]="
                'shrink-0 text-sm font-semibold ' +
                (adj.amount < 0
                  ? 'text-error-600 dark:text-error-500'
                  : adj.amount > 0
                    ? 'text-success-600 dark:text-success-500'
                    : 'text-muted')
              "
            >
              {{ adj.amount > 0 ? '+' : '' }}{{ money(adj.amount) }}
            </span>
          </li>
        }
        <li class="flex items-center justify-between gap-4 bg-brand-50 px-4 py-3 dark:bg-brand-500/10">
          <span class="text-sm font-semibold text-heading">{{ t('appraisal.result') }}</span>
          <span class="text-base font-bold text-brand-600 dark:text-brand-400">{{ money(appraisal().value) }}</span>
        </li>
      </ul>

      <p class="mt-3 flex items-center gap-1.5 text-xs text-muted">
        <app-icon name="info" [size]="14" />
        {{ t('appraisal.range', { low: money(appraisal().low), high: money(appraisal().high) }) }}
      </p>
    </div>
  `,
})
export class AppraisalBreakdownComponent {
  readonly appraisal = input.required<Appraisal>();
  /** Sem o cartão em volta, para encaixar dentro de outro bloco. */
  readonly bare = input(false);

  private transloco = inject(TranslocoService);
  private langSignal = activeLang();
  protected lang = computed(() => this.langSignal());

  protected money(value: number) {
    return formatCurrency(value, this.lang());
  }

  protected label(adj: Adjustment): string {
    if (adj.key.startsWith('condition.')) {
      const condition = adj.key.slice('condition.'.length);
      return this.transloco.translate('appraisal.adj.conditionLabel', {
        detail: this.transloco.translate(`status.condition.${condition}`),
      });
    }
    return this.transloco.translate(`appraisal.adj.${adj.key}`, { detail: adj.detail });
  }
}
