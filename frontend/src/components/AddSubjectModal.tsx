import React, { useState } from 'react';
import { X, BookOpen, AlertCircle } from 'lucide-react';
import { Subject } from '../types';

interface AddSubjectModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddSubject: (subject: Omit<Subject, 'id'>) => Promise<{ ok: boolean; error?: string } | void> | void;
}

export const AddSubjectModal: React.FC<AddSubjectModalProps> = ({
  isOpen,
  onClose,
  onAddSubject,
}) => {
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [semester, setSemester] = useState<'current' | 'previous'>('current');
  const [totalTopics, setTotalTopics] = useState(25);
  const [colorTheme, setColorTheme] = useState<Subject['colorTheme']>('sky');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const result = await onAddSubject({
        name: name.trim(),
        code: code.trim() || 'CS3001',
        progress: 0,
        completedTopics: 0,
        totalTopics: Number(totalTopics) || 20,
        semester,
        iconType: 'chip',
        colorTheme,
      });

      if (result && !result.ok) {
        setErrorMessage(result.error || 'Failed to save subject.');
        setIsSubmitting(false);
        return;
      }

      setName('');
      setCode('');
      setIsSubmitting(false);
      onClose();
    } catch (err: any) {
      setErrorMessage(err.message || 'Error occurred while saving subject.');
      setIsSubmitting(false);
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(25, 32, 42, 0.45)',
        backdropFilter: 'blur(6px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 50,
        padding: '20px',
      }}
      className="animate-fade-in"
    >
      <div
        className="clay-card"
        style={{
          width: '100%',
          maxWidth: '460px',
          padding: '30px',
          borderRadius: '28px',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              className="clay-icon-pod"
              style={{ width: '38px', height: '38px', backgroundColor: 'var(--sky-bg)', color: 'var(--sky-text)' }}
            >
              <BookOpen size={18} />
            </div>
            <h2 style={{ fontSize: '18px', fontWeight: 800, color: 'var(--text-primary)' }}>
              Add New Subject
            </h2>
          </div>

          <button
            onClick={onClose}
            style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: '4px' }}
          >
            <X size={20} />
          </button>
        </div>

        {errorMessage && (
          <div
            style={{
              padding: '12px 16px',
              borderRadius: '16px',
              backgroundColor: 'rgba(239, 68, 68, 0.12)',
              border: '1px solid rgba(239, 68, 68, 0.35)',
              color: '#B91C1C',
              fontSize: '13px',
              lineHeight: '1.45',
              marginBottom: '16px',
            }}
          >
            <div style={{ fontWeight: 700, marginBottom: '2px', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <AlertCircle size={15} />
              <span>Could not save subject</span>
            </div>
            {errorMessage}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div>
            <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '6px' }}>
              Subject Name
            </label>
            <input
              type="text"
              required
              disabled={isSubmitting}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Artificial Intelligence"
              className="clay-input"
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '6px' }}>
              Course Code
            </label>
            <input
              type="text"
              disabled={isSubmitting}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="e.g. CS3691"
              className="clay-input"
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '6px' }}>
                Semester
              </label>
              <select
                disabled={isSubmitting}
                value={semester}
                onChange={(e) => setSemester(e.target.value as 'current' | 'previous')}
                className="clay-input"
              >
                <option value="current">Current Semester</option>
                <option value="previous">Previous Semester</option>
              </select>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '6px' }}>
                Estimated Topics
              </label>
              <input
                type="number"
                min="5"
                max="60"
                disabled={isSubmitting}
                value={totalTopics}
                onChange={(e) => setTotalTopics(Number(e.target.value))}
                className="clay-input"
              />
            </div>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '6px' }}>
              Color Accent
            </label>
            <div style={{ display: 'flex', gap: '10px' }}>
              {(['sky', 'amber', 'coral', 'lavender', 'mint'] as const).map((color) => (
                <button
                  type="button"
                  key={color}
                  disabled={isSubmitting}
                  onClick={() => setColorTheme(color)}
                  style={{
                    width: '32px',
                    height: '32px',
                    borderRadius: '9999px',
                    border: colorTheme === color ? '3px solid #232B36' : '1px solid var(--border-clay)',
                    backgroundColor:
                      color === 'sky'
                        ? '#2A79E2'
                        : color === 'amber'
                        ? '#CB7309'
                        : color === 'coral'
                        ? '#E3512B'
                        : color === 'lavender'
                        ? '#7C45EB'
                        : '#179354',
                    cursor: isSubmitting ? 'not-allowed' : 'pointer',
                    opacity: isSubmitting ? 0.6 : 1,
                  }}
                />
              ))}
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '10px' }}>
            <button type="button" onClick={onClose} disabled={isSubmitting} className="clay-btn clay-btn-light">
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="clay-btn clay-btn-dark"
              style={{ minWidth: '120px' }}
            >
              {isSubmitting ? 'Saving...' : 'Save Subject'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
