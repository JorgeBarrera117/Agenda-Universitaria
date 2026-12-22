import { useMemo } from 'react';
import { roomContactRepository } from '../repositories/roomContactRepository';
import type { RoomMember } from '../types/room';
import type { RoomToast } from '../types/toast';
import { firstName } from '../utils/roomText';

/** Guardar y quitar compañeros, con su aviso y «Deshacer». */
export function useCompanionActions(onShowToast: RoomToast) {
  return useMemo(() => {
    const fail = (err: unknown) => onShowToast(err instanceof Error ? err.message : 'No se pudo cambiar tus compañeros.');
    const remove = async (peerId: string, name: string) => {
      try {
        const contact = await roomContactRepository.remove(peerId);
        onShowToast(
          `${firstName(name)} ya no está en tus compañeros.`,
          contact && { label: 'Deshacer', onClick: () => void roomContactRepository.restore(contact).catch(fail) }
        );
      } catch (err) {
        fail(err);
      }
    };
    const toggle = async (member: RoomMember, photo: string | undefined, saved: boolean) => {
      if (!member.peerId) return;
      if (saved) return remove(member.peerId, member.name);
      try {
        await roomContactRepository.saveMember(member, photo);
        onShowToast(`${firstName(member.name)} quedó en tus compañeros guardados.`);
      } catch (err) {
        fail(err);
      }
    };
    return { remove, toggle };
  }, [onShowToast]);
}
