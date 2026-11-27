import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { usePageTitle } from '@app/core/page-title';
import { AuthService } from '@app/core/services/auth.service';
import { UiService } from '@app/core/services/ui.service';
import { DealerService } from '@app/core/services/dealer.service';
import { STORE } from '@app/core/data/mock';
import { LANGUAGES } from '@app/core/transloco-loader';
import { formatCurrency, formatPercent } from '@app/lib/format';
import { activeLang } from '@app/lib/lang';
import { PageHeaderComponent } from '@app/components/app/page-header.component';
import { TabsComponent, type TabItem } from '@app/components/ui/tabs.component';
import { SwitchToggleComponent } from '@app/components/ui/switch-toggle.component';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { type Crumb } from '@app/components/ui/breadcrumb.component';
import { CommissionTableComponent } from '@app/components/dl/commission-table.component';

const CONTROL = 'focus-ring w-full rounded-lg border border-themed bg-transparent px-3 py-2.5 text-sm text-body';

type StoreKey = 'legalName' | 'address' | 'phone' | 'whatsapp' | 'email' | 'hours';

const STORE_FIELDS: { key: StoreKey; label: string }[] = [
  { key: 'legalName', label: 'settings.store.legalName' },
  { key: 'address', label: 'settings.store.address' },
  { key: 'phone', label: 'settings.store.phone' },
  { key: 'whatsapp', label: 'settings.store.whatsapp' },
  { key: 'email', label: 'settings.store.email' },
  { key: 'hours', label: 'settings.store.hours' },
];

