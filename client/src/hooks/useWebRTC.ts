import { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { getSocket } from '../lib/socket';
import { useRoomStore } from '../store/useRoomStore';

interface PeerConnection {
  userId: string;
  connection: RTCPeerConnection;
  stream?: MediaStream;
}

export const useWebRTC = () => {
  const { roomId, user } = useRoomStore();
  const socketRef = useRef(getSocket());
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [peers, setPeers] = useState<Map<string, PeerConnection>>(new Map());
  const [isCameraOn, setIsCameraOn] = useState(false);
  const [isMicOn, setIsMicOn] = useState(false);
  const [isScreenSharing, setIsScreenSharing] = useState(false);

  const configuration: RTCConfiguration = {
    iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
  };

  useEffect(() => {
    const socket = socketRef.current;
    if (!roomId || !user) return;

    socket.on('webrtc:offer', async ({ fromUserId, offer }) => {
      if (!fromUserId || !offer) return;
      try {
        const pc = createPeerConnection(fromUserId);
        await pc.setRemoteDescription(new RTCSessionDescription(offer));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        socket.emit('webrtc:answer', { roomId, to: fromUserId, answer });
      } catch (err) {
        console.error('[webrtc] offer handling failed', err);
      }
    });

    socket.on('webrtc:answer', async ({ fromUserId, answer }) => {
      const peer = fromUserId ? peers.get(fromUserId) : undefined;
      if (peer && answer) {
        try {
          await peer.connection.setRemoteDescription(new RTCSessionDescription(answer));
        } catch (err) {
          console.error('[webrtc] answer handling failed', err);
        }
      }
    });

    socket.on('webrtc:ice-candidate', async ({ fromUserId, candidate }) => {
      const peer = fromUserId ? peers.get(fromUserId) : undefined;
      if (peer && candidate) {
        try {
          await peer.connection.addIceCandidate(new RTCIceCandidate(candidate));
        } catch (err) {
          console.error('[webrtc] ice-candidate failed', err);
        }
      }
    });

    socket.on('webrtc:user-joined', ({ userId }) => {
      if (userId !== user.id) {
        initiateCall(userId);
      }
    });

    socket.on('webrtc:user-left', ({ userId }) => {
      const peer = peers.get(userId);
      if (peer) {
        peer.connection.close();
        setPeers((prev) => {
          const updated = new Map(prev);
          updated.delete(userId);
          return updated;
        });
      }
    });

    return () => {
      socket.off('webrtc:offer');
      socket.off('webrtc:answer');
      socket.off('webrtc:ice-candidate');
      socket.off('webrtc:user-joined');
      socket.off('webrtc:user-left');
    };
  }, [roomId, user, peers]);

  // when localStream changes, (re)attach tracks to existing peer connections
  useEffect(() => {
    peers.forEach((peer) => {
      if (!peer.connection) return;
      // remove existing senders of same kind and add new ones
      if (localStream) {
        const senders = peer.connection.getSenders();
        const kinds = new Set(senders.map((s) => s.track?.kind));
        localStream.getTracks().forEach((track) => {
          const hasKind = kinds.has(track.kind);
          if (!hasKind) {
            peer.connection.addTrack(track, localStream);
          }
        });
      } else {
        peer.connection.getSenders().forEach((s) => {
          try { if (s.track) peer.connection.removeTrack(s); } catch {}
        });
      }
    });
  }, [localStream, peers]);

  const createPeerConnection = (userId: string): RTCPeerConnection => {
    const pc = new RTCPeerConnection(configuration);

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        socketRef.current.emit('webrtc:ice-candidate', {
          roomId,
          to: userId,
          candidate: event.candidate,
        });
      }
    };

    pc.ontrack = (event) => {
      setPeers((prev) => {
        const updated = new Map(prev);
        const peer = updated.get(userId);
        if (peer) {
          peer.stream = event.streams[0];
          updated.set(userId, peer);
        }
        return updated;
      });
    };

    if (localStream) {
      localStream.getTracks().forEach((track) => pc.addTrack(track, localStream));
    }

    const peerConnection: PeerConnection = { userId, connection: pc };
    setPeers((prev) => new Map(prev).set(userId, peerConnection));
    return pc;
  };

  const initiateCall = async (userId: string) => {
    const pc = createPeerConnection(userId);
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    socketRef.current.emit('webrtc:offer', { roomId, to: userId, offer });
  };

  const toggleCamera = async () => {
    if (!isCameraOn) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: isMicOn });
        setLocalStream(stream);
        setIsCameraOn(true);
        socketRef.current.emit('webrtc:user-joined', { roomId, userId: user?.id });
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Camera access denied';
        console.error('Failed to get camera:', err);
        toast.error(msg);
      }
    } else {
      localStream?.getVideoTracks().forEach((track) => track.stop());
      setIsCameraOn(false);
      if (!isMicOn) {
        setLocalStream(null);
      }
    }
  };

  const toggleMic = async () => {
    if (!isMicOn) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: isCameraOn });
        setLocalStream(stream);
        setIsMicOn(true);
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Microphone access denied';
        console.error('Failed to get microphone:', err);
        toast.error(msg);
      }
    } else {
      localStream?.getAudioTracks().forEach((track) => track.stop());
      setIsMicOn(false);
      if (!isCameraOn) {
        setLocalStream(null);
      }
    }
  };

  const toggleScreenShare = async () => {
    if (!isScreenSharing) {
      try {
        const stream = await navigator.mediaDevices.getDisplayMedia({ video: true });
        setLocalStream(stream);
        setIsScreenSharing(true);
        socketRef.current.emit('webrtc:user-joined', { roomId, userId: user?.id });
        stream.getVideoTracks()[0].onended = () => {
          setIsScreenSharing(false);
          setLocalStream(null);
        };
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Screen share denied';
        console.error('Failed to share screen:', err);
        toast.error(msg);
      }
    } else {
      localStream?.getTracks().forEach((track) => track.stop());
      setIsScreenSharing(false);
      setLocalStream(null);
    }
  };

  return {
    localStream,
    peers: Array.from(peers.values()),
    isCameraOn,
    isMicOn,
    isScreenSharing,
    toggleCamera,
    toggleMic,
    toggleScreenShare,
  };
};
