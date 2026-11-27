import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { DealerService } from '@app/core/services/dealer.service';
import { modelById, yearLabel } from '@app/core/data/query';
import { formatNumber } from '@app/lib/format';
import { activeLang } from '@app/lib/lang';
import { IconComponent } from '@app/components/ui/icon-base.component';
import type { Vehicle } from '@app/core/data/types';

interface SpecRow {
  icon: string;
  label: string;
  value: string;
}

/** Ficha técnica em grade — cada linha vem do veículo, nada é escrito à mão. */
@Component({
  selector: 'dl-spec-grid',
  standalone: true,
  imports: [TranslocoModule, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dl class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" *transloco="let t">
      @for (row of rows(); track row.label) {
        <div class="rounded-xl border border-themed p-3.5">
          <dt class="flex items-center gap-1.5 text-xs text-muted">
            <app-icon [name]="row.icon" [size]="14" />
            {{ row.label }}
          </dt>
          <dd class="mt-1 text-sm font-semibold text-heading">{{ row.value }}</dd>
        </div>
      }
    </dl>
  `,
})
export class SpecGridComponent {
  readonly vehicle = input.required<Vehicle>();

  private store = inject(DealerService);
  private transloco = inject(TranslocoService);
  private lang = activeLang();

  protected rows = computed<SpecRow[]>(() => {
    const t = (key: string) => this.transloco.translate(key);
    const lang = this.lang();
    const vehicle = this.vehicle();
    const model = modelById(this.store.models(), vehicle.modelId);

    return [
      { icon: 'calendar', label: t('vehicle.year'), value: yearLabel(vehicle) },
      { icon: 'gauge', label: t('vehicle.km'), value: `${formatNumber(vehicle.km, lang)} km` },
      {
        icon: 'settings',
        label: t('vehicle.transmission'),
        value: t(`spec.transmission.${vehicle.transmission}`),
      },
      { icon: 'fuel', label: t('vehicle.fuel'), value: t(`spec.fuel.${vehicle.fuel}`) },
      { icon: 'palette', label: t('vehicle.color'), value: vehicle.color },
      { icon: 'grid', label: t('vehicle.doors'), value: String(vehicle.doors) },
      {
        icon: 'car',
        label: t('vehicle.category'),
        value: model ? t(`spec.category.${model.category}`) : '—',
      },
      { icon: 'barcode', label: t('vehicle.plateEnd'), value: vehicle.plateEnd },
    ];
  });
}
