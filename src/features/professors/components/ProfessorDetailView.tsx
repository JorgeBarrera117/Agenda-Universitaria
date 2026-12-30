import React from 'react';
import { BookOpen, BookPlus, CalendarCheck, CalendarPlus, Edit2, Mail, MapPin, Phone, Share2, Trash2, UserRound } from 'lucide-react';
import { M3KebabMenu } from '../../../shared/components/M3KebabMenu';
import { PAGE_HEADER_SECONDARY_BUTTON } from '../../../shared/components/PageHeader';
import {
  CopyButton,
  DetailAction,
  DetailActions,
  DetailHero,
  DetailRow,
  DetailRows,
  DetailScreen,
  DetailSection,
} from '../../../shared/components/detail/DetailKit';
import { SubjectBadge } from '../../subjects/components/SubjectIcon';
import type { Subject } from '../../subjects/types';
import type { Professor } from '../types';
import { SHORT_DAY_NAMES, type DayOfWeek, type ScheduleSlot } from '../../schedule/types';
import { SubjectWeekStrip } from '../../subjects/components/SubjectWeekStrip';
import { useTodayKey } from '../../agenda/hooks/useTodayKey';
import { scheduleWeekday } from '../../agenda/utils/agendaDates';
import { AREA_COLOR } from '../../../shared/components/floatingStyles';
import { ProfessorAvatar } from './ProfessorAvatar';

interface ProfessorDetailViewProps {
  professor: Professor;
  /** Materias que imparte. */
  subjects: Subject[];
  /** Clases de esas materias que da este docente (para «cuándo lo ves»). */
  slots: ScheduleSlot[];
  onBack: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onShareAgcontact: () => void;
  /** Abre "Contacto": llamar, WhatsApp, Telegram o guardarlo en la app que elija el estudiante. */
  onOpenContact: () => void;
  onSelectSubject?: (subject: Subject) => void;
}

const ROW_ICON = 'h-[18px] w-[18px]';
/** Lo que falta, con su botón: el mismo de «Programar clases» en la ficha de la materia. */
const EMPTY_ACTION_CLASS =
  'hit-44 inline-flex h-10 items-center gap-2 rounded-full bg-[var(--color-md-secondary-container)] px-4 text-sm font-medium text-[var(--color-md-on-secondary-container)] transition-colors hover:brightness-95';

/**
 * Ficha de un catedrático (mismo patrón que las demás fichas): lo que más se hace es contactarlo,
 * así que «Contacto» (llamar, WhatsApp, Telegram o guardar) y «Correo» van destacados debajo de
 * su nombre; luego sus asesorías y las materias que imparte.
 */
