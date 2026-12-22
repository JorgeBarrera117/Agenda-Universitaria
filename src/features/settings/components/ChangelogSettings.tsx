import React, { useState } from 'react';
import { History, ScrollText } from 'lucide-react';
import { ChangelogEntryCard } from '../../../shared/components/ChangelogEntryCard';
import { Button } from '../../../shared/components/atoms';
import { APP_INFO } from '../../../shared/constants/appInfo';
import { changelogUpTo } from '../../../shared/constants/changelog';
import { SettingsActionTile, SettingsPaperBlock, SettingsStack } from './SettingsPrimitives';

/** Novedades que se ven sin abrir el historial (el resto, en «Ver todas las novedades»). */
const PREVIEW_ITEMS = 3;

/** En "Acerca de la agenda": las 3 novedades principales de la versión instalada y acceso al historial completo. */
export const ChangelogPreview: React.FC<{ onOpenAll: () => void }> = ({ onOpenAll }) => {
  const full = changelogUpTo().find((entry) => entry.version === APP_INFO.version);
  const current = full ? { ...full, changes: full.changes.slice(0, PREVIEW_ITEMS) } : undefined;
  const hidden = full ? full.changes.length - PREVIEW_ITEMS : 0;
  return (
    <SettingsPaperBlock icon={<ScrollText />} title="Novedades de la versión" subtitle={current ? undefined : 'Consulta qué trajo cada versión de la agenda.'}>
      {current && <ChangelogEntryCard entry={current} isCurrent plain />}
      <SettingsActionTile
        icon={<ScrollText />}
        title="Ver todas las novedades"
        subtitle={hidden > 0 ? `${hidden} más de esta versión y todas las anteriores` : 'Qué trajo cada versión'}
        onClick={onOpenAll}
      />
    </SettingsPaperBlock>
  );
};

/** Versiones a la vista al abrir el historial; el resto, al pedirlas. */
const LISTED_AT_FIRST = 5;

/** Historial completo hasta la versión instalada (la más nueva arriba, marcada como "Tu versión"). */
export const ChangelogList: React.FC = () => {
  const entries = changelogUpTo();
  const [showAll, setShowAll] = useState(false);
  const shown = showAll ? entries : entries.slice(0, LISTED_AT_FIRST);
  return (
    <SettingsStack>
      {shown.map((entry) => (
        <ChangelogEntryCard key={entry.version} entry={entry} isCurrent={entry.version === APP_INFO.version} />
      ))}
      {shown.length < entries.length && (
        <Button variant="secondary" icon={<History className="h-4 w-4" aria-hidden="true" />} onClick={() => setShowAll(true)} className="min-h-11 w-full">
          Ver las {entries.length - shown.length} versiones anteriores
        </Button>
      )}
    </SettingsStack>
  );
};
