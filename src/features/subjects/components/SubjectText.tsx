import React from 'react';
import type { Subject } from '../types';
import { FACT_SEPARATOR, subjectPieces } from '../utils/subjectPieces';
import { SubjectBadge } from './SubjectIcon';

interface SubjectTextProps {
  /** Datos separados por « · »: «Tarea · Cálculo · Aula 3». */
  text: string;
  /** Las materias que nombra; las que faltan se ignoran. */
  subjects: readonly (Subject | undefined)[];
}

/**
 * Un renglón de datos donde cada materia lleva delante su ícono y su color, los que eligió el usuario
 * (ADR 062). Van dentro del texto: el contenedor decide si se corta o baja de renglón, y el ícono no se
 * queda solo al final de una línea. La base del dibujo se apoya en la del texto: así se ven centrados.
 */
export const SubjectText: React.FC<SubjectTextProps> = ({ text, subjects }) => (
  <>
    {subjectPieces(text, subjects).map(({ text: piece, subject }, index) => {
      const [first, ...rest] = piece.split(' ');
      return (
        <React.Fragment key={index}>
          {index > 0 && FACT_SEPARATOR}
          {subject ? (
            <>
              <span className="whitespace-nowrap">
                <SubjectBadge icon={subject.icon} color={subject.color} size="xs" className={`${index > 0 ? 'ml-0.5' : ''} mr-1 inline-flex!`} />
                {first}
              </span>
              {rest.length > 0 && ` ${rest.join(' ')}`}
            </>
          ) : (
            piece
          )}
        </React.Fragment>
      );
    })}
  </>
);
