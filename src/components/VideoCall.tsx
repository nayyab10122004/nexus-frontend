import React, { useState, useEffect, useRef } from 'react';
import { io, Socket } from 'socket.io-client';
import toast from 'react-hot-toast';
 
interface VideoCallProps {
  roomId: string;
  userId: string;
  userName: string;
  onEndCall?: () => void;
}
 
const VideoCall: React.FC<VideoCallProps> = ({ roomId, userId, userName, onEndCall }) => {
  const [isSocketConnected, setIsSocketConnected] = useState(false);
  const [isVideoConnected, setIsVideoConnected] = useState(false);
  const [isAudioEnabled, setIsAudioEnabled] = useState(true);
  const [isVideoEnabled, setIsVideoEnabled] = useState(true);
  const [remoteUsers, setRemoteUsers] = useState<string[]>([]);
  const [isCallActive, setIsCallActive] = useState(true);
  const [isConnecting, setIsConnecting] = useState(true);
  const [iceConnectionState, setIceConnectionState] = useState('new');
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
 
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const peerConnectionRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
 
  // FIX: use refs (not state) for values read inside socket-event closures,
  // otherwise the listeners keep seeing stale values (they're only
  // registered once, on mount).
  const hasCreatedOfferRef = useRef(false);
  const socketRef = useRef<Socket | null>(null);
 
  // FIX: queue ICE candidates that arrive before setRemoteDescription()
  // has resolved, instead of silently dropping them on error.
  const pendingCandidatesRef = useRef<RTCIceCandidateInit[]>([]);
 
  const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';
 
  const getPeerConnectionConfig = () => {
    return {
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' },
        { urls: 'stun:stun2.l.google.com:19302' },
        { urls: 'stun:stun3.l.google.com:19302' },
        { urls: 'stun:stun4.l.google.com:19302' },
        {
          urls: 'turn:openrelay.metered.ca:80',
          username: 'openrelayproject',
          credential: 'openrelayproject',
        },
        {
          urls: 'turn:openrelay.metered.ca:443',
          username: 'openrelayproject',
          credential: 'openrelayproject',
        },
      ],
      iceCandidatePoolSize: 10,
    };
  };
 
  // FIX: safe candidate adder — queues if remote description isn't set yet.
  const addIceCandidateSafely = async (candidate: RTCIceCandidateInit) => {
    const pc = peerConnectionRef.current;
    if (!pc) {
      pendingCandidatesRef.current.push(candidate);
      return;
    }
    if (!pc.remoteDescription || !pc.remoteDescription.type) {
      pendingCandidatesRef.current.push(candidate);
      return;
    }
    try {
      await pc.addIceCandidate(new RTCIceCandidate(candidate));
      console.log('✅ ICE candidate added');
    } catch (error) {
      console.error('Error adding ICE candidate:', error);
    }
  };
 
  const flushPendingCandidates = async () => {
    const pc = peerConnectionRef.current;
    if (!pc) return;
    const queued = pendingCandidatesRef.current;
    pendingCandidatesRef.current = [];
    for (const candidate of queued) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
        console.log('✅ Queued ICE candidate flushed');
      } catch (error) {
        console.error('Error flushing ICE candidate:', error);
      }
    }
  };
 
  useEffect(() => {
    const newSocket = io(API_URL, {
      withCredentials: true,
      transports: ['websocket', 'polling'],
    });
 
    socketRef.current = newSocket;
 
    newSocket.on('connect', () => {
      console.log('✅ Socket.IO Connected');
      setIsSocketConnected(true);
      setIsConnecting(false);
      newSocket.emit('join-room', roomId, userId);
    });
 
    newSocket.on('connect_error', (error) => {
      console.error('❌ Socket connection error:', error);
      setIsConnecting(false);
      toast.error('Failed to connect to signaling server');
    });
 
    newSocket.on('user-connected', (remoteUserId) => {
      console.log('👤 User connected:', remoteUserId);
      if (remoteUserId !== userId) {
        setRemoteUsers((prev) => (prev.includes(remoteUserId) ? prev : [...prev, remoteUserId]));
 
        // Only create an offer if we haven't already created/received one.
        if (!hasCreatedOfferRef.current) {
          hasCreatedOfferRef.current = true;
          setTimeout(() => createOffer(remoteUserId), 1000);
        }
      }
    });
 
    newSocket.on('offer', async (data) => {
      console.log('📨 Received offer from:', data.senderId);
      if (data.senderId !== userId && !hasCreatedOfferRef.current) {
        hasCreatedOfferRef.current = true;
        setRemoteUsers((prev) => (prev.includes(data.senderId) ? prev : [...prev, data.senderId]));
        await handleOffer(data);
      }
    });
 
    newSocket.on('answer', async (data) => {
      console.log('📨 Received answer from:', data.senderId);
      if (data.senderId !== userId && peerConnectionRef.current) {
        try {
          await peerConnectionRef.current.setRemoteDescription(new RTCSessionDescription(data.sdp));
          console.log('✅ Remote description set (answer)');
          await flushPendingCandidates();
        } catch (error) {
          console.error('Error setting remote description:', error);
        }
      }
    });
 
    newSocket.on('ice-candidate', async (data) => {
      console.log('🧊 Received ICE candidate from:', data.senderId);
      if (data.senderId !== userId) {
        await addIceCandidateSafely(data.candidate);
      }
    });
 
    newSocket.on('user-disconnected', (remoteUserId) => {
      console.log('👤 User disconnected:', remoteUserId);
      setRemoteUsers((prev) => prev.filter((id) => id !== remoteUserId));
      setIsVideoConnected(false);
      setRemoteStream(null);
      hasCreatedOfferRef.current = false;
      pendingCandidatesRef.current = [];
      toast('Other user left the call');
    });
 
    initializeMedia();
 
    return () => {
      cleanup();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomId, userId]);
 
  const cleanup = () => {
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => {
        track.stop();
        track.enabled = false;
      });
    }
    if (peerConnectionRef.current) {
      peerConnectionRef.current.close();
      peerConnectionRef.current = null;
    }
    if (socketRef.current) {
      socketRef.current.disconnect();
    }
    hasCreatedOfferRef.current = false;
    pendingCandidatesRef.current = [];
    setIsVideoConnected(false);
  };
 
  const initializeMedia = async () => {
    try {
      console.log('🎥 Requesting media devices...');
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 } },
        audio: { echoCancellation: true, noiseSuppression: true },
      });
 
      localStreamRef.current = stream;
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
      }
      console.log('✅ Media stream acquired');
      toast.success('Camera and microphone connected');
    } catch (error) {
      console.error('❌ Error accessing media devices:', error);
      toast.error('Failed to access camera/microphone. Please check permissions.');
    }
  };
 
  const attachCommonHandlers = (peerConnection: RTCPeerConnection) => {
    peerConnection.oniceconnectionstatechange = () => {
      const state = peerConnection.iceConnectionState;
      setIceConnectionState(state);
      console.log('🔄 ICE Connection State:', state);
 
      if (state === 'connected') {
        setIsVideoConnected(true);
        toast.success('🎉 Video call connected!');
      } else if (state === 'failed') {
        setIsVideoConnected(false);
        toast.error('❌ Connection failed. Retrying...');
        setTimeout(() => {
          if (peerConnectionRef.current) {
            peerConnectionRef.current.restartIce();
          }
        }, 2000);
      } else if (state === 'disconnected') {
        setIsVideoConnected(false);
        toast('Connection lost. Reconnecting...', { icon: '⚠️' });
      }
    };
 
    peerConnection.onconnectionstatechange = () => {
      console.log('🔄 Connection State:', peerConnection.connectionState);
      if (peerConnection.connectionState === 'connected') {
        setIsVideoConnected(true);
      } else if (
        peerConnection.connectionState === 'failed' ||
        peerConnection.connectionState === 'disconnected'
      ) {
        setIsVideoConnected(false);
      }
    };
 
    peerConnection.ontrack = (event) => {
      console.log('📺 Received remote track:', event.track.kind);
      if (event.streams[0]) {
        setRemoteStream(event.streams[0]);
        if (remoteVideoRef.current) {
          remoteVideoRef.current.srcObject = event.streams[0];
          console.log('✅ Remote video stream attached');
          setIsVideoConnected(true);
        }
      }
    };
 
    peerConnection.onicecandidate = (event) => {
      if (event.candidate && socketRef.current) {
        socketRef.current.emit('ice-candidate', {
          roomId,
          candidate: event.candidate,
          senderId: userId,
        });
        console.log('📤 ICE candidate sent');
      }
    };
 
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => {
        peerConnection.addTrack(track, localStreamRef.current!);
        console.log('➕ Added track:', track.kind);
      });
    }
  };
 
  const createOffer = async (remoteUserId: string) => {
    try {
      console.log('📤 Creating offer for:', remoteUserId);
 
      const peerConnection = new RTCPeerConnection(getPeerConnectionConfig());
      peerConnectionRef.current = peerConnection;
      attachCommonHandlers(peerConnection);
 
      const offer = await peerConnection.createOffer();
      await peerConnection.setLocalDescription(offer);
      console.log('📤 Offer created');
 
      if (socketRef.current) {
        socketRef.current.emit('offer', {
          roomId,
          sdp: offer,
          senderId: userId,
        });
        console.log('📤 Offer sent');
      }
    } catch (error) {
      console.error('❌ Error creating offer:', error);
      toast.error('Failed to establish video call');
    }
  };
 
  const handleOffer = async (data: any) => {
    try {
      console.log('📥 Handling offer from:', data.senderId);
 
      const peerConnection = new RTCPeerConnection(getPeerConnectionConfig());
      peerConnectionRef.current = peerConnection;
      attachCommonHandlers(peerConnection);
 
      await peerConnection.setRemoteDescription(new RTCSessionDescription(data.sdp));
      console.log('📥 Remote description set');
 
      // FIX: flush any ICE candidates that arrived before remote description was set.
      await flushPendingCandidates();
 
      const answer = await peerConnection.createAnswer();
      await peerConnection.setLocalDescription(answer);
      console.log('📤 Answer created');
 
      if (socketRef.current) {
        socketRef.current.emit('answer', {
          roomId,
          sdp: answer,
          senderId: userId,
        });
        console.log('📤 Answer sent');
      }
    } catch (error) {
      console.error('❌ Error handling offer:', error);
      toast.error('Failed to accept video call');
    }
  };
 
  const toggleAudio = () => {
    if (localStreamRef.current) {
      const audioTrack = localStreamRef.current.getAudioTracks()[0];
      if (audioTrack) {
        const newState = !audioTrack.enabled;
        audioTrack.enabled = newState;
        setIsAudioEnabled(newState);
        console.log('🔊 Audio toggled:', newState ? 'ON' : 'OFF');
        toast.success(`Audio ${newState ? 'ON' : 'OFF'}`);
      }
    }
  };
 
  const toggleVideo = () => {
    if (localStreamRef.current) {
      const videoTrack = localStreamRef.current.getVideoTracks()[0];
      if (videoTrack) {
        const newState = !videoTrack.enabled;
        videoTrack.enabled = newState;
        setIsVideoEnabled(newState);
        console.log('📹 Video toggled:', newState ? 'ON' : 'OFF');
        toast.success(`Video ${newState ? 'ON' : 'OFF'}`);
      }
    }
  };
 
  const endCall = () => {
    console.log('📞 Ending call');
    if (socketRef.current) {
      socketRef.current.emit('leave-room', roomId);
    }
    cleanup();
    setIsCallActive(false);
    if (onEndCall) {
      onEndCall();
    }
    toast.success('Call ended');
  };
 
  if (!isCallActive) {
    return null;
  }
 
  return (
    <div className="fixed inset-0 bg-black z-50 flex flex-col">
      <div className="flex-1 grid grid-cols-2 gap-4 p-4">
        <div className="relative bg-gray-800 rounded-lg overflow-hidden">
          <video ref={remoteVideoRef} autoPlay playsInline className="w-full h-full object-cover" />
          {!remoteStream && (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-white">
              <div className="animate-pulse text-lg">
                {isConnecting
                  ? 'Connecting...'
                  : remoteUsers.length === 0
                  ? 'Waiting for other user...'
                  : 'Establishing video...'}
              </div>
              <div className="text-sm text-gray-400 mt-2">
                {iceConnectionState === 'checking' ? 'Establishing connection...' : ''}
              </div>
            </div>
          )}
          <div className="absolute bottom-4 left-4 text-white text-sm bg-black bg-opacity-50 px-2 py-1 rounded">
            {remoteStream ? 'Remote User' : 'Waiting...'}
          </div>
          <div className="absolute top-4 right-4 flex gap-2">
            <span
              className={`text-xs px-2 py-1 rounded-full ${
                isSocketConnected ? 'bg-green-500' : 'bg-red-500'
              } text-white`}
            >
              Socket
            </span>
            <span
              className={`text-xs px-2 py-1 rounded-full ${
                isVideoConnected ? 'bg-green-500' : iceConnectionState === 'checking' ? 'bg-yellow-500' : 'bg-gray-500'
              } text-white`}
            >
              {isVideoConnected ? 'Video ✓' : 'Waiting'}
            </span>
          </div>
        </div>
 
        <div className="relative bg-gray-800 rounded-lg overflow-hidden">
          <video ref={localVideoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
          <div className="absolute bottom-4 left-4 text-white text-sm bg-black bg-opacity-50 px-2 py-1 rounded">
            {userName} (You)
          </div>
          {!isVideoEnabled && (
            <div className="absolute inset-0 flex items-center justify-center bg-gray-900 bg-opacity-70">
              <span className="text-white text-lg">Camera Off</span>
            </div>
          )}
        </div>
      </div>
 
      <div className="bg-gray-900 p-4 flex justify-center items-center gap-4">
        <button
          onClick={toggleAudio}
          className={`p-3 rounded-full transition-colors ${
            isAudioEnabled ? 'bg-gray-700 hover:bg-gray-600 text-white' : 'bg-red-500 hover:bg-red-600 text-white'
          }`}
          title={isAudioEnabled ? 'Mute' : 'Unmute'}
        >
          {isAudioEnabled ? (
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
            </svg>
          ) : (
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2" />
            </svg>
          )}
        </button>
 
        <button
          onClick={toggleVideo}
          className={`p-3 rounded-full transition-colors ${
            isVideoEnabled ? 'bg-gray-700 hover:bg-gray-600 text-white' : 'bg-red-500 hover:bg-red-600 text-white'
          }`}
          title={isVideoEnabled ? 'Turn off camera' : 'Turn on camera'}
        >
          {isVideoEnabled ? (
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
            </svg>
          ) : (
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 3l18 18" />
            </svg>
          )}
        </button>
 
        <button
          onClick={endCall}
          className="p-3 rounded-full bg-red-500 hover:bg-red-600 text-white transition-colors"
          title="End call"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 8l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2M5 3a2 2 0 00-2 2v1c0 8.284 6.716 15 15 15h1a2 2 0 002-2v-3.28a1 1 0 00-.684-.948l-4.493-1.498a1 1 0 00-1.21.502l-1.13 2.257a11.042 11.042 0 01-5.516-5.516l2.257-1.13a1 1 0 00.502-1.21L9.228 3.684A1 1 0 008.28 3H5z" />
          </svg>
        </button>
      </div>
    </div>
  );
};
 
export default VideoCall;