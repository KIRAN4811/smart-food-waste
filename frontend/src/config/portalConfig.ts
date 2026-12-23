import {
  BarChart3,
  Boxes,
  Building,
  Calculator,
  ChefHat,
  Clock,
  ClipboardList,
  Coffee,
  FileBarChart2,
  LayoutDashboard,
  Moon,
  Package,
  PackageCheck,
  ReceiptText,
  Settings,
  ShoppingBag,
  ShoppingBasket,
  Sparkles,
  Sun,
  Trash2,
  TrendingUp,
  Users,
  Utensils,
  type LucideIcon,
} from 'lucide-react';
import type { OrganizationType } from '../types';

export interface PortalNavItem {
  path: string;
  label: string;
  icon: LucideIcon;
}

export interface PortalTheme {
  hex: string;
  logoBg: string;
  topBarBg: string;
  iconBg: string;
  iconText: string;
  accentText: string;
  buttonBg: string;
  buttonHover: string;
  activeBg: string;
  activeText: string;
  activeBorder: string;
  badgeBg: string;
  badgeText: string;
  badgeBorder: string;
  dotBg: string;
  ringSelected: string;
  cardBg: string;
  cardBorderHover: string;
  checkText: string;
}

export interface PortalConfig {
  id: OrganizationType;
  name: string;
  shortLabel: string;
  enterLabel: string;
  orgOptionLabel: string;
  tagline: string;
  description: string;
  features: string[];
  icon: LucideIcon;
  theme: PortalTheme;
  navItems: PortalNavItem[];
}

