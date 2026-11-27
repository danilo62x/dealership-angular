import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { IconComponent } from '@app/components/ui/icon-base.component';

type Accent = 'brand' | 'success' | 'warning' | 'error' | 'info';

const BG: Record<Accent, string> = {
  brand: 'bg-brand-50 dark:bg-brand-500/15',
  success: 'bg-success-50 dark:bg-success-500/15',
  warning: 'bg-warning-50 dark:bg-warning-500/15',
  error: 'bg-error-50 dark:bg-error-500/15',
  info: 'bg-blue-light-50 dark:bg-blue-light-500/15',
};

const FG: Record<Accent, string> = {
  brand: 'text-brand-500',
  success: 'text-success-600',
  warning: 'text-warning-600',
  error: 'text-error-500',
  info: 'text-blue-light-500',
};

@Component({
  selector: 'dl-kpi-card',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="surface-card rounded-2xl border p-5 shadow-theme-sm">
      <div class="flex items-start justify-between gap-3">
        <span [class]="'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ' + bg()">
          <app-icon [name]="icon()" [size]="20" [class]="fg()" />
        </span>
        @if (trend()) {
          <span
            [class]="
              'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ' +
              (trend() === 'up'
                ? 'bg-success-50 text-success-600 dark:bg-success-500/15 dark:text-success-500'
                : 'bg-error-50 text-error-600 dark:bg-error-500/15 dark:text-error-500')
            "
          >
            <app-icon [name]="trend() === 'up' ? 'arrow-up' : 'arrow-down'" [size]="12" [strokeWidth]="2.5" />
            {{ trendValue() }}
          </span>
        }
      </div>
      <p class="mt-4 text-sm text-muted">{{ title() }}</p>
      <p class="mt-1 text-2xl font-bold text-heading">{{ value() }}</p>
      @if (hint()) {
        <p class="mt-1 text-xs text-muted">{{ hint() }}</p>
      }
    </div>
  `,
})
export class KpiCardComponent {
  readonly title = input('');
  readonly value = input<string | number>('');
  readonly hint = input<string | undefined>(undefined);
  readonly icon = input('');
  readonly accent = input<Accent>('brand');
  readonly trend = input<'up' | 'down' | undefined>(undefined);
  readonly trendValue = input<string | undefined>(undefined);

  protected bg = computed(() => BG[this.accent()]);
  protected fg = computed(() => FG[this.accent()]);
}
