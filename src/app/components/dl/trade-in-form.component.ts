import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoModule } from '@jsverse/transloco';
import { DealerService } from '@app/core/services/dealer.service';
import { NowService } from '@app/core/services/now.service';
import { OPTION_CATALOG } from '@app/core/data/mock';
import { appraise, brandById } from '@app/core/data/query';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { AppraisalBreakdownComponent } from './appraisal-breakdown.component';
import type { Appraisal, Condition } from '@app/core/data/types';

const CONDITIONS: Condition[] = ['excelente', 'bom', 'regular', 'ruim'];
const CONTROL = 'focus-ring w-full rounded-lg border border-themed bg-transparent px-3 py-2.5 text-sm text-body';

export interface TradeInInput {
  modelId: number;
  year: number;
  km: number;
  condition: Condition;
  options: string[];
}

export interface TradeInSubmit {
  appraisal: Appraisal;
  input: TradeInInput;
}

/**
 * Formulário de troca. A faixa sai na hora e os ajustes aparecem abertos —
 * nada de "entraremos em contato com uma proposta".
 */
@Component({
  selector: 'dl-trade-in-form',
  standalone: true,
  imports: [FormsModule, TranslocoModule, IconComponent, AppraisalBreakdownComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="grid gap-5 lg:grid-cols-[1fr_1fr]" *transloco="let t">
      <div class="surface-card rounded-2xl border p-5 md:p-6">
        <div class="space-y-4">
          <div>
            <label class="mb-1.5 block text-sm font-medium text-heading" for="ti-model">
              {{ t('appraisal.model') }}
            </label>
            <select
              id="ti-model"
              [ngModel]="modelId()"
              (ngModelChange)="modelId.set(+$event)"
              [class]="control"
            >
              @for (model of store.models(); track model.id) {
                <option [value]="model.id">{{ brandName(model.brandId) }} {{ model.name }}</option>
              }
            </select>
          </div>

          <div class="grid gap-4 sm:grid-cols-2">
            <div>
              <label class="mb-1.5 block text-sm font-medium text-heading" for="ti-year">
                {{ t('appraisal.year') }}
              </label>
              <select id="ti-year" [ngModel]="year()" (ngModelChange)="year.set(+$event)" [class]="control">
                @for (y of years(); track y) {
                  <option [value]="y">{{ y }}</option>
                }
              </select>
            </div>
            <div>
              <label class="mb-1.5 block text-sm font-medium text-heading" for="ti-km">
                {{ t('appraisal.km') }}
              </label>
              <input
                id="ti-km"
                type="number"
                min="0"
                step="1000"
                [ngModel]="km()"
                (ngModelChange)="km.set(Math.max(0, +$event))"
                [class]="control"
              />
            </div>
          </div>

          <div>
            <span class="mb-1.5 block text-sm font-medium text-heading">{{ t('appraisal.condition') }}</span>
            <div class="flex flex-wrap gap-2">
              @for (c of conditions; track c) {
                <button
                  type="button"
                  (click)="condition.set(c)"
                  [class]="
                    'focus-ring rounded-lg border px-3.5 py-2 text-sm font-medium transition ' +
                    (condition() === c
                      ? 'border-brand-500 bg-brand-500 text-white'
                      : 'border-themed text-body hover:text-heading')
                  "
                >
                  {{ t('status.condition.' + c) }}
                </button>
              }
            </div>
          </div>

          <div>
            <span class="mb-1.5 block text-sm font-medium text-heading">{{ t('appraisal.options') }}</span>
            <div class="flex flex-wrap gap-2">
              @for (opt of catalog; track opt) {
                <button
                  type="button"
                  (click)="toggleOption(opt)"
                  [class]="
                    'focus-ring inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition ' +
                    (options().includes(opt)
                      ? 'border-brand-500 bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-400'
                      : 'border-themed text-muted hover:text-body')
                  "
                >
                  @if (options().includes(opt)) {
                    <app-icon name="check" [size]="12" [strokeWidth]="2.5" />
                  }
                  {{ opt }}
                </button>
              }
            </div>
          </div>

          @if (submittable()) {
            <button
              type="button"
              (click)="submit()"
              class="focus-ring flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-brand-500 text-sm font-medium text-white transition hover:bg-brand-600"
            >
              <app-icon name="calculator" [size]="16" />
              {{ submitLabel() || t('appraisal.cta') }}
            </button>
          }
        </div>
      </div>

      <dl-appraisal-breakdown [appraisal]="appraisal()" />
    </div>
  `,
})
export class TradeInFormComponent {
  /** Botão de gravar a avaliação; sem ele o formulário só estima. */
  readonly submittable = input(false);
  readonly submitLabel = input('');
  readonly submitted = output<TradeInSubmit>();

  protected store = inject(DealerService);
  private now = inject(NowService).attach();

  protected control = CONTROL;
  protected conditions = CONDITIONS;
  protected catalog = OPTION_CATALOG;
  protected Math = Math;

  private currentYear = computed(() => new Date(this.now()).getFullYear());

  protected modelId = signal(this.store.models()[0]?.id ?? 1);
  protected year = signal(new Date().getFullYear() - 5);
  protected km = signal(60000);
  protected condition = signal<Condition>('bom');
  protected options = signal<string[]>(['Ar-condicionado', 'Central multimídia']);

  protected years = computed(() => {
    const list: number[] = [];
    const current = this.currentYear();
    for (let y = current; y >= current - 20; y--) list.push(y);
    return list;
  });

  protected input = computed<TradeInInput>(() => ({
    modelId: this.modelId(),
    year: this.year(),
    km: this.km(),
    condition: this.condition(),
    options: this.options(),
  }));

  protected appraisal = computed(() =>
    appraise(this.input(), this.store.models(), this.store.rules(), this.now())
  );

  protected brandName(brandId: number) {
    return brandById(this.store.brands(), brandId)?.name ?? '';
  }

  toggleOption(opt: string) {
    this.options.update((list) => (list.includes(opt) ? list.filter((o) => o !== opt) : [...list, opt]));
  }

  submit() {
    this.submitted.emit({ appraisal: this.appraisal(), input: this.input() });
  }
}
