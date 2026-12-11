import { create } from 'zustand';

interface RoomState {
  activeRoomId: string | null;
  setActiveRoom: (id: string | null) => void;
}

export const useRoomStore = create<RoomState>((set) => ({
  activeRoomId: null,
  setActiveRoom: (id) => set({ activeRoomId: id }),
}));
