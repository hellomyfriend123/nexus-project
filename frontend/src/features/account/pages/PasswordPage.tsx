import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import AccountPage from '../../../shared/components/AccountLayout/AccountPage';
import { changePassword, getSession, verifyPassword } from '../../../services/api/auth';
import { notify } from '../../../shared/components/Toast';

type Step = 1 | 2 | 3 | 4;

const STEP_LABELS = [
  { step: 1, title: 'Mật khẩu cũ' },
  { step: 2, title: 'Mật khẩu mới' },
  { step: 3, title: 'Xác nhận mật khẩu' },
] as const;

export default function PasswordPage() {
  const session = getSession();
  const [step, setStep] = useState<Step>(1);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!session) {
    return (
      <AccountPage title="Đổi mật khẩu" description="Cập nhật mật khẩu đăng nhập của bạn.">
        <div className="nx-account__form">
          <p className="nx-account__hint">Vui lòng đăng nhập để đổi mật khẩu.</p>
          <Link className="nx-button nx-button-primary" to="/login">
            Đăng nhập
          </Link>
        </div>
      </AccountPage>
    );
  }

  async function handleStep1(event: FormEvent) {
    event.preventDefault();
    setError('');
    if (!currentPassword) {
      setError('Vui lòng nhập mật khẩu hiện tại.');
      return;
    }
    setSubmitting(true);
    try {
      await verifyPassword(currentPassword);
      setStep(2);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Mật khẩu hiện tại không đúng.');
    } finally {
      setSubmitting(false);
    }
  }

  function handleStep2(event: FormEvent) {
    event.preventDefault();
    setError('');
    if (newPassword.length < 8 || newPassword.length > 72) {
      setError('Mật khẩu mới phải từ 8 đến 72 ký tự.');
      return;
    }
    if (newPassword === currentPassword) {
      setError('Mật khẩu mới không được trùng với mật khẩu hiện tại.');
      return;
    }
    setStep(3);
  }

  async function handleStep3(event: FormEvent) {
    event.preventDefault();
    setError('');
    if (!confirmPassword) {
      setError('Vui lòng nhập lại mật khẩu mới.');
      return;
    }
    if (confirmPassword !== newPassword) {
      setError('Xác nhận mật khẩu mới không khớp.');
      return;
    }
    setSubmitting(true);
    try {
      await changePassword(currentPassword, newPassword, confirmPassword);
      notify.success('Đổi mật khẩu thành công!');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setStep(4);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể đổi mật khẩu.');
    } finally {
      setSubmitting(false);
    }
  }

  function handleReset() {
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setError('');
    setStep(1);
  }

  return (
    <AccountPage title="Đổi mật khẩu" description="Cập nhật mật khẩu đăng nhập của bạn qua 3 bước bảo mật.">
      <div className="nx-account__form">
        {/* Thanh tiến trình 3 bước */}
        <div className="d-flex flex-wrap gap-2 mb-4 pb-3 border-bottom">
          {STEP_LABELS.map((item) => {
            const done = step > item.step;
            const active = step === item.step;
            return (
              <div
                key={item.step}
                className="d-flex align-items-center gap-2 px-3 py-2 rounded-3 border"
                style={{
                  flex: '1 1 160px',
                  backgroundColor: active ? '#eef2ff' : done ? '#ecfdf5' : '#f8fafc',
                  borderColor: active ? '#6366f1' : done ? '#10b981' : '#e2e8f0',
                  color: active ? '#1e3a8a' : done ? '#065f46' : '#64748b',
                }}
              >
                <span
                  className="d-inline-flex align-items-center justify-content-center rounded-circle fw-bold"
                  style={{
                    width: 24,
                    height: 24,
                    fontSize: 12,
                    backgroundColor: active ? '#315bf4' : done ? '#10b981' : '#cbd5e1',
                    color: '#fff',
                  }}
                >
                  {done ? '✓' : item.step}
                </span>
                <span className="small fw-semibold">
                  Bước {item.step}: {item.title}
                </span>
              </div>
            );
          })}
        </div>

        {error && (
          <div className="alert alert-danger py-2 px-3 small mb-3" role="alert">
            {error}
          </div>
        )}

        {/* BƯỚC 1: KIỂM TRA MẬT KHẨU CŨ */}
        {step === 1 && (
          <form onSubmit={(e) => void handleStep1(e)} noValidate>
            <div className="mb-3">
              <label htmlFor="pw-current" className="form-label fw-semibold">
                Bước 1 — Nhập mật khẩu hiện tại
              </label>
              <div className="input-group">
                <input
                  id="pw-current"
                  type={showCurrent ? 'text' : 'password'}
                  className="form-control"
                  value={currentPassword}
                  disabled={submitting}
                  autoComplete="current-password"
                  placeholder="Nhập mật khẩu hiện tại"
                  onChange={(e) => {
                    setCurrentPassword(e.target.value);
                    setError('');
                  }}
                />
                <button
                  type="button"
                  className="btn btn-outline-secondary"
                  onClick={() => setShowCurrent((v) => !v)}
                >
                  {showCurrent ? 'Ẩn' : 'Hiện'}
                </button>
              </div>
              <div className="form-text">
                Hệ thống sẽ kiểm tra mật khẩu cũ trước khi cho phép đặt mật khẩu mới.
              </div>
            </div>
            <button
              type="submit"
              className="nx-button nx-button-primary"
              disabled={submitting}
            >
              {submitting ? 'Đang kiểm tra…' : 'Kiểm tra & Tiếp tục →'}
            </button>
          </form>
        )}

        {/* BƯỚC 2: NHẬP MẬT KHẨU MỚI */}
        {step === 2 && (
          <form onSubmit={handleStep2} noValidate>
            <div className="mb-3">
              <label htmlFor="pw-new" className="form-label fw-semibold">
                Bước 2 — Nhập mật khẩu mới
              </label>
              <div className="input-group">
                <input
                  id="pw-new"
                  type={showNew ? 'text' : 'password'}
                  className="form-control"
                  value={newPassword}
                  autoComplete="new-password"
                  placeholder="Tối thiểu 8 ký tự, khác mật khẩu cũ"
                  onChange={(e) => {
                    setNewPassword(e.target.value);
                    setError('');
                  }}
                />
                <button
                  type="button"
                  className="btn btn-outline-secondary"
                  onClick={() => setShowNew((v) => !v)}
                >
                  {showNew ? 'Ẩn' : 'Hiện'}
                </button>
              </div>
              <div className="form-text">Mật khẩu mới dài từ 8 đến 72 ký tự.</div>
            </div>
            <div className="d-flex gap-2">
              <button
                type="button"
                className="nx-button nx-button-soft"
                onClick={() => {
                  setError('');
                  setStep(1);
                }}
              >
                ← Quay lại
              </button>
              <button type="submit" className="nx-button nx-button-primary">
                Tiếp tục →
              </button>
            </div>
          </form>
        )}

        {/* BƯỚC 3: XÁC NHẬN MẬT KHẨU MỚI */}
        {step === 3 && (
          <form onSubmit={(e) => void handleStep3(e)} noValidate>
            <div className="mb-3">
              <label htmlFor="pw-confirm" className="form-label fw-semibold">
                Bước 3 — Xác nhận lại mật khẩu mới
              </label>
              <div className="input-group">
                <input
                  id="pw-confirm"
                  type={showConfirm ? 'text' : 'password'}
                  className="form-control"
                  value={confirmPassword}
                  disabled={submitting}
                  autoComplete="new-password"
                  placeholder="Nhập lại mật khẩu mới"
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    setError('');
                  }}
                />
                <button
                  type="button"
                  className="btn btn-outline-secondary"
                  onClick={() => setShowConfirm((v) => !v)}
                >
                  {showConfirm ? 'Ẩn' : 'Hiện'}
                </button>
              </div>
            </div>
            <div className="d-flex gap-2">
              <button
                type="button"
                className="nx-button nx-button-soft"
                disabled={submitting}
                onClick={() => {
                  setError('');
                  setStep(2);
                }}
              >
                ← Quay lại
              </button>
              <button
                type="submit"
                className="nx-button nx-button-primary"
                disabled={submitting}
              >
                {submitting ? 'Đang lưu…' : 'Xác nhận đổi mật khẩu'}
              </button>
            </div>
          </form>
        )}

        {/* HOÀN TẤT */}
        {step === 4 && (
          <div className="text-center py-3">
            <div
              className="d-inline-flex align-items-center justify-content-center rounded-circle bg-success text-white mb-3"
              style={{ width: 56, height: 56, fontSize: 28 }}
            >
              ✓
            </div>
            <h2 className="fs-5 fw-bold text-success mb-2">Đổi mật khẩu thành công!</h2>
            <p className="text-secondary small mb-3">
              Mật khẩu mới của bạn đã được lưu. Bạn có thể dùng mật khẩu mới cho lần đăng nhập tiếp theo.
            </p>
            <button type="button" className="nx-button nx-button-soft" onClick={handleReset}>
              Đổi lại mật khẩu khác
            </button>
          </div>
        )}
      </div>
    </AccountPage>
  );
}
