import React from 'react';

interface RoomCardProps {
  room: any;
  onJoin: (id: string) => void;
}

export const RoomCard: React.FC<RoomCardProps> = ({ room, onJoin }) => {
  const memberCount = room._count?.members || 0;
  
  return (
    <div className="relative group rounded-xl overflow-hidden bg-zinc-900/50 hover:bg-zinc-800/60 transition-colors border border-white/5">
      {room.coverImage && (
        <img 
          src={room.coverImage} 
          alt={room.name}
          className="w-full h-48 object-cover opacity-80 group-hover:opacity-100 transition-opacity"
        />
      )}
      <div className="p-4">
        <div className="flex justify-between items-start mb-2">
          <h3 className="text-lg font-semibold text-white truncate">{room.name}</h3>
          <span className={`px-2 py-1 text-xs rounded-full ${
            room.visibility === 'PUBLIC' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-amber-500/20 text-amber-400'
          }`}>
            {room.visibility.toLowerCase()}
          </span>
        </div>
        <p className="text-sm text-zinc-400 mb-3 line-clamp-2">{room.description}</p>
        <div className="flex items-center justify-between text-sm">
          <span className="text-zinc-500 flex items-center gap-1">
            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
              <circle cx="9" cy="7" r="4"></circle>
              <path d="M23 21v-2a4 4 0 0 0-3-3.87"></path>
              <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
            </svg>
            {memberCount}/{room.maxMembers}
          </span>
          <button
            onClick={() => onJoin(room.id)}
            className="px-3 py-1 bg-emerald-500 hover:bg-emerald-600 text-white text-sm rounded-full transition-colors"
          >
            Join
          </button>
        </div>
      </div>
    </div>
  );
};
