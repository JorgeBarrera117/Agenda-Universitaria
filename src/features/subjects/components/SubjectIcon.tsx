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

export interface SubjectBadgeProps {
  icon?: string;
  color?: string;
  /** xs (16px) para chips y subtítulos junto a texto pequeño. */
  size?: 'xs' | 'select' | 'sm' | 'md' | 'lg';
  className?: string;
}

/**
 * Ícono personalizado de la materia sobre su color. Es decorativo (el nombre de la materia va
 * siempre al lado) y es un <span> para poder ir dentro de párrafos y chips.
 */
export const SubjectBadge: React.FC<SubjectBadgeProps> = ({
  icon,
  color = '#00639B',
  size = 'select',
  className = '',
}) => {
  const sizeStyles = {
    xs: { box: 'w-4 h-4', shape: 'rounded-[5px]', icon: 'w-2.5 h-2.5', depth: 'shadow-2xs' },
    select: { box: 'w-6 h-6', shape: 'rounded-lg', icon: 'w-3.5 h-3.5', depth: 'shadow-md ring-2 ring-white/20' },
    sm: { box: 'w-5 h-5', shape: 'rounded-lg', icon: 'w-3 h-3', depth: 'shadow-md ring-2 ring-white/20' },
    md: { box: 'w-8 h-8', shape: 'rounded-xl', icon: 'w-4 h-4', depth: 'shadow-md ring-2 ring-white/20' },
    lg: { box: 'w-10 h-10', shape: 'rounded-2xl', icon: 'w-5 h-5', depth: 'shadow-md ring-2 ring-white/20' },
  }[size];

  return (
    <span
      style={{ backgroundColor: color }}
      aria-hidden="true"
      // Con Suave (ADR 021), un círculo plano del color de la materia; en las tarjetas (md y lg), con un
      // aro fino separado por un margen de papel
      className={`${sizeStyles.box} ${sizeStyles.shape} ${sizeStyles.depth} text-white flex items-center justify-center shrink-0 select-none overflow-hidden soft:rounded-full soft:shadow-none! ${
        size === 'md' || size === 'lg' ? 'soft:ring-1 soft:ring-[var(--color-md-outline-variant)] soft:ring-offset-2 soft:ring-offset-[var(--md-card-surface)]' : 'soft:ring-0'
      } ${className}`}
    >
      {renderSubjectGlyph(icon, sizeStyles.icon)}
    </span>
  );
};

