import { Replace, Search } from 'lucide-react';
import type { SelectedMedia } from '../hooks/useSelectedMedia';
import type { ToolbarGroup, ToolbarSection } from '../types/editorToolbar';
import type { ToolbarContext } from '../types/toolbarContext';
import { fileCommandLabel, sectionOptions, type EditorOption } from './editorOptions';
import { BLOCK_TYPES } from './editorToolbarOptions';
import { buildMediaActions } from './mediaActions';
import { setBlockType } from './textFormat';
import { buildToolbarGroups } from './toolbarGroups';

/** Todas las opciones de los apartados a la vista, más lo que en el teléfono está en el menú «⋮». */
export function collectEditorOptions(context: ToolbarContext, sections: { id: ToolbarSection; label: string }[], media: SelectedMedia): EditorOption[] {
  const { editor, docked, format, fileCommands, openSearch, showNotice } = context;
  const styles: ToolbarGroup = {
    label: 'Tipo de párrafo',
    actions: BLOCK_TYPES.map((block) => ({
      id: `block-${block.id}`,
      label: block.label,
      icon: block.icon,
      // Tocar el que ya está puesto lo quita, como la negrita
      run: () => setBlockType(editor, format.currentBlock, format.currentBlock === block.id ? 'paragraph' : block.id),
      isActive: format.currentBlock === block.id,
    })),
  };
  const search: ToolbarGroup = {
    label: 'Buscar en el apunte',
    actions: [
      { id: 'find', label: 'Buscar', icon: Search, run: () => openSearch('find') },
      { id: 'replace', label: 'Reemplazar', icon: Replace, run: () => openSearch('replace') },
    ],
  };
  const groupsOf = (id: ToolbarSection): ToolbarGroup[] => {
    if (id === 'formato') return buildMediaActions(editor, media, showNotice);
    // «Enlace» sale en Inicio al elegir texto en el teléfono, pero su sitio en el panel es Insertar
    if (id === 'inicio') return docked ? [...buildToolbarGroups(id, context), styles] : [styles, ...buildToolbarGroups(id, context).map((group) => ({ ...group, actions: group.actions.filter((action) => action.id !== 'link') })), search];
    if (id === 'archivo') return [{ label: 'Archivo', actions: fileCommands.map((command) => ({ ...command, label: fileCommandLabel(command) })) }];
    return buildToolbarGroups(id, context);
  };
  // En el teléfono «Archivo» no es un apartado de la barra (va en «⋮»), pero aquí también se encuentra
  const all = docked || fileCommands.length === 0 ? sections : [...sections, { id: 'archivo' as const, label: 'Archivo' }];
  return all.flatMap((section) => sectionOptions(section, groupsOf(section.id)));
}
