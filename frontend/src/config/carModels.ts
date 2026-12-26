import type { VehicleCategoryKey } from '@/services/api';

export interface CarModelOption {
  brand: string;
  model: string;
  label: string;
  category: VehicleCategoryKey;
  aliases: string[];
}

export const CAR_BRANDS = [
  'Tata',
  'Honda',
  'Maruti Suzuki',
  'Mahindra',
  'Hyundai',
  'MG',
  'Kia',
  'BMW',
  'Mercedes-Benz',
] as const;

export type CarBrandKey = (typeof CAR_BRANDS)[number];

interface BrandSpec {
  brand: CarBrandKey;
  aliases: string[];
  models: [string, VehicleCategoryKey][];
}

const BRAND_SPECS: BrandSpec[] = [
  {
    brand: 'Tata',
    aliases: ['tata', 'tata motors'],
    models: [
      ['Tiago', 'hatchback'],
      ['Tiago EV', 'hatchback'],
      ['Altroz', 'hatchback'],
      ['Tigor', 'sedan'],
      ['Tigor EV', 'sedan'],
      ['Punch', 'suv_muv'],
      ['Punch EV', 'suv_muv'],
      ['Nexon', 'suv_muv'],
      ['Nexon EV', 'suv_muv'],
      ['Curvv', 'suv_muv'],
      ['Curvv EV', 'suv_muv'],
      ['Harrier', 'suv_muv'],
      ['Safari', 'suv_muv'],
    ],
  },
  {
    brand: 'Honda',
    aliases: ['honda'],
    models: [
      ['Jazz', 'hatchback'],
      ['Brio', 'hatchback'],
      ['Amaze', 'sedan'],
      ['City', 'sedan'],
      ['City e:HEV', 'sedan'],
      ['Civic', 'sedan'],
      ['Elevate', 'suv_muv'],
      ['WR-V', 'suv_muv'],
      ['CR-V', 'suv_muv'],
    ],
  },
  {
    brand: 'Maruti Suzuki',
    aliases: ['suzuki', 'maruti', 'maruti suzuki'],
    models: [
      ['Alto K10', 'hatchback'],
      ['S-Presso', 'hatchback'],
      ['Wagon R', 'hatchback'],
      ['Celerio', 'hatchback'],
      ['Swift', 'hatchback'],
      ['Baleno', 'hatchback'],
      ['Ignis', 'hatchback'],
      ['Dzire', 'sedan'],
      ['Ciaz', 'sedan'],
      ['Fronx', 'suv_muv'],
      ['Brezza', 'suv_muv'],
      ['Grand Vitara', 'suv_muv'],
      ['Jimny', 'suv_muv'],
      ['Ertiga', 'suv_muv'],
      ['XL6', 'suv_muv'],
      ['Invicto', 'suv_muv'],
      ['Eeco', 'suv_muv'],
    ],
  },
  {
    brand: 'Mahindra',
    aliases: ['mahindra'],
    models: [
      ['XUV 3XO', 'suv_muv'],
      ['XUV300', 'suv_muv'],
      ['Bolero', 'suv_muv'],
      ['Bolero Neo', 'suv_muv'],
      ['Thar', 'suv_muv'],
      ['Thar Roxx', 'suv_muv'],
      ['Scorpio Classic', 'suv_muv'],
      ['Scorpio-N', 'suv_muv'],
      ['XUV700', 'suv_muv'],
      ['XUV400 EV', 'suv_muv'],
      ['BE 6', 'suv_muv'],
      ['XEV 9e', 'suv_muv'],
      ['Marazzo', 'suv_muv'],
    ],
  },
  {
    brand: 'Hyundai',
    aliases: ['hyundai', 'hundai'],
    models: [
      ['Grand i10 Nios', 'hatchback'],
      ['i20', 'hatchback'],
      ['i20 N Line', 'hatchback'],
      ['Santro', 'hatchback'],
      ['Aura', 'sedan'],
      ['Verna', 'sedan'],
      ['Exter', 'suv_muv'],
      ['Venue', 'suv_muv'],
      ['Creta', 'suv_muv'],
      ['Creta N Line', 'suv_muv'],
      ['Alcazar', 'suv_muv'],
      ['Tucson', 'suv_muv'],
      ['Ioniq 5', 'suv_muv'],
    ],
  },
  {
    brand: 'MG',
    aliases: ['mg', 'morris garages'],
    models: [
      ['Comet EV', 'hatchback'],
      ['Astor', 'suv_muv'],
      ['Windsor EV', 'suv_muv'],
      ['ZS EV', 'suv_muv'],
      ['Hector', 'suv_muv'],
      ['Hector Plus', 'suv_muv'],
      ['Gloster', 'suv_muv'],
    ],
  },
  {
    brand: 'Kia',
    aliases: ['kia'],
    models: [
      ['Sonet', 'suv_muv'],
      ['Syros', 'suv_muv'],
      ['Seltos', 'suv_muv'],
      ['Carens', 'suv_muv'],
      ['Carnival', 'suv_muv'],
      ['EV6', 'suv_muv'],
    ],
  },
  {
    brand: 'BMW',
    aliases: ['bmw'],
    models: [
      ['2 Series Gran Coupe', 'sedan'],
      ['3 Series Gran Limousine', 'sedan'],
      ['5 Series', 'sedan'],
      ['7 Series', 'sedan'],
      ['i4', 'sedan'],
      ['X1', 'suv_muv'],
      ['iX1', 'suv_muv'],
      ['X3', 'suv_muv'],
      ['X5', 'suv_muv'],
      ['X7', 'suv_muv'],
    ],
  },
  {
    brand: 'Mercedes-Benz',
    aliases: ['mercedes', 'mercedes-benz', 'mercidec', 'benz', 'merc'],
    models: [
      ['A-Class Limousine', 'sedan'],
      ['C-Class', 'sedan'],
      ['E-Class', 'sedan'],
      ['S-Class', 'sedan'],
      ['GLA', 'suv_muv'],
      ['GLB', 'suv_muv'],
      ['GLC', 'suv_muv'],
      ['GLE', 'suv_muv'],
      ['GLS', 'suv_muv'],
      ['G-Class', 'suv_muv'],
      ['EQA', 'suv_muv'],
      ['EQB', 'suv_muv'],
    ],
  },
];

