import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TranslocoModule } from '@jsverse/transloco';
import { usePageTitle } from '@app/core/page-title';
import { DriveSchedulerComponent } from '@app/components/dl/drive-scheduler.component';

@Component({
  selector: 'app-test-drive-page',
  standalone: true,
  imports: [TranslocoModule, DriveSchedulerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8" *transloco="let t">
      <header class="mb-6">
        <h1 class="text-title-sm font-bold text-heading">{{ t('drive.title') }}</h1>
        <p class="mt-1 text-sm text-muted">{{ t('drive.subtitle') }}</p>
      </header>

      <dl-drive-scheduler [initialVehicleId]="initialVehicleId" />
    </div>
  `,
})
export class TestDrivePageComponent {
  // A página do veículo manda o carro escolhido pelo state da navegação.
  protected initialVehicleId: number | undefined = (history.state as { vehicleId?: number } | null)?.vehicleId;

  constructor() {
    usePageTitle('drive.title');
  }
}
