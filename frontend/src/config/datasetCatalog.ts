import type { MealType, OrganizationType } from '../types';

export interface DatasetCatalogItem {
  key: string;
  name: string;
  productId?: string;
  category?: string; // Present ONLY for Grocery Retailer (from actual grocery.csv)
  unit?: string;     // Present ONLY for Grocery Retailer (from actual grocery.csv)
  mealTypes?: MealType[]; // Present ONLY for Canteen, Restaurant, Hostel (from actual CSVs)
}

export const CANTEEN_CATALOG: DatasetCatalogItem[] = [
  { key: 'Chicken Biryani', name: 'Chicken Biryani', mealTypes: ['Lunch'] },
  { key: 'Coffee', name: 'Coffee', mealTypes: ['Breakfast', 'Snacks'] },
  { key: 'Curd Rice', name: 'Curd Rice', mealTypes: ['Lunch'] },
  { key: 'Dosa', name: 'Dosa', mealTypes: ['Breakfast'] },
  { key: 'Fried Rice', name: 'Fried Rice', mealTypes: ['Lunch'] },
  { key: 'Idli', name: 'Idli', mealTypes: ['Breakfast'] },
  { key: 'Pongal', name: 'Pongal', mealTypes: ['Breakfast'] },
  { key: 'Poori', name: 'Poori', mealTypes: ['Breakfast'] },
  { key: 'Puffs', name: 'Puffs', mealTypes: ['Snacks'] },
  { key: 'Samosa', name: 'Samosa', mealTypes: ['Snacks'] },
  { key: 'Sandwich', name: 'Sandwich', mealTypes: ['Snacks'] },
  { key: 'Tea', name: 'Tea', mealTypes: ['Breakfast', 'Snacks'] },
  { key: 'Upma', name: 'Upma', mealTypes: ['Breakfast'] },
  { key: 'Veg Biryani', name: 'Veg Biryani', mealTypes: ['Lunch'] },
  { key: 'Veg Meals', name: 'Veg Meals', mealTypes: ['Lunch'] },
];

export const RESTAURANT_CATALOG: DatasetCatalogItem[] = [
  { key: 'Burger', name: 'Burger', mealTypes: ['Snacks'] },
  { key: 'Butter Naan', name: 'Butter Naan', mealTypes: ['Dinner'] },
  { key: 'Buttermilk', name: 'Buttermilk', mealTypes: ['Lunch'] },
  { key: 'Chicken Biryani', name: 'Chicken Biryani', mealTypes: ['Dinner', 'Lunch'] },
  { key: 'Chicken Curry', name: 'Chicken Curry', mealTypes: ['Dinner', 'Lunch'] },
  { key: 'Chicken Fried Rice', name: 'Chicken Fried Rice', mealTypes: ['Dinner'] },
  { key: 'Coffee', name: 'Coffee', mealTypes: ['Breakfast', 'Snacks'] },
  { key: 'Dosa', name: 'Dosa', mealTypes: ['Breakfast', 'Dinner'] },
  { key: 'French Fries', name: 'French Fries', mealTypes: ['Snacks'] },
  { key: 'Fresh Lime Juice', name: 'Fresh Lime Juice', mealTypes: ['Lunch', 'Snacks'] },
  { key: 'Fried Rice', name: 'Fried Rice', mealTypes: ['Lunch'] },
  { key: 'Idli', name: 'Idli', mealTypes: ['Breakfast'] },
  { key: 'Paneer Butter Masala', name: 'Paneer Butter Masala', mealTypes: ['Dinner', 'Lunch'] },
  { key: 'Paneer Curry', name: 'Paneer Curry', mealTypes: ['Dinner'] },
  { key: 'Paratha', name: 'Paratha', mealTypes: ['Breakfast'] },
  { key: 'Pizza', name: 'Pizza', mealTypes: ['Dinner', 'Snacks'] },
  { key: 'Poori', name: 'Poori', mealTypes: ['Breakfast'] },
  { key: 'Roti', name: 'Roti', mealTypes: ['Dinner'] },
  { key: 'Samosa', name: 'Samosa', mealTypes: ['Snacks'] },
  { key: 'Sandwich', name: 'Sandwich', mealTypes: ['Snacks'] },
  { key: 'Tea', name: 'Tea', mealTypes: ['Breakfast', 'Snacks'] },
  { key: 'Upma', name: 'Upma', mealTypes: ['Breakfast'] },
  { key: 'Veg Biryani', name: 'Veg Biryani', mealTypes: ['Dinner', 'Lunch'] },
  { key: 'Veg Meals', name: 'Veg Meals', mealTypes: ['Lunch'] },
];

