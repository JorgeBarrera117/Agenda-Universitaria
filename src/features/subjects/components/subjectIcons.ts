/** Íconos y colores que se ofrecen para una materia. El dibujo de cada uno está en SubjectIcon.tsx. */
import type React from 'react';
import {
  Atom,
  Award,
  BookOpen,
  Brain,
  Briefcase,
  Calculator,
  Code,
  Compass,
  Cpu,
  FlaskConical,
  Globe,
  HeartPulse,
  Languages,
  Palette,
  Scale,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from 'lucide-react';

export interface SubjectIconOption {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const SUBJECT_ICONS: SubjectIconOption[] = [
  { id: 'book', label: 'General / Lectura', icon: BookOpen },
  { id: 'code', label: 'Programación', icon: Code },
  { id: 'cpu', label: 'Sistemas / TI', icon: Cpu },
  { id: 'calculator', label: 'Matemáticas', icon: Calculator },
  { id: 'atom', label: 'Física / Ciencias', icon: Atom },
  { id: 'flask', label: 'Química / Lab', icon: FlaskConical },
  { id: 'scale', label: 'Derecho / Legal', icon: Scale },
  { id: 'briefcase', label: 'Negocios / Admin', icon: Briefcase },
  { id: 'trending-up', label: 'Economía / Finanzas', icon: TrendingUp },
  { id: 'compass', label: 'Ingeniería / Diseño', icon: Compass },
  { id: 'languages', label: 'Idiomas', icon: Languages },
  { id: 'heart', label: 'Salud / Medicina', icon: HeartPulse },
  { id: 'palette', label: 'Arte / Creativo', icon: Palette },
  { id: 'brain', label: 'Psicología / IA', icon: Brain },
  { id: 'globe', label: 'Social / Geografía', icon: Globe },
  { id: 'shield', label: 'Ciberseguridad', icon: ShieldCheck },
  { id: 'award', label: 'Tesis / Grado', icon: Award },
  { id: 'sparkles', label: 'Electiva Libre', icon: Sparkles },
];

export const SUBJECT_PRESET_COLORS = [
  '#006BBB', // Cove Blue
  '#30A0E0', // Cove Sky
  '#004d88', // Cove Deep
  '#081d33', // Navy Universitario
  '#0d9488', // Teal
  '#10b981', // Esmeralda
  '#059669', // Verde Bosque
  '#f59e0b', // Ámbar
  '#ea580c', // Naranja
  '#ef4444', // Rojo Carmesí
  '#e11d48', // Rosa Rubí
  '#8b5cf6', // Púrpura
  '#6366f1', // Índigo
  '#ec4899', // Rosa
  '#64748b', // Pizarra
];
