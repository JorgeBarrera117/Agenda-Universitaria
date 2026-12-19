import React from 'react';
import type { Editor } from '@tiptap/react';
import { DatePickerDialog } from '../../../../shared/components/pickers/DatePickerField';
import type { FormulaEdit } from '../../types/editorToolbar';
import { insertReference } from '../../utils/apaDocument';
import { dateText } from '../../utils/editorText';
import { FormulaModal } from '../FormulaModal';
import { ReferenceGeneratorModal } from '../ReferenceGeneratorModal';

interface EditorDialogsProps {
  editor: Editor;
  formulaEdit: FormulaEdit | null;
  setFormulaEdit: (edit: FormulaEdit | null) => void;
  isReferenceOpen: boolean;
  setIsReferenceOpen: (open: boolean) => void;
  isDatePickerOpen: boolean;
  setIsDatePickerOpen: (open: boolean) => void;
  showNotice: (text: string) => void;
}

/** Cuadros que escriben en el apunte: fórmula, referencia APA y fecha. */
export const EditorDialogs: React.FC<EditorDialogsProps> = ({
  editor,
  formulaEdit,
  setFormulaEdit,
  isReferenceOpen,
  setIsReferenceOpen,
  isDatePickerOpen,
  setIsDatePickerOpen,
  showNotice,
}) => {
  const chain = () => editor.chain().focus();

  /** Escribe la fecha elegida en el calendario, con mayúscula al inicio de un párrafo. */
  const insertDate = (dateKey: string) => {
    setIsDatePickerOpen(false);
    const [year, month, day] = dateKey.split('-').map(Number);
    const capitalize = editor.state.selection.$from.parentOffset === 0;
    chain().insertContent(`${dateText(new Date(year, month - 1, day), capitalize)} `).run();
  };

  return (
    <>
      {/* Editor de fórmulas: insertar una nueva o cambiar / quitar la que se tocó */}
      {formulaEdit && (
        <FormulaModal
          initialLatex={formulaEdit.latex}
          initialKind={formulaEdit.kind}
          onClose={() => setFormulaEdit(null)}
          onDelete={
            formulaEdit.pos === undefined
              ? undefined
              : () => {
                  const { pos, kind } = formulaEdit;
                  setFormulaEdit(null);
                  if (kind === 'inline') chain().deleteInlineMath({ pos }).run();
                  else chain().deleteBlockMath({ pos }).run();
                }
          }
          onSave={(latex, kind) => {
            const editing = formulaEdit;
            setFormulaEdit(null);
            if (editing.pos === undefined) {
              if (kind === 'inline') chain().insertInlineMath({ latex }).run();
              else chain().insertBlockMath({ latex }).run();
            } else if (kind === editing.kind) {
              if (kind === 'inline') chain().updateInlineMath({ latex, pos: editing.pos }).run();
              else chain().updateBlockMath({ latex, pos: editing.pos }).run();
            } else {
              // Cambió de «en la línea» a «centrada aparte» (o al revés): se reemplaza en el mismo sitio
              let next = chain();
              next = editing.kind === 'inline' ? next.deleteInlineMath({ pos: editing.pos }) : next.deleteBlockMath({ pos: editing.pos });
              next = kind === 'inline' ? next.insertInlineMath({ latex, pos: editing.pos }) : next.insertBlockMath({ latex, pos: editing.pos });
              next.run();
            }
          }}
        />
      )}

      {/* Generador de referencias APA: la cita va al cursor y la referencia a «Referencias» */}
      {isReferenceOpen && (
        <ReferenceGeneratorModal
          onClose={() => setIsReferenceOpen(false)}
          onInsert={(reference, citation) => {
            setIsReferenceOpen(false);
            if (citation) chain().insertContent(`${citation} `).run();
            insertReference(editor, reference);
            showNotice('Referencia agregada en orden alfabético.');
          }}
        />
      )}

      {/* Calendario: se elige el día y se escribe en el cursor */}
      {isDatePickerOpen && (
        <DatePickerDialog
          initial=""
          allowClear={false}
          title="Insertar fecha"
          confirmLabel="Insertar"
          onCancel={() => setIsDatePickerOpen(false)}
          onConfirm={insertDate}
        />
      )}
    </>
  );
};
