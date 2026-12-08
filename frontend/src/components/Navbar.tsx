import React, { useState, useEffect, useRef } from 'react';
import { Search, Moon, Sun, Menu, LogOut, Flame, Download, Shield, BookOpen, CheckSquare, Calendar, Layers } from 'lucide-react';
import { ScreenView, Subject, TopicItem, TaskItem } from '../types';
import { checkBackendHealth, HealthCheckData, fetchStreak, ApiStreak, ApiExam } from '../lib/api';
import { usePWAInstall } from '../lib/pwa';

interface NavbarProps {
  currentView: ScreenView;
  onNavigate: (view: ScreenView) => void;
  isDarkMode: boolean;
  onToggleDarkMode: () => void;
  onToggleMobileMenu: () => void;
  onLogout?: () => void;
  onOpenSettings?: () => void;
  userName?: string;
  subjects?: Subject[];
  topics?: TopicItem[];
  exams?: ApiExam[];
  tasks?: TaskItem[];
  onSelectSubjectForReadiness?: (subjectId: string) => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  onNavigate,
  isDarkMode,
  onToggleDarkMode,
  onToggleMobileMenu,
  onLogout,
  onOpenSettings,
  userName,
  subjects = [],
  topics = [],
  exams = [],
  tasks = [],
  onSelectSubjectForReadiness,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const searchWrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (searchWrapperRef.current && !searchWrapperRef.current.contains(e.target as Node)) {
        setIsSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const q = searchQuery.trim().toLowerCase();
  const matchedSubjects = q
    ? subjects.filter((s) => s.name.toLowerCase().includes(q) || s.code.toLowerCase().includes(q)).slice(0, 4)
    : [];
  const matchedTopics = q
    ? topics.filter((t) => t.name.toLowerCase().includes(q) || t.unitName.toLowerCase().includes(q)).slice(0, 4)
    : [];
  const matchedExams = q
    ? exams.filter((ex) => ex.title.toLowerCase().includes(q) || (ex.subject_name || '').toLowerCase().includes(q)).slice(0, 3)
    : [];
  const matchedTasks = q
    ? tasks.filter((t) => t.title.toLowerCase().includes(q) || (t.subjectName || '').toLowerCase().includes(q)).slice(0, 3)
    : [];
  const hasSearchResults =
    matchedSubjects.length > 0 || matchedTopics.length > 0 || matchedExams.length > 0 || matchedTasks.length > 0;
  const [backendHealth, setBackendHealth] = useState<{
    checked: boolean;
    ok: boolean;
    data?: HealthCheckData;
    error?: string;
  }>({ checked: false, ok: false });

  const [streak, setStreak] = useState<ApiStreak | null>(null);
  const { canInstall, promptInstall } = usePWAInstall();

  useEffect(() => {
    let isMounted = true;
    const verifyHealth = async () => {
      const result = await checkBackendHealth();
      if (isMounted) {
        setBackendHealth({ checked: true, ok: result.ok, data: result.data, error: result.error });
      }
    };

    const loadStreak = async () => {
      try {
        const s = await fetchStreak();
        if (isMounted && s) {
          setStreak(s);
        }
      } catch {
        // graceful offline
      }
    };

    verifyHealth();
    loadStreak();

    const interval = setInterval(() => {
      verifyHealth();
      loadStreak();
    }, 20000);

    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, []);

  return (
    <header
      className="clay-card-flat nav-header-bar"
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        position: 'sticky',
        top: '12px',
        zIndex: 15,
        maxWidth: '100%',
        boxSizing: 'border-box',
      }}
    >
      {/* Mobile Menu Button & Search */}
      <div
        className="navbar-search-wrapper"
        style={{
          display: 'flex',
          alignItems: 'center',
          flex: 1,
          minWidth: 0,
          maxWidth: '420px',
        }}
      >
        <button
          onClick={onToggleMobileMenu}
          className="clay-btn-light mobile-menu-trigger navbar-action-btn"
          aria-label="Toggle navigation menu"
          title="Open menu"
        >
          <Menu size={18} style={{ display: 'block', margin: 'auto' }} />
        </button>

        <div ref={searchWrapperRef} style={{ position: 'relative', width: '100%', minWidth: 0 }}>
          <Search
            size={16}
            style={{
              position: 'absolute',
              left: '14px',
              top: '50%',
              transform: 'translateY(-50%)',
              color: 'var(--text-muted)',
              pointerEvents: 'none',
            }}
          />
          <input
            type="text"
            value={searchQuery}
            onFocus={() => setIsSearchOpen(true)}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setIsSearchOpen(true);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                setIsSearchOpen(false);
              }
            }}
            placeholder="Search subjects, topics, exams..."
            className="clay-input search-bar-input"
            style={{
              borderRadius: '9999px',
              width: '100%',
              paddingLeft: '38px',
              paddingRight: '16px',
            }}
          />

          {isSearchOpen && q.length > 0 && (
            <div
              className="clay-card"
              style={{
                position: 'absolute',
                top: 'calc(100% + 8px)',
                left: 0,
                right: 0,
                padding: '10px',
                borderRadius: '18px',
                zIndex: 60,
                maxHeight: '340px',
                overflowY: 'auto',
                display: 'flex',
                flexDirection: 'column',
                gap: '4px',
              }}
            >
              {!hasSearchResults ? (
                <div style={{ padding: '12px', fontSize: '12px', color: 'var(--text-muted)', textAlign: 'center' }}>
                  No subjects, topics, exams, or tasks matching "{searchQuery}"
                </div>
              ) : (
                <>
                  {matchedSubjects.map((sub) => (
                    <button
                      key={`sub_${sub.id}`}
                      type="button"
                      onClick={() => {
                        onSelectSubjectForReadiness?.(sub.id);
                        onNavigate('readiness');
                        setIsSearchOpen(false);
                        setSearchQuery('');
                      }}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '10px',
                        padding: '8px 10px',
                        borderRadius: '10px',
                        border: 'none',
                        background: 'transparent',
                        cursor: 'pointer',
                        textAlign: 'left',
                        color: 'var(--text-primary)',
                      }}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', fontWeight: 700 }}>
                        <BookOpen size={14} color="var(--sky-text)" />
                        {sub.name}
                      </span>
                      <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Subject • {sub.code}</span>
                    </button>
                  ))}

                  {matchedTopics.map((top) => (
                    <button
                      key={`top_${top.id}`}
                      type="button"
                      onClick={() => {
                        onNavigate('readiness');
                        setIsSearchOpen(false);
                        setSearchQuery('');
                      }}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '10px',
                        padding: '8px 10px',
                        borderRadius: '10px',
                        border: 'none',
                        background: 'transparent',
                        cursor: 'pointer',
                        textAlign: 'left',
                        color: 'var(--text-primary)',
                      }}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', fontWeight: 600 }}>
                        <Layers size={14} color="var(--lavender-text)" />
                        {top.name}
                      </span>
                      <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Topic</span>
                    </button>
                  ))}

                  {matchedExams.map((ex) => (
                    <button
                      key={`ex_${ex.id}`}
                      type="button"
                      onClick={() => {
                        if (ex.subject_id) onSelectSubjectForReadiness?.(ex.subject_id);
                        onNavigate('readiness');
                        setIsSearchOpen(false);
                        setSearchQuery('');
                      }}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '10px',
                        padding: '8px 10px',
                        borderRadius: '10px',
                        border: 'none',
                        background: 'transparent',
                        cursor: 'pointer',
                        textAlign: 'left',
                        color: 'var(--text-primary)',
                      }}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', fontWeight: 600 }}>
                        <Calendar size={14} color="var(--coral-text)" />
                        {ex.title}
                      </span>
                      <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Exam</span>
                    </button>
                  ))}

                  {matchedTasks.map((tsk) => (
                    <button
                      key={`tsk_${tsk.id}`}
                      type="button"
                      onClick={() => {
                        onNavigate('tasks');
                        setIsSearchOpen(false);
                        setSearchQuery('');
                      }}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '10px',
                        padding: '8px 10px',
                        borderRadius: '10px',
                        border: 'none',
                        background: 'transparent',
                        cursor: 'pointer',
                        textAlign: 'left',
                        color: 'var(--text-primary)',
                      }}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', fontWeight: 600 }}>
                        <CheckSquare size={14} color="var(--mint-text)" />
                        {tsk.title}
                      </span>
                      <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Task</span>
                    </button>
                  ))}
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Right Controls: Streak, PWA, Health & User */}
      <div
        className="navbar-right-controls"
        style={{
          display: 'flex',
          alignItems: 'center',
          flexShrink: 0,
        }}
      >
        {/* Soft Streak Flame Badge (Phase 8 Specification) */}
        <div
          className="clay-card-flat navbar-streak-badge"
          style={{
            display: 'flex',
            alignItems: 'center',
            borderRadius: '9999px',
            fontWeight: 800,
            color: streak && streak.current_streak > 0 ? '#E3512B' : 'var(--text-muted)',
            cursor: 'pointer',
            backgroundColor: streak && streak.current_streak > 0 ? 'var(--coral-bg)' : undefined,
            border: streak && streak.current_streak > 0 ? '1px solid var(--coral-border)' : '1px solid var(--border-clay)',
          }}
          onClick={() => onNavigate('dashboard')}
          title={
            streak
              ? `${streak.message}\nLongest: ${streak.longest_streak}d | Grace remaining: ${streak.grace_days_remaining}d`
              : 'Soft Streak tracker'
          }
        >
          <Flame size={15} color={streak && streak.current_streak > 0 ? '#E3512B' : '#94A3B8'} />
          <span>{streak ? `${streak.current_streak}d` : '0d'}</span>
          {streak?.status === 'grace_applied' && (
            <span style={{ display: 'inline-flex', alignItems: 'center', color: '#D97706' }}>
              <Shield size={12} color="#D97706" />
            </span>
          )}
        </div>

        {/* PWA Install Button (Prompt when available) */}
        {canInstall && (
          <button
            onClick={promptInstall}
            className="clay-btn clay-btn-dark hide-on-mobile"
            style={{
              height: '36px',
              padding: '0 12px',
              fontSize: '12px',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
            }}
            title="Install Student OS as native PWA App on your device"
          >
            <Download size={14} />
            <span>Install App</span>
          </button>
        )}

        {/* Live Backend Connection Indicator (Hidden on mobile to preserve navbar space; visible in Menu drawer) */}
        <div
          className={`hide-on-mobile ${backendHealth.ok ? 'clay-pill-mint' : 'clay-card-flat'}`}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            padding: '5px 12px',
            borderRadius: '9999px',
            fontSize: '11px',
            fontWeight: 700,
            cursor: 'help',
          }}
          title={
            backendHealth.ok
              ? `FastAPI Backend: ${backendHealth.data?.app_name} (${backendHealth.data?.version})\nDatabase: ${backendHealth.data?.database}\nEnvironment: ${backendHealth.data?.environment}`
              : `FastAPI status: ${backendHealth.error || 'Connecting to http://127.0.0.1:8000...'}`
          }
        >
          <span
            style={{
              width: '8px',
              height: '8px',
              borderRadius: '9999px',
              backgroundColor: backendHealth.ok ? '#179354' : '#CB7309',
              boxShadow: backendHealth.ok ? '0 0 6px #179354' : 'none',
            }}
          />
          <span className="hide-on-tablet">
            {backendHealth.ok ? 'API Live (v0.1.0)' : 'API Connecting'}
          </span>
        </div>

        {/* Theme Toggle */}
        <button
          onClick={onToggleDarkMode}
          className="clay-btn clay-btn-light navbar-action-btn"
          aria-label="Toggle dark mode"
          title={isDarkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
        >
          {isDarkMode ? <Sun size={18} color="#FFB800" /> : <Moon size={18} />}
        </button>

        {/* User Profile Avatar with Initials */}
        <button
          onClick={onOpenSettings}
          className="navbar-action-btn"
          style={{
            borderRadius: '12px',
            backgroundColor: 'var(--dark-pill-bg)',
            color: '#FFFFFF',
            fontWeight: 700,
            fontSize: '14px',
            boxShadow: '3px 4px 10px rgba(0, 0, 0, 0.25)',
            border: 'none',
            cursor: 'pointer',
            transition: 'transform 0.15s ease',
          }}
          onMouseDown={(e) => (e.currentTarget.style.transform = 'scale(0.95)')}
          onMouseUp={(e) => (e.currentTarget.style.transform = 'scale(1)')}
          title={userName ? `${userName} (Open Settings)` : 'Student (Open Settings)'}
        >
          {userName ? userName.charAt(0).toUpperCase() : 'M'}
        </button>

        {/* Logout button */}
        {onLogout && (
          <button
            onClick={onLogout}
            className="clay-btn-light navbar-action-btn"
            title="Logout"
            aria-label="Logout"
          >
            <LogOut size={17} />
          </button>
        )}
      </div>
    </header>
  );
};
