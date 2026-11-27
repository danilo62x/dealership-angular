import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { TranslocoModule } from '@jsverse/transloco';
import { formatCurrency } from '@app/lib/format';
import { activeLang } from '@app/lib/lang';
import { IconComponent } from '@app/components/ui/icon-base.component';
import type { FinanceStep, Simulation } from '@app/core/data/types';

/**
 * A memória do cálculo, linha a linha, na ordem em que a conta acontece.
 * Cada linha traz o rótulo, a fórmula já com os números substituídos e o
 * resultado — é isso que separa uma simulação de um número solto na tela.
 */
@Component({
  selector: 'dl-finance-memo',
  standalone: true,
  imports: [TranslocoModule, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div [class]="bare() ? '' : 'surface-card rounded-2xl border p-5 md:p-6'" *transloco="let t">
      @if (!bare()) {
        <div class="mb-4">
          <h3 class="flex items-center gap-2 font-semibold text-heading">
            <app-icon name="calculator" [size]="18" class="text-brand-500" />
            {{ t('finance.memoTitle') }}
          </h3>
          <p class="mt-1 text-xs text-muted">{{ t('finance.memoSubtitle') }}</p>
        </div>
      }

      <ol class="divide-y divide-themed overflow-hidden rounded-xl border border-themed">
        @for (step of simulation().steps; track step.key; let i = $index) {
          <li class="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:items-center sm:gap-4">
            <span
              class="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-brand-50 text-[11px] font-bold text-brand-600 dark:bg-brand-500/15 dark:text-brand-400"
            >
              {{ i + 1 }}
            </span>
            <div class="min-w-0 flex-1">
              <p class="text-sm font-medium text-heading">{{ t('finance.memo.' + step.key) }}</p>
              <p class="mt-0.5 break-words font-mono text-xs text-muted">{{ step.formula }}</p>
            </div>
            <span
              [class]="
                'shrink-0 text-sm font-semibold sm:text-right ' +
                (step.key === 'cet' || step.key === 'installment'
                  ? 'text-brand-600 dark:text-brand-400'
                  : 'text-heading')
              "
            >
              {{ render(step) }}
            </span>
          </li>
        }
      </ol>

      <p class="mt-3 text-xs text-muted">{{ t('finance.cetHint') }}</p>
    </div>
  `,
})
export class FinanceMemoComponent {
  readonly simulation = input.required<Simulation>();
  /** Sem o cabeçalho, para encaixar dentro de outro card. */
  readonly bare = input(false);

  private langSignal = activeLang();
  protected lang = computed(() => this.langSignal());

  protected render(step: FinanceStep): string {
    const lang = this.lang();
    if (step.kind === 'money') return formatCurrency(step.value, lang);
    if (step.kind === 'rate') return `${(step.value * 100).toFixed(2).replace('.', ',')}%`;
    return step.value.toLocaleString(lang, { maximumFractionDigits: 6 });
  }
}
