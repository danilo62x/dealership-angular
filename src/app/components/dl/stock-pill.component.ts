import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { TranslocoModule } from '@jsverse/transloco';
import { BadgeComponent } from '@app/components/ui/badge.component';
import type { Condition, DealStage, DriveStatus, StockState } from '@app/core/data/types';

type Color = 'brand' | 'success' | 'warning' | 'error' | 'gray';

const STOCK_COLOR: Record<StockState, Color> = {
  disponivel: 'success',
  reservado: 'warning',
  vendido: 'gray',
  preparacao: 'brand',
};

const DEAL_COLOR: Record<DealStage, Color> = {
  contato: 'gray',
  proposta: 'brand',
  negociacao: 'warning',
  aprovada: 'success',
  perdida: 'error',
};

const DRIVE_COLOR: Record<DriveStatus, Color> = {
  agendado: 'brand',
  realizado: 'success',
  cancelado: 'gray',
  faltou: 'error',
};

const CONDITION_COLOR: Record<Condition, Color> = {
  excelente: 'success',
  bom: 'brand',
  regular: 'warning',
  ruim: 'error',
};

/** Situação do veículo no estoque — é ela que decide a vitrine. */
@Component({
  selector: 'dl-stock-pill',
  standalone: true,
  imports: [TranslocoModule, BadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-badge [color]="color()" [dot]="true" *transloco="let t">{{ t('status.stock.' + state()) }}</app-badge>
  `,
})
export class StockPillComponent {
  readonly state = input.required<StockState>();
  protected color = computed(() => STOCK_COLOR[this.state()]);
}

@Component({
  selector: 'dl-deal-stage-pill',
  standalone: true,
  imports: [TranslocoModule, BadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-badge [color]="color()" [dot]="true" *transloco="let t">{{ t('status.deal.' + stage()) }}</app-badge>
  `,
})
export class DealStagePillComponent {
  readonly stage = input.required<DealStage>();
  protected color = computed(() => DEAL_COLOR[this.stage()]);
}

@Component({
  selector: 'dl-drive-status-pill',
  standalone: true,
  imports: [TranslocoModule, BadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-badge [color]="color()" [dot]="true" *transloco="let t">{{ t('status.drive.' + status()) }}</app-badge>
  `,
})
export class DriveStatusPillComponent {
  readonly status = input.required<DriveStatus>();
  protected color = computed(() => DRIVE_COLOR[this.status()]);
}

@Component({
  selector: 'dl-condition-pill',
  standalone: true,
  imports: [TranslocoModule, BadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-badge [color]="color()" *transloco="let t">{{ t('status.condition.' + condition()) }}</app-badge>
  `,
})
export class ConditionPillComponent {
  readonly condition = input.required<Condition>();
  protected color = computed(() => CONDITION_COLOR[this.condition()]);
}
