import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { useAuthStore } from '../../hooks/useAuthStore';
import { useNavStore } from '../../hooks/useNavStore';
import { useRoomStore } from '../../hooks/useRoomStore';
import api from '../../utils/api';

interface RoomDetails {
  room: {
    id: string;
    name: string;
    description: string;
    coverImage: string | null;
    visibility: string;
    maxMembers: number;
    voiceEnabled: boolean;
    hostUserId: string;
  };
  membership: {
    role: string;
    status: string;
  } | null;
  members: Array<{
    id: string;
    userId: string;
    role: string;
    status: string;
    user: {
      profile: { displayName: string; avatarUrl: string | null };
    };
  }>;
  playbackState: {
    currentTrackId: string | null;
    playbackStatus: string;
    positionAtAnchor: number;
    playbackVersion: number;
  } | null;
}

interface Message {
  id: string;
  userId: string;
  content: string;
  messageType: string;
  createdAt: string;
  user: {
    profile: { displayName: string; avatarUrl: string | null };
  };
}

export const RoomDetailPage: React.FC<{ roomId: string }> = ({ roomId }) => {
  const navigate = useNavStore((s) => s.go);
  const { user, token } = useAuthStore();
  const setActiveRoom = useRoomStore((s) => s.setActiveRoom);
  const [roomData, setRoomData] = useState<RoomDetails | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'listen' | 'queue' | 'chat' | 'members'>('listen');
  const [isVoiceJoined, setIsVoiceJoined] = useState(false);
  const [reactionsAnim, setReactionsAnim] = useState<Array<{ id: string; emoji: string; left: number }>>([]);
  const syncInterval = useRef<any>(null);
  const chatInterval = useRef<any>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  const triggerReaction = async (emoji: string) => {
    try {
      await api.post(`/rooms/${roomId}/reactions`, { reactionType: emoji });
      const id = Math.random().toString();
      const left = Math.random() * 80 + 10;
      setReactionsAnim((prev) => [...prev, { id, emoji, left }]);
      setTimeout(() => {
        setReactionsAnim((prev) => prev.filter((r) => r.id !== id));
      }, 3000);
    } catch (err) {
      console.error('Failed to send reaction:', err);
    }
  };

  const handleExportQueue = async () => {
    try {
      const playlist: any = await api.post(`/rooms/${roomId}/export-queue`);
      alert(`Queue exported successfully to playlist "${playlist.name}"!`);
    } catch (error: any) {
      alert(error?.message || 'Failed to export queue');
    }
  };

  const loadRoomDetails = async () => {
    try {
      const data = await api.get(`/rooms/${roomId}`);
      setRoomData(data as any);
    } catch (error: any) {
      console.error('Failed to load room:', error);
      setActiveRoom(null);
      navigate('rooms');
    } finally {
      setLoading(false);
    }
  };

  const loadMessages = async () => {
    try {
      const data = await api.get(`/rooms/${roomId}/messages`);
      setMessages(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error('Failed to load messages:', error);
    }
  };

  useEffect(() => {
    if (roomId) {
      setActiveRoom(roomId);
      loadRoomDetails();
      loadMessages();
      
      syncInterval.current = setInterval(loadRoomDetails, 2000);
      chatInterval.current = setInterval(loadMessages, 3000);
    }
    return () => {
      if (syncInterval.current) clearInterval(syncInterval.current);
      if (chatInterval.current) clearInterval(chatInterval.current);
      setActiveRoom(null);
    };
  }, [roomId, setActiveRoom]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleLeaveRoom = async () => {
    try {
      await api.delete(`/rooms/${roomId}/leave`);
      navigate('rooms');
    } catch (error) {
      alert('Failed to leave room');
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim() || !token) return;

    try {
      await api.post(`/rooms/${roomId}/messages`, { content: newMessage });
      setNewMessage('');
      loadMessages();
    } catch (error) {
      alert('Failed to send message');
    }
  };

  const handleControlPlayback = async (action: string, position?: number) => {
    try {
      await api.post(`/rooms/${roomId}/playback`, { action, position });
      loadRoomDetails();
    } catch (error: any) {
      alert(error.response?.data?.message || 'Playback control failed');
    }
  };

  const handleVoiceToggle = async () => {
    if (!isVoiceJoined && token) {
      try {
        const data: any = await api.post(`/rooms/${roomId}/voice/token`);
        console.log('Voice token received:', data?.token);
        setIsVoiceJoined(true);
      } catch (error) {
        alert('Failed to join voice chat');
      }
    } else {
      setIsVoiceJoined(false);
    }
  };

  const isHost = roomData?.membership?.role === 'HOST';

  if (loading) {
    return (
      <div className="min-h-full bg-zinc-950 flex justify-center items-center">
        <div className="w-8 h-8 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!roomData) {
    return null;
  }

  return (
    <div className="min-h-full bg-gradient-to-b from-zinc-950 to-zinc-900">
      {/* Room Header */}
      <div className="sticky top-0 z-10 bg-zinc-950/80 backdrop-blur-xl border-b border-white/5">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <h1 className="text-2xl font-bold text-white">{roomData.room.name}</h1>
              {roomData.room.voiceEnabled && (
                <button
                  onClick={handleVoiceToggle}
                  className={`px-3 py-1 rounded-full text-xs font-medium transition-colors flex items-center gap-2 ${
                    isVoiceJoined 
                      ? 'bg-emerald-500 text-white' 
                      : 'bg-zinc-800 text-zinc-400 hover:text-white'
                  }`}
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"></path>
                    <path d="M19 10v2a7 7 0 0 1-14 0v-2"></path>
                    <line x1="12" y1="19" x2="12" y2="22"></line>
                  </svg>
                  {isVoiceJoined ? 'Voice Active' : 'Join Voice'}
                </button>
              )}
            </div>
            <div className="flex items-center gap-3">
              <p className="text-sm text-zinc-400 mr-4">
                {roomData.members.length} member{roomData.members.length !== 1 ? 's' : ''} • 
                {roomData.room.visibility === 'PUBLIC' ? ' Public' : ' Private'}
              </p>
              {!isHost && (
                <button
                  onClick={handleLeaveRoom}
                  className="px-4 py-2 bg-red-500/20 hover:bg-red-500/30 text-red-400 rounded-full text-sm transition-colors"
                >
                  Leave Room
                </button>
              )}
              <button
                onClick={() => navigate('rooms')}
                className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-white rounded-full text-sm transition-colors"
              >
                Back to Rooms
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="max-w-7xl mx-auto px-6 py-4 border-b border-white/5">
        <div className="flex gap-2">
          {(['listen', 'queue', 'chat', 'members'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-4 py-2 rounded-full text-sm font-medium transition-colors capitalize ${
                activeTab === tab
                  ? 'bg-emerald-500 text-white'
                  : 'bg-zinc-800/50 text-zinc-400 hover:text-white'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {/* Content Area */}
      <div className="max-w-7xl mx-auto px-6 py-8">
        {activeTab === 'listen' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <div className="aspect-square rounded-2xl bg-zinc-800 flex items-center justify-center overflow-hidden relative">
              {roomData.playbackState?.currentTrackId ? (
                <div className="text-center">
                   <div className="w-32 h-32 mx-auto mb-4 bg-zinc-700 rounded-full flex items-center justify-center animate-pulse">
                      <span className="text-emerald-500">Syncing...</span>
                   </div>
                   <p className="text-white text-lg font-semibold">Synchronized Audio</p>
                </div>
              ) : (
                <div className="text-center">
                  <svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="mx-auto mb-4 text-zinc-600">
                    <path d="M9 18V5l12-2v13"></path>
                    <circle cx="6" cy="18" r="3"></circle>
                    <circle cx="18" cy="16" r="3"></circle>
                  </svg>
                  <p className="text-zinc-500 text-lg">No track playing</p>
                </div>
              )}
            </div>
            <div>
              <h2 className="text-xl font-semibold text-white mb-4">Room Playback</h2>
              <p className="text-zinc-400 mb-6">
                {isHost 
                  ? 'You are the host. Use the controls below to play and pause music for everyone in the room.' 
                  : 'The host controls synchronized playback. Your player will sync automatically.'}
              </p>
              {isHost && (
                <div className="flex gap-3">
                   <button 
                    onClick={() => handleControlPlayback('pause')} 
                    className="px-6 py-3 bg-zinc-800 hover:bg-zinc-700 text-white rounded-full font-medium">
                    Pause
                   </button>
                   <button 
                    onClick={() => handleControlPlayback('play')} 
                    className="px-6 py-3 bg-emerald-500 hover:bg-emerald-600 text-white rounded-full font-medium">
                    Resume
                   </button>
                </div>
              )}
              <div className="mt-8 p-4 bg-zinc-900/50 rounded-xl border border-white/5">
                 <p className="text-xs text-zinc-500 mb-1">Playback Version</p>
                 <p className="text-zinc-300 font-mono">{roomData.playbackState?.playbackVersion || 0}</p>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'queue' && (
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-semibold text-white">Shared Queue</h2>
              <button
                onClick={handleExportQueue}
                className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-white text-sm rounded-full transition-colors border border-white/10 flex items-center gap-2 cursor-pointer"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"></path><polyline points="17 21 17 13 7 13 7 21"></polyline><polyline points="7 3 7 8 15 8"></polyline></svg>
                Export to Playlist
              </button>
            </div>
            <div className="bg-zinc-900/50 rounded-xl border border-white/5 p-8 text-center">
              <p className="text-zinc-500">Queue empty. Request a song or wait for tracks.</p>
            </div>
          </div>
        )}

        {activeTab === 'chat' && (
          <div className="flex flex-col h-[600px] bg-zinc-900/50 rounded-xl border border-white/5 overflow-hidden">
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {messages.length === 0 ? (
                <div className="h-full flex items-center justify-center text-zinc-500">
                  No messages yet. Start the conversation!
                </div>
              ) : (
                messages.map((msg) => (
                  <div key={msg.id} className={`flex gap-3 ${msg.userId === user?.id ? 'flex-row-reverse' : ''}`}>
                    <div className="w-8 h-8 rounded-full bg-zinc-800 overflow-hidden shrink-0">
                      {msg.user.profile.avatarUrl ? (
                        <img src={msg.user.profile.avatarUrl} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-xs text-zinc-500">
                          {msg.user.profile.displayName[0]}
                        </div>
                      )}
                    </div>
                    <div className={`max-w-[80%] p-3 rounded-2xl ${
                      msg.userId === user?.id 
                        ? 'bg-emerald-600 text-white rounded-tr-none' 
                        : 'bg-zinc-800 text-zinc-200 rounded-tl-none'
                    }`}>
                      <p className="text-xs font-bold opacity-70 mb-1">{msg.user.profile.displayName}</p>
                      <p className="text-sm">{msg.content}</p>
                    </div>
                  </div>
                ))
              )}
              <div ref={chatEndRef} />
            </div>
            <form onSubmit={handleSendMessage} className="p-4 bg-zinc-800/50 border-t border-white/5 flex gap-2">
              <input
                type="text"
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                placeholder="Type a message..."
                className="flex-1 px-4 py-2 bg-zinc-900 border border-zinc-700 rounded-full text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500"
                disabled={!token}
              />
              <button
                type="submit"
                disabled={!newMessage.trim() || !token}
                className="px-4 py-2 bg-emerald-500 hover:bg-emerald-600 disabled:bg-zinc-700 text-white rounded-full transition-colors"
              >
                Send
              </button>
            </form>
          </div>
        )}

        {activeTab === 'members' && (
          <div>
            <h2 className="text-xl font-semibold text-white mb-4">Members ({roomData.members.length})</h2>
            <div className="bg-zinc-900/50 rounded-xl border border-white/5 divide-y divide-white/5">
              {roomData.members.map((member) => (
                <div key={member.id} className="flex items-center gap-3 p-4">
                  <div className="w-10 h-10 rounded-full bg-zinc-800 flex items-center justify-center">
                    {member.user.profile.avatarUrl ? (
                      <img src={member.user.profile.avatarUrl} alt="" className="w-full h-full rounded-full object-cover" />
                    ) : (
                      <span className="text-zinc-500 text-sm">{member.user.profile.displayName?.[0]}</span>
                    )}
                  </div>
                  <div className="flex-1">
                    <p className="text-white font-medium">{member.user.profile.displayName}</p>
                    <p className="text-xs text-zinc-500 capitalize">{member.role}</p>
                  </div>
                  {member.status === 'ACTIVE' && (
                    <span className="w-2 h-2 bg-emerald-500 rounded-full"></span>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Floating Reaction Animations Overlay */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden z-50">
        {reactionsAnim.map((r) => (
          <motion.div
            key={r.id}
            initial={{ opacity: 1, y: 0, scale: 0.5 }}
            animate={{ opacity: 0, y: -400, scale: 1.5 }}
            transition={{ duration: 2.5, ease: 'easeOut' }}
            style={{ left: `${r.left}%` }}
            className="absolute bottom-20 text-4xl"
          >
            {r.emoji}
          </motion.div>
        ))}
      </div>

      {/* Reaction Toolbar */}
      <div className="fixed bottom-24 right-8 z-40 flex items-center gap-2 bg-zinc-900/95 backdrop-blur-md px-4 py-2 rounded-full border border-white/10 shadow-2xl">
        {['❤️', '🔥', '👏', '🎵', '😂'].map((emoji) => (
          <button
            key={emoji}
            onClick={() => triggerReaction(emoji)}
            className="hover:scale-125 transition-transform text-xl p-1.5 cursor-pointer"
            title={`Send ${emoji}`}
          >
            {emoji}
          </button>
        ))}
      </div>
    </div>
  );
};
