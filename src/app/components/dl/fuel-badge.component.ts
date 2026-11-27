import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { TranslocoModule } from '@jsverse/transloco';
import { IconComponent } from '@app/components/ui/icon-base.component';
import type { Fuel } from '@app/core/data/types';

const ICON: Record<Fuel, string> = {
  flex: 'fuel',
  gasolina: 'fuel',
  diesel: 'truck',
  hibrido: 'refresh-cw',
  eletrico: 'zap',
};

const TONE: Record<Fuel, string> = {
  flex: 'bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-500',
  gasolina: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300',
  diesel: 'bg-warning-50 text-warning-700 dark:bg-warning-500/15 dark:text-warning-500',
  hibrido: 'bg-blue-light-50 text-blue-light-700 dark:bg-blue-light-500/15 dark:text-blue-light-500',
  eletrico: 'bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-400',
};

/** Combustível com ícone — o dado mais consultado depois do preço. */
@Component({
  selector: 'dl-fuel-badge',
  standalone: true,
  imports: [TranslocoModule, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span
      [class]="'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ' + tone()"
      *transloco="let t"
    >
      <app-icon [name]="icon()" [size]="size()" [strokeWidth]="2.2" />
      {{ t('spec.fuel.' + fuel()) }}
    </span>
  `,
})
export class FuelBadgeComponent {
  readonly fuel = input.required<Fuel>();
  readonly size = input(12);

  protected icon = computed(() => ICON[this.fuel()]);
  protected tone = computed(() => TONE[this.fuel()]);
}
