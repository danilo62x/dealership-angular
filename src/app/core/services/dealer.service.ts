import { Injectable, effect, signal } from '@angular/core';
import { RULES, seedData, slugify } from '../data/mock';
import { cnhValid, customerById, driveConflict, modelById, vehicleById } from '../data/query';
import type {
  Brand,
  Customer,
  Deal,
  DealStage,
  Model,
  Rules,
  Seller,
  StockState,
  TestDrive,
  TradeIn,
  Vehicle,
} from '../data/types';

const STORAGE_KEY = 'dl-data';

/**
 * A semente nasce com datas relativas a hoje. Se a demonstração ficar guardada
 * no navegador por dias, a agenda de test-drive e o funil de 90 dias saem do
 * lugar — por isso a base é refeita depois de algumas horas.
 */
const SEED_TTL_MS = 6 * 3_600_000;

const nextId = (list: { id: number }[]) => (list.length ? Math.max(...list.map((i) => i.id)) + 1 : 1);

export interface DriveRequest {
  vehicleId: number;
  customerId: number;
  sellerId: number;
  date: string;
  from: string;
  to: string;
}

/**
 * O agendamento devolve os três motivos de recusa separados: a agenda do
 * veículo, a agenda do vendedor e a CNH. A tela mostra qual deles bateu.
 */
export interface DriveResult {
  ok: boolean;
  cnhOk: boolean;
  vehicleClash?: TestDrive;
  sellerClash?: TestDrive;
  drive?: TestDrive;
}

interface Persisted {
  brands: Brand[];
  models: Model[];
  vehicles: Vehicle[];
  customers: Customer[];
  sellers: Seller[];
  deals: Deal[];
  tradeIns: TradeIn[];
  drives: TestDrive[];
  rules: Rules;
  seededAt: number;
}

function load(): Persisted {
  const fresh = seedData();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { state?: Partial<Persisted> } & Partial<Persisted>;
      const s = (parsed.state ?? parsed) as Partial<Persisted>;
      // Semente velha = agenda e funil fora do lugar: melhor recomeçar.
      if (s.seededAt && Date.now() - s.seededAt <= SEED_TTL_MS) {
        return { ...fresh, ...s } as Persisted;
      }
    }
  } catch {}
  return fresh;
}

@Injectable({ providedIn: 'root' })
export class DealerService {
  private initial = load();

  readonly brands = signal<Brand[]>(this.initial.brands);
  readonly models = signal<Model[]>(this.initial.models);
  readonly vehicles = signal<Vehicle[]>(this.initial.vehicles);
  readonly customers = signal<Customer[]>(this.initial.customers);
  readonly sellers = signal<Seller[]>(this.initial.sellers);
  readonly deals = signal<Deal[]>(this.initial.deals);
  readonly tradeIns = signal<TradeIn[]>(this.initial.tradeIns);
  readonly drives = signal<TestDrive[]>(this.initial.drives);
  readonly rules = signal<Rules>(this.initial.rules);
  readonly seededAt = signal(this.initial.seededAt);

