import React, { useEffect, useRef, useState } from 'react';
import { Ban, CalendarHeart, Check, Dices, Sparkles } from 'lucide-react';
import { SegmentedControl, type SegmentedOption } from '../../../shared/components/form';
import { ChoiceChip } from '../../../shared/components/form/ChoiceChip';
import { ACCESSORY_GROUPS, AVATAR_ACCESSORIES, backAccessory, topAccessory, type AccessoryGroup, type AvatarAccessory } from '../../../shared/avatar/accessories';
import { AvatarWithAccessories } from '../../../shared/avatar/AvatarWithAccessories';
import { SettingsPaperBlock } from './SettingsPrimitives';

type Place = 'top' | 'back';

interface AvatarAccessoryPickerProps {
  /** Encima: "auto", "none" o un id. Detrás: "none" o un id. */
  top: string;
  back: string;
  onTopChange: (id: string) => void;
  onBackChange: (id: string) => void;
  /** La foto en miniatura: cada opción se enseña puesta. */
  renderPhoto: (className: string) => React.ReactNode;
}

const PLACES: SegmentedOption<Place>[] = [
  { value: 'top', label: 'Encima' },
  { value: 'back', label: 'Detrás' },
];
const TOP_ITEMS = AVATAR_ACCESSORIES.filter((item) => !item.back);
const BACK_ITEMS = AVATAR_ACCESSORIES.filter((item) => item.back);
const TOP_GROUPS = ACCESSORY_GROUPS.filter((group) => TOP_ITEMS.some((item) => item.group === group.id));

const pick = (items: readonly AvatarAccessory[], current: string): string => {
  const others = items.filter((item) => item.id !== current);
  return others[Math.floor(Math.random() * others.length)].id;
};

/**
 * Adornos de la foto (ADR 065): uno encima y otro detrás, que se pueden combinar. Los de encima van por
 * temas para no enseñar cincuenta a la vez, y cada opción se ve puesta sobre la foto del estudiante.
 */
export const AvatarAccessoryPicker: React.FC<AvatarAccessoryPickerProps> = ({ top, back, onTopChange, onBackChange, renderPhoto }) => {
  const [place, setPlace] = useState<Place>('top');
  const [group, setGroup] = useState<AccessoryGroup>(() => topAccessory(top, null)?.group ?? 'classic');

  const themesRef = useRef<HTMLDivElement>(null);

  // El tema elegido queda a la vista aunque la fila se desplace (sin mover la página)
  useEffect(() => {
    const row = themesRef.current;
    const chip = row?.querySelector<HTMLElement>('[aria-checked="true"]');
    if (row && chip) row.scrollTo({ left: chip.offsetLeft - row.offsetLeft - 16 });
  }, [group, place]);

  const isTop = place === 'top';
  const items = isTop ? TOP_ITEMS.filter((item) => item.group === group) : BACK_ITEMS;
  const selected = isTop ? top : back;
  const select = isTop ? onTopChange : onBackChange;
  const names = [topAccessory(top, null)?.label ?? (top === 'auto' ? 'Automático' : null), backAccessory(back)?.label].filter(Boolean);

  const surprise = () => {
    const nextTop = pick(TOP_ITEMS, top);
    onTopChange(nextTop);
    onBackChange(pick(BACK_ITEMS, back));
    setGroup(topAccessory(nextTop, null)?.group ?? group);
  };

  return (
    <SettingsPaperBlock
      icon={<Sparkles />}
      title="Adornos"
      subtitle={names.length > 0 ? names.join(' + ') : 'Uno encima y otro detrás de tu foto'}
      aside={
        <button
          type="button"
          onClick={surprise}
          className="hit-44 inline-flex h-10 items-center gap-1.5 rounded-full bg-[var(--color-md-secondary-container)] px-3.5 text-13px font-bold text-[var(--color-md-on-secondary-container)] transition-transform duration-150 ease-out active:scale-[0.97]"
        >
          <Dices className="h-4 w-4" aria-hidden="true" />
          Sorpréndeme
        </button>
      }
    >
      <SegmentedControl value={place} onChange={setPlace} options={PLACES} ariaLabel="Dónde va el adorno" />

      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Automático o ninguno">
        {isTop && (
          <ChoiceChip on="card" role="radio" selected={top === 'auto'} onClick={() => onTopChange('auto')} icon={<CalendarHeart className="h-4 w-4" aria-hidden="true" />}>
            Según la temporada
          </ChoiceChip>
        )}
        <ChoiceChip on="card" role="radio" selected={selected === 'none'} onClick={() => select('none')} icon={<Ban className="h-4 w-4" aria-hidden="true" />}>
          Sin adorno
        </ChoiceChip>
      </div>

      {isTop && (
        <div
          ref={themesRef}
          className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0"
          role="radiogroup"
          aria-label="Tema de los adornos"
        >
          {TOP_GROUPS.map((item) => (
            <ChoiceChip key={item.id} on="card" role="radio" selected={group === item.id} onClick={() => setGroup(item.id)} className="shrink-0">
              {item.label}
            </ChoiceChip>
          ))}
        </div>
      )}

      <div className="grid grid-cols-[repeat(auto-fill,minmax(94px,1fr))] gap-2" role="radiogroup" aria-label={isTop ? 'Adornos para encima de la foto' : 'Adornos para detrás de la foto'}>
        {items.map((item) => {
          const active = selected === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => select(item.id)}
              className={`relative flex min-h-[128px] flex-col items-center justify-end gap-3 rounded-2xl px-1.5 pb-2.5 transition-[transform,background-color] duration-150 ease-out active:scale-[0.97] ${
                active
                  ? 'bg-[var(--color-md-primary-container)] text-[var(--color-md-on-primary-container)] ring-[1.5px] ring-[var(--color-md-outline)]'
                  : 'bg-[var(--color-md-surface-container)] text-[var(--color-md-on-surface)] hover:bg-[var(--color-md-surface-container-high)] dark:bg-[var(--color-md-surface-container-high)]'
              }`}
            >
              <AvatarWithAccessories top={item.back ? undefined : item} back={item.back ? item : undefined}>
                {renderPhoto('h-11 w-11 rounded-[40%] text-sm')}
              </AvatarWithAccessories>
              <span className="flex min-h-[32px] items-center text-center text-xs font-semibold leading-4">{item.label}</span>
              {active && (
                <span className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[var(--color-md-primary)] text-[var(--color-md-on-primary)]">
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              )}
            </button>
          );
        })}
      </div>
    </SettingsPaperBlock>
  );
};
