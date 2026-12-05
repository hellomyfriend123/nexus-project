import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { requestPasswordReset, resetPassword } from '../../../services/api/auth';
import { AuthApiError } from '../../../services/api/auth.error';
import NexusLogo from '../../../shared/components/Logo/NexusLogo';
import '../styles/forgot-password.css';

type Stage = 'request' | 'reset' | 'complete';

function ForgotPasswordPage() {
  const [stage, setStage] = useState<Stage>('request');
  const [email, setEmail] = useState('');
  const [token, setToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const response = await requestPasswordReset(email);
      setNotice(response.message);
      if (response.resetToken) setToken(response.resetToken);
      setStage('reset');
    } catch (reason) {
      setError(reason instanceof AuthApiError ? reason.message : 'Không thể gửi yêu cầu. Vui lòng thử lại.');
    } finally {
      setBusy(false);
    }
  }

  async function handleReset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setError('');
    setNotice('');
    if (newPassword.length < 8 || newPassword.length > 72) {
      setError('Mật khẩu mới phải từ 8 đến 72 ký tự.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Mật khẩu xác nhận không khớp.');
      return;
    }
    setBusy(true);
    try {
      await resetPassword(token, newPassword);
      setNewPassword('');
      setConfirmPassword('');
      setNotice('Mật khẩu của bạn đã được cập nhật. Hãy đăng nhập bằng mật khẩu mới.');
      setStage('complete');
    } catch (reason) {
      setError(reason instanceof AuthApiError ? reason.message : 'Không thể đặt lại mật khẩu. Vui lòng thử lại.');
    } finally {
      setBusy(false);
    }
  }

  function startOver() {
    setStage('request');
    setToken('');
    setNewPassword('');
    setConfirmPassword('');
    setNotice('');
    setError('');
  }

  return (
    <main className="forgot-password-page">
      <section className="forgot-password-card" aria-labelledby="forgot-password-title">
        <NexusLogo />
        <div className="forgot-password-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none">
            <path d="M12 3.5 19 6v5.3c0 4.3-2.8 7.6-7 9.2-4.2-1.6-7-4.9-7-9.2V6l7-2.5Z" />
            <path d="M9.5 11.8a2.5 2.5 0 1 1 4.7 1.2l-1.3 1.3v1.2m0 2v.1" />
          </svg>
        </div>
        <p className="forgot-password-eyebrow">HỖ TRỢ TÀI KHOẢN</p>
        <h1 id="forgot-password-title">
          {stage === 'complete' ? 'Đặt lại thành công' : stage === 'reset' ? 'Tạo mật khẩu mới' : 'Quên mật khẩu?'}
        </h1>
        <p className="forgot-password-description">
          {stage === 'request' && 'Đừng lo, điều này vẫn xảy ra. Nhập email của bạn để nhận hướng dẫn khôi phục.'}
          {stage === 'reset' && 'Nhập mã đặt lại bạn nhận được và chọn mật khẩu mới cho tài khoản.'}
          {stage === 'complete' && 'Mật khẩu mới đã sẵn sàng. Đăng nhập để tiếp tục khám phá Nexus.'}
        </p>

        {notice && <p className="forgot-password-notice" role="status">{notice}</p>}
        {error && <p className="forgot-password-error" role="alert">{error}</p>}

        {stage === 'request' && (
          <form onSubmit={handleRequest} noValidate aria-busy={busy}>
            <label htmlFor="forgot-email">Email tài khoản</label>
            <input
              id="forgot-email"
              name="email"
              type="email"
              autoComplete="email"
              maxLength={255}
              placeholder="ban@example.com"
              required
              value={email}
              disabled={busy}
              onChange={(event) => {
                setEmail(event.target.value);
                setError('');
              }}
            />
            <button type="submit" disabled={busy || !email.trim()}>
              {busy ? 'Đang gửi yêu cầu…' : 'Gửi hướng dẫn'}
            </button>
          </form>
        )}

        {stage === 'reset' && (
          <form onSubmit={handleReset} noValidate aria-busy={busy}>
            <label htmlFor="reset-token">Mã đặt lại mật khẩu</label>
            <input
              id="reset-token"
              name="token"
              type="text"
              autoComplete="one-time-code"
              maxLength={128}
              placeholder="Nhập mã trong email"
              required
              value={token}
              disabled={busy}
              onChange={(event) => {
                setToken(event.target.value);
                setError('');
              }}
            />
            <label htmlFor="new-password">Mật khẩu mới</label>
            <input
              id="new-password"
              name="newPassword"
              type="password"
              autoComplete="new-password"
              minLength={8}
              maxLength={72}
              placeholder="Từ 8 đến 72 ký tự"
              required
              value={newPassword}
              disabled={busy}
              onChange={(event) => {
                setNewPassword(event.target.value);
                setError('');
              }}
            />
            <label htmlFor="confirm-new-password">Xác nhận mật khẩu mới</label>
            <input
              id="confirm-new-password"
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              maxLength={72}
              placeholder="Nhập lại mật khẩu mới"
              required
              value={confirmPassword}
              disabled={busy}
              onChange={(event) => {
                setConfirmPassword(event.target.value);
                setError('');
              }}
            />
            <button type="submit" disabled={busy || !token.trim() || !newPassword || !confirmPassword}>
              {busy ? 'Đang cập nhật…' : 'Đặt lại mật khẩu'}
            </button>
            <button className="forgot-password-secondary" type="button" disabled={busy} onClick={startOver}>
              Gửi yêu cầu khác
            </button>
          </form>
        )}

        {stage === 'complete' && (
          <Link className="forgot-password-primary-link" to="/login">Quay lại đăng nhập</Link>
        )}

        {stage !== 'complete' && (
          <Link className="forgot-password-back" to="/login">← Quay lại đăng nhập</Link>
        )}
        <div className="forgot-password-footer">
          <span>Được bảo vệ bởi Nexus</span>
          <span aria-hidden="true">•</span>
          <span>Hỗ trợ 24/7</span>
        </div>
      </section>
    </main>
  );
}

export default ForgotPasswordPage;
