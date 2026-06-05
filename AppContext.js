'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';

const AppContext = createContext();

export const API_BASE_URL = 'http://localhost:5000/api';

export function AppProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [projects, setProjects] = useState([]);
  const [ads, setAds] = useState([]);
  const [adminStats, setAdminStats] = useState(null);
  const [feedbacks, setFeedbacks] = useState([]);
  const [theme, setTheme] = useState('dark'); // Default to modern premium dark mode

  // Load user from local storage or default to Guest
  useEffect(() => {
    const savedUser = localStorage.getItem('editor_user');
    if (savedUser) {
      try {
        setUser(JSON.parse(savedUser));
      } catch (e) {
        setUser(null);
      }
    } else {
      // Default to Guest user
      const guest = {
        id: 'guest-user',
        full_name: 'Guest User',
        avatar_url: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=120&auto=format&fit=crop&q=60',
        role: 'user',
        billing_tier: 'free',
        ocr_limit: 50,
        inpainting_limit: 50,
        usage_count: 0
      };
      setUser(guest);
      localStorage.setItem('editor_user', JSON.stringify(guest));
    }

    // Load theme
    const savedTheme = localStorage.getItem('editor_theme') || 'dark';
    setTheme(savedTheme);
    document.documentElement.classList.toggle('dark', savedTheme === 'dark');

    setLoading(false);
  }, []);

  // Sync theme to DOM
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    localStorage.setItem('editor_theme', theme);
  }, [theme]);

  // Fetch projects when user changes
  useEffect(() => {
    if (user) {
      fetchProjects();
      fetchAds();
    }
  }, [user]);

  const toggleTheme = () => {
    setTheme(prev => (prev === 'dark' ? 'light' : 'dark'));
  };

  const fetchProjects = async () => {
    if (!user) return;
    try {
      const res = await fetch(`${API_BASE_URL}/projects?userId=${user.id}`);
      if (res.ok) {
        const data = await res.json();
        setProjects(data);
      }
    } catch (error) {
      console.error('Error fetching projects:', error);
    }
  };

  const fetchAds = async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/ads`);
      if (res.ok) {
        const data = await res.json();
        setAds(data.filter(ad => ad.active));
      }
    } catch (error) {
      console.error('Error fetching advertisements:', error);
    }
  };

  const loginAsAdmin = () => {
    const admin = {
      id: 'admin-user',
      full_name: 'System Admin',
      avatar_url: 'https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?w=120&auto=format&fit=crop&q=60',
      role: 'admin',
      billing_tier: 'premium',
      ocr_limit: 9999,
      inpainting_limit: 9999,
      usage_count: 12
    };
    setUser(admin);
    localStorage.setItem('editor_user', JSON.stringify(admin));
  };

  const loginAsUser = () => {
    const defaultUser = {
      id: 'guest-user',
      full_name: 'Guest User',
      avatar_url: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=120&auto=format&fit=crop&q=60',
      role: 'user',
      billing_tier: 'free',
      ocr_limit: 50,
      inpainting_limit: 50,
      usage_count: 5
    };
    setUser(defaultUser);
    localStorage.setItem('editor_user', JSON.stringify(defaultUser));
  };

  const logout = () => {
    localStorage.removeItem('editor_user');
    setUser(null);
  };

  // Create project
  const createProject = async (title, originalUrl, canvasData) => {
    try {
      const res = await fetch(`${API_BASE_URL}/projects`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          original_image_url: originalUrl,
          canvas_data: canvasData,
          user_id: user?.id
        })
      });
      if (res.ok) {
        const newProj = await res.json();
        setProjects(prev => [newProj, ...prev]);
        return newProj;
      }
    } catch (error) {
      console.error('Error creating project:', error);
    }
    return null;
  };

  // Update project
  const updateProject = async (id, updates) => {
    try {
      const res = await fetch(`${API_BASE_URL}/projects/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates)
      });
      if (res.ok) {
        const updated = await res.json();
        setProjects(prev => prev.map(p => (p.id === id ? updated : p)));
        return updated;
      }
    } catch (error) {
      console.error('Error updating project:', error);
    }
    return null;
  };

  // Delete project
  const deleteProject = async (id) => {
    try {
      const res = await fetch(`${API_BASE_URL}/projects/${id}`, {
        method: 'DELETE'
      });
      if (res.ok) {
        setProjects(prev => prev.filter(p => p.id !== id));
        return true;
      }
    } catch (error) {
      console.error('Error deleting project:', error);
    }
    return false;
  };

  // Submit Feedback
  const submitFeedback = async (name, email, rating, message) => {
    try {
      const res = await fetch(`${API_BASE_URL}/feedback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: user?.id,
          name,
          email,
          rating,
          message
        })
      });
      return res.ok;
    } catch (error) {
      console.error('Error submitting feedback:', error);
      return false;
    }
  };

  // Admin stats compiler
  const fetchAdminStats = async () => {
    if (user?.role !== 'admin') return;
    try {
      const res = await fetch(`${API_BASE_URL}/admin/stats`);
      if (res.ok) {
        const data = await res.json();
        setAdminStats(data);
      }
    } catch (error) {
      console.error('Error fetching admin stats:', error);
    }
  };

  // Admin feedback list
  const fetchAdminFeedback = async () => {
    if (user?.role !== 'admin') return;
    try {
      const res = await fetch(`${API_BASE_URL}/admin/feedback`);
      if (res.ok) {
        const data = await res.json();
        setFeedbacks(data);
      }
    } catch (error) {
      console.error('Error fetching feedback list:', error);
    }
  };

  // Resolve feedback
  const resolveFeedback = async (id) => {
    if (user?.role !== 'admin') return;
    try {
      const res = await fetch(`${API_BASE_URL}/admin/feedback/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'resolved' })
      });
      if (res.ok) {
        setFeedbacks(prev => prev.map(f => (f.id === id ? { ...f, status: 'resolved' } : f)));
      }
    } catch (error) {
      console.error('Error resolving feedback:', error);
    }
  };

  // Manage Ads (Create)
  const createAd = async (adData) => {
    if (user?.role !== 'admin') return;
    try {
      const res = await fetch(`${API_BASE_URL}/admin/ads`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(adData)
      });
      if (res.ok) {
        await fetchAds();
        return true;
      }
    } catch (error) {
      console.error('Error creating ad:', error);
    }
    return false;
  };

  // Manage Ads (Update)
  const updateAd = async (adId, updates) => {
    if (user?.role !== 'admin') return;
    try {
      const res = await fetch(`${API_BASE_URL}/admin/ads/${adId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates)
      });
      if (res.ok) {
        await fetchAds();
        return true;
      }
    } catch (error) {
      console.error('Error updating ad:', error);
    }
    return false;
  };

  // Manage Ads (Delete)
  const deleteAd = async (adId) => {
    if (user?.role !== 'admin') return;
    try {
      const res = await fetch(`${API_BASE_URL}/admin/ads/${adId}`, {
        method: 'DELETE'
      });
      if (res.ok) {
        await fetchAds();
        return true;
      }
    } catch (error) {
      console.error('Error deleting ad:', error);
    }
    return false;
  };

  return (
    <AppContext.Provider
      value={{
        user,
        loading,
        projects,
        ads,
        adminStats,
        feedbacks,
        theme,
        toggleTheme,
        loginAsAdmin,
        loginAsUser,
        logout,
        fetchProjects,
        createProject,
        updateProject,
        deleteProject,
        submitFeedback,
        fetchAdminStats,
        fetchAdminFeedback,
        resolveFeedback,
        createAd,
        updateAd,
        deleteAd
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  return useContext(AppContext);
}
