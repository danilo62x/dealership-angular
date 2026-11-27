import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { TranslocoModule } from '@jsverse/transloco';
import { dlImage } from '@app/core/data/mock';
import { IconComponent } from '@app/components/ui/icon-base.component';

/** Galeria do veículo: foto grande e miniaturas clicáveis. */
@Component({
  selector: 'dl-vehicle-gallery',
  standalone: true,
  imports: [TranslocoModule, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div *transloco="let t">
      <div class="relative overflow-hidden rounded-2xl border border-themed">
        <img [src]="bigImage()" [alt]="alt()" class="aspect-[3/2] w-full object-cover" />
        @if (list().length > 1) {
          <button
            type="button"
            (click)="prev()"
            [attr.aria-label]="t('common.previous')"
            class="absolute left-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/85 text-gray-700 backdrop-blur transition hover:bg-white dark:bg-gray-900/80 dark:text-gray-100"
          >
            <app-icon name="chevron-left" [size]="18" />
          </button>
          <button
            type="button"
            (click)="next()"
            [attr.aria-label]="t('common.next')"
            class="absolute right-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/85 text-gray-700 backdrop-blur transition hover:bg-white dark:bg-gray-900/80 dark:text-gray-100"
          >
            <app-icon name="chevron-right" [size]="18" />
          </button>
          <span
            class="absolute bottom-3 right-3 rounded-full bg-gray-900/70 px-2.5 py-1 text-xs font-medium text-white"
          >
            {{ current() + 1 }}/{{ list().length }}
          </span>
        }
      </div>

      @if (list().length > 1) {
        <div class="no-scrollbar mt-3 flex gap-3 overflow-x-auto">
          @for (seed of list(); track seed; let i = $index) {
            <button
              type="button"
              (click)="index.set(i)"
              [attr.aria-label]="t('vehicle.gallery') + ' ' + (i + 1)"
              [class]="
                'shrink-0 overflow-hidden rounded-xl border-2 transition ' +
                (i === current() ? 'border-brand-500' : 'border-transparent opacity-70 hover:opacity-100')
              "
            >
              <img [src]="thumb(seed)" alt="" class="h-16 w-24 object-cover" />
            </button>
          }
        </div>
      }
    </div>
  `,
})
export class VehicleGalleryComponent {
  readonly seeds = input<string[]>([]);
  readonly alt = input('');

  protected index = signal(0);
  protected list = computed(() => (this.seeds().length ? this.seeds() : ['veiculo-sem-foto']));
  protected current = computed(() => Math.min(this.index(), this.list().length - 1));
  protected bigImage = computed(() => dlImage(this.list()[this.current()], 1200, 800));

  protected thumb(seed: string) {
    return dlImage(seed, 200, 150);
  }

  prev() {
    const list = this.list();
    this.index.set((this.current() - 1 + list.length) % list.length);
  }

  next() {
    const list = this.list();
    this.index.set((this.current() + 1) % list.length);
  }
}
