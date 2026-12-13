import {
  BookOpen,
  Briefcase,
  Bus,
  Coffee,
  Coins,
  Gift,
  GraduationCap,
  HeartHandshake,
  Package,
  Smartphone,
  Users,
  UtensilsCrossed,
  Zap,
  type LucideIcon,
} from 'lucide-react'
import type { Category, Source, Tint } from './types'

export const CATEGORIES: Record<Category, { label: string; icon: LucideIcon; color: string; soft: string }> = {
  Food: { label: 'Food', icon: UtensilsCrossed, color: '#b47b22', soft: '#f8ebd3' },
  Transport: { label: 'Transport', icon: Bus, color: '#5a77ad', soft: '#e4eaf6' },
  Load: { label: 'Load & data', icon: Smartphone, color: '#7a6db0', soft: '#ece8f7' },
  Supplies: { label: 'Supplies', icon: BookOpen, color: '#5f8a6e', soft: '#e3eee4' },
  Ambag: { label: 'Project ambag', icon: Users, color: '#9a6643', soft: '#f4e8da' },
  Leisure: { label: 'Leisure', icon: Coffee, color: '#a8455b', soft: '#f7e1e4' },
  Others: { label: 'Others', icon: Package, color: '#7d7790', soft: '#eeecf0' },
}

export const SOURCES: Record<Source, { label: string; icon: LucideIcon }> = {
  Parents: { label: 'Parents', icon: HeartHandshake },
  'Part-time': { label: 'Part-time', icon: Briefcase },
  Scholarship: { label: 'Scholarship', icon: GraduationCap },
  Sideline: { label: 'Sideline', icon: Zap },
  Relatives: { label: 'Relatives', icon: Gift },
  Others: { label: 'Others', icon: Coins },
}

export const TINTS: Record<Tint, { label: string; paint: string; soft: string }> = {
  lilac: { label: 'Lilac', paint: '#a596d3', soft: '#ece6fa' },
  peach: { label: 'Peach', paint: '#e8a487', soft: '#fcebe1' },
  sage: { label: 'Sage', paint: '#8fb39a', soft: '#e3eee4' },
  rose: { label: 'Rose', paint: '#d9909f', soft: '#f7e1e4' },
}

export const SHORTCUTS: Array<{ keys: string[]; label: string }> = [
  { keys: ['E'], label: 'Log an expense' },
  { keys: ['A'], label: 'Add allowance' },
  { keys: ['C'], label: 'Can I afford?' },
  { keys: ['G'], label: 'New savings goal' },
  { keys: ['1'], label: 'Home' },
  { keys: ['2'], label: 'This week' },
  { keys: ['3'], label: 'Goals' },
  { keys: ['4'], label: 'Analytics' },
  { keys: ['5'], label: 'History' },
  { keys: ['/'], label: 'Search history' },
  { keys: ['Ctrl / ⌘', 'Z'], label: 'Undo last action' },
  { keys: ['Esc'], label: 'Close dialog' },
  { keys: ['?'], label: 'Show shortcuts' },
]
