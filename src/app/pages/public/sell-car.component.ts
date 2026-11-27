import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { usePageTitle } from '@app/core/page-title';
import { DealerService } from '@app/core/services/dealer.service';
import { UiService } from '@app/core/services/ui.service';
import { VISITOR_CUSTOMER_ID } from '@app/core/data/mock';
import { formatCurrency } from '@app/lib/format';
import { activeLang } from '@app/lib/lang';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { TradeInFormComponent, type TradeInSubmit } from '@app/components/dl/trade-in-form.component';
import type { Appraisal } from '@app/core/data/types';

@Component({
  selector: 'app-sell-car-page',
  standalone: true,
  imports: [TranslocoModule, IconComponent, TradeInFormComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8" *transloco="let t">
      <header class="mb-6">
        <h1 class="text-title-sm font-bold text-heading">{{ t('appraisal.title') }}</h1>
        <p class="mt-1 max-w-2xl text-sm text-muted">{{ t('appraisal.subtitle') }}</p>
      </header>

      <dl-trade-in-form [submittable]="true" (submitted)="submit($event)" />

      @if (saved(); as appraisal) {
        <div
          class="mt-5 flex items-start gap-3 rounded-2xl border border-success-200 bg-success-50 p-5 dark:border-success-500/30 dark:bg-success-500/10"
        >
          <app-icon name="check-circle" [size]="20" class="mt-0.5 text-success-600" />
          <div>
            <p class="text-sm font-semibold text-heading">
              {{ t('appraisal.result') }}: {{ money(appraisal.value) }}
            </p>
            <p class="mt-1 text-sm text-muted">{{ t('appraisal.applyToDeal') }}</p>
          </div>
        </div>
      }
    </div>
  `,
})
export class SellCarPageComponent {
  private store = inject(DealerService);
  private ui = inject(UiService);
  private transloco = inject(TranslocoService);
  private langSignal = activeLang();
  protected lang = computed(() => this.langSignal());

  protected saved = signal<Appraisal | null>(null);

  constructor() {
    usePageTitle('appraisal.title');
  }

  protected money(value: number) {
    return formatCurrency(value, this.lang());
  }

  submit(event: TradeInSubmit) {
    this.store.saveTradeIn({
      customerId: VISITOR_CUSTOMER_ID,
      modelId: event.input.modelId,
      year: event.input.year,
      km: event.input.km,
      condition: event.input.condition,
      options: event.input.options,
      accepted: false,
    });
    this.saved.set(event.appraisal);
    this.ui.notifySuccess(this.transloco.translate('appraisal.saved'));
  }
}
