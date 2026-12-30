import { useEffect, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import type { Editor } from '@tiptap/react';
import { TextSelection } from '@tiptap/pm/state';
import type { ToolbarSection } from '../types/editorToolbar';
import { DOCKED_SECTION_ORDER, TOOLBAR_SECTIONS } from '../utils/editorToolbarOptions';
import type { SelectedMedia } from './useSelectedMedia';

interface ToolbarSectionsOptions {
  editor: Editor | null;
  docked: boolean;
  media: Pick<SelectedMedia, 'selectedMedia' | 'mediaKind' | 'selectedShape' | 'isDiagram'>;
  /** Apartados que dependen de lo que recibe el editor. */
  available: Record<'disposicion' | 'apa' | 'vista' | 'archivo', boolean>;
  onOpenBackstage?: () => void;
  closeMenus: () => void;
  /** Devuelve la fila de herramientas al principio al cambiar de apartado. */
  resetScroll: () => void;
}

/** Apartados de la barra (Inicio, Insertar, Tabla…): cuáles se ven, cuál está abierto y cómo se cambia. */
export function useToolbarSections({ editor, docked, media, available, onOpenBackstage, closeMenus, resetScroll }: ToolbarSectionsOptions) {
  const [section, setSection] = useState<ToolbarSection>('inicio');
  const [prevInTable, setPrevInTable] = useState(false);
  /** Apartado al que se vuelve al soltar la foto si se había abierto «Formato de imagen». */
  const [sectionBeforeMedia, setSectionBeforeMedia] = useState<ToolbarSection>('inicio');
  const [prevMediaSelected, setPrevMediaSelected] = useState(false);
  /** Apartado al que se vuelve al soltar el texto elegido (teléfono). */
  const [sectionBeforeText, setSectionBeforeText] = useState<ToolbarSection | null>(null);
  const [prevTextSelected, setPrevTextSelected] = useState(false);

  const inTable = editor?.isActive('table') ?? false;
  // Pueden cambiar dos cosas a la vez (elegir una palabra de una tabla): cada paso parte del anterior
  let next = section;
  // La pestaña «Tabla» aparece (y se abre sola) al entrar en una tabla, como en Word; al salir vuelve a Inicio
  if (inTable !== prevInTable) {
    setPrevInTable(inTable);
    if (inTable) next = 'tabla';
    else if (next === 'tabla') next = 'inicio';
  }
  // La pestaña «Formato de imagen» aparece al seleccionar una foto, pero no se abre sola: se resalta para
  // que se note que la imagen tiene opciones. Al soltar la foto se vuelve al apartado de antes.
  const mediaSelected = Boolean(media.selectedMedia && media.mediaKind);
  if (mediaSelected !== prevMediaSelected) {
    setPrevMediaSelected(mediaSelected);
    if (!mediaSelected && next === 'formato') next = sectionBeforeMedia;
  }
  // Teléfono: al elegir texto salen sus herramientas (negrita, resaltar, enlace…), esté abierto el apartado
  // que esté; al soltarlo se vuelve al de antes, salvo que se haya abierto otro entretanto
  const selection = editor?.state.selection;
  const textSelected = !docked && selection instanceof TextSelection && !selection.empty;
  if (textSelected !== prevTextSelected) {
    setPrevTextSelected(textSelected);
    if (textSelected) {
      setSectionBeforeText(next === 'inicio' ? null : next);
      next = 'inicio';
    } else {
      if (sectionBeforeText && next === 'inicio' && (sectionBeforeText !== 'tabla' || inTable)) next = sectionBeforeText;
      setSectionBeforeText(null);
    }
  }
  if (next !== section) setSection(next);
  const orderedSections = DOCKED_SECTION_ORDER.flatMap((id) => TOOLBAR_SECTIONS.filter((item) => item.id === id)).map((item) =>
    item.id === 'apa'
      ? { ...item, label: 'Referencias' }
      : item.id === 'formato' && media.mediaKind === 'voiceNote'
        ? { ...item, label: 'Nota de voz' }
        : item.id === 'formato' && media.isDiagram
          ? { ...item, label: 'Formato del diagrama' }
          : item.id === 'formato' && media.selectedShape
            ? { ...item, label: 'Formato de la forma' }
            : item
  );
  const visibleSections = orderedSections.filter((item) =>
    item.id === 'tabla' ? inTable : item.id === 'formato' ? mediaSelected : item.id === 'inicio' || item.id === 'insertar' ? true : available[item.id]
  );
  const activeSection: ToolbarSection = visibleSections.some((item) => item.id === section) ? section : 'inicio';
  const activeSectionLabel = visibleSections.find((item) => item.id === activeSection)?.label ?? 'Inicio';
  /** `keepMenu`: el panel de opciones sigue abierto mientras la barra cambia de apartado. */
  const chooseSection = (next: ToolbarSection, keepMenu = false) => {
    if (next === 'archivo' && docked && onOpenBackstage) {
      closeMenus();
      onOpenBackstage();
      return;
    }
    if (next === 'formato' && section !== 'formato') setSectionBeforeMedia(activeSection);
    setSection(next);
    setSectionBeforeText(null);
    if (!keepMenu) closeMenus();
  };
  // Otro apartado (elegido o abierto solo) empieza por sus primeras herramientas
  useEffect(() => {
    resetScroll();
  }, [activeSection, resetScroll]);

  /** Pestañas de la barra: ←/→ e Inicio/Fin cambian de apartado (con una sola parada de Tab). */
  const handleTabKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>, index: number) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const count = visibleSections.length;
    const nextIndex = event.key === 'Home' ? 0 : event.key === 'End' ? count - 1 : (index + (event.key === 'ArrowRight' ? 1 : -1) + count) % count;
    chooseSection(visibleSections[nextIndex].id);
    const tabs = event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="tab"]');
    tabs?.[nextIndex]?.focus();
  };

  return { visibleSections, activeSection, activeSectionLabel, mediaSelected, textSelected, chooseSection, handleTabKeyDown };
}

export type ToolbarSections = ReturnType<typeof useToolbarSections>;
