import React, { createContext, useState, useContext, useEffect } from 'react';
import { User, UserRole, AuthContextType } from '../types';
import axios from 'axios';
import toast from 'react-hot-toast';

// Create Auth Context
const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Local storage keys
const USER_STORAGE_KEY = 'business_nexus_user';
const TOKEN_KEY = 'business_nexus_token';

// API Base URL from environment
const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

// Auth Provider Component
export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Check for stored user and token on initial load
  useEffect(() => {
    const storedUser = localStorage.getItem(USER_STORAGE_KEY);
    const token = localStorage.getItem(TOKEN_KEY);
    
    if (storedUser && token) {
      setUser(JSON.parse(storedUser));
      // Set axios default header
      axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
    }
    setIsLoading(false);
  }, []);

  // Register function - connects to backend API
  const register = async (name: string, email: string, password: string, role: UserRole): Promise<void> => {
    setIsLoading(true);
    
    try {
      // Make API call to backend
      const response = await axios.post(`${API_URL}/auth/register`, {
        name,
        email,
        password,
        role
      });

      if (response.data.success) {
        const { token, user: userData } = response.data;
        
        // Transform backend user data to frontend User type
        const frontendUser: User = {
          id: userData._id,
          name: userData.name,
          email: userData.email,
          role: userData.role,
          avatarUrl: `https://ui-avatars.com/api/?name=${encodeURIComponent(userData.name)}&background=random`,
          bio: userData.bio || '',
          isOnline: true,
          createdAt: userData.createdAt
        };
        
        // Store user and token
        setUser(frontendUser);
        localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(frontendUser));
        localStorage.setItem(TOKEN_KEY, token);
        
        // Set axios default header
        axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
        
        toast.success('Account created successfully!');
      } else {
        throw new Error(response.data.message || 'Registration failed');
      }
    } catch (error: any) {
      const errorMessage = error.response?.data?.message || error.message || 'Registration failed';
      toast.error(errorMessage);
      throw new Error(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  // Login function - connects to backend API
  const login = async (email: string, password: string, role: UserRole): Promise<void> => {
    setIsLoading(true);
    
    try {
      // Make API call to backend
      const response = await axios.post(`${API_URL}/auth/login`, {
        email,
        password
      });

      if (response.data.success) {
        const { token, user: userData } = response.data;
        
        // Check if role matches
        if (userData.role !== role) {
          throw new Error(`No ${role} account found with these credentials`);
        }
        
        // Transform backend user data to frontend User type
        const frontendUser: User = {
          id: userData._id,
          name: userData.name,
          email: userData.email,
          role: userData.role,
          avatarUrl: `https://ui-avatars.com/api/?name=${encodeURIComponent(userData.name)}&background=random`,
          bio: userData.bio || '',
          isOnline: true,
          createdAt: userData.createdAt
        };
        
        // Store user and token
        setUser(frontendUser);
        localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(frontendUser));
        localStorage.setItem(TOKEN_KEY, token);
        
        // Set axios default header
        axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
        
        toast.success('Successfully logged in!');
      } else {
        throw new Error(response.data.message || 'Login failed');
      }
    } catch (error: any) {
      const errorMessage = error.response?.data?.message || error.message || 'Login failed';
      toast.error(errorMessage);
      throw new Error(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  // Forgot password function
  const forgotPassword = async (email: string): Promise<void> => {
    try {
      // You'll need to implement this endpoint in your backend
      await axios.post(`${API_URL}/auth/forgot-password`, { email });
      toast.success('Password reset instructions sent to your email');
    } catch (error: any) {
      const errorMessage = error.response?.data?.message || error.message || 'Failed to send reset instructions';
      toast.error(errorMessage);
      throw new Error(errorMessage);
    }
  };

  // Reset password function
  const resetPassword = async (token: string, newPassword: string): Promise<void> => {
    try {
      // You'll need to implement this endpoint in your backend
      await axios.post(`${API_URL}/auth/reset-password`, { token, newPassword });
      toast.success('Password reset successfully');
    } catch (error: any) {
      const errorMessage = error.response?.data?.message || error.message || 'Failed to reset password';
      toast.error(errorMessage);
      throw new Error(errorMessage);
    }
  };

  // Logout function
  const logout = (): void => {
    setUser(null);
    localStorage.removeItem(USER_STORAGE_KEY);
    localStorage.removeItem(TOKEN_KEY);
    delete axios.defaults.headers.common['Authorization'];
    toast.success('Logged out successfully');
  };

  // Update user profile
  const updateProfile = async (userId: string, updates: Partial<User>): Promise<void> => {
    try {
      const response = await axios.put(`${API_URL}/profile/update`, updates, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem(TOKEN_KEY)}`
        }
      });

      if (response.data.success) {
        const updatedUser = response.data.user;
        
        // Transform backend user data to frontend User type
        const frontendUser: User = {
          id: updatedUser._id,
          name: updatedUser.name,
          email: updatedUser.email,
          role: updatedUser.role,
          avatarUrl: `https://ui-avatars.com/api/?name=${encodeURIComponent(updatedUser.name)}&background=random`,
          bio: updatedUser.bio || '',
          isOnline: true,
          createdAt: updatedUser.createdAt
        };
        
        setUser(frontendUser);
        localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(frontendUser));
        toast.success('Profile updated successfully');
      }
    } catch (error: any) {
      const errorMessage = error.response?.data?.message || error.message || 'Failed to update profile';
      toast.error(errorMessage);
      throw new Error(errorMessage);
    }
  };

  const value = {
    user,
    login,
    register,
    logout,
    forgotPassword,
    resetPassword,
    updateProfile,
    isAuthenticated: !!user,
    isLoading
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

// Custom hook for using auth context
export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};