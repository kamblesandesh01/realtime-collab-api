import { useEffect, useRef } from 'react';
import { useWebRTC } from '../hooks/useWebRTC';

const MediaPanel = () => {
  const { localStream, peers, isCameraOn, isMicOn, isScreenSharing, toggleCamera, toggleMic, toggleScreenShare } =
    useWebRTC();
  const localVideoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (localVideoRef.current && localStream) {
      localVideoRef.current.srcObject = localStream;
    }
  }, [localStream]);

  return (
    <div className="bg-white border border-gray-200 rounded-lg p-3 h-full flex flex-col gap-3 text-sm text-gray-700">
      <div className="font-semibold text-gray-900">Live Media (WebRTC)</div>

      {localStream && (
        <div className="relative bg-gray-900 rounded-lg overflow-hidden">
          <video ref={localVideoRef} autoPlay muted playsInline className="w-full h-32 object-cover" />
          <div className="absolute bottom-2 left-2 text-xs bg-black/70 px-2 py-1 rounded text-white">You</div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto">
        {peers.map((peer) =>
          peer.stream ? (
            <div key={peer.userId} className="relative bg-gray-900 rounded-lg overflow-hidden">
              <video
                autoPlay
                playsInline
                ref={(el) => {
                  if (el) el.srcObject = peer.stream!;
                }}
                className="w-full h-24 object-cover"
              />
              <div className="absolute bottom-1 left-1 text-xs bg-black/70 px-1 py-0.5 rounded text-white">{peer.userId.slice(0, 8)}</div>
            </div>
          ) : null
        )}
      </div>

      <div className="flex gap-2 flex-wrap">
        <button
          onClick={toggleCamera}
          className={`px-3 py-2 rounded text-white text-xs font-medium ${isCameraOn ? 'bg-green-600 hover:bg-green-700' : 'bg-accent hover:bg-accentMuted'}`}
        >
          {isCameraOn ? 'Camera On' : 'Camera Off'}
        </button>
        <button
          onClick={toggleMic}
          className={`px-3 py-2 rounded text-white text-xs font-medium ${isMicOn ? 'bg-green-600 hover:bg-green-700' : 'bg-accent hover:bg-accentMuted'}`}
        >
          {isMicOn ? 'Mic On' : 'Mic Off'}
        </button>
        <button
          onClick={toggleScreenShare}
          className={`px-3 py-2 rounded text-white text-xs font-medium ${isScreenSharing ? 'bg-green-600 hover:bg-green-700' : 'bg-accent hover:bg-accentMuted'}`}
        >
          {isScreenSharing ? 'Sharing' : 'Share Screen'}
        </button>
      </div>
    </div>
  );
};

export default MediaPanel;