@Component({
  selector: 'app-settings-page',
  standalone: true,
  imports: [
    FormsModule,
    TranslocoModule,
    PageHeaderComponent,
    TabsComponent,
    SwitchToggleComponent,
    IconComponent,
    CommissionTableComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div *transloco="let t">
      <app-page-header [title]="t('settings.title')" [subtitle]="t('settings.subtitle')" [crumbs]="crumbs()">
        <button
          type="button"
          (click)="save()"
          class="focus-ring flex h-11 items-center gap-2 rounded-lg bg-brand-500 px-5 text-sm font-medium text-white transition hover:bg-brand-600"
        >
          <app-icon name="check" [size]="16" />
          {{ t('common.save') }}
        </button>
      </app-page-header>

      <div class="surface-card rounded-2xl border p-5 md:p-6">
        <app-tabs [tabs]="tabs()" [value]="tab()" (onChange)="tab.set($event)">
          <!-- ---- Perfil ---- -->
          @if (tab() === 0) {
            <div class="grid gap-4 sm:grid-cols-2">
              <div>
                <label class="mb-1.5 block text-sm font-medium text-heading" for="p-name">
                  {{ t('settings.profile.name') }}
                </label>
                <input
                  id="p-name"
                  [ngModel]="auth.user()?.name ?? ''"
                  (ngModelChange)="auth.updateProfile({ name: $event })"
                  [class]="control"
                />
              </div>
              <div>
                <label class="mb-1.5 block text-sm font-medium text-heading" for="p-email">
                  {{ t('settings.profile.email') }}
                </label>
                <input
                  id="p-email"
                  type="email"
                  [ngModel]="auth.user()?.email ?? ''"
                  (ngModelChange)="auth.updateProfile({ email: $event })"
                  [class]="control"
                />
              </div>
              <div>
                <label class="mb-1.5 block text-sm font-medium text-heading" for="p-role">
                  {{ t('settings.profile.role') }}
                </label>
                <input
                  id="p-role"
                  [ngModel]="auth.user()?.role ?? ''"
                  (ngModelChange)="auth.updateProfile({ role: $event })"
                  [class]="control"
                />
              </div>
              <div>
                <label class="mb-1.5 block text-sm font-medium text-heading" for="p-store">
                  {{ t('settings.profile.store') }}
                </label>
                <input
                  id="p-store"
                  [ngModel]="auth.user()?.store ?? ''"
                  (ngModelChange)="auth.updateProfile({ store: $event })"
                  [class]="control"
                />
              </div>
            </div>
          }

          <!-- ---- Loja ---- -->
          @if (tab() === 1) {
            <div class="grid gap-4 sm:grid-cols-2">
              @for (field of storeFields; track field.key) {
                <div [class]="field.key === 'address' ? 'sm:col-span-2' : ''">
                  <label class="mb-1.5 block text-sm font-medium text-heading" [attr.for]="'s-' + field.key">
                    {{ t(field.label) }}
                  </label>
                  <input
                    [id]="'s-' + field.key"
                    [ngModel]="store()[field.key]"
                    (ngModelChange)="setStore(field.key, $event)"
                    [class]="control"
                  />
                </div>
              }
            </div>
          }

          <!-- ---- Regras ---- -->
          @if (tab() === 2) {
            <div class="space-y-5">
              <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label class="mb-1.5 block text-sm font-medium text-heading" for="r-rate">
                    {{ t('settings.rules.defaultMonthlyRate') }}
                  </label>
                  <input
                    id="r-rate"
                    type="number"
                    step="0.01"
                    [ngModel]="ratePct()"
                    (ngModelChange)="dealer.saveRules({ defaultMonthlyRate: +$event / 100 })"
                    [class]="control"
                  />
                </div>
                <div>
                  <label class="mb-1.5 block text-sm font-medium text-heading" for="r-down">
                    {{ t('settings.rules.minDownPct') }}
                  </label>
                  <input
                    id="r-down"
                    type="number"
                    step="1"
                    [ngModel]="minDownPct()"
                    (ngModelChange)="dealer.saveRules({ minDownPct: +$event / 100 })"
                    [class]="control"
                  />
                </div>
                <div>
                  <label class="mb-1.5 block text-sm font-medium text-heading" for="r-fee">
                    {{ t('settings.rules.registrationFee') }}
                  </label>
                  <input
                    id="r-fee"
                    type="number"
                    [ngModel]="dealer.rules().registrationFee"
                    (ngModelChange)="dealer.saveRules({ registrationFee: +$event })"
                    [class]="control"
                  />
                </div>
                <div>
                  <label class="mb-1.5 block text-sm font-medium text-heading" for="r-iof">
                    {{ t('settings.rules.iocPct') }}
                  </label>
                  <input
                    id="r-iof"
                    type="number"
                    step="0.01"
                    [ngModel]="iofPct()"
                    (ngModelChange)="dealer.saveRules({ iocPct: +$event / 100 })"
                    [class]="control"
                  />
                </div>
                <div>
                  <label class="mb-1.5 block text-sm font-medium text-heading" for="r-slow">
                    {{ t('settings.rules.slowStockDays') }}
                  </label>
                  <input
                    id="r-slow"
                    type="number"
                    [ngModel]="dealer.rules().slowStockDays"
                    (ngModelChange)="dealer.saveRules({ slowStockDays: +$event })"
                    [class]="control"
                  />
                </div>
                <div>
                  <label class="mb-1.5 block text-sm font-medium text-heading" for="r-dep">
                    {{ t('settings.rules.depreciationPerYear') }}
                  </label>
                  <input
                    id="r-dep"
                    type="number"
                    step="0.5"
                    [ngModel]="depreciationPct()"
                    (ngModelChange)="dealer.saveRules({ depreciationPerYear: +$event / 100 })"
                    [class]="control"
                  />
                </div>
                <div>
                  <label class="mb-1.5 block text-sm font-medium text-heading" for="r-km">
                    {{ t('settings.rules.kmPerYearRef') }}
                  </label>
                  <input
                    id="r-km"
                    type="number"
                    step="500"
                    [ngModel]="dealer.rules().kmPerYearRef"
                    (ngModelChange)="dealer.saveRules({ kmPerYearRef: +$event })"
                    [class]="control"
                  />
                </div>
                <div>
                  <label class="mb-1.5 block text-sm font-medium text-heading" for="r-kmadj">
                    {{ t('settings.rules.kmAdjustPer1000') }}
                  </label>
                  <input
                    id="r-kmadj"
                    type="number"
                    step="10"
                    [ngModel]="dealer.rules().kmAdjustPer1000"
                    (ngModelChange)="dealer.saveRules({ kmAdjustPer1000: +$event })"
                    [class]="control"
                  />
                </div>
              </div>

              <div class="rounded-xl border border-themed p-4 text-sm text-muted">
                {{ t('finance.minDown', { value: sampleDownText() }) }} · {{ t('finance.rate') }}
                {{ rateText() }} · {{ t('settings.rules.slowStockDays') }} {{ dealer.rules().slowStockDays }}
              </div>

              <dl-commission-table />
            </div>
          }

          <!-- ---- Preferências ---- -->
          @if (tab() === 3) {
            <div class="space-y-5">
              <div class="flex items-center justify-between gap-4 rounded-xl border border-themed p-4">
                <div>
                  <p class="text-sm font-medium text-heading">{{ t('settings.preferences.darkMode') }}</p>
                </div>
                <app-switch-toggle [checked]="ui.darkMode()" (changed)="ui.setDarkMode($event)" />
              </div>

              <div class="rounded-xl border border-themed p-4">
                <p class="mb-2 text-sm font-medium text-heading">{{ t('settings.preferences.language') }}</p>
                <div class="flex flex-wrap gap-2">
                  @for (language of languages; track language.code) {
                    <button
                      type="button"
                      (click)="changeLanguage(language.code)"
                      [class]="
                        'focus-ring inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-medium transition ' +
                        (currentLang() === language.code
                          ? 'border-brand-500 bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-400'
                          : 'border-themed text-body')
                      "
                    >
                      <span aria-hidden="true">{{ language.flag }}</span>
                      {{ language.label }}
                    </button>
                  }
                </div>
              </div>

              <div class="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-themed p-4">
                <p class="text-sm font-medium text-heading">{{ t('settings.preferences.cookies') }}</p>
                <button
                  type="button"
                  (click)="ui.openCookieBanner()"
                  class="focus-ring rounded-lg border border-themed px-4 py-2 text-sm font-medium text-body"
                >
                  {{ t('common.open') }}
                </button>
              </div>

              <div
                class="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-error-200 p-4 dark:border-error-500/30"
              >
                <div class="min-w-0">
                  <p class="text-sm font-medium text-heading">{{ t('settings.preferences.reset') }}</p>
                  <p class="mt-0.5 text-xs text-muted">{{ t('settings.preferences.resetHint') }}</p>
                </div>
                <button
                  type="button"
                  (click)="reset()"
                  class="focus-ring inline-flex items-center gap-2 rounded-lg border border-error-200 px-4 py-2 text-sm font-medium text-error-600 transition hover:bg-error-50 dark:border-error-500/30 dark:hover:bg-error-500/10"
                >
                  <app-icon name="refresh-cw" [size]="16" />
                  {{ t('settings.preferences.reset') }}
                </button>
              </div>
            </div>
          }
        </app-tabs>
      </div>
    </div>
  `,
})
export class SettingsPageComponent {
  protected auth = inject(AuthService);
  protected ui = inject(UiService);
  protected dealer = inject(DealerService);
  private transloco = inject(TranslocoService);
  private lang = activeLang();

  protected control = CONTROL;
  protected storeFields = STORE_FIELDS;
  protected languages = LANGUAGES;
  protected tab = signal(0);

  protected store = signal({
    legalName: STORE.legalName,
    address: STORE.address,
    phone: STORE.phone,
    whatsapp: STORE.whatsapp,
    email: STORE.email,
    hours: STORE.hours,
  });

  protected currentLang = computed(() => this.lang());

  protected crumbs = computed<Crumb[]>(() => {
    this.lang();
    return [
      { label: this.transloco.translate('appNav.dashboard'), href: '/app', icon: 'dashboard' },
      { label: this.transloco.translate('settings.title') },
    ];
  });

  protected tabs = computed<TabItem[]>(() => {
    this.lang();
    return [
      { label: this.transloco.translate('settings.tabs.profile'), icon: 'user' },
      { label: this.transloco.translate('settings.tabs.store'), icon: 'store' },
      { label: this.transloco.translate('settings.tabs.rules'), icon: 'calculator' },
      { label: this.transloco.translate('settings.tabs.preferences'), icon: 'settings' },
    ];
  });

  protected ratePct = computed(() => (this.dealer.rules().defaultMonthlyRate * 100).toFixed(2));
  protected minDownPct = computed(() => Math.round(this.dealer.rules().minDownPct * 100));
  protected iofPct = computed(() => (this.dealer.rules().iocPct * 100).toFixed(2));
  protected depreciationPct = computed(() => (this.dealer.rules().depreciationPerYear * 100).toFixed(1));

  protected sampleDownText = computed(() =>
    formatCurrency(100000 * this.dealer.rules().minDownPct, this.lang())
  );
  protected rateText = computed(() => formatPercent(this.dealer.rules().defaultMonthlyRate, this.lang()));

  constructor() {
    usePageTitle('settings.title');
  }

  setStore(key: StoreKey, value: string) {
    this.store.update((s) => ({ ...s, [key]: value }));
  }

  changeLanguage(code: string) {
    this.transloco.setActiveLang(code);
    try {
      localStorage.setItem('lang', code);
    } catch {}
  }

  save() {
    this.ui.notifySuccess(this.transloco.translate('settings.saved'));
  }

  reset() {
    this.dealer.reset();
    this.ui.notifySuccess(this.transloco.translate('settings.preferences.resetDone'));
  }
}
