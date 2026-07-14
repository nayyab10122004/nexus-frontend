import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

// Get auth token from localStorage
const getToken = () => {
  return localStorage.getItem('business_nexus_token');
};

// Axios instance with auth header
const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add token to requests
api.interceptors.request.use(
  (config) => {
    const token = getToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

export interface Meeting {
  _id: string;
  title: string;
  description: string;
  organizer: {
    _id: string;
    name: string;
    email: string;
    role: string;
  };
  participant: {
    _id: string;
    name: string;
    email: string;
    role: string;
  };
  date: string;
  startTime: string;
  endTime: string;
  duration: number;
  status: 'pending' | 'accepted' | 'rejected' | 'cancelled' | 'completed';
  meetingLink: string;
  location: string;
  notes: string;
  rejectedReason: string;
  createdAt: string;
  updatedAt: string;
}

export interface ScheduleMeetingData {
  title: string;
  description?: string;
  participantId: string;
  date: string;
  startTime: string;
  endTime: string;
  duration: number;
  location?: string;
  notes?: string;
}

// Schedule a new meeting
export const scheduleMeeting = async (data: ScheduleMeetingData): Promise<Meeting> => {
  const response = await api.post('/meetings', data);
  return response.data.meeting;
};

// Get all meetings for current user
export const getMeetings = async (filters?: {
  status?: string;
  date?: string;
  role?: 'organizer' | 'participant';
}): Promise<Meeting[]> => {
  const response = await api.get('/meetings', { params: filters });
  return response.data.meetings;
};

// Get upcoming meetings
export const getUpcomingMeetings = async (): Promise<Meeting[]> => {
  const response = await api.get('/meetings/upcoming');
  return response.data.meetings;
};

// Get a single meeting by ID
export const getMeetingById = async (id: string): Promise<Meeting> => {
  const response = await api.get(`/meetings/${id}`);
  return response.data.meeting;
};

// Update meeting status (accept/reject/cancel)
export const updateMeetingStatus = async (
  id: string,
  status: 'accepted' | 'rejected' | 'cancelled',
  rejectedReason?: string
): Promise<Meeting> => {
  const response = await api.put(`/meetings/${id}/status`, { status, rejectedReason });
  return response.data.meeting;
};

// Update meeting details
export const updateMeeting = async (id: string, data: Partial<ScheduleMeetingData>): Promise<Meeting> => {
  const response = await api.put(`/meetings/${id}`, data);
  return response.data.meeting;
};

// Delete a meeting
export const deleteMeeting = async (id: string): Promise<void> => {
  await api.delete(`/meetings/${id}`);
};

export default {
  scheduleMeeting,
  getMeetings,
  getUpcomingMeetings,
  getMeetingById,
  updateMeetingStatus,
  updateMeeting,
  deleteMeeting,
};