export const PORTAL_CONFIGS: Record<OrganizationType, PortalConfig> = {
  canteen: {
    id: 'canteen',
    name: 'Canteen Portal',
    shortLabel: 'Canteen',
    enterLabel: 'Enter Canteen Portal',
    orgOptionLabel: 'College / School Canteen',
    tagline: 'Manage college canteen food demand and reduce leftover food.',
    description: 'Manage daily meals, food preparation, sales and leftovers.',
    features: [
      'Daily meal tracking & pricing',
      'Historical food demand prediction',
      'Preparation recommendations',
      'Inventory & stock management',
      'Food waste monitoring & reports',
    ],
    icon: Utensils,
    theme: {
      hex: '#059669',
      logoBg: 'bg-[#059669]',
      topBarBg: 'bg-[#059669]',
      iconBg: 'bg-emerald-50',
      iconText: 'text-[#059669]',
      accentText: 'text-[#059669]',
      buttonBg: 'bg-[#059669]',
      buttonHover: 'hover:bg-[#047857]',
      activeBg: 'bg-emerald-50',
      activeText: 'text-[#047857]',
      activeBorder: 'border-[#059669]',
      badgeBg: 'bg-emerald-50',
      badgeText: 'text-[#047857]',
      badgeBorder: 'border-emerald-200',
      dotBg: 'bg-[#059669]',
      ringSelected: 'border-[#059669] bg-emerald-50',
      cardBg: 'bg-white',
      cardBorderHover: 'hover:border-[#059669]',
      checkText: 'text-[#059669]',
    },
    navItems: [
      { path: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { path: 'meals', label: 'Daily Meal Management', icon: Utensils },
      { path: 'demand', label: 'Food Demand Prediction', icon: Calculator },
      { path: 'recommendations', label: 'Preparation Recommendations', icon: ClipboardList },
      { path: 'inventory', label: 'Inventory Management', icon: Boxes },
      { path: 'waste', label: 'Food Waste Tracking', icon: Trash2 },
      { path: 'reports', label: 'Sales Reports', icon: FileBarChart2 },
      { path: 'settings', label: 'Settings', icon: Settings },
    ],
  },
  hostel: {
    id: 'hostel',
    name: 'Hostel Portal',
    shortLabel: 'Hostel',
    enterLabel: 'Enter Hostel Portal',
    orgOptionLabel: 'Hostel',
    tagline: 'Predict and manage food requirements for hostel students.',
    description: 'Manage student meal requirements, attendance and kitchen consumption.',
    features: [
      'Student meal attendance tracking',
      'Separate breakfast, lunch & dinner',
      'Attendance-based demand planning',
      'Hostel kitchen inventory',
      'Daily & monthly waste reports',
    ],
    icon: Building,
    theme: {
      hex: '#2563EB',
      logoBg: 'bg-[#2563EB]',
      topBarBg: 'bg-[#2563EB]',
      iconBg: 'bg-blue-50',
      iconText: 'text-[#2563EB]',
      accentText: 'text-[#2563EB]',
      buttonBg: 'bg-[#2563EB]',
      buttonHover: 'hover:bg-[#1D4ED8]',
      activeBg: 'bg-blue-50',
      activeText: 'text-[#1D4ED8]',
      activeBorder: 'border-[#2563EB]',
      badgeBg: 'bg-blue-50',
      badgeText: 'text-[#1D4ED8]',
      badgeBorder: 'border-blue-200',
      dotBg: 'bg-[#2563EB]',
      ringSelected: 'border-[#2563EB] bg-blue-50',
      cardBg: 'bg-white',
      cardBorderHover: 'hover:border-[#2563EB]',
      checkText: 'text-[#2563EB]',
    },
    navItems: [
      { path: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { path: 'students', label: 'Student Meal Management', icon: Users },
      { path: 'breakfast', label: 'Breakfast Management', icon: Coffee },
      { path: 'lunch', label: 'Lunch Management', icon: Sun },
      { path: 'dinner', label: 'Dinner Management', icon: Moon },
      { path: 'demand', label: 'Food Demand Prediction', icon: Calculator },
      { path: 'inventory', label: 'Inventory Management', icon: Boxes },
      { path: 'waste', label: 'Waste Monitoring', icon: Trash2 },
      { path: 'reports', label: 'Reports', icon: FileBarChart2 },
      { path: 'settings', label: 'Settings', icon: Settings },
    ],
  },
  restaurant: {
    id: 'restaurant',
    name: 'Restaurant Portal',
    shortLabel: 'Restaurant',
    enterLabel: 'Enter Restaurant Portal',
    orgOptionLabel: 'Restaurant / Hotel',
    tagline: 'Forecast customer demand and optimize restaurant kitchen operations.',
    description: 'Manage customer orders, menu items, kitchen preparation and food waste.',
    features: [
      'Menu & pricing management',
      'Customer order tracking',
      'Sales & revenue performance',
      'Kitchen preparation planning',
      'Ingredient stock & waste analytics',
    ],
    icon: ChefHat,
    theme: {
      hex: '#EA580C',
      logoBg: 'bg-[#EA580C]',
      topBarBg: 'bg-[#EA580C]',
      iconBg: 'bg-orange-50',
      iconText: 'text-[#EA580C]',
      accentText: 'text-[#EA580C]',
      buttonBg: 'bg-[#EA580C]',
      buttonHover: 'hover:bg-[#C2410C]',
      activeBg: 'bg-orange-50',
      activeText: 'text-[#C2410C]',
      activeBorder: 'border-[#EA580C]',
      badgeBg: 'bg-orange-50',
      badgeText: 'text-[#C2410C]',
      badgeBorder: 'border-orange-200',
      dotBg: 'bg-[#EA580C]',
      ringSelected: 'border-[#EA580C] bg-orange-50',
      cardBg: 'bg-white',
      cardBorderHover: 'hover:border-[#EA580C]',
      checkText: 'text-[#EA580C]',
    },
    navItems: [
      { path: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { path: 'menu', label: 'Menu Management', icon: Utensils },
      { path: 'orders', label: 'Customer Orders', icon: ReceiptText },
      { path: 'sales', label: 'Sales Management', icon: ShoppingBag },
      { path: 'demand', label: 'AI Demand Forecasting', icon: TrendingUp },
      { path: 'kitchen', label: 'Kitchen Preparation', icon: ChefHat },
      { path: 'inventory', label: 'Ingredient Inventory', icon: Boxes },
      { path: 'waste', label: 'Food Waste Monitoring', icon: Trash2 },
      { path: 'reports', label: 'Analytics & Reports', icon: BarChart3 },
      { path: 'settings', label: 'Settings', icon: Settings },
    ],
  },
  retailer: {
    id: 'retailer',
    name: 'Retailer Portal',
    shortLabel: 'Retailer',
    enterLabel: 'Enter Retailer Portal',
    orgOptionLabel: 'Retailer / Grocery Store',
    tagline: 'Predict grocery product demand and reduce expired and unsold products.',
    description: 'Manage product stock, sales, expiry dates and unsold food.',
    features: [
      'Product & category management',
      'Sales & slow-mover tracking',
      'Stock & supplier management',
      'Expiry date monitoring',
      'Surplus & waste reduction',
    ],
    icon: ShoppingBasket,
    theme: {
      hex: '#9333EA',
      logoBg: 'bg-[#9333EA]',
      topBarBg: 'bg-[#9333EA]',
      iconBg: 'bg-purple-50',
      iconText: 'text-[#9333EA]',
      accentText: 'text-[#9333EA]',
      buttonBg: 'bg-[#9333EA]',
      buttonHover: 'hover:bg-[#7E22CE]',
      activeBg: 'bg-purple-50',
      activeText: 'text-[#7E22CE]',
      activeBorder: 'border-[#9333EA]',
      badgeBg: 'bg-purple-50',
      badgeText: 'text-[#7E22CE]',
      badgeBorder: 'border-purple-200',
      dotBg: 'bg-[#9333EA]',
      ringSelected: 'border-[#9333EA] bg-purple-50',
      cardBg: 'bg-white',
      cardBorderHover: 'hover:border-[#9333EA]',
      checkText: 'text-[#9333EA]',
    },
    navItems: [
      { path: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { path: 'products', label: 'Product Management', icon: Package },
      { path: 'sample-data', label: 'Sample Data', icon: FileBarChart2 },
      { path: 'sales', label: 'Sales Management', icon: ShoppingBag },
      { path: 'demand', label: 'AI Demand Forecasting', icon: Sparkles },
      { path: 'stock', label: 'Stock Management', icon: Boxes },
      { path: 'expiry', label: 'Expiry Date Monitoring', icon: Clock },
      { path: 'surplus', label: 'Surplus Management', icon: PackageCheck },
      { path: 'waste', label: 'Food Waste Tracking', icon: Trash2 },
      { path: 'reports', label: 'Analytics & Reports', icon: BarChart3 },
      { path: 'settings', label: 'Settings', icon: Settings },
    ],
  },
};

export const PORTAL_LIST: PortalConfig[] = [
  PORTAL_CONFIGS.canteen,
  PORTAL_CONFIGS.hostel,
  PORTAL_CONFIGS.restaurant,
  PORTAL_CONFIGS.retailer,
];

export function portalHomePath(orgType: OrganizationType | string | undefined): string {
  if (orgType && orgType in PORTAL_CONFIGS) {
    return `/${orgType}/dashboard`;
  }
  return '/portals';
}
