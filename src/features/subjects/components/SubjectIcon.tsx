import React from 'react';
import {
  BookOpen,
  Code,
  Cpu,
  Calculator,
  Atom,
  FlaskConical,
  Scale,
  Briefcase,
  TrendingUp,
  Compass,
  Languages,
  HeartPulse,
  Palette,
  Brain,
  Globe,
  ShieldCheck,
  Award,
  Sparkles,
  UserRound,
} from 'lucide-react';
import { fillWithInk } from '../../../shared/utils/ink';

const renderSubjectGlyph = (
  iconId: string | undefined,
  className: string = 'w-4 h-4'
): React.ReactNode => {
  switch (iconId) {
    case 'code':
      return <Code className={className} />;
    case 'cpu':
      return <Cpu className={className} />;
    case 'calculator':
      return <Calculator className={className} />;
    case 'atom':
      return <Atom className={className} />;
    case 'flask':
      return <FlaskConical className={className} />;
    case 'scale':
      return <Scale className={className} />;
    case 'briefcase':
      return <Briefcase className={className} />;
    case 'trending-up':
      return <TrendingUp className={className} />;
    case 'compass':
      return <Compass className={className} />;
    case 'languages':
      return <Languages className={className} />;
    case 'heart':
      return <HeartPulse className={className} />;
    case 'palette':
      return <Palette className={className} />;
    case 'brain':
      return <Brain className={className} />;
    case 'globe':
      return <Globe className={className} />;
    case 'shield':
      return <ShieldCheck className={className} />;
    case 'award':
      return <Award className={className} />;
    case 'sparkles':
      return <Sparkles className={className} />;
    // Reservado para los apuntes personales (no aparece en el selector de íconos de materias)
    case 'personal':
      return <UserRound className={className} />;
    case 'book':
    default:
      return <BookOpen className={className} />;
  }
};

export interface SubjectIconProps {
  icon?: string;
  className?: string;
}

export const SubjectIcon: React.FC<SubjectIconProps> = ({ icon, className = 'w-4 h-4' }) => {
  return <>{renderSubjectGlyph(icon, className)}</>;
};

/** Lado en px de cada tamaño con nombre. */
const BADGE_SIZE = { xs: 16, sm: 20, select: 24, md: 32, lg: 40 } as const;

export interface SubjectBadgeProps {
  icon?: string;
  color?: string;
  /** xs (16 px) para chips y subtítulos junto a texto pequeño; un número, para un lado en px. */
  size?: keyof typeof BADGE_SIZE | number;
  className?: string;
}

/**
 * Ícono personalizado de la materia sobre su color: un cuadrado redondeado, igual en toda la app y en la
 * versión nativa (el círculo es de las personas). El ícono va en la tinta que se lea sobre el color. Es
 * decorativo (el nombre de la materia va siempre al lado) y es un <span> para poder ir en párrafos y chips.
 */
export const SubjectBadge: React.FC<SubjectBadgeProps> = ({ icon, color = '#00639B', size = 'select', className = '' }) => {
  const side = typeof size === 'number' ? size : BADGE_SIZE[size];
  const glyph = Math.round(side * (side <= 20 ? 0.62 : 0.5));
  return (
    <span
      aria-hidden="true"
      style={{ ...fillWithInk(color), width: side, height: side, borderRadius: Math.round(side * 0.28), '--glyph': `${glyph}px` } as React.CSSProperties}
      className={`flex shrink-0 select-none items-center justify-center overflow-hidden ${className}`}
    >
      {renderSubjectGlyph(icon, 'h-[var(--glyph)] w-[var(--glyph)]')}
    </span>
  );
};