export const CAR_MODELS: CarModelOption[] = BRAND_SPECS.flatMap((spec) =>
  spec.models.map(([model, category]) => ({
    brand: spec.brand,
    model,
    label: `${spec.brand} ${model}`,
    category,
    aliases: spec.aliases,
  })),
);

export const CATEGORY_LABELS: Record<VehicleCategoryKey, string> = {
  hatchback: 'Hatchback',
  sedan: 'Sedan',
  suv_muv: 'SUV / MUV',
};

export function searchCarModels(
  query: string,
  brandFilter: string | null,
  preferredCategory?: VehicleCategoryKey,
): CarModelOption[] {
  const normalized = query.trim().toLowerCase();
  const tokens = normalized ? normalized.split(/\s+/).filter(Boolean) : [];

  const matched = CAR_MODELS.filter((opt) => {
    if (brandFilter && opt.brand !== brandFilter) return false;
    if (tokens.length === 0) return true;
    const haystack = `${opt.label} ${opt.aliases.join(' ')}`.toLowerCase();
    return tokens.every((tok) => haystack.includes(tok));
  });

  return matched.sort((a, b) => {
    if (normalized) {
      const aModelPrefix = a.model.toLowerCase().startsWith(normalized) ? 0 : 1;
      const bModelPrefix = b.model.toLowerCase().startsWith(normalized) ? 0 : 1;
      if (aModelPrefix !== bModelPrefix) return aModelPrefix - bModelPrefix;

      const aLabelPrefix = a.label.toLowerCase().startsWith(normalized) ? 0 : 1;
      const bLabelPrefix = b.label.toLowerCase().startsWith(normalized) ? 0 : 1;
      if (aLabelPrefix !== bLabelPrefix) return aLabelPrefix - bLabelPrefix;
    }

    if (preferredCategory) {
      const aCat = a.category === preferredCategory ? 0 : 1;
      const bCat = b.category === preferredCategory ? 0 : 1;
      if (aCat !== bCat) return aCat - bCat;
    }

    return a.label.localeCompare(b.label);
  });
}
