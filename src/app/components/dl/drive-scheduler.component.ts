import { ChangeDetectionStrategy, Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { DealerService } from '@app/core/services/dealer.service';
import { UiService } from '@app/core/services/ui.service';
import { dayKey, dlImage } from '@app/core/data/mock';
import {
  availableStock,
  customerById,
  driveConflict,
  sellerById,
  vehicleById,
  vehicleLabel,
} from '@app/core/data/query';
import { formatDate } from '@app/lib/format';
import { activeLang } from '@app/lib/lang';
import { IconComponent } from '@app/components/ui/icon-base.component';
import type { DriveConflict, TestDrive, Vehicle } from '@app/core/data/types';

const SLOTS = ['09:00', '10:00', '11:00', '14:00', '15:00', '16:00', '17:00'];
const DAYS_AHEAD = 10;
const CONTROL = 'focus-ring w-full rounded-lg border border-themed bg-transparent px-3 py-2.5 text-sm text-body';

const plusHour = (from: string) => `${String(Number(from.slice(0, 2)) + 1).padStart(2, '0')}:${from.slice(3)}`;

interface DayVm {
  offset: number;
  hint: string;
  label: string;
}

interface SlotVm {
  from: string;
  busy: boolean;
}

interface ShowcaseVm {
  vehicle: Vehicle;
  label: string;
  image: string;
}

/**
 * Agendamento em três passos. O horário só é aceito quando está livre para o
 * VEÍCULO e para o VENDEDOR — e a recusa diz qual dos dois bateu, separado da
 * recusa por CNH.
 */
@Component({
  selector: 'dl-drive-scheduler',
  standalone: true,
  imports: [FormsModule, TranslocoModule, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div *transloco="let t">
      @if (booked(); as drive) {
        <div class="surface-card rounded-2xl border p-6 text-center md:p-8">
          <span
            class="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-success-50 text-success-600 dark:bg-success-500/15"
          >
            <app-icon name="check-circle" [size]="30" />
          </span>
          <h3 class="mt-5 text-lg font-semibold text-heading">
            {{ t('drive.success', { date: dayText(drive.date), time: drive.from }) }}
          </h3>
          <dl class="mx-auto mt-6 max-w-sm space-y-2.5 text-left text-sm">
            <div class="flex items-center justify-between gap-3 border-t border-themed pt-2.5">
              <dt class="text-muted">{{ t('common.vehicle') }}</dt>
              <dd class="font-medium text-heading">{{ vehicleName(drive.vehicleId) }}</dd>
            </div>
            <div class="flex items-center justify-between gap-3 border-t border-themed pt-2.5">
              <dt class="text-muted">{{ t('common.seller') }}</dt>
              <dd class="font-medium text-heading">{{ sellerName(drive.sellerId) }}</dd>
            </div>
            <div class="flex items-center justify-between gap-3 border-t border-themed pt-2.5">
              <dt class="text-muted">{{ t('common.customer') }}</dt>
              <dd class="font-medium text-heading">{{ customerName(drive.customerId) }}</dd>
            </div>
          </dl>
        </div>
      } @else {
        <div class="space-y-5">
          <!-- ---- Passos ---- -->
          <ol class="grid gap-3 sm:grid-cols-3">
            @for (label of stepLabels(); track label; let i = $index) {
              <li
                [class]="
                  'flex items-center gap-3 rounded-xl border p-3.5 ' +
                  (step() === i ? 'border-brand-500 bg-brand-50 dark:bg-brand-500/10' : 'border-themed')
                "
              >
                <span
                  [class]="
                    'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-sm font-bold ' +
                    (step() >= i ? 'bg-brand-500 text-white' : 'bg-gray-100 text-gray-500 dark:bg-gray-800')
                  "
                >
                  {{ i + 1 }}
                </span>
                <span class="text-sm font-medium text-heading">{{ label }}</span>
              </li>
            }
          </ol>

          <div class="surface-card rounded-2xl border p-5 md:p-6">
            <!-- ---- 1. Veículo ---- -->
            @if (step() === 0) {
              <div>
                <h3 class="font-semibold text-heading">{{ t('drive.chooseVehicle') }}</h3>
                <div class="mt-4 grid max-h-96 gap-3 overflow-y-auto sm:grid-cols-2">
                  @for (row of showcase(); track row.vehicle.id) {
                    <button
                      type="button"
                      (click)="vehicleId.set(row.vehicle.id)"
                      [class]="
                        'flex items-center gap-3 rounded-xl border p-3 text-left transition ' +
                        (vehicleId() === row.vehicle.id
                          ? 'border-brand-500 bg-brand-50 dark:bg-brand-500/10'
                          : 'border-themed hover:border-brand-300')
                      "
                    >
                      <img
                        [src]="row.image"
                        alt=""
                        loading="lazy"
                        class="h-12 w-16 shrink-0 rounded-lg object-cover"
                      />
                      <span class="min-w-0">
                        <span class="block truncate text-sm font-medium text-heading">{{ row.label }}</span>
                        <span class="block text-xs text-muted">{{ row.vehicle.modelYear }}</span>
                      </span>
                    </button>
                  }
                </div>
                <button
                  type="button"
                  (click)="step.set(1)"
                  class="focus-ring mt-5 flex h-11 items-center gap-2 rounded-lg bg-brand-500 px-5 text-sm font-medium text-white transition hover:bg-brand-600"
                >
                  {{ t('drive.nextStep') }}
                  <app-icon name="arrow-right" [size]="16" />
                </button>
              </div>
            }

            <!-- ---- 2. Dia, vendedor e horário ---- -->
            @if (step() === 1) {
              <div class="space-y-5">
                <div>
                  <label class="mb-1.5 block text-sm font-medium text-heading" for="dr-seller">
                    {{ t('drive.chooseSeller') }}
                  </label>
                  <select
                    id="dr-seller"
                    [ngModel]="sellerId()"
                    (ngModelChange)="sellerId.set(+$event)"
                    [class]="control"
                  >
                    @for (s of store.sellers(); track s.id) {
                      <option [value]="s.id">{{ s.name }}</option>
                    }
                  </select>
                </div>

                <div>
                  <span class="mb-1.5 block text-sm font-medium text-heading">{{ t('drive.chooseDay') }}</span>
                  <div class="no-scrollbar flex gap-2 overflow-x-auto pb-1">
                    @for (day of days(); track day.offset) {
                      <button
                        type="button"
                        (click)="dayOffset.set(day.offset)"
                        [class]="
                          'shrink-0 rounded-xl border px-3.5 py-2.5 text-center transition ' +
                          (dayOffset() === day.offset
                            ? 'border-brand-500 bg-brand-500 text-white'
                            : 'border-themed text-body')
                        "
                      >
                        <span class="block text-xs opacity-80">{{ day.hint }}</span>
                        <span class="block text-sm font-semibold">{{ day.label }}</span>
                      </button>
                    }
                  </div>
                </div>

                <div>
                  <span class="mb-1.5 block text-sm font-medium text-heading">{{ t('drive.chooseSlot') }}</span>
                  <div class="flex flex-wrap gap-2">
                    @for (s of slotStates(); track s.from) {
                      <button
                        type="button"
                        [disabled]="s.busy"
                        (click)="slot.set(s.from)"
                        [title]="s.busy ? t('drive.slotTaken') : ''"
                        [class]="
                          'focus-ring rounded-lg border px-3.5 py-2 text-sm font-medium transition ' +
                          (s.busy
                            ? 'cursor-not-allowed border-themed text-muted line-through opacity-50'
                            : slot() === s.from
                              ? 'border-brand-500 bg-brand-500 text-white'
                              : 'border-themed text-body hover:text-heading')
                        "
                      >
                        {{ s.from }}
                      </button>
                    }
                  </div>
                  @if (noSlots()) {
                    <p class="mt-2 text-xs text-error-600 dark:text-error-500">{{ t('drive.noSlots') }}</p>
                  }
                </div>

                <!-- Aviso ao vivo: os dois choques aparecem separados. -->
                @if (liveClash().vehicle || liveClash().seller) {
                  <div
                    class="rounded-xl border border-warning-200 bg-warning-50 p-3.5 text-sm dark:border-warning-500/30 dark:bg-warning-500/10"
                  >
                    @if (liveClash().vehicle; as clash) {
                      <p class="flex items-start gap-2 text-warning-700 dark:text-warning-500">
                        <app-icon name="car" [size]="15" class="mt-0.5" />
                        {{ t('drive.conflictVehicle', { time: clash.from + '–' + clash.to }) }}
                      </p>
                    }
                    @if (liveClash().seller; as clash) {
                      <p class="mt-1.5 flex items-start gap-2 text-warning-700 dark:text-warning-500">
                        <app-icon name="user" [size]="15" class="mt-0.5" />
                        {{ t('drive.conflictSeller', { name: sellerName(clash.sellerId) }) }}
                      </p>
                    }
                  </div>
                } @else {
                  <p class="flex items-center gap-2 text-sm text-success-600 dark:text-success-500">
                    <app-icon name="check-circle" [size]="15" />
                    {{ t('drive.bothFree') }}
                  </p>
                }

                <div class="flex flex-wrap gap-3">
                  <button
                    type="button"
                    (click)="step.set(0)"
                    class="focus-ring flex h-11 items-center rounded-lg border border-themed px-5 text-sm font-medium text-body"
                  >
                    {{ t('drive.back') }}
                  </button>
                  <button
                    type="button"
                    (click)="step.set(2)"
                    class="focus-ring flex h-11 items-center gap-2 rounded-lg bg-brand-500 px-5 text-sm font-medium text-white transition hover:bg-brand-600"
                  >
                    {{ t('drive.nextStep') }}
                    <app-icon name="arrow-right" [size]="16" />
                  </button>
                </div>
              </div>
            }

            <!-- ---- 3. Dados e CNH ---- -->
            @if (step() === 2) {
              <div class="space-y-4">
                <div class="rounded-xl border border-themed p-3.5 text-sm">
                  <p class="font-medium text-heading">{{ vehicleName(vehicleId()) }}</p>
                  <p class="text-xs text-muted">
                    {{ dayText(date()) }} · {{ slot() }}–{{ slotEnd() }} · {{ sellerName(sellerId()) }}
                  </p>
                </div>

                <div class="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label class="mb-1.5 block text-sm font-medium text-heading" for="dr-name">
                      {{ t('drive.yourName') }}
                    </label>
                    <input id="dr-name" [ngModel]="name()" (ngModelChange)="name.set($event)" [class]="control" />
                  </div>
                  <div>
                    <label class="mb-1.5 block text-sm font-medium text-heading" for="dr-phone">
                      {{ t('drive.yourPhone') }}
                    </label>
                    <input id="dr-phone" [ngModel]="phone()" (ngModelChange)="phone.set($event)" [class]="control" />
                  </div>
                  <div>
                    <label class="mb-1.5 block text-sm font-medium text-heading" for="dr-email">
                      {{ t('drive.yourEmail') }}
                    </label>
                    <input
                      id="dr-email"
                      type="email"
                      [ngModel]="email()"
                      (ngModelChange)="email.set($event)"
                      [class]="control"
                    />
                  </div>
                  <div>
                    <label class="mb-1.5 block text-sm font-medium text-heading" for="dr-cnh">
                      {{ t('drive.cnh') }}
                    </label>
                    <input
                      id="dr-cnh"
                      type="date"
                      [ngModel]="cnhUntil()"
                      (ngModelChange)="cnhUntil.set($event)"
                      [class]="control"
                    />
                    <p class="mt-1 text-xs text-muted">{{ t('drive.cnhHint') }}</p>
                  </div>
                </div>

                @if (conflict()?.vehicle || conflict()?.seller || cnhRefused()) {
                  <div
                    class="rounded-xl border border-error-200 bg-error-50 p-4 text-sm dark:border-error-500/30 dark:bg-error-500/10"
                  >
                    <p class="font-semibold text-error-700 dark:text-error-500">{{ t('drive.refusedTitle') }}</p>
                    <ul class="mt-2 space-y-1.5 text-error-600 dark:text-error-500">
                      @if (conflict()?.vehicle; as clash) {
                        <li class="flex items-start gap-2">
                          <app-icon name="car" [size]="15" class="mt-0.5" />
                          {{ t('drive.conflictVehicle', { time: clash.from + '–' + clash.to }) }}
                        </li>
                      }
                      @if (conflict()?.seller; as clash) {
                        <li class="flex items-start gap-2">
                          <app-icon name="user" [size]="15" class="mt-0.5" />
                          {{ t('drive.conflictSeller', { name: sellerName(clash.sellerId) }) }}
                        </li>
                      }
                      @if (cnhRefused()) {
                        <li class="flex items-start gap-2">
                          <app-icon name="ban" [size]="15" class="mt-0.5" />
                          {{ t('drive.conflictCnh') }}
                        </li>
                      }
                    </ul>
                  </div>
                }

                <div class="flex flex-wrap gap-3">
                  <button
                    type="button"
                    (click)="step.set(1)"
                    class="focus-ring flex h-11 items-center rounded-lg border border-themed px-5 text-sm font-medium text-body"
                  >
                    {{ t('drive.back') }}
                  </button>
                  <button
                    type="button"
                    (click)="submit()"
                    class="focus-ring flex h-11 items-center gap-2 rounded-lg bg-brand-500 px-5 text-sm font-medium text-white transition hover:bg-brand-600"
                  >
                    <app-icon name="calendar" [size]="16" />
                    {{ t('drive.confirm') }}
                  </button>
                </div>
              </div>
            }
          </div>
        </div>
      }
    </div>
  `,
})
export class DriveSchedulerComponent implements OnInit {
  readonly initialVehicleId = input<number | undefined>(undefined);

  protected store = inject(DealerService);
  private ui = inject(UiService);
  private transloco = inject(TranslocoService);
  private lang = activeLang();

  protected control = CONTROL;

  protected step = signal(0);
  protected vehicleId = signal(0);
  protected sellerId = signal(this.store.sellers()[0]?.id ?? 0);
  protected dayOffset = signal(1);
  protected slot = signal('10:00');

  protected name = signal('');
  protected email = signal('');
  protected phone = signal('');
  protected cnhUntil = signal('');

  protected conflict = signal<DriveConflict | null>(null);
  protected cnhRefused = signal(false);
  protected booked = signal<TestDrive | null>(null);

  protected showcase = computed<ShowcaseVm[]>(() => {
    const models = this.store.models();
    const brands = this.store.brands();
    return availableStock(this.store.vehicles())
      .filter((v) => v.state === 'disponivel')
      .slice(0, 24)
      .map((vehicle) => ({
        vehicle,
        label: vehicleLabel(models, brands, vehicle),
        image: dlImage(vehicle.photoSeeds[0] ?? vehicle.slug, 160, 120),
      }));
  });

  protected date = computed(() => dayKey(this.dayOffset()));
  protected slotEnd = computed(() => plusHour(this.slot()));

  protected stepLabels = computed(() => [
    this.transloco.translate('drive.step1'),
    this.transloco.translate('drive.step2'),
    this.transloco.translate('drive.step3'),
  ]);

  protected days = computed<DayVm[]>(() => {
    const lang = this.lang();
    return Array.from({ length: DAYS_AHEAD }, (_, offset) => ({
      offset,
      hint:
        offset === 0
          ? this.transloco.translate('common.today')
          : offset === 1
            ? this.transloco.translate('common.tomorrow')
            : '',
      label: formatDate(`${dayKey(offset)}T12:00:00`, lang),
    }));
  });

  /** Choques do slot escolhido, calculados ao vivo enquanto o visitante escolhe. */
  protected liveClash = computed<DriveConflict>(() =>
    driveConflict(
      {
        vehicleId: this.vehicleId(),
        sellerId: this.sellerId(),
        customerId: 0,
        date: this.date(),
        from: this.slot(),
        to: plusHour(this.slot()),
      },
      this.store.drives()
    )
  );

  protected slotStates = computed<SlotVm[]>(() => {
    const drives = this.store.drives();
    const vehicleId = this.vehicleId();
    const sellerId = this.sellerId();
    const date = this.date();
    return SLOTS.map((from) => {
      const clash = driveConflict(
        { vehicleId, sellerId, customerId: 0, date, from, to: plusHour(from) },
        drives
      );
      return { from, busy: Boolean(clash.vehicle || clash.seller) };
    });
  });

  protected noSlots = computed(() => this.slotStates().every((s) => s.busy));

  // As entradas só existem depois da construção: o veículo vindo da página do
  // carro define o passo inicial aqui, não no construtor (NG0950).
  ngOnInit() {
    const initial = this.initialVehicleId();
    const first = this.showcase()[0]?.vehicle.id ?? 0;
    this.vehicleId.set(initial ?? first);
    this.step.set(initial ? 1 : 0);
  }

  protected dayText(date: string) {
    return formatDate(`${date}T12:00:00`, this.lang());
  }

  protected vehicleName(id: number) {
    const vehicle = vehicleById(this.store.vehicles(), id);
    return vehicle ? vehicleLabel(this.store.models(), this.store.brands(), vehicle) : '—';
  }

  protected sellerName(id: number) {
    return sellerById(this.store.sellers(), id)?.name ?? '—';
  }

  protected customerName(id: number) {
    return customerById(this.store.customers(), id)?.name ?? '—';
  }

  submit() {
    this.conflict.set(null);
    this.cnhRefused.set(false);

    const customer = this.store.saveCustomer({
      name: this.name() || 'Visitante',
      email: this.email(),
      phone: this.phone(),
      cnhUntil: this.cnhUntil() ? new Date(`${this.cnhUntil()}T12:00:00`).toISOString() : null,
    });

    const result = this.store.scheduleDrive({
      vehicleId: this.vehicleId(),
      customerId: customer.id,
      sellerId: this.sellerId(),
      date: this.date(),
      from: this.slot(),
      to: plusHour(this.slot()),
    });

    if (result.ok && result.drive) {
      this.booked.set(result.drive);
      this.ui.notify(
        this.transloco.translate('drive.success', { date: this.dayText(this.date()), time: this.slot() }),
        'success'
      );
      return;
    }

    this.conflict.set({ vehicle: result.vehicleClash, seller: result.sellerClash });
    this.cnhRefused.set(!result.cnhOk);
  }
}
