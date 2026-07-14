import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const getToken = () => {
  return localStorage.getItem('business_nexus_token');
};

const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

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

export interface Document {
  _id: string;
  title: string;
  description: string;
  fileName: string;
  fileType: string;
  fileSize: number;
  fileUrl: string;
  uploadedBy: {
    _id: string;
    name: string;
    email: string;
  };
  sharedWith: Array<{
    userId: {
      _id: string;
      name: string;
      email: string;
    };
    permission: 'view' | 'edit' | 'sign';
  }>;
  status: 'draft' | 'pending' | 'signed' | 'rejected' | 'archived';
  version: number;
  signature: {
    signedBy: {
      _id: string;
      name: string;
      email: string;
    };
    signatureUrl: string;
    signedAt: string;
  };
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

// Upload a document
export const uploadDocument = async (file: File, data: {
  title: string;
  description?: string;
  tags?: string;
  sharedWith?: string;
}): Promise<Document> => {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('title', data.title);
  if (data.description) formData.append('description', data.description);
  if (data.tags) formData.append('tags', data.tags);
  if (data.sharedWith) formData.append('sharedWith', data.sharedWith);

  const response = await api.post('/documents/upload', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  });
  return response.data.document;
};

// Get all documents
export const getDocuments = async (filters?: {
  status?: string;
  type?: string;
}): Promise<Document[]> => {
  const response = await api.get('/documents', { params: filters });
  return response.data.documents;
};

// Get a single document
export const getDocumentById = async (id: string): Promise<Document> => {
  const response = await api.get(`/documents/${id}`);
  return response.data.document;
};

// Update document status
export const updateDocumentStatus = async (id: string, status: string): Promise<Document> => {
  const response = await api.put(`/documents/${id}/status`, { status });
  return response.data.document;
};

// Sign document
export const signDocument = async (id: string, signatureUrl: string): Promise<Document> => {
  const response = await api.post(`/documents/${id}/sign`, { signatureUrl });
  return response.data.document;
};

// Share document
export const shareDocument = async (id: string, userId: string, permission: string): Promise<Document> => {
  const response = await api.post(`/documents/${id}/share`, { userId, permission });
  return response.data.document;
};

// Delete document
export const deleteDocument = async (id: string): Promise<void> => {
  await api.delete(`/documents/${id}`);
};

export default {
  uploadDocument,
  getDocuments,
  getDocumentById,
  updateDocumentStatus,
  signDocument,
  shareDocument,
  deleteDocument,
};