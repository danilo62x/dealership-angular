import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { usePageTitle } from '@app/core/page-title';
import { activeLang } from '@app/lib/lang';
import { PageHeaderComponent } from '@app/components/app/page-header.component';
import { type Crumb } from '@app/components/ui/breadcrumb.component';
import { DealBoardComponent } from '@app/components/dl/deal-board.component';

@Component({
  selector: 'app-deals-page',
  standalone: true,
  imports: [TranslocoModule, PageHeaderComponent, DealBoardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div *transloco="let t">
      <app-page-header [title]="t('deals.title')" [subtitle]="t('deals.subtitle')" [crumbs]="crumbs()" />
      <dl-deal-board />
    </div>
  `,
})
export class DealsPageComponent {
  private transloco = inject(TranslocoService);
  private lang = activeLang();

  protected crumbs = computed<Crumb[]>(() => {
    this.lang();
    return [
      { label: this.transloco.translate('appNav.dashboard'), href: '/app', icon: 'dashboard' },
      { label: this.transloco.translate('deals.title') },
    ];
  });

  constructor() {
    usePageTitle('deals.title');
  }
}
