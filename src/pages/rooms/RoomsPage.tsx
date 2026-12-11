import React, { useState, useEffect } from 'react';
import { useAuthStore } from '../../hooks/useAuthStore';
import { useNavStore } from '../../hooks/useNavStore';
import { useRoomStore } from '../../hooks/useRoomStore';
import api from '../../utils/api';

interface Room {
  id: string;
  name: string;
  description: string;
  coverImage: string | null;
  visibility: string;
  maxMembers: number;
  _count?: { members: number };
}

export const RoomsPage: React.FC = () => {
  const setPage = useNavStore((s) => s.go);
  const { user, token } = useAuthStore();
  const setActiveRoom = useRoomStore((s) => s.setActiveRoom);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'public' | 'private'>('public');
  
  // Create room form state
  const [newRoomName, setNewRoomName] = useState('');
  const [newRoomDesc, setNewRoomDesc] = useState('');
  const [newRoomVisibility, setNewRoomVisibility] = useState('PUBLIC');
  const [isCreating, setIsCreating] = useState(false);

  // Join by code state
  const [showJoinCodeModal, setShowJoinCodeModal] = useState(false);
  const [roomCode, setRoomCode] = useState('');
  const [isJoiningCode, setIsJoiningCode] = useState(false);

  useEffect(() => {
    loadPublicRooms();
  }, []);

  const loadPublicRooms = async () => {
    try {
      const data = await api.get('/rooms/public');
      setRooms(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error('Failed to load rooms:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleJoinByCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomCode.trim() || !token) return;
    setIsJoiningCode(true);
    const code = roomCode.trim();
    try {
      let res: any = null;
      try {
        res = await api.post(`/rooms/invitations/${code}/accept`);
      } catch {
        res = await api.post(`/rooms/${code}/join`);
      }
      setShowJoinCodeModal(false);
      setRoomCode('');
      let targetId = code;
      if (res && res.roomId) targetId = res.roomId;
      else if (res && res.id) targetId = res.id;
      setActiveRoom(targetId);
      setPage('rooms');
    } catch (error: any) {
      alert(error?.message || 'Failed to join room with code');
    } finally {
      setIsJoiningCode(false);
    }
  };

  const handleJoinRoom = async (roomId: string) => {
    if (!token) {
      alert('Please log in to join rooms');
      return;
    }
    try {
      await api.post(`/rooms/${roomId}/join`);
      setActiveRoom(roomId);
      setPage('rooms');
    } catch (error: any) {
      alert(error?.message || 'Failed to join room');
    }
  };

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRoomName.trim() || !token) return;
    
    setIsCreating(true);
    try {
      const room: any = await api.post('/rooms', {
        name: newRoomName,
        description: newRoomDesc,
        visibility: newRoomVisibility,
      });
      setShowCreateModal(false);
      setNewRoomName('');
      setNewRoomDesc('');
      if (room && room.id) {
        setActiveRoom(room.id);
        setPage('rooms');
      } else {
        loadPublicRooms();
      }
    } catch (error: any) {
      alert(error?.message || 'Failed to create room');
    } finally {
      setIsCreating(false);
    }
  };

  const filteredRooms = rooms.filter(room => {
    const matchesSearch = room.name.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesFilter = filter === 'all' || room.visibility.toLowerCase() === filter;
    return matchesSearch && matchesFilter;
  });

  return (
    <div className="min-h-full bg-gradient-to-b from-zinc-950 via-zinc-900 to-zinc-950">
      {/* Header */}
      <div className="sticky top-0 z-10 bg-zinc-950/80 backdrop-blur-xl border-b border-white/5">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <h1 className="text-2xl font-bold text-white">Nisha Rooms</h1>
            <div className="flex items-center gap-3">
              <button
                onClick={() => {
                  if (!token) {
                    alert('Please log in first to join rooms with code.');
                    return;
                  }
                  setShowJoinCodeModal(true);
                }}
                className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-white rounded-full font-medium transition-colors border border-white/10 flex items-center gap-2 cursor-pointer"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"></path>
                  <polyline points="10 17 15 12 10 7"></polyline>
                  <line x1="15" y1="12" x2="3" y2="12"></line>
                </svg>
                Join with Code
              </button>
              <button
                onClick={() => {
                  if (!token) {
                    alert('Please log in first to create rooms.');
                    return;
                  }
                  setShowCreateModal(true);
                }}
                className="px-4 py-2 bg-emerald-500 hover:bg-emerald-600 text-white rounded-full font-medium transition-colors flex items-center gap-2 cursor-pointer"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="12" y1="5" x2="12" y2="19"></line>
                  <line x1="5" y1="12" x2="19" y2="12"></line>
                </svg>
                Create Room
              </button>
            </div>
          </div>
          
          {/* Filters */}
          <div className="flex items-center gap-4 mt-4">
            <input
              type="text"
              placeholder="Search rooms..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="flex-1 px-4 py-2 bg-zinc-800 border border-zinc-700 rounded-full text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500"
            />
            <div className="flex gap-2">
              {(['public', 'private', 'all'] as const).map((f) => (
                <button
                  key={f}
                  onClick={() => setFilter(f)}
                  className={`px-4 py-2 rounded-full text-sm font-medium transition-colors ${
                    filter === f
                      ? 'bg-emerald-500 text-white'
                      : 'bg-zinc-800 text-zinc-400 hover:text-white'
                  }`}
                >
                  {f.charAt(0).toUpperCase() + f.slice(1)}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Room Grid */}
      <div className="max-w-7xl mx-auto px-6 py-8">
        {loading ? (
          <div className="flex justify-center items-center h-64">
            <div className="w-8 h-8 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
          </div>
        ) : filteredRooms.length === 0 ? (
          <div className="text-center py-20">
            <p className="text-zinc-500 text-lg">No rooms found</p>
            {token && (
              <button
                onClick={() => setShowCreateModal(true)}
                className="mt-4 px-4 py-2 bg-emerald-500 hover:bg-emerald-600 text-white rounded-full"
              >
                Create the first room
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {filteredRooms.map((room) => (
              <div key={room.id} className="relative group rounded-xl overflow-hidden bg-zinc-900/50 hover:bg-zinc-800/60 transition-colors border border-white/5">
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
                      {room._count?.members || 0}/{room.maxMembers}
                    </span>
                    <button
                      onClick={() => handleJoinRoom(room.id)}
                      className="px-3 py-1 bg-emerald-500 hover:bg-emerald-600 text-white text-sm rounded-full transition-colors"
                    >
                      Join
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Create Room Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="bg-zinc-900 border border-white/10 rounded-2xl w-full max-w-md p-6">
            <h2 className="text-xl font-bold text-white mb-4">Create New Room</h2>
            <form onSubmit={handleCreateRoom}>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-zinc-400 mb-1">Room Name *</label>
                  <input
                    type="text"
                    value={newRoomName}
                    onChange={(e) => setNewRoomName(e.target.value)}
                    placeholder="Enter room name"
                    className="w-full px-4 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-zinc-400 mb-1">Description</label>
                  <textarea
                    value={newRoomDesc}
                    onChange={(e) => setNewRoomDesc(e.target.value)}
                    placeholder="What's this room about?"
                    className="w-full px-4 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500 h-24 resize-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-zinc-400 mb-1">Visibility</label>
                  <select
                    value={newRoomVisibility}
                    onChange={(e) => setNewRoomVisibility(e.target.value)}
                    className="w-full px-4 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-white focus:outline-none focus:border-emerald-500"
                  >
                    <option value="PUBLIC">Public - Discoverable by anyone</option>
                    <option value="PRIVATE">Private - Invitation only</option>
                  </select>
                </div>
              </div>
              <div className="flex gap-3 mt-6">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="flex-1 px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-white rounded-lg transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isCreating || !newRoomName.trim()}
                  className="flex-1 px-4 py-2 bg-emerald-500 hover:bg-emerald-600 disabled:bg-zinc-700 disabled:text-zinc-500 text-white rounded-lg transition-colors"
                >
                  {isCreating ? 'Creating...' : 'Create Room'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Join with Code Modal */}
      {showJoinCodeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="bg-zinc-900 border border-white/10 rounded-2xl w-full max-w-md p-6">
            <h2 className="text-xl font-bold text-white mb-4">Join Room with Code</h2>
            <form onSubmit={handleJoinByCode}>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-zinc-400 mb-1">Room Code or Invite Token *</label>
                  <input
                    type="text"
                    value={roomCode}
                    onChange={(e) => setRoomCode(e.target.value)}
                    placeholder="Enter room ID or invitation code"
                    className="w-full px-4 py-2 bg-zinc-800 border border-zinc-700 rounded-lg text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500 font-mono text-sm"
                    required
                  />
                  <p className="text-xs text-zinc-500 mt-1.5">Paste the private room invitation code or room ID shared by a friend.</p>
                </div>
              </div>
              <div className="flex gap-3 mt-6">
                <button
                  type="button"
                  onClick={() => setShowJoinCodeModal(false)}
                  className="flex-1 px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-white rounded-lg transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isJoiningCode || !roomCode.trim()}
                  className="flex-1 px-4 py-2 bg-emerald-500 hover:bg-emerald-600 disabled:bg-zinc-700 disabled:text-zinc-500 text-white rounded-lg transition-colors"
                >
                  {isJoiningCode ? 'Joining...' : 'Join Room'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
