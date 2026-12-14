import {
  Car,
  House,
  ShoppingBag,
  Utensils,
  Wallet,
  type LucideIcon,
} from 'lucide-react'

const icons: Record<string, LucideIcon> = {
  Housing: House,
  Food: Utensils,
  Groceries: ShoppingBag,
  Transport: Car,
  Shopping: ShoppingBag,
}

export const getCategoryIcon = (category: string): LucideIcon =>
  icons[category] ?? Wallet
