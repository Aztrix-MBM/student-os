import React, { useState } from 'react';
import { Zap, Eye, EyeOff, Lock, Mail, ArrowRight, AlertCircle, KeyRound, ArrowLeft, CheckCircle2 } from 'lucide-react';
import { ScreenView } from '../types';
import { loginUser, requestPasswordReset, resetPassword, UserAuthResponse } from '../lib/api';

interface LoginPageProps {
  onNavigate: (view: ScreenView) => void;
  onLoginSuccess: (user: UserAuthResponse) => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onNavigate, onLoginSuccess }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Forgot Password flow state
  const [isResetMode, setIsResetMode] = useState(false);
  const [resetMethod, setResetMethod] = useState<'pin' | 'otp'>('pin');
  const [otpRequested, setOtpRequested] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [recoveryPin, setRecoveryPin] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setInfoMessage(null);
    setSuccessMessage(null);
    setIsSubmitting(true);

    const result = await loginUser(email.trim(), password);
    setIsSubmitting(false);

    if (result.ok && result.user) {
      onLoginSuccess(result.user);
    } else {
      setErrorMessage(result.error || 'Invalid email or password.');
    }
  };

  const handleSendOtp = async () => {
    setErrorMessage(null);
    setInfoMessage(null);
    if (!email.trim()) {
      setErrorMessage('Please enter your registered email address first.');
      return;
    }
    setIsSubmitting(true);
    const res = await requestPasswordReset(email.trim());
    setIsSubmitting(false);

    if (!res.ok) {
      setErrorMessage(res.error || 'Failed to request reset code.');
      return;
    }

    if (res.emailConfigured) {
      setOtpRequested(true);
      setInfoMessage(res.message || 'If an account exists for that email, a 6-digit code has been sent.');
    } else {
      setOtpRequested(false);
      setInfoMessage(
        'Email OTP is not configured on the server yet. Please switch to the Recovery PIN tab to reset instantly.'
      );
      setResetMethod('pin');
    }
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setInfoMessage(null);

    if (newPassword.length < 8) {
      setErrorMessage('New password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setErrorMessage('New passwords do not match.');
      return;
    }
    if (resetMethod === 'otp' && !otpCode.trim()) {
      setErrorMessage('Please enter the 6-digit reset code sent to your email.');
      return;
    }
    if (resetMethod === 'pin' && !recoveryPin.trim()) {
      setErrorMessage('Please enter your secret Recovery PIN.');
      return;
    }

    setIsSubmitting(true);
    const res = await resetPassword({
      email: email.trim(),
      otp_code: resetMethod === 'otp' ? otpCode.trim() : undefined,
      recovery_pin: resetMethod === 'pin' ? recoveryPin.trim() : undefined,
      new_password: newPassword,
    });
    setIsSubmitting(false);

    if (!res.ok) {
      setErrorMessage(res.error || 'Password reset failed.');
      return;
    }

    setIsResetMode(false);
    setOtpRequested(false);
    setOtpCode('');
    setRecoveryPin('');
    setNewPassword('');
    setConfirmNewPassword('');
    setPassword('');
    setSuccessMessage(res.message || 'Password reset successful! You can now log in.');
  };

  return (
    <div
      style={{
        minHeight: '80vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '20px',
      }}
      className="animate-fade-in"
    >
      <div
        className="clay-card"
        style={{
          width: '100%',
          maxWidth: '440px',
          padding: '40px 32px',
          borderRadius: '32px',
          textAlign: 'center',
        }}
      >
        {/* Brand Icon */}
        <div
          style={{
            width: '56px',
            height: '56px',
            borderRadius: '18px',
            backgroundColor: 'var(--dark-pill-bg)',
            color: '#FFFFFF',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 16px auto',
            boxShadow: '4px 6px 16px rgba(0, 0, 0, 0.25)',
          }}
        >
          <Zap size={28} fill="#FFB800" stroke="#FFB800" />
        </div>

        <h2 style={{ fontSize: '24px', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '4px' }}>
          Student OS
        </h2>
        <div style={{ fontSize: '18px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '4px' }}>
          {isResetMode ? 'Reset Your Password' : 'Welcome Back'}
        </div>
        <p style={{ fontSize: '14px', color: 'var(--text-secondary)', marginBottom: '24px' }}>
          {isResetMode ? 'Recover access using your Recovery PIN or Email OTP' : 'Continue your academic journey'}
        </p>

        {errorMessage && (
          <div
            className="clay-card-flat"
            style={{
              padding: '12px 16px',
              borderRadius: '14px',
              backgroundColor: 'var(--coral-bg)',
              borderColor: 'var(--coral-border)',
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              marginBottom: '18px',
              textAlign: 'left',
            }}
          >
            <AlertCircle size={18} color="var(--coral-text)" />
            <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--coral-text)' }}>
              {errorMessage}
            </span>
          </div>
        )}

        {infoMessage && (
          <div
            className="clay-card-flat"
            style={{
              padding: '12px 16px',
              borderRadius: '14px',
              backgroundColor: 'var(--sky-bg)',
              borderColor: 'var(--sky-border)',
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              marginBottom: '18px',
              textAlign: 'left',
            }}
          >
            <AlertCircle size={18} color="var(--sky-text)" />
            <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--sky-text)' }}>
              {infoMessage}
            </span>
          </div>
        )}

        {successMessage && (
          <div
            className="clay-card-flat"
            style={{
              padding: '12px 16px',
              borderRadius: '14px',
              backgroundColor: 'var(--mint-bg)',
              borderColor: 'var(--mint-border)',
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              marginBottom: '18px',
              textAlign: 'left',
            }}
          >
            <CheckCircle2 size={18} color="#179354" />
            <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--mint-text)' }}>
              {successMessage}
            </span>
          </div>
        )}

        {isResetMode ? (
          <div style={{ textAlign: 'left' }}>
            {/* Method Switcher Tabs */}
            <div className="clay-tab-bar" style={{ marginBottom: '16px', display: 'grid', gridTemplateColumns: '1fr 1fr' }}>
              <button
                type="button"
                onClick={() => {
                  setResetMethod('pin');
                  setErrorMessage(null);
                  setInfoMessage(null);
                }}
                className={`clay-tab-item ${resetMethod === 'pin' ? 'active' : ''}`}
                style={{ fontSize: '12px', textAlign: 'center' }}
              >
                Recovery PIN
              </button>
              <button
                type="button"
                onClick={() => {
                  setResetMethod('otp');
                  setErrorMessage(null);
                  setInfoMessage(null);
                }}
                className={`clay-tab-item ${resetMethod === 'otp' ? 'active' : ''}`}
                style={{ fontSize: '12px', textAlign: 'center' }}
              >
                Email OTP
              </button>
            </div>

            <form onSubmit={handleResetSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '6px' }}>
                  Registered Email
                </label>
                <div style={{ position: 'relative' }}>
                  <Mail size={17} style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="yourname@gmail.com"
                    className="clay-input"
                    style={{ paddingLeft: '40px' }}
                  />
                </div>
              </div>

              {resetMethod === 'otp' ? (
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                    <label style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>
                      6-Digit Email Code
                    </label>
                    <button
                      type="button"
                      onClick={handleSendOtp}
                      disabled={isSubmitting}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: '#2A79E2',
                        fontWeight: 700,
                        fontSize: '12px',
                        cursor: 'pointer',
                        padding: 0,
                      }}
                    >
                      {otpRequested ? 'Resend Code' : 'Send Code to Email'}
                    </button>
                  </div>
                  <div style={{ position: 'relative' }}>
                    <KeyRound size={17} style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                    <input
                      type="text"
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value)}
                      placeholder="Enter 6-digit code from email"
                      className="clay-input"
                      style={{ paddingLeft: '40px' }}
                    />
                  </div>
                </div>
              ) : (
                <div>
                  <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '6px' }}>
                    Secret Recovery PIN
                  </label>
                  <div style={{ position: 'relative' }}>
                    <KeyRound size={17} style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                    <input
                      type="password"
                      value={recoveryPin}
                      onChange={(e) => setRecoveryPin(e.target.value)}
                      placeholder="Enter your Recovery PIN"
                      className="clay-input"
                      style={{ paddingLeft: '40px' }}
                    />
                  </div>
                </div>
              )}

              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '6px' }}>
                  New Password
                </label>
                <div style={{ position: 'relative' }}>
                  <Lock size={17} style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                  <input
                    type="password"
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Minimum 8 characters"
                    className="clay-input"
                    style={{ paddingLeft: '40px' }}
                  />
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '6px' }}>
                  Confirm New Password
                </label>
                <div style={{ position: 'relative' }}>
                  <Lock size={17} style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                  <input
                    type="password"
                    required
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    placeholder="Re-enter new password"
                    className="clay-input"
                    style={{ paddingLeft: '40px' }}
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="clay-btn clay-btn-dark"
                style={{ width: '100%', marginTop: '6px', height: '46px', fontSize: '15px' }}
              >
                {isSubmitting ? 'Resetting Password...' : (
                  <>Reset Password <ArrowRight size={16} /></>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsResetMode(false);
                  setErrorMessage(null);
                  setInfoMessage(null);
                }}
                className="clay-btn clay-btn-light"
                style={{ width: '100%', height: '40px', fontSize: '13px' }}
              >
                <ArrowLeft size={14} /> Back to Login
              </button>
            </form>
          </div>
        ) : (
          <form onSubmit={handleSubmit} style={{ textAlign: 'left', display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '6px' }}>
                Email
              </label>
              <div style={{ position: 'relative' }}>
                <Mail size={17} style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="yourname@gmail.com"
                  className="clay-input"
                  style={{ paddingLeft: '40px' }}
                />
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '6px' }}>
                Password
              </label>
              <div style={{ position: 'relative' }}>
                <Lock size={17} style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="clay-input"
                  style={{ paddingLeft: '40px', paddingRight: '40px' }}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  style={{
                    position: 'absolute',
                    right: '12px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    color: 'var(--text-muted)',
                    cursor: 'pointer',
                    padding: '4px',
                  }}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '13px', marginTop: '2px' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', color: 'var(--text-secondary)' }}>
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  style={{ accentColor: '#232B36', width: '16px', height: '16px' }}
                />
                Remember me
              </label>
              <button
                type="button"
                onClick={() => {
                  setErrorMessage(null);
                  setInfoMessage(null);
                  setSuccessMessage(null);
                  setIsResetMode(true);
                }}
                style={{
                  color: '#2A79E2',
                  fontWeight: 600,
                  cursor: 'pointer',
                  background: 'none',
                  border: 'none',
                  padding: 0,
                  fontSize: '13px',
                }}
              >
                Forgot password?
              </button>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="clay-btn clay-btn-dark"
              style={{ width: '100%', marginTop: '8px', height: '46px', fontSize: '15px' }}
            >
              {isSubmitting ? 'Authenticating...' : (
                <>Login <ArrowRight size={16} /></>
              )}
            </button>
          </form>
        )}

        <p style={{ marginTop: '24px', fontSize: '13px', color: 'var(--text-secondary)' }}>
          Don't have an account?{' '}
          <span
            onClick={() => onNavigate('signup')}
            style={{ fontWeight: 700, color: 'var(--text-primary)', cursor: 'pointer', textDecoration: 'underline' }}
          >
            Sign up
          </span>
        </p>
      </div>
    </div>
  );
};