export const HOTEL_HOSTEL_CATALOG: DatasetCatalogItem[] = [
  { key: 'Bread Omelette', name: 'Bread Omelette', mealTypes: ['Breakfast'] },
  { key: 'Burger', name: 'Burger', mealTypes: ['Snacks'] },
  { key: 'Butter Naan', name: 'Butter Naan', mealTypes: ['Dinner'] },
  { key: 'Chicken Biryani', name: 'Chicken Biryani', mealTypes: ['Dinner', 'Lunch'] },
  { key: 'Chicken Curry', name: 'Chicken Curry', mealTypes: ['Lunch'] },
  { key: 'Chicken Fried Rice', name: 'Chicken Fried Rice', mealTypes: ['Dinner'] },
  { key: 'Coffee', name: 'Coffee', mealTypes: ['Breakfast', 'Snacks'] },
  { key: 'Cornflakes', name: 'Cornflakes', mealTypes: ['Breakfast'] },
  { key: 'Dosa', name: 'Dosa', mealTypes: ['Breakfast'] },
  { key: 'French Fries', name: 'French Fries', mealTypes: ['Snacks'] },
  { key: 'Fresh Lime Juice', name: 'Fresh Lime Juice', mealTypes: ['Lunch', 'Snacks'] },
  { key: 'Fried Rice', name: 'Fried Rice', mealTypes: ['Lunch'] },
  { key: 'Fruits', name: 'Fruits', mealTypes: ['Breakfast'] },
  { key: 'Idli', name: 'Idli', mealTypes: ['Breakfast'] },
  { key: 'Paneer Butter Masala', name: 'Paneer Butter Masala', mealTypes: ['Dinner'] },
  { key: 'Paneer Curry', name: 'Paneer Curry', mealTypes: ['Lunch'] },
  { key: 'Paratha', name: 'Paratha', mealTypes: ['Breakfast'] },
  { key: 'Poori', name: 'Poori', mealTypes: ['Breakfast'] },
  { key: 'Roti', name: 'Roti', mealTypes: ['Dinner'] },
  { key: 'Samosa', name: 'Samosa', mealTypes: ['Snacks'] },
  { key: 'Sandwich', name: 'Sandwich', mealTypes: ['Snacks'] },
  { key: 'Tea', name: 'Tea', mealTypes: ['Breakfast', 'Snacks'] },
  { key: 'Upma', name: 'Upma', mealTypes: ['Breakfast'] },
  { key: 'Veg Biryani', name: 'Veg Biryani', mealTypes: ['Dinner', 'Lunch'] },
  { key: 'Veg Meals', name: 'Veg Meals', mealTypes: ['Lunch'] },
];

