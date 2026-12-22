import React, { useState } from 'react';
import { Download, MonitorSmartphone, Radio, ScanQrCode, Send } from 'lucide-react';
import { setRoomScreenOpen } from '../../localRoom/services/roomStore';
import { SettingsActionTile, SettingsPaperBlock } from '../../settings/components/SettingsPrimitives';
import { hostKind } from '../services/transferAvailability';
import { TransferLauncher, type TransferAction } from './TransferLauncher';

interface DeviceTransferCardProps {
  onShowToast: (message: string) => void;
}

/**
 * Ajustes → Datos y copias de seguridad: pasar los datos a otro dispositivo por wifi con un
 * código QR.
 * - Windows: recibir del teléfono o enviar al teléfono.
 * - Android: además, escanear el código de otro dispositivo.
 */
export const DeviceTransferCard: React.FC<DeviceTransferCardProps> = ({ onShowToast }) => {
  const [action, setAction] = useState<TransferAction | null>(null);
  const kind = hostKind();

  if (!kind) return null;
  const isPhone = kind === 'phone';

  return (
    <SettingsPaperBlock
      title={isPhone ? 'Pasar datos con otro dispositivo' : 'Pasar datos con el teléfono'}
      subtitle={
        isPhone
          ? 'Con otro teléfono o con la PC, por wifi o con el punto de acceso de un teléfono. Sin cables ni internet.'
          : 'Por tu wifi, sin cables ni internet. El teléfono y la computadora deben estar en la misma red.'
      }
      icon={<MonitorSmartphone className="h-4 w-4" />}
      >
        <div className={`grid grid-cols-1 gap-2 ${isPhone ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>
          {isPhone && (
            <SettingsActionTile
              icon={<ScanQrCode className="h-4 w-4" />}
              title="Escanear un código"
              subtitle="El de la PC u otro teléfono"
              onClick={() => setAction('scan')}
            />
          )}
          <SettingsActionTile
            icon={<Send className="h-4 w-4" />}
            title={isPhone ? 'Enviar a otro teléfono' : 'Enviar al teléfono'}
            subtitle={isPhone ? 'Este teléfono muestra un código' : 'Lleva al teléfono los datos de aquí'}
            onClick={() => setAction('to-phone')}
          />
          <SettingsActionTile
            icon={<Download className="h-4 w-4" />}
            title={isPhone ? 'Recibir de otro teléfono' : 'Recibir del teléfono'}
            subtitle={isPhone ? 'Este teléfono muestra un código' : 'Trae aquí los datos del teléfono'}
            onClick={() => setAction('to-pc')}
          />
        </div>
        {/* Compartir elementos sueltos con compañeros cercanos (Sala de Intercambio Local) */}
        <SettingsActionTile
          icon={<Radio className="h-4 w-4" />}
          title="Sala Local con compañeros"
          subtitle="Para compartir solo algunas cosas con quienes estén cerca"
          onClick={() => setRoomScreenOpen(true)}
        />

      {action && <TransferLauncher initialAction={action} onClose={() => setAction(null)} onShowToast={onShowToast} />}
    </SettingsPaperBlock>
  );
};
