import { useRoomStore } from '../store/useRoomStore';

const PresenceList = () => {
  const { presence } = useRoomStore();

  const getStatusColor = (isOnline: boolean) => {
    return isOnline ? '#10b981' : '#ef4444'; // Green for online, red for offline
  };

  const getStatusLabel = (isOnline: boolean) => {
    return isOnline ? 'Online' : 'Offline';
  };

  return (
    <div className="bg-white border border-gray-200 rounded-lg overflow-hidden flex flex-col h-full">
      <div className="px-4 py-3 border-b border-gray-200 bg-gray-50">
        <h3 className="text-sm font-semibold text-gray-900">Participants ({presence.length})</h3>
      </div>
      <div className="flex-1 overflow-y-auto">
        {presence.length === 0 ? (
          <div className="flex items-center justify-center h-full text-xs text-gray-400">No users yet</div>
        ) : (
          <div className="divide-y divide-gray-100">
            {presence.map((user, index) => (
              <div key={user.id} className="px-4 py-3 hover:bg-gray-50 transition duration-150 flex items-center gap-3">
                <div className="relative flex-shrink-0">
                  <div
                    className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-semibold"
                    style={{ backgroundColor: user.color || '#3b82f6' }}
                  >
                    {user.name.charAt(0).toUpperCase()}
                  </div>
                  <div
                    className="absolute bottom-0 right-0 w-3 h-3 rounded-full border-2 border-white"
                    style={{ backgroundColor: getStatusColor(user.isOnline) }}
                    title={getStatusLabel(user.isOnline)}
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium text-gray-900 truncate">{user.name}</div>
                  <div className="text-xs text-gray-500">{user.role}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default PresenceList;