export const ProfessorDetailView: React.FC<ProfessorDetailViewProps> = ({
  professor,
  subjects,
  slots,
  onBack,
  onEdit,
  onDelete,
  onShareAgcontact,
  onOpenContact,
  onSelectSubject,
}) => {
  const phone = professor.phone?.trim();
  const email = professor.email?.trim();
  const tint = professor.color ?? subjects[0]?.color;
  const todayWeekday = scheduleWeekday(useTodayKey());
  /** «Lun y Mié»: los días de clase de una materia con este docente. */
  const daysOf = (subjectId: string) => {
    const days = [...new Set(slots.filter((slot) => slot.subjectId === subjectId).map((slot) => slot.dayOfWeek))].sort(
      (a, b) => a - b
    ) as DayOfWeek[];
    const names = days.map((day) => SHORT_DAY_NAMES[day]);
    return names.length <= 1 ? names.join('') : `${names.slice(0, -1).join(', ')} y ${names[names.length - 1]}`;
  };

  return (
    <DetailScreen
      title="Docente"
      onBack={onBack}
      backLabel="Volver a docentes"
      actions={
        <>
          <button type="button" onClick={onEdit} className={PAGE_HEADER_SECONDARY_BUTTON}>
            <Edit2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Editar</span>
          </button>
          <M3KebabMenu
            ariaLabel="Más opciones del docente"
            title={professor.name}
            subtitle={subjects.map((s) => s.name).join(' · ') || 'Docente'}
            accent={tint}
            items={[
              {
                id: 'share',
                label: 'Compartir docente',
                icon: <Share2 className="h-3.5 w-3.5 text-[var(--color-md-primary)]" />,
                onClick: onShareAgcontact,
              },
              {
                id: 'delete',
                label: 'Eliminar docente',
                icon: <Trash2 className="h-3.5 w-3.5" />,
                variant: 'destructive' as const,
                onClick: onDelete,
              },
            ]}
          />
        </>
      }
    >
      <DetailHero
        color={tint}
        titleId="professor-detail-name"
        leading={<ProfessorAvatar name={professor.name} icon={professor.icon} color={professor.color} size="xl" shape="circle" />}
        kicker={subjects.length === 1 ? subjects[0].name : subjects.length > 1 ? `${subjects.length} materias` : 'Sin materias'}
        title={professor.name}
        actions={
          <DetailActions>
            {phone && (
              <DetailAction
                variant="primary"
                icon={<Phone className="h-4 w-4" aria-hidden="true" />}
                label="Contacto"
                ariaLabel={`Contactar a ${professor.name}: llamar, WhatsApp, Telegram o guardar`}
                onClick={onOpenContact}
              />
            )}
            {email && (
              <DetailAction
                variant={phone ? 'tonal' : 'primary'}
                icon={<Mail className="h-4 w-4" aria-hidden="true" />}
                label="Correo"
                ariaLabel={`Escribir un correo a ${professor.name}`}
                href={`mailto:${email}`}
              />
            )}
            {!phone && !email && (
              <DetailAction variant="outlined" icon={<Edit2 className="h-4 w-4" aria-hidden="true" />} label="Agregar teléfono o correo" onClick={onEdit} />
            )}
          </DetailActions>
        }
      />

      {(phone || email) && (
        <DetailSection icon={<UserRound className="h-[18px] w-[18px]" />} title="Datos de contacto">
          <DetailRows>
            {phone && <DetailRow icon={<Phone className={ROW_ICON} />} label="Teléfono" value={phone} onClick={onOpenContact} trailing={<CopyButton text={phone} what="el teléfono" />} />}
            {email && <DetailRow icon={<Mail className={ROW_ICON} />} label="Correo" value={<>{email.slice(0, email.indexOf('@') + 1)}<wbr />{email.slice(email.indexOf('@') + 1)}</>} href={`mailto:${email}`} trailing={<CopyButton text={email} what="el correo" />} />}
          </DetailRows>
        </DetailSection>
      )}

      <DetailSection icon={<CalendarCheck className="h-[18px] w-[18px]" />} title="Asesorías y cubículo">
        {professor.office || professor.notes ? (
          <DetailRows>
            {professor.office && <DetailRow icon={<MapPin className={ROW_ICON} />} label="Cubículo u oficina" value={professor.office} />}
            {professor.notes && (
              <DetailRow icon={<CalendarCheck className={ROW_ICON} />} label="Asesorías y notas" value={professor.notes} multiline />
            )}
          </DetailRows>
        ) : (
          <div className="space-y-3">
            <p className="px-1 text-14px text-[var(--color-md-on-surface-variant)]">Aún no guardaste su cubículo ni cuándo da asesorías.</p>
            <button type="button" onClick={onEdit} className={EMPTY_ACTION_CLASS}>
              <CalendarPlus className={ROW_ICON} aria-hidden="true" />
              Agregar asesorías
            </button>
          </div>
        )}
      </DetailSection>

      <DetailSection icon={<BookOpen className="h-[18px] w-[18px]" />} title="Materias que imparte">
        {subjects.length === 0 ? (
          <div className="space-y-3">
            <p className="px-1 text-14px text-[var(--color-md-on-surface-variant)]">Todavía no tiene ninguna de tus materias.</p>
            <button type="button" onClick={onEdit} className={EMPTY_ACTION_CLASS}>
              <BookPlus className={ROW_ICON} aria-hidden="true" />
              Elegir materias
            </button>
          </div>
        ) : (
          <div className="space-y-3">
          {/* Cuándo lo ves en clase: la misma tira de la semana de Materias, en su color (ADR 021) */}
          {slots.length > 0 && (
            <div className="max-w-sm">
              <SubjectWeekStrip slots={slots} color={tint ?? AREA_COLOR.professors} todayWeekday={todayWeekday} />
            </div>
          )}
          <DetailRows>
            {subjects.map((subject) => (
              <DetailRow
                key={subject.id}
                icon={null}
                leading={<SubjectBadge icon={subject.icon} color={subject.color} size="lg" />}
                value={subject.name}
                detail={[subject.code, daysOf(subject.id)].filter(Boolean).join(' · ')}
                onClick={onSelectSubject ? () => onSelectSubject(subject) : undefined}
              />
            ))}
          </DetailRows>
          </div>
        )}
      </DetailSection>
    </DetailScreen>
  );
};