export const RETAILER_CATALOG: DatasetCatalogItem[] = [
  // Vegetables (12)
  { key: 'PRD_001', productId: 'PRD_001', name: 'Tomato', category: 'Vegetables', unit: 'kg' },
  { key: 'PRD_002', productId: 'PRD_002', name: 'Potato', category: 'Vegetables', unit: 'kg' },
  { key: 'PRD_003', productId: 'PRD_003', name: 'Onion', category: 'Vegetables', unit: 'kg' },
  { key: 'PRD_004', productId: 'PRD_004', name: 'Carrot', category: 'Vegetables', unit: 'kg' },
  { key: 'PRD_005', productId: 'PRD_005', name: 'Cabbage', category: 'Vegetables', unit: 'kg' },
  { key: 'PRD_006', productId: 'PRD_006', name: 'Green Chilli', category: 'Vegetables', unit: 'kg' },
  { key: 'PRD_007', productId: 'PRD_007', name: 'Beans', category: 'Vegetables', unit: 'kg' },
  { key: 'PRD_008', productId: 'PRD_008', name: 'Spinach', category: 'Vegetables', unit: 'kg' },
  { key: 'PRD_009', productId: 'PRD_009', name: 'Brinjal', category: 'Vegetables', unit: 'kg' },
  { key: 'PRD_010', productId: 'PRD_010', name: 'Capsicum', category: 'Vegetables', unit: 'kg' },
  { key: 'PRD_011', productId: 'PRD_011', name: 'Cauliflower', category: 'Vegetables', unit: 'kg' },
  { key: 'PRD_012', productId: 'PRD_012', name: 'Coriander', category: 'Vegetables', unit: 'kg' },
  // Fruits (9)
  { key: 'PRD_013', productId: 'PRD_013', name: 'Apple', category: 'Fruits', unit: 'kg' },
  { key: 'PRD_014', productId: 'PRD_014', name: 'Banana', category: 'Fruits', unit: 'kg' },
  { key: 'PRD_015', productId: 'PRD_015', name: 'Orange', category: 'Fruits', unit: 'kg' },
  { key: 'PRD_016', productId: 'PRD_016', name: 'Grapes', category: 'Fruits', unit: 'kg' },
  { key: 'PRD_017', productId: 'PRD_017', name: 'Mango', category: 'Fruits', unit: 'kg' },
  { key: 'PRD_018', productId: 'PRD_018', name: 'Papaya', category: 'Fruits', unit: 'kg' },
  { key: 'PRD_019', productId: 'PRD_019', name: 'Pomegranate', category: 'Fruits', unit: 'kg' },
  { key: 'PRD_020', productId: 'PRD_020', name: 'Watermelon', category: 'Fruits', unit: 'kg' },
  { key: 'PRD_021', productId: 'PRD_021', name: 'Guava', category: 'Fruits', unit: 'kg' },
  // Dairy Products (7)
  { key: 'PRD_022', productId: 'PRD_022', name: 'Milk', category: 'Dairy Products', unit: 'litres' },
  { key: 'PRD_023', productId: 'PRD_023', name: 'Curd', category: 'Dairy Products', unit: 'kg' },
  { key: 'PRD_024', productId: 'PRD_024', name: 'Butter', category: 'Dairy Products', unit: 'kg' },
  { key: 'PRD_025', productId: 'PRD_025', name: 'Paneer', category: 'Dairy Products', unit: 'kg' },
  { key: 'PRD_026', productId: 'PRD_026', name: 'Cheese', category: 'Dairy Products', unit: 'kg' },
  { key: 'PRD_027', productId: 'PRD_027', name: 'Ghee', category: 'Dairy Products', unit: 'litres' },
  { key: 'PRD_028', productId: 'PRD_028', name: 'Buttermilk Pack', category: 'Dairy Products', unit: 'litres' },
  // Grains and Staples (10)
  { key: 'PRD_029', productId: 'PRD_029', name: 'Rice', category: 'Grains and Staples', unit: 'kg' },
  { key: 'PRD_030', productId: 'PRD_030', name: 'Wheat Flour', category: 'Grains and Staples', unit: 'kg' },
  { key: 'PRD_031', productId: 'PRD_031', name: 'Sugar', category: 'Grains and Staples', unit: 'kg' },
  { key: 'PRD_032', productId: 'PRD_032', name: 'Toor Dal', category: 'Grains and Staples', unit: 'kg' },
  { key: 'PRD_033', productId: 'PRD_033', name: 'Moong Dal', category: 'Grains and Staples', unit: 'kg' },
  { key: 'PRD_034', productId: 'PRD_034', name: 'Cooking Oil', category: 'Grains and Staples', unit: 'litres' },
  { key: 'PRD_035', productId: 'PRD_035', name: 'Chana Dal', category: 'Grains and Staples', unit: 'kg' },
  { key: 'PRD_036', productId: 'PRD_036', name: 'Poha', category: 'Grains and Staples', unit: 'kg' },
  { key: 'PRD_037', productId: 'PRD_037', name: 'Rava / Sooji', category: 'Grains and Staples', unit: 'kg' },
  { key: 'PRD_038', productId: 'PRD_038', name: 'Salt', category: 'Grains and Staples', unit: 'kg' },
  // Other Products (10)
  { key: 'PRD_039', productId: 'PRD_039', name: 'Eggs', category: 'Other Products', unit: 'pieces' },
  { key: 'PRD_040', productId: 'PRD_040', name: 'Bread', category: 'Other Products', unit: 'packets' },
  { key: 'PRD_041', productId: 'PRD_041', name: 'Biscuits', category: 'Other Products', unit: 'packets' },
  { key: 'PRD_042', productId: 'PRD_042', name: 'Tea Powder', category: 'Other Products', unit: 'kg' },
  { key: 'PRD_043', productId: 'PRD_043', name: 'Coffee Powder', category: 'Other Products', unit: 'kg' },
  { key: 'PRD_044', productId: 'PRD_044', name: 'Bottled Water', category: 'Other Products', unit: 'litres' },
  { key: 'PRD_045', productId: 'PRD_045', name: 'Instant Noodles', category: 'Other Products', unit: 'packets' },
  { key: 'PRD_046', productId: 'PRD_046', name: 'Breakfast Cereal', category: 'Other Products', unit: 'packets' },
  { key: 'PRD_047', productId: 'PRD_047', name: 'Jam', category: 'Other Products', unit: 'kg' },
  { key: 'PRD_048', productId: 'PRD_048', name: 'Cooking Spices', category: 'Other Products', unit: 'packets' },
];

export const PORTAL_DATASET_CATALOGS: Record<OrganizationType, DatasetCatalogItem[]> = {
  canteen: CANTEEN_CATALOG,
  restaurant: RESTAURANT_CATALOG,
  hostel: HOTEL_HOSTEL_CATALOG,
  retailer: RETAILER_CATALOG,
};

export const RETAILER_CATEGORIES = [
  'Vegetables',
  'Fruits',
  'Dairy Products',
  'Grains and Staples',
  'Other Products',
] as const;

export function getCatalogForPortal(portalType: OrganizationType): DatasetCatalogItem[] {
  return PORTAL_DATASET_CATALOGS[portalType];
}

export function getMealTypesForPortal(portalType: OrganizationType): MealType[] {
  const seen = new Set<MealType>();
  for (const item of PORTAL_DATASET_CATALOGS[portalType]) {
    for (const m of item.mealTypes ?? []) {
      seen.add(m);
    }
  }
  const order: MealType[] = ['Breakfast', 'Lunch', 'Snacks', 'Dinner'];
  return order.filter((m) => seen.has(m));
}
