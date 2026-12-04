/* eslint-disable @typescript-eslint/no-explicit-any */
'use client';

import React, { useState, useEffect } from 'react';
import {
  Monitor,
  Smartphone,
  Tablet,
  MapPin,
  Clock,
  AlertCircle,
  Loader2,
} from '@/components/ui/platform-icons';
import { authApi } from '@/lib/api';
import { useAppDispatch } from '@/lib/hooks';
import { logout } from '@/lib/features/auth/authSlice';

interface Session {
  id: string;
  deviceType: string;
  deviceName: string;
  browser: string;
  ipAddress: string;
  location: string;
  lastActive: string;
  isCurrent: boolean;
  userAgent?: string;
  createdAt?: string;
}

export const SessionsTab = ({ onClose }: { onClose: () => void }) => {
  const dispatch = useAppDispatch();
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    let current = true;
    async function fetchSessions() {
      try {
        const response = await authApi.getSessions();
        const records = response?.data?.sessions ?? response?.data;
        const id = localStorage.getItem('authSessionId');
        if (current) setSessions(Array.isArray(records) ? records.map((item: Session) => ({
          ...item, isCurrent: item.isCurrent || item.id === id,
        })) : []);
      } catch (err: any) {
        if (current) setError(err.message || 'Failed to load sessions');
      } finally {
        if (current) setLoading(false);
      }
    }
    void fetchSessions();
    return () => { current = false; };
  }, []);

  const handleLogoutAll = async () => {
    if (
      !confirm(
        'Sign out on every device, including this one?'
      )
    ) {
      return;
    }

    setLoggingOut(true);

    try {
      await authApi.logoutAllSessions();
      dispatch(logout());
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to logout all sessions');
    } finally {
      setLoggingOut(false);
    }
  };

  async function revoke(id: string) {
    if (!window.confirm('Sign out this device?')) return;
    setLoggingOut(true);
    setError('');
    try {
      await authApi.logout(id);
      setSessions(previous => previous.filter(session => session.id !== id));
    } catch (err: any) {
      setError(err.message || 'Could not sign out this device.');
    } finally {
      setLoggingOut(false);
    }
  }

  const getDeviceIcon = (deviceType: string | undefined) => {
    if (!deviceType) return Monitor;
    switch (deviceType.toLowerCase()) {
      case 'mobile':
        return Smartphone;
      case 'tablet':
        return Tablet;
      default:
        return Monitor;
    }
  };

  const formatLastActive = (date: string) => {
    const now = new Date();
    const lastActive = new Date(date);
    const diffMinutes = Math.floor(
      (now.getTime() - lastActive.getTime()) / (1000 * 60)
    );

    if (diffMinutes < 1) return 'Active now';
    if (diffMinutes < 60) return `${diffMinutes} minutes ago`;
    if (diffMinutes < 1440) return `${Math.floor(diffMinutes / 60)} hours ago`;
    return `${Math.floor(diffMinutes / 1440)} days ago`;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-[#316542]" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h3 className="text-lg font-semibold text-gray-900">
            Active sessions
          </h3>
          <p className="text-sm text-gray-600 mt-1">
            Devices signed in to your account
          </p>
        </div>
        {sessions.length > 1 && (
          <button
            onClick={handleLogoutAll}
            disabled={loggingOut}
            className="px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50 rounded-lg transition-all disabled:opacity-50"
          >
            {loggingOut ? 'Logging out...' : 'Sign out everywhere'}
          </button>
        )}
      </div>

      {/* Error Message */}
      {error && (
        <div className="flex items-start gap-3 p-4 bg-red-50 border border-red-100 rounded-xl">
          <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          <p className="text-sm font-medium text-red-800">{error}</p>
        </div>
      )}

      {/* Sessions List */}
      <div className="space-y-3">
        {sessions.length === 0 ? (
          <div className="text-center py-12">
            <Monitor className="w-12 h-12 text-gray-300 mx-auto mb-3" />
            <p className="text-gray-600">No active sessions found</p>
          </div>
        ) : (
          sessions
            .filter((session) => session && session.id)
            .map((session) => {
              if (!session) return null;
              const DeviceIcon = getDeviceIcon(session.deviceType);

              return (
                <div
                  key={session.id}
                  className={`p-4 border rounded-xl transition-all ${
                    session.isCurrent
                      ? 'border-[#b9ccba] bg-[#f6f8f3]'
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                >
                  <div className="flex flex-wrap items-start gap-3">
                    <div
                      className={`p-3 rounded-lg ${
                        session?.isCurrent ? 'bg-transparent' : 'bg-gray-100'
                      }`}
                    >
                      <DeviceIcon
                        className={`w-6 h-6 ${
                          session?.isCurrent ? 'text-[#316542]' : 'text-gray-600'
                        }`}
                      />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <h4 className="font-medium text-gray-900">
                          {[session.deviceName, session.browser].filter(Boolean).join(' · ') ||
                            session.userAgent?.match(/Firefox|Edg|Chrome|Safari|Android|iPhone/i)?.[0] || 'Signed-in device'}
                        </h4>
                        {session?.isCurrent && (
                          <span className="text-[#316542] text-xs font-semibold ek-plain-label">
                            Current
                          </span>
                        )}
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-center gap-2 text-sm text-gray-600">
                          <MapPin className="w-4 h-4" />
                          <span className="break-all">{[session.location, session.ipAddress].filter(Boolean).join(' · ') || 'Location unavailable'}</span>
                        </div>
                        <div className="flex items-center gap-2 text-sm text-gray-600">
                          <Clock className="w-4 h-4" />
                          <span>
                            {session?.lastActive
                              ? formatLastActive(session.lastActive)
                              : session.createdAt ? 'Signed in ' + new Date(session.createdAt).toLocaleDateString() : 'Activity time unavailable'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {!session?.isCurrent && (
                      <button type="button" disabled={loggingOut} onClick={() => revoke(session.id)} className="min-h-11 px-3 text-sm font-medium text-red-700 hover:bg-red-50 rounded-lg">
                        Revoke
                      </button>
                    )}
                  </div>
                </div>
              );
            })
        )}
      </div>

    </div>
  );
};
