import React, { useState, useMemo, useEffect } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ArrowRight,
  Sparkles,
  Info,
  CheckCheck,
  Search,
  Plus,
  Target,
  Check,
  BookOpen,
  Trash2,
} from 'lucide-react';
import { TopicItem, ScreenView, TopicLevel, Subject } from '../types';
import { calculateExamReadiness } from '../engine/readiness';
import { ApiExam } from '../lib/api';

interface ExamReadinessViewProps {
  topics: TopicItem[];
  subjects?: Subject[];
  exams?: ApiExam[];
  selectedExamId?: string;
  onSelectExam?: (examId: string) => void;
  onRateTopic: (topicId: string, level: TopicLevel) => void;
  onRateAllTopics?: (level: TopicLevel) => void;
  onNavigate: (view: ScreenView) => void;
  selectedSubjectId: string;
  onSelectSubject?: (subjectId: string) => void;
  onOpenAddExam?: () => void;
  onDeleteExam?: (examId: string) => void;
}

export const ExamReadinessView: React.FC<ExamReadinessViewProps> = ({
  topics,
  subjects = [],
  exams = [],
  selectedExamId = 'all',
  onSelectExam,
  onRateTopic,
  onRateAllTopics,
  onNavigate,
  selectedSubjectId,
  onSelectSubject,
  onOpenAddExam,
  onDeleteExam,
}) => {
  const currentSubject = subjects.find((s) => s.id === selectedSubjectId) || subjects[0];
  const currentSubjectName = currentSubject?.name || 'Data Structures';

  const [internalExamId, setInternalExamId] = useState<string>(selectedExamId || 'all');

  useEffect(() => {
    if (selectedExamId) {
      setInternalExamId(selectedExamId);
    }
  }, [selectedExamId]);

  const activeExamId = selectedExamId !== undefined ? selectedExamId : internalExamId;
  const activeExam = useMemo(() => {
    if (!activeExamId || activeExamId === 'all') return null;
    return exams.find((e) => e.id === activeExamId) || null;
  }, [exams, activeExamId]);

  // Unit filter and search state
  const [unitFilter, setUnitFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [confirmDeleteExamId, setConfirmDeleteExamId] = useState<string | null>(null);

  // Filter topics strictly to the active exam's scoped topics (if an exam is selected)
  const scopedTopics = useMemo(() => {
    if (!activeExam) return topics;

    // 1. By explicit topic_ids
    if (activeExam.topic_ids && activeExam.topic_ids.length > 0) {
      const setIds = new Set(activeExam.topic_ids);
      const matched = topics.filter((t) => setIds.has(t.id));
      if (matched.length > 0) return matched;
    }

    // 2. By unit name/order heuristic if scoped to specific units
    return topics;
  }, [topics, activeExam]);

  // Extract unique units for filtering tabs strictly from scoped topics
  const unitList = useMemo(() => {
    const map = new Map<string, number>();
    scopedTopics.forEach((t) => {
      const u = t.unitName || 'Other';
      map.set(u, (map.get(u) || 0) + 1);
    });
    return Array.from(map.entries()).map(([name, count]) => ({ name, count }));
  }, [scopedTopics]);

  // Filter topics based on unit and search query
  const filteredTopics = useMemo(() => {
    return scopedTopics.filter((t) => {
      const matchesUnit = unitFilter === 'all' || t.unitName === unitFilter;
      const matchesSearch =
        !searchQuery.trim() ||
        t.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (t.unitName && t.unitName.toLowerCase().includes(searchQuery.toLowerCase()));
      return matchesUnit && matchesSearch;
    });
  }, [scopedTopics, unitFilter, searchQuery]);

  const strongCount = scopedTopics.filter((t) => t.level === 'strong').length;
  const okayCount = scopedTopics.filter((t) => t.level === 'okay').length;
  const weakCount = scopedTopics.filter((t) => t.level === 'weak').length;
  const unratedTopics = scopedTopics.filter((t) => t.level === 'unrated');

  // Compute live readiness using engine pure function strictly over scoped topics
  const readinessResult = calculateExamReadiness(scopedTopics);

  const daysToActiveExam = useMemo(() => {
    if (activeExam?.exam_date) {
      return Math.max(0, Math.ceil((new Date(activeExam.exam_date).getTime() - Date.now()) / 86400000));
    }
    const matchingExams = exams.filter(
      (ex) => ex.subject_id === selectedSubjectId || ex.subject_name === currentSubjectName
    );
    if (matchingExams.length > 0 && matchingExams[0].exam_date) {
      return Math.max(0, Math.ceil((new Date(matchingExams[0].exam_date).getTime() - Date.now()) / 86400000));
    }
    return null;
  }, [activeExam, exams, selectedSubjectId, currentSubjectName]);

  // Dynamic Ring & Status colors based on readiness
  const isHighReadiness = readinessResult.readinessPct >= 85;
  const isMediumReadiness = readinessResult.readinessPct >= 70 && readinessResult.readinessPct < 85;
  const strokeColor = isHighReadiness ? '#179354' : isMediumReadiness ? '#2A79E2' : '#CB7309';

  // SVG circular gauge calculation
  const circleRadius = 78;
  const circumference = 2 * Math.PI * circleRadius;
  const strokeDashoffset = circumference - (readinessResult.readinessPct / 100) * circumference;

  const handleRateAll = (level: TopicLevel) => {
    if (onRateAllTopics) {
      onRateAllTopics(level);
    } else {
      scopedTopics.forEach((t) => onRateTopic(t.id, level));
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }} className="animate-fade-in">
      {/* Header and Selectors */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '16px',
        }}
      >
        <div>
          <h1 style={{ fontSize: '26px', fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '-0.5px' }}>
            Exam Readiness
          </h1>
          <p style={{ fontSize: '14px', color: 'var(--text-secondary)' }}>
            Analyze your preparation and predict readiness in real-time.
          </p>
        </div>

        {/* Subject & Exam Scope Selector Dropdowns */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          {/* Subject Dropdown */}
          <div style={{ position: 'relative' }}>
            <select
              value={selectedSubjectId || (currentSubject ? currentSubject.id : '')}
              onChange={(e) => {
                if (onSelectSubject) onSelectSubject(e.target.value);
                setInternalExamId('all');
                if (onSelectExam) onSelectExam('all');
                setUnitFilter('all');
              }}
              className="clay-input"
              style={{
                paddingRight: '36px',
                paddingLeft: '16px',
                height: '42px',
                fontWeight: 700,
                fontSize: '13px',
                cursor: 'pointer',
                appearance: 'none',
                borderRadius: '9999px',
                minWidth: '220px',
              }}
            >
              {subjects.length > 0 ? (
                subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.code})
                  </option>
                ))
              ) : (
                <option value="ds_default">Data Structures (CS3351)</option>
              )}
            </select>
            <ChevronDown
              size={16}
              style={{
                position: 'absolute',
                right: '14px',
                top: '50%',
                transform: 'translateY(-50%)',
                pointerEvents: 'none',
                color: 'var(--text-secondary)',
              }}
            />
          </div>

          {/* Exam Scope Selector Dropdown */}
          <div style={{ position: 'relative' }}>
            <select
              value={activeExamId}
              onChange={(e) => {
                const val = e.target.value;
                setInternalExamId(val);
                if (onSelectExam) onSelectExam(val);
                setUnitFilter('all');
              }}
              className="clay-input"
              style={{
                paddingRight: '36px',
                paddingLeft: '16px',
                height: '42px',
                fontWeight: 700,
                fontSize: '13px',
                cursor: 'pointer',
                appearance: 'none',
                borderRadius: '9999px',
                minWidth: '230px',
                border: activeExam ? '2px solid var(--accent-coral, #E05D44)' : undefined,
                background: activeExam ? 'rgba(224, 93, 68, 0.08)' : undefined,
              }}
            >
              <option value="all">Full Subject (All Units)</option>
              {exams
                .filter((ex) => !selectedSubjectId || ex.subject_id === selectedSubjectId || ex.subject_name === currentSubjectName)
                .map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.title} ({ex.topics_count || ex.topic_ids?.length || 'Scoped'} topics)
                  </option>
                ))}
            </select>
            <ChevronDown
              size={16}
              style={{
                position: 'absolute',
                right: '14px',
                top: '50%',
                transform: 'translateY(-50%)',
                pointerEvents: 'none',
                color: 'var(--text-secondary)',
              }}
            />
          </div>

          {onOpenAddExam && (
            <button
              type="button"
              onClick={onOpenAddExam}
              className="clay-btn"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                padding: '0 16px',
                height: '42px',
                fontSize: '13px',
                fontWeight: 700,
                borderRadius: '9999px',
                background: 'var(--accent-coral, #E05D44)',
                color: '#FFFFFF',
                border: 'none',
                cursor: 'pointer',
                boxShadow: '0 4px 12px rgba(224, 93, 68, 0.25)',
                whiteSpace: 'nowrap',
              }}
            >
              <Plus size={16} /> Schedule Exam Scope
            </button>
          )}
        </div>
      </div>

      {/* Active Exam Scope Banner */}
      {activeExam && (
        <div
          className="clay-card-flat"
          style={{
            padding: '12px 18px',
            borderRadius: '16px',
            backgroundColor: 'rgba(224, 93, 68, 0.08)',
            border: '1px solid rgba(224, 93, 68, 0.3)',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Target size={18} color="var(--sky-text)" />
            <div>
              <div style={{ fontSize: '14px', fontWeight: 800, color: 'var(--text-primary)' }}>
                Exam Scope Active: {activeExam.title}
              </div>
              <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                Readiness is strictly scoped to {scopedTopics.length} topics across {unitList.length} units
                {activeExam.exam_date && ` • Exam Date: ${new Date(activeExam.exam_date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}`}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            {onDeleteExam && (
              confirmDeleteExamId === activeExam.id ? (
                <button
                  type="button"
                  onClick={() => {
                    onDeleteExam(activeExam.id);
                    setConfirmDeleteExamId(null);
                    setInternalExamId('all');
                    if (onSelectExam) onSelectExam('all');
                  }}
                  className="clay-btn"
                  style={{
                    height: '32px',
                    fontSize: '12px',
                    fontWeight: 700,
                    padding: '0 12px',
                    backgroundColor: '#E3512B',
                    color: '#FFFFFF',
                    border: 'none',
                  }}
                >
                  <Trash2 size={13} /> Confirm Delete
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteExamId(activeExam.id)}
                  className="clay-btn clay-btn-light"
                  style={{
                    height: '32px',
                    fontSize: '12px',
                    fontWeight: 700,
                    padding: '0 12px',
                    color: 'var(--coral-text)',
                  }}
                  title="Delete this scheduled exam"
                >
                  <Trash2 size={13} /> Delete Exam
                </button>
              )
            )}
            <button
              type="button"
              onClick={() => {
                setConfirmDeleteExamId(null);
                setInternalExamId('all');
                if (onSelectExam) onSelectExam('all');
                setUnitFilter('all');
              }}
              className="clay-btn clay-btn-light"
              style={{ height: '32px', fontSize: '12px', fontWeight: 700, padding: '0 14px' }}
            >
              Reset to All Units
            </button>
          </div>
        </div>
      )}

      {/* Main Readiness Analysis Card matching reference panel 8 */}
      <div
        className="clay-card"
        style={{
          padding: '36px 32px',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
          gap: '36px',
          alignItems: 'center',
        }}
      >
        {/* Left: Large Circular Readiness Gauge */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
          <div
            style={{
              position: 'relative',
              width: '210px',
              height: '210px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {/* Ambient clay bevel ring behind SVG */}
            <div
              className="clay-card-flat"
              style={{
                position: 'absolute',
                width: '186px',
                height: '186px',
                borderRadius: '9999px',
                zIndex: 1,
              }}
            />

            <svg width="210" height="210" style={{ position: 'relative', zIndex: 2, transform: 'rotate(-90deg)' }}>
              {/* Background Track */}
              <circle
                cx="105"
                cy="105"
                r={circleRadius}
                fill="none"
                stroke="var(--bg-canvas-subtle)"
                strokeWidth="14"
              />
              {/* Animated Progress Ring */}
              <circle
                cx="105"
                cy="105"
                r={circleRadius}
                fill="none"
                stroke={strokeColor}
                strokeWidth="14"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                style={{ transition: 'stroke-dashoffset 0.6s cubic-bezier(0.16, 1, 0.3, 1), stroke 0.4s ease' }}
              />
            </svg>

            {/* Center Content */}
            <div
              style={{
                position: 'absolute',
                zIndex: 3,
                textAlign: 'center',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
              }}
            >
              <span style={{ fontSize: '38px', fontWeight: 800, color: 'var(--text-primary)', lineHeight: 1 }}>
                {readinessResult.readinessPct}%
              </span>
              <span
                className={isHighReadiness ? 'clay-pill-mint' : isMediumReadiness ? 'clay-pill-sky' : 'clay-pill-amber'}
                style={{
                  fontSize: '11px',
                  fontWeight: 700,
                  padding: '2px 8px',
                  borderRadius: '9999px',
                  marginTop: '4px',
                }}
              >
                Estimate
              </span>
              <span style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>
                Coverage: {readinessResult.coveragePct}% ({readinessResult.strongCount} Strong)
              </span>
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              marginTop: '16px',
              fontSize: '12px',
              color: 'var(--text-muted)',
            }}
          >
            <Info size={14} />
            <span>Formula: Σ(weight × mastery × retention) / Σ(weight)</span>
          </div>
        </div>

        {/* Right: Dynamic Recommendations with "Why" */}
        <div>
          <h2 style={{ fontSize: '18px', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '16px' }}>
            Recommendations ({isHighReadiness ? 'Advanced Prep' : 'Needs Review'})
          </h2>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {isHighReadiness ? (
              <>
                <div className="clay-card-flat" style={{ padding: '14px 18px', display: 'flex', alignItems: 'center', gap: '14px' }}>
                  <div style={{ width: '12px', height: '12px', borderRadius: '9999px', backgroundColor: '#179354', boxShadow: '0 0 8px #179354', flexShrink: 0 }} />
                  <div>
                    <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text-primary)' }}>
                      Take Full {currentSubjectName} Mock Exam
                    </div>
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                      {strongCount} of {scopedTopics.length} topics strong
                      {daysToActiveExam !== null ? ` • Exam in ${daysToActiveExam} day${daysToActiveExam === 1 ? '' : 's'}` : ' • Practice full-length timed papers'}
                    </div>
                  </div>
                </div>

                <div className="clay-card-flat" style={{ padding: '14px 18px', display: 'flex', alignItems: 'center', gap: '14px' }}>
                  <div style={{ width: '12px', height: '12px', borderRadius: '9999px', backgroundColor: '#2A79E2', boxShadow: '0 0 8px #2A79E2', flexShrink: 0 }} />
                  <div>
                    <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text-primary)' }}>
                      {okayCount > 0 ? `Upgrade ${okayCount} "Okay" Topic${okayCount === 1 ? '' : 's'} to Strong` : `Practice Long-Answer Problems in ${currentSubjectName}`}
                    </div>
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                      Focus on high-weightage problems and clear step-by-step explanations
                    </div>
                  </div>
                </div>

                <div className="clay-card-flat" style={{ padding: '14px 18px', display: 'flex', alignItems: 'center', gap: '14px' }}>
                  <div style={{ width: '12px', height: '12px', borderRadius: '9999px', backgroundColor: '#7C45EB', boxShadow: '0 0 8px #7C45EB', flexShrink: 0 }} />
                  <div>
                    <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text-primary)' }}>
                      Maintain Spaced Retention
                    </div>
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                      Schedule a quick recall pass in 5–7 days so retention stays near 100%
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="clay-card-flat" style={{ padding: '14px 18px', display: 'flex', alignItems: 'center', gap: '14px' }}>
                  <div style={{ width: '12px', height: '12px', borderRadius: '9999px', backgroundColor: '#E3512B', boxShadow: '0 0 8px #E3512B', flexShrink: 0 }} />
                  <div>
                    <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text-primary)' }}>
                      {readinessResult.weakTopics.length > 0
                        ? `Revise Weak Topics (${readinessResult.weakTopics.slice(0, 2).join(', ')})`
                        : unratedTopics.length > 0
                        ? `Rate & Review ${unratedTopics.length} Unrated ${currentSubjectName} Topics`
                        : `Boost ${currentSubjectName} Topic Mastery`}
                    </div>
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                      {daysToActiveExam !== null
                        ? `Exam in ${daysToActiveExam} day${daysToActiveExam === 1 ? '' : 's'} • Prioritize high-importance units`
                        : `${weakCount} weak & ${unratedTopics.length} unrated topics need active review`}
                    </div>
                  </div>
                </div>

                <div className="clay-card-flat" style={{ padding: '14px 18px', display: 'flex', alignItems: 'center', gap: '14px' }}>
                  <div style={{ width: '12px', height: '12px', borderRadius: '9999px', backgroundColor: '#2A79E2', boxShadow: '0 0 8px #2A79E2', flexShrink: 0 }} />
                  <div>
                    <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text-primary)' }}>
                      Practice Previous Year Questions ({currentSubjectName})
                    </div>
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                      Solve past question sets focusing on {unitList[0]?.name || 'core units'}
                    </div>
                  </div>
                </div>

                <div className="clay-card-flat" style={{ padding: '14px 18px', display: 'flex', alignItems: 'center', gap: '14px' }}>
                  <div style={{ width: '12px', height: '12px', borderRadius: '9999px', backgroundColor: '#CB7309', boxShadow: '0 0 8px #CB7309', flexShrink: 0 }} />
                  <div>
                    <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text-primary)' }}>
                      Build Daily Recall Consistency
                    </div>
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                      Tap Strong / Okay below as you complete topics to update readiness live
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Status Bar matching reference panel 8 */}
      <div
        className="clay-card"
        style={{
          padding: '18px 26px',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '16px',
          backgroundColor: isHighReadiness ? 'var(--mint-bg)' : isMediumReadiness ? 'var(--sky-bg)' : 'var(--amber-bg)',
          borderColor: isHighReadiness ? 'var(--mint-border)' : isMediumReadiness ? 'var(--sky-border)' : 'var(--amber-border)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <CheckCircle2 size={22} color={isHighReadiness ? '#179354' : isMediumReadiness ? '#2A79E2' : '#CB7309'} />
          <span style={{ fontSize: '15px', fontWeight: 700, color: 'var(--text-primary)' }}>
            {isHighReadiness
              ? 'Preparation Excellent! You are in the top readiness percentile.'
              : isMediumReadiness
              ? 'You are on track. Keep consistent!'
              : 'Attention Needed: Tap Strong/Okay on topics you reviewed today to update score.'}
          </span>
        </div>

        <button
          onClick={() => onNavigate('dashboard')}
          className="clay-btn clay-btn-dark"
          style={{ height: '42px', padding: '0 22px', fontSize: '13px' }}
        >
          View Today's Plan <ArrowRight size={15} />
        </button>
      </div>

      {/* Interactive 1-Tap Topic Rating Section (from BUILD_GUIDE.md Section 6 & 10) */}
      <div className="clay-card" style={{ padding: '24px 28px' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '14px', marginBottom: '18px' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <h3 style={{ fontSize: '18px', fontWeight: 800, color: 'var(--text-primary)' }}>
                {currentSubjectName} Topics Rating (1-Tap)
              </h3>
              <span
                style={{
                  fontSize: '12px',
                  fontWeight: 700,
                  padding: '3px 10px',
                  borderRadius: '9999px',
                  backgroundColor: 'var(--bg-canvas-subtle)',
                  color: 'var(--text-secondary)',
                  border: '1px solid var(--border-subtle)',
                }}
              >
                {topics.length} Total Topics
              </span>
            </div>
            <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginTop: '4px' }}>
              Rating a topic logs a review today (100% fresh retention) and recalculates exam readiness instantly.
            </p>
          </div>

          {/* Quick Bulk Demo Buttons & Syllabus AI Link */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <button
              onClick={() => onNavigate('syllabus-ai')}
              className="clay-btn clay-btn-light"
              style={{ height: '34px', padding: '0 12px', fontSize: '12px', fontWeight: 700, color: 'var(--lavender-text)' }}
              title="Add more topics or import syllabus"
            >
              <BookOpen size={14} color="var(--lavender-text)" /> Import Syllabus
            </button>
            {topics.length > 0 && (
              <>
                <button
                  onClick={() => handleRateAll('strong')}
                  className="clay-btn clay-btn-light"
                  style={{ height: '34px', padding: '0 12px', fontSize: '12px', fontWeight: 700 }}
                  title="Set all topics to Strong (reviewed today) to see 100% readiness"
                >
                  <CheckCheck size={14} color="#179354" /> Mark All Strong (100%)
                </button>
                <button
                  onClick={() => handleRateAll('okay')}
                  className="clay-btn clay-btn-light"
                  style={{ height: '34px', padding: '0 12px', fontSize: '12px', fontWeight: 700 }}
                >
                  All Okay (70%)
                </button>
              </>
            )}
          </div>
        </div>

        {topics.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', marginBottom: '20px' }}>
            {/* Topic Stats Row & Search */}
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
              {/* Status Breakdown Pills */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '12px', fontWeight: 700, padding: '4px 10px', borderRadius: '8px', backgroundColor: 'var(--mint-bg)', color: 'var(--mint-text)', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                  <Check size={12} strokeWidth={2.5} />
                  <span>{strongCount} Strong</span>
                </span>
                <span style={{ fontSize: '12px', fontWeight: 700, padding: '4px 10px', borderRadius: '8px', backgroundColor: 'var(--sky-bg)', color: 'var(--sky-text)' }}>
                  ~ {okayCount} Okay
                </span>
                <span style={{ fontSize: '12px', fontWeight: 700, padding: '4px 10px', borderRadius: '8px', backgroundColor: 'var(--coral-bg)', color: 'var(--coral-text)' }}>
                  ! {weakCount} Weak
                </span>
              </div>

              {/* Instant Search Box */}
              <div style={{ position: 'relative', minWidth: '220px', maxWidth: '320px', flex: 1 }}>
                <Search size={15} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                <input
                  type="text"
                  placeholder="Search topic or unit..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="clay-input"
                  style={{ width: '100%', height: '36px', paddingLeft: '36px', paddingRight: '14px', fontSize: '13px' }}
                />
              </div>
            </div>

            {/* Unit Filter Tabs */}
            {unitList.length > 1 && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', overflowX: 'auto', paddingBottom: '4px' }}>
                <button
                  onClick={() => setUnitFilter('all')}
                  className={`clay-btn ${unitFilter === 'all' ? 'clay-btn-dark' : 'clay-btn-light'}`}
                  style={{ height: '30px', padding: '0 12px', fontSize: '12px', borderRadius: '9999px', whiteSpace: 'nowrap' }}
                >
                  All Units ({topics.length})
                </button>
                {unitList.map((u) => (
                  <button
                    key={u.name}
                    onClick={() => setUnitFilter(u.name)}
                    className={`clay-btn ${unitFilter === u.name ? 'clay-btn-dark' : 'clay-btn-light'}`}
                    style={{ height: '30px', padding: '0 12px', fontSize: '12px', borderRadius: '9999px', whiteSpace: 'nowrap' }}
                  >
                    {u.name} ({u.count})
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {topics.length > 0 ? (
          filteredTopics.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {filteredTopics.map((t) => (
                <div
                  key={t.id}
                  className="clay-card-flat"
                  style={{
                    padding: '14px 20px',
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '14px',
                  }}
                >
                  <div style={{ flex: '1 1 300px' }}>
                    <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '3px' }}>
                      {t.name}
                    </div>
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <span style={{ fontWeight: 600, color: 'var(--text-secondary)' }}>{t.unitName}</span>
                      <span>•</span>
                      <span>Importance: {Math.round(t.importance * 100)}%</span>
                      <span>•</span>
                      <span>Stability: {t.stabilityDays.toFixed(1)}d</span>
                      <span>•</span>
                      <span>{t.lastReviewedDaysAgo === 0 ? 'Reviewed Today (100% retention)' : `Reviewed ${t.lastReviewedDaysAgo}d ago`}</span>
                    </div>
                  </div>

                  {/* 3 Rating Chips (Strong / Okay / Weak) */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <button
                      onClick={() => onRateTopic(t.id, 'strong')}
                      className={`clay-btn ${t.level === 'strong' ? 'clay-btn-dark' : 'clay-btn-light'}`}
                      style={{
                        height: '34px',
                        padding: '0 14px',
                        fontSize: '12px',
                        backgroundColor: t.level === 'strong' ? '#179354' : undefined,
                        color: t.level === 'strong' ? '#FFFFFF' : undefined,
                        boxShadow: t.level === 'strong' ? '0 0 10px rgba(23, 147, 84, 0.4)' : undefined,
                      }}
                    >
                      Strong
                    </button>
                    <button
                      onClick={() => onRateTopic(t.id, 'okay')}
                      className={`clay-btn ${t.level === 'okay' ? 'clay-btn-dark' : 'clay-btn-light'}`}
                      style={{
                        height: '34px',
                        padding: '0 14px',
                        fontSize: '12px',
                        backgroundColor: t.level === 'okay' ? '#2A79E2' : undefined,
                        color: t.level === 'okay' ? '#FFFFFF' : undefined,
                        boxShadow: t.level === 'okay' ? '0 0 10px rgba(42, 121, 226, 0.4)' : undefined,
                      }}
                    >
                      Okay
                    </button>
                    <button
                      onClick={() => onRateTopic(t.id, 'weak')}
                      className={`clay-btn ${t.level === 'weak' ? 'clay-btn-dark' : 'clay-btn-light'}`}
                      style={{
                        height: '34px',
                        padding: '0 14px',
                        fontSize: '12px',
                        backgroundColor: t.level === 'weak' ? '#E3512B' : undefined,
                        color: t.level === 'weak' ? '#FFFFFF' : undefined,
                        boxShadow: t.level === 'weak' ? '0 0 10px rgba(227, 81, 43, 0.4)' : undefined,
                      }}
                    >
                      Weak
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div
              className="clay-card-flat"
              style={{
                padding: '28px 20px',
                textAlign: 'center',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '8px',
              }}
            >
              <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text-primary)' }}>
                No topics found matching "{searchQuery}"
              </div>
              <button
                onClick={() => { setSearchQuery(''); setUnitFilter('all'); }}
                className="clay-btn clay-btn-light"
                style={{ height: '32px', padding: '0 14px', fontSize: '12px', marginTop: '6px' }}
              >
                Clear Search & Filters
              </button>
            </div>
          )
        ) : (
          <div
            className="clay-card-flat"
            style={{
              padding: '36px 20px',
              textAlign: 'center',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '12px',
            }}
          >
            <div
              className="clay-icon-pod"
              style={{
                width: '54px',
                height: '54px',
                backgroundColor: 'var(--lavender-bg)',
                color: 'var(--lavender-text)',
              }}
            >
              <Sparkles size={28} />
            </div>
            <div style={{ fontSize: '16px', fontWeight: 800, color: 'var(--text-primary)' }}>
              No Topics Available Yet for {currentSubjectName}
            </div>
            <p style={{ fontSize: '13px', color: 'var(--text-secondary)', maxWidth: '420px', margin: '0 auto' }}>
              Upload your syllabus PDF or paste text into Import Syllabus to extract all units and topics in seconds.
            </p>
            <button
              onClick={() => onNavigate('syllabus-ai')}
              className="clay-btn clay-btn-dark"
              style={{ minHeight: '44px', padding: '0 22px', fontSize: '13px', marginTop: '6px' }}
            >
              <BookOpen size={16} /> Import Syllabus
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
