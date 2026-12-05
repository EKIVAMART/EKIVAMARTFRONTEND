'use client';

import React, { useState, useRef, useEffect, useCallback, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { useNotifications } from '@/context/NotificationContext';
import { NotificationItem } from './NotificationItem';
import { useAppSelector } from '@/lib/hooks';
import { Bell, CheckCheck, Volume2, VolumeX, ArrowRight } from '@/components/ui/platform-icons';

import { NotificationBell as BellControl } from '@/components/ui/notification-bell';

const MENU_WIDTH = 384;

const subscribeToHydration = () => () => {};

export function NotificationBell() {
  // The provider can receive unread counts before this navbar hydrates.
  const mounted = useSyncExternalStore(subscribeToHydration, () => true, () => false);

  const [isOpen, setIsOpen] = useState(false);
  const [dropdownPos, setDropdownPos] = useState<React.CSSProperties | null>(null);

  const buttonRef = useRef<HTMLButtonElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const isAuthenticated = useAppSelector((state) => state.auth.isAuthenticated);
  const user = useAppSelector((state) => state.auth.user);

  const {
    notifications,
    unreadCount,
    loading,
    soundEnabled,
    setSoundEnabled,
    markAsRead,
    markAllAsRead,
  } = useNotifications();

  /** Calculate position of dropdown relative to the bell button using getBoundingClientRect */
  const computePosition = useCallback(() => {
    if (!buttonRef.current) return;
    const rect = buttonRef.current.getBoundingClientRect();
    const viewport = window.visualViewport;
    const width = viewport?.width ?? window.innerWidth;
    const height = viewport?.height ?? window.innerHeight;
    const viewLeft = viewport?.offsetLeft ?? 0;
    const viewTop = viewport?.offsetTop ?? 0;
    const gutter = parseFloat(getComputedStyle(buttonRef.current).getPropertyValue('--ek-menu-gutter'));
    const gap = 8;
    const panelWidth = width < 480 ? width - 2 * gutter : Math.min(MENU_WIDTH, width - 2 * gutter);
    const left = Math.max(viewLeft + gutter, Math.min(rect.right - panelWidth, viewLeft + width - gutter - panelWidth));
    const below = viewTop + height - rect.bottom - gap - gutter;
    const above = rect.top - viewTop - gap - gutter;
    const opensUp = below < 280 && above > below;

    setDropdownPos({
      left,
      width: panelWidth,
      ...(opensUp ? { bottom: window.innerHeight - rect.top + gap } : { top: rect.bottom + gap }),
      maxHeight: Math.max(0, opensUp ? above : below),
    });
  }, []);

  const handleToggle = () => {
    if (!isOpen) {
      computePosition();
    }
    setIsOpen((prev) => !prev);
  };

  // Recalculate on scroll/resize while open
  useEffect(() => {
    if (!isOpen) return;
    const onUpdate = () => computePosition();
    window.addEventListener('scroll', onUpdate, true);
    window.visualViewport?.addEventListener('resize', onUpdate);
    window.visualViewport?.addEventListener('scroll', onUpdate);
    window.addEventListener('resize', onUpdate, { passive: true });
    return () => {
      window.removeEventListener('scroll', onUpdate, true);
      window.visualViewport?.removeEventListener('resize', onUpdate);
      window.visualViewport?.removeEventListener('scroll', onUpdate);
      window.removeEventListener('resize', onUpdate);
    };
  }, [isOpen, computePosition]);

  // Close dropdown on click outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as Node;
      const insideButton = buttonRef.current?.contains(target);
      const insideDropdown = dropdownRef.current?.contains(target);
      if (!insideButton && !insideDropdown) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  // Close dropdown on Escape key
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setIsOpen(false);
    }
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  // Strictly render only for logged-in authenticated users
  if (!mounted || !isAuthenticated || !user) {
    return null;
  }

  const recentNotifications = notifications.slice(0, 8);

  return (
    <div className="relative inline-block">
      {/* Bell Trigger Button */}
      <BellControl
        ref={buttonRef}
        count={unreadCount}
        size={40}
        color="green"
        onClick={handleToggle}
        aria-expanded={isOpen}
        aria-label={unreadCount > 0 ? `Notifications (${unreadCount} unread)` : 'Notifications'}
        className="cursor-pointer [&_svg]:size-[22px] lg:[&_svg]:size-6"
      />

      {/* Popover Dropdown Panel — rendered via fixed positioning calculated from the button rect */}
      {isOpen && dropdownPos && (
        <div
          ref={dropdownRef}
          className="fixed flex flex-col overflow-y-auto overscroll-contain bg-white rounded-md shadow-sm border border-neutral-100 z-[9999] animate-in fade-in slide-in-from-top-2 duration-200"
          style={dropdownPos}
        >
          {/* Header */}
          <div className="shrink-0 p-4 border-b border-neutral-100 bg-neutral-50/50 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h3 className="font-extrabold text-sm text-neutral-900">Notifications</h3>

              {unreadCount > 0 && (
                <span className="ek-plain-label text-brand-700 text-xs font-bold">
                  {unreadCount} new
                </span>
              )}


            </div>

            <div className="flex items-center gap-1.5">
              {/* Sound Toggle */}
              <button
                type="button"
                onClick={() => setSoundEnabled(!soundEnabled)}
                className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 transition"
                title={soundEnabled ? 'Mute chime' : 'Enable chime'}
              >
                {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 text-slate-500" />}
              </button>

              {/* Mark All Read Button */}
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={() => void markAllAsRead()}
                  className="flex items-center gap-1 text-xs font-bold text-brand-600 hover:text-brand-700 p-1.5 rounded-lg hover:bg-brand-50 transition"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  <span>Mark all read</span>
                </button>
              )}
            </div>
          </div>

          {/* List Content */}
          <div className="min-h-0 max-h-[380px] overflow-y-auto p-3 space-y-2 scrollbar-thin scrollbar-thumb-neutral-200">
            {loading && notifications.length === 0 ? (
              <div className="py-8 text-center text-xs text-neutral-400 font-medium">
                Loading notifications...
              </div>
            ) : recentNotifications.length > 0 ? (
              recentNotifications.map((item) => (
                <NotificationItem
                  key={item.id}
                  notification={item}
                  compact={true}
                  onSelect={(notif) => {
                    void markAsRead(notif.id);
                    setIsOpen(false);
                  }}
                />
              ))
            ) : (
              <div className="py-10 text-center">
                <div className="h-10 text-neutral-400 flex items-center justify-center mx-auto mb-2">
                  <Bell className="w-6 h-6" />
                </div>
                <p className="text-xs font-bold text-neutral-700">No notifications yet</p>
                <p className="text-[11px] text-neutral-400 mt-0.5">
                  We&apos;ll notify you when orders or updates arrive.
                </p>
              </div>
            )}
          </div>

          {/* Footer view all link */}
          <div className="shrink-0 p-3 border-t border-neutral-100 bg-neutral-50/50 text-center">
            <Link
              href="/notifications"
              onClick={() => setIsOpen(false)}
              className="inline-flex items-center justify-center gap-1.5 text-xs font-bold text-brand-600 hover:text-brand-700 hover:underline transition"
            >
              <span>View All Notifications</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
