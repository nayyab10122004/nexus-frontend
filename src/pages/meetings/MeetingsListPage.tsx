import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { getMeetings, updateMeetingStatus, deleteMeeting, Meeting } from '../../services/meetingService';
import { Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';

const MeetingsListPage = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');

  useEffect(() => {
    fetchMeetings();
  }, []);

  const fetchMeetings = async () => {
    setLoading(true);
    try {
      const data = await getMeetings();
      setMeetings(data);
    } catch (error) {
      toast.error('Failed to fetch meetings');
    } finally {
      setLoading(false);
    }
  };

  const handleStatusUpdate = async (meetingId: string, status: 'accepted' | 'rejected' | 'cancelled') => {
    try {
      await updateMeetingStatus(meetingId, status);
      toast.success(`Meeting ${status} successfully!`);
      fetchMeetings();
    } catch (error: any) {
      toast.error(error.response?.data?.message || 'Failed to update meeting');
    }
  };

  const handleDeleteMeeting = async (meetingId: string) => {
    if (window.confirm('Are you sure you want to delete this meeting?')) {
      try {
        await deleteMeeting(meetingId);
        toast.success('Meeting deleted successfully!');
        fetchMeetings();
      } catch (error: any) {
        toast.error(error.response?.data?.message || 'Failed to delete meeting');
      }
    }
  };

  const handleClearAllMeetings = async () => {
    if (window.confirm(`Are you sure you want to delete all ${meetings.length} meetings? This cannot be undone!`)) {
      try {
        for (const meeting of meetings) {
          await deleteMeeting(meeting._id);
        }
        toast.success('All meetings cleared!');
        fetchMeetings();
      } catch (error: any) {
        toast.error('Failed to clear meetings');
      }
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending': return 'bg-yellow-100 text-yellow-800';
      case 'accepted': return 'bg-green-100 text-green-800';
      case 'rejected': return 'bg-red-100 text-red-800';
      case 'cancelled': return 'bg-gray-100 text-gray-800';
      case 'completed': return 'bg-blue-100 text-blue-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const filteredMeetings = meetings.filter(meeting => {
    if (filter === 'all') return true;
    return meeting.status === filter;
  });

  const isParticipant = (meeting: Meeting) => {
    return meeting.participant._id === user?.id;
  };

  const isOrganizer = (meeting: Meeting) => {
    return meeting.organizer._id === user?.id;
  };

  return (
    <div className="max-w-6xl mx-auto p-6">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold text-gray-800">My Meetings</h1>
        <div className="flex gap-2">
          <button
            onClick={() => navigate('/schedule-meeting')}
            className="px-4 py-2 bg-blue-500 hover:bg-blue-600 text-white rounded-lg transition-colors"
          >
            Schedule Meeting
          </button>
          {meetings.length > 0 && (
            <button
              onClick={handleClearAllMeetings}
              className="px-4 py-2 bg-red-500 hover:bg-red-600 text-white rounded-lg transition-colors"
            >
              Clear All ({meetings.length})
            </button>
          )}
        </div>
      </div>

      <div className="flex gap-2 mb-6 flex-wrap">
        {['all', 'pending', 'accepted', 'rejected', 'cancelled', 'completed'].map((status) => (
          <button
            key={status}
            onClick={() => setFilter(status)}
            className={`px-4 py-2 rounded-lg capitalize transition-colors ${
              filter === status
                ? 'bg-blue-500 text-white'
                : 'bg-gray-200 hover:bg-gray-300 text-gray-700'
            }`}
          >
            {status} {status === 'all' && `(${meetings.length})`}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="text-center py-12">
          <div className="text-gray-500">Loading meetings...</div>
        </div>
      ) : filteredMeetings.length === 0 ? (
        <div className="text-center py-12 bg-white rounded-lg shadow">
          <p className="text-gray-500">No meetings found</p>
          <button
            onClick={() => navigate('/schedule-meeting')}
            className="mt-4 px-4 py-2 bg-blue-500 hover:bg-blue-600 text-white rounded-lg"
          >
            Schedule your first meeting
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredMeetings.map((meeting) => (
            <div key={meeting._id} className="bg-white rounded-lg shadow-md p-6 hover:shadow-lg transition-shadow">
              <div className="flex justify-between items-start">
                <div className="flex-1">
                  <h3 className="text-lg font-semibold text-gray-800">{meeting.title}</h3>
                  <p className="text-sm text-gray-600 mt-1">{meeting.description}</p>
                  
                  <div className="mt-3 grid grid-cols-1 md:grid-cols-3 gap-2 text-sm">
                    <div>
                      <span className="font-medium">Date:</span>
                      <span className="ml-2 text-gray-700">
                        {new Date(meeting.date).toLocaleDateString()}
                      </span>
                    </div>
                    <div>
                      <span className="font-medium">Time:</span>
                      <span className="ml-2 text-gray-700">
                        {meeting.startTime} - {meeting.endTime}
                      </span>
                    </div>
                    <div>
                      <span className="font-medium">Location:</span>
                      <span className="ml-2 text-gray-700">{meeting.location}</span>
                    </div>
                  </div>

                  <div className="mt-2 text-sm">
                    <span className="font-medium">Organizer:</span>
                    <span className="ml-2 text-gray-700">{meeting.organizer.name}</span>
                    <span className="mx-2">|</span>
                    <span className="font-medium">Participant:</span>
                    <span className="ml-2 text-gray-700">{meeting.participant.name}</span>
                  </div>

                  {meeting.notes && (
                    <p className="mt-2 text-sm text-gray-600 bg-gray-50 p-2 rounded">
                      <span className="font-medium">Notes:</span> {meeting.notes}
                    </p>
                  )}
                </div>

                <div className="flex flex-col items-end gap-2 ml-4">
                  <span className={`px-3 py-1 rounded-full text-sm font-medium capitalize ${getStatusColor(meeting.status)}`}>
                    {meeting.status}
                  </span>
                  
                  {meeting.status === 'pending' && isParticipant(meeting) && (
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleStatusUpdate(meeting._id, 'accepted')}
                        className="px-3 py-1 bg-green-500 hover:bg-green-600 text-white text-sm rounded transition-colors"
                      >
                        Accept
                      </button>
                      <button
                        onClick={() => handleStatusUpdate(meeting._id, 'rejected')}
                        className="px-3 py-1 bg-red-500 hover:bg-red-600 text-white text-sm rounded transition-colors"
                      >
                        Reject
                      </button>
                    </div>
                  )}

                  {meeting.status === 'pending' && isOrganizer(meeting) && (
                    <button
                      onClick={() => handleStatusUpdate(meeting._id, 'cancelled')}
                      className="px-3 py-1 bg-gray-500 hover:bg-gray-600 text-white text-sm rounded transition-colors"
                    >
                      Cancel
                    </button>
                  )}

                  {meeting.status === 'accepted' && (
                    <Link
                      to={`/video-call?room=${meeting._id}`}
                      className="px-3 py-1 bg-blue-500 hover:bg-blue-600 text-white text-sm rounded transition-colors inline-block text-center"
                    >
                      Join Meeting
                    </Link>
                  )}

                  {/* Delete button - Always visible */}
                  <button
                    onClick={() => handleDeleteMeeting(meeting._id)}
                    className="px-3 py-1 bg-red-500 hover:bg-red-600 text-white text-sm rounded transition-colors flex items-center gap-1"
                    title="Delete meeting"
                  >
                    <Trash2 size={14} /> Delete
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default MeetingsListPage;