  constructor() {
    effect(() => {
      try {
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({
            brands: this.brands(),
            models: this.models(),
            vehicles: this.vehicles(),
            customers: this.customers(),
            sellers: this.sellers(),
            deals: this.deals(),
            tradeIns: this.tradeIns(),
            drives: this.drives(),
            rules: this.rules(),
            seededAt: this.seededAt(),
          })
        );
      } catch {}
    });
  }

  // ---- estoque ------------------------------------------------------------

  saveVehicle(patch: Partial<Vehicle> & { id?: number }): Vehicle {
    const list = this.vehicles();
    if (patch.id) {
      const updated = list.map((v) => (v.id === patch.id ? { ...v, ...patch } : v));
      this.vehicles.set(updated);
      return updated.find((v) => v.id === patch.id)!;
    }

    const id = nextId(list);
    const model = modelById(this.models(), patch.modelId ?? this.models()[0].id);
    const brand = this.brands().find((b) => b.id === model?.brandId);
    const version = patch.version ?? 'Padrão';
    const modelYear = patch.modelYear ?? patch.year ?? new Date().getFullYear();
    const slug = `${brand?.slug ?? 'veiculo'}-${slugify(model?.name ?? 'modelo')}-${slugify(version)}-${modelYear}-${id}`;

    const created: Vehicle = {
      id,
      slug,
      modelId: model?.id ?? 1,
      version,
      year: patch.year ?? modelYear,
      modelYear,
      km: patch.km ?? 0,
      color: patch.color ?? 'Branco',
      plateEnd: patch.plateEnd ?? '0',
      transmission: patch.transmission ?? 'manual',
      fuel: patch.fuel ?? 'flex',
      doors: patch.doors ?? 4,
      options: patch.options ?? [],
      photoSeeds: patch.photoSeeds ?? [`${slug}-a`, `${slug}-b`, `${slug}-c`],
      acquisitionCost: patch.acquisitionCost ?? 0,
      prepCost: patch.prepCost ?? 0,
      price: patch.price ?? 0,
      state: patch.state ?? 'preparacao',
      // A entrada define o início da contagem de dias em estoque.
      arrivedAt: patch.arrivedAt ?? new Date().toISOString(),
      soldAt: null,
    };
    this.vehicles.set([...list, created]);
    return created;
  }

  removeVehicle(id: number) {
    this.vehicles.set(this.vehicles().filter((v) => v.id !== id));
    this.deals.set(this.deals().filter((d) => d.vehicleId !== id));
    this.drives.set(this.drives().filter((d) => d.vehicleId !== id));
  }

  setVehicleState(id: number, state: StockState) {
    // `arrivedAt` nunca é tocado aqui: mudar de situação não zera os dias.
    this.vehicles.set(
      this.vehicles().map((v) =>
        v.id === id
          ? { ...v, state, soldAt: state === 'vendido' ? (v.soldAt ?? new Date().toISOString()) : null }
          : v
      )
    );
  }

  // ---- propostas ----------------------------------------------------------

  /**
   * Mover a proposta mexe no estoque: entrar em `aprovada` reserva o veículo e
   * ele some da vitrine; sair de `aprovada` libera. Em nenhum dos dois caminhos
   * `arrivedAt` muda — os dias em estoque continuam de onde pararam.
   */
  moveDeal(id: number, stage: DealStage, lostReason?: string) {
    const deal = this.deals().find((d) => d.id === id);
    if (!deal || deal.stage === stage) return;

    const entering = stage === 'aprovada';
    const leaving = deal.stage === 'aprovada';

    this.vehicles.set(
      this.vehicles().map((v) => {
        if (v.id !== deal.vehicleId) return v;
        if (entering && v.state === 'disponivel') return { ...v, state: 'reservado' as StockState };
        if (leaving && v.state === 'reservado') return { ...v, state: 'disponivel' as StockState };
        return v;
      })
    );

    this.deals.set(
      this.deals().map((d) =>
        d.id === id
          ? {
              ...d,
              stage,
              movedAt: new Date().toISOString(),
              lostReason: stage === 'perdida' ? (lostReason ?? d.lostReason ?? '') : undefined,
            }
          : d
      )
    );
  }

  saveDeal(patch: Partial<Deal> & { id?: number }): Deal {
    const list = this.deals();
    if (patch.id) {
      const updated = list.map((d) => (d.id === patch.id ? { ...d, ...patch } : d));
      this.deals.set(updated);
      return updated.find((d) => d.id === patch.id)!;
    }
    const now = new Date().toISOString();
    const created: Deal = {
      id: nextId(list),
      vehicleId: patch.vehicleId ?? 0,
      customerId: patch.customerId ?? 0,
      sellerId: patch.sellerId ?? this.sellers()[0].id,
      stage: patch.stage ?? 'contato',
      createdAt: patch.createdAt ?? now,
      movedAt: patch.movedAt ?? now,
      discount: patch.discount ?? 0,
      tradeInId: patch.tradeInId ?? null,
      finance: patch.finance ?? null,
    };
    this.deals.set([...list, created]);
    return created;
  }

  removeDeal(id: number) {
    const deal = this.deals().find((d) => d.id === id);
    if (deal && deal.stage === 'aprovada') {
      this.vehicles.set(
        this.vehicles().map((v) =>
          v.id === deal.vehicleId && v.state === 'reservado' ? { ...v, state: 'disponivel' as StockState } : v
        )
      );
    }
    this.deals.set(this.deals().filter((d) => d.id !== id));
  }

  /** Fecha a venda de uma proposta aprovada: o veículo sai do estoque. */
  closeSale(dealId: number) {
    const deal = this.deals().find((d) => d.id === dealId);
    if (!deal || deal.stage !== 'aprovada') return;
    const now = new Date().toISOString();
    this.vehicles.set(
      this.vehicles().map((v) =>
        v.id === deal.vehicleId ? { ...v, state: 'vendido' as StockState, soldAt: v.soldAt ?? now } : v
      )
    );
  }

  // ---- trocas -------------------------------------------------------------

  saveTradeIn(patch: Partial<TradeIn> & { id?: number }): TradeIn {
    const list = this.tradeIns();
    if (patch.id) {
      const updated = list.map((t) => (t.id === patch.id ? { ...t, ...patch } : t));
      this.tradeIns.set(updated);
      return updated.find((t) => t.id === patch.id)!;
    }
    const created: TradeIn = {
      id: nextId(list),
      dealId: patch.dealId ?? null,
      customerId: patch.customerId ?? 0,
      modelId: patch.modelId ?? this.models()[0].id,
      year: patch.year ?? new Date().getFullYear() - 3,
      km: patch.km ?? 0,
      condition: patch.condition ?? 'bom',
      options: patch.options ?? [],
      accepted: patch.accepted ?? false,
      createdAt: patch.createdAt ?? new Date().toISOString(),
    };
    this.tradeIns.set([...list, created]);
    return created;
  }

  setTradeInAccepted(id: number, accepted: boolean) {
    this.tradeIns.set(this.tradeIns().map((t) => (t.id === id ? { ...t, accepted } : t)));
  }

  // ---- test-drives --------------------------------------------------------

  scheduleDrive(input: DriveRequest): DriveResult {
    const drives = this.drives();
    const customer = customerById(this.customers(), input.customerId);
    const clash = driveConflict(input, drives);
    const cnhOk = cnhValid(customer, input.date);

    if (clash.vehicle || clash.seller || !cnhOk) {
      return { ok: false, cnhOk, vehicleClash: clash.vehicle, sellerClash: clash.seller };
    }

    const drive: TestDrive = {
      id: nextId(drives),
      vehicleId: input.vehicleId,
      customerId: input.customerId,
      sellerId: input.sellerId,
      date: input.date,
      from: input.from,
      to: input.to,
      status: 'agendado',
      cnhOk: true,
    };
    this.drives.set([...drives, drive]);
    return { ok: true, cnhOk: true, drive };
  }

  setDriveStatus(id: number, status: TestDrive['status']) {
    this.drives.set(this.drives().map((d) => (d.id === id ? { ...d, status } : d)));
  }

  // ---- clientes -----------------------------------------------------------

  saveCustomer(patch: Partial<Customer> & { id?: number }): Customer {
    const list = this.customers();
    if (patch.id) {
      const updated = list.map((c) => (c.id === patch.id ? { ...c, ...patch } : c));
      this.customers.set(updated);
      return updated.find((c) => c.id === patch.id)!;
    }
    const created: Customer = {
      id: nextId(list),
      name: patch.name ?? 'Novo cliente',
      email: patch.email ?? '',
      phone: patch.phone ?? '',
      document: patch.document ?? '',
      avatar: patch.avatar ?? '',
      cnhUntil: patch.cnhUntil ?? null,
      createdAt: patch.createdAt ?? new Date().toISOString(),
    };
    this.customers.set([...list, created]);
    return created;
  }

  removeCustomer(id: number) {
    this.customers.set(this.customers().filter((c) => c.id !== id));
  }

  // ---- regras -------------------------------------------------------------

  saveRules(patch: Partial<Rules>) {
    this.rules.set({ ...this.rules(), ...patch });
  }

  reset() {
    const fresh = seedData();
    this.brands.set(fresh.brands);
    this.models.set(fresh.models);
    this.vehicles.set(fresh.vehicles);
    this.customers.set(fresh.customers);
    this.sellers.set(fresh.sellers);
    this.deals.set(fresh.deals);
    this.tradeIns.set(fresh.tradeIns);
    this.drives.set(fresh.drives);
    this.rules.set(RULES);
    this.seededAt.set(fresh.seededAt);
  }
}

/** Atalho: o veículo de uma proposta. */
export function dealVehicle(deal: Deal, vehicles: Vehicle[]): Vehicle | undefined {
  return vehicleById(vehicles, deal.vehicleId);
}
