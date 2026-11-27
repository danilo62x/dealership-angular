import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  // Autenticação (layout em branco) — casada antes dos shells de layout
  {
    path: 'login',
    loadComponent: () => import('./pages/public/login.component').then((m) => m.LoginPageComponent),
  },
  {
    path: 'registro',
    loadComponent: () => import('./pages/public/register.component').then((m) => m.RegisterPageComponent),
  },

  // Área do showroom (guardada, layout com sidebar)
  {
    path: 'app',
    canActivate: [authGuard],
    loadComponent: () => import('./components/layout/app-layout.component').then((m) => m.AppLayoutComponent),
    children: [
      {
        path: '',
        pathMatch: 'full',
        loadComponent: () => import('./pages/app/dashboard.component').then((m) => m.DashboardPageComponent),
      },
      {
        path: 'estoque',
        loadComponent: () => import('./pages/app/stock-admin.component').then((m) => m.StockAdminPageComponent),
      },
      {
        path: 'veiculo/:id',
        loadComponent: () => import('./pages/app/vehicle-admin.component').then((m) => m.VehicleAdminPageComponent),
      },
      {
        path: 'propostas',
        loadComponent: () => import('./pages/app/deals.component').then((m) => m.DealsPageComponent),
      },
      {
        path: 'proposta/:id',
        loadComponent: () => import('./pages/app/deal.component').then((m) => m.DealPageComponent),
      },
      {
        path: 'test-drives',
        loadComponent: () => import('./pages/app/drives.component').then((m) => m.DrivesPageComponent),
      },
      {
        path: 'avaliacoes',
        loadComponent: () => import('./pages/app/appraisals.component').then((m) => m.AppraisalsPageComponent),
      },
      {
        path: 'clientes',
        loadComponent: () => import('./pages/app/customers.component').then((m) => m.CustomersPageComponent),
      },
      {
        path: 'vendedores',
        loadComponent: () => import('./pages/app/sellers.component').then((m) => m.SellersPageComponent),
      },
      {
        path: 'configuracoes',
        loadComponent: () => import('./pages/app/settings.component').then((m) => m.SettingsPageComponent),
      },
    ],
  },

  // Site público
  {
    path: '',
    loadComponent: () => import('./components/layout/public-layout.component').then((m) => m.PublicLayoutComponent),
    children: [
      {
        path: '',
        pathMatch: 'full',
        loadComponent: () => import('./pages/public/home.component').then((m) => m.HomePageComponent),
      },
      {
        path: 'estoque',
        loadComponent: () => import('./pages/public/stock.component').then((m) => m.StockPageComponent),
      },
      {
        path: 'veiculo/:slug',
        loadComponent: () => import('./pages/public/vehicle.component').then((m) => m.VehiclePageComponent),
      },
      {
        path: 'financiamento',
        loadComponent: () => import('./pages/public/finance.component').then((m) => m.FinancePageComponent),
      },
      {
        path: 'test-drive',
        loadComponent: () => import('./pages/public/test-drive.component').then((m) => m.TestDrivePageComponent),
      },
      {
        path: 'vender-meu-carro',
        loadComponent: () => import('./pages/public/sell-car.component').then((m) => m.SellCarPageComponent),
      },
    ],
  },

  // 404
  {
    path: '**',
    loadComponent: () => import('./pages/app/not-found.component').then((m) => m.NotFoundPageComponent),
  },
];
