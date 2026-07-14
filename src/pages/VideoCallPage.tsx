import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useNavigate, useSearchParams } from 'react-router-dom';
import VideoCall from '../components/VideoCall';

const VideoCallPage = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [roomId, setRoomId] = useState('');
  const [isInCall, setIsInCall] = useState(false);

  // Check if room ID is in URL
  useEffect(() => {
    const roomFromUrl = searchParams.get('room');
    if (roomFromUrl) {
      setRoomId(roomFromUrl);
      setIsInCall(true); // Auto-join if room is in URL
    }
  }, [searchParams]);

  const handleJoinCall = () => {
    if (roomId.trim()) {
      setIsInCall(true);
    }
  };

  const handleEndCall = () => {
    setIsInCall(false);
    navigate('/meetings');
  };

  if (!user) {
    return <div className="text-white p-4">Please login first</div>;
  }

  if (isInCall) {
    return (
      <VideoCall
        roomId={roomId}
        userId={user.id}
        userName={user.name}
        onEndCall={handleEndCall}
      />
    );
  }

  return (
    <div className="min-h-screen bg-gray-900 flex items-center justify-center p-4">
      <div className="bg-white p-8 rounded-lg shadow-lg max-w-md w-full">
        <h1 className="text-2xl font-bold mb-6 text-center text-gray-800">Video Call</h1>
        
        <div className="mb-4">
          <label className="block text-gray-700 text-sm font-bold mb-2">
            Enter Room ID
          </label>
          <input
            type="text"
            value={roomId}
            onChange={(e) => setRoomId(e.target.value)}
            placeholder="e.g., room-123 or meeting ID"
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900"
          />
          <p className="text-xs text-gray-500 mt-1">
            Enter a room ID or use the meeting ID from your scheduled meeting
          </p>
        </div>

        <div className="mb-4 p-4 bg-gray-50 rounded-lg">
          <p className="text-sm text-gray-700">
            <strong>Your ID:</strong> {user.id}
          </p>
          <p className="text-sm text-gray-700">
            <strong>Name:</strong> {user.name}
          </p>
        </div>

        <button
          onClick={handleJoinCall}
          disabled={!roomId.trim()}
          className={`w-full py-2 px-4 rounded-lg transition-colors ${
            roomId.trim()
              ? 'bg-blue-500 hover:bg-blue-600 text-white'
              : 'bg-gray-300 text-gray-500 cursor-not-allowed'
          }`}
        >
          Join Call
        </button>

        <button
          onClick={() => navigate('/meetings')}
          className="w-full mt-2 py-2 px-4 bg-gray-500 hover:bg-gray-600 text-white rounded-lg transition-colors"
        >
          Back to Meetings
        </button>
      </div>
    </div>
  );
};

export default VideoCallPage;