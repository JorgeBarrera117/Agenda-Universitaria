import type { ToastAction } from '../../../shared/components/ContextualToast';

/** Aviso de la sala, con una acción opcional («Deshacer», «Dejar que vuelva»). */
export type RoomToast = (message: string, action?: ToastAction) => void;
