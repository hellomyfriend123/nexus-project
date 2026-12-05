// Lucian UX/UI Prompt #066 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#066
import { useRef } from 'react';
import '../styles/social-sign-in.css';

interface SocialSignInProps {
  onGoogle: () => void;
  onCancel: () => void;
  pending: boolean;
  disabled?: boolean;
}

function SocialSignIn({ onGoogle, onCancel, pending, disabled = false }: SocialSignInProps) {
  const providerRef = useRef<HTMLButtonElement>(null);

  return (
    <div
      className={`u066${pending ? ' is-pick is-pending' : ''}`}
      aria-label="Đăng nhập Google"
    >
      <div className="u066-list">
        <div className="u066-it">
          <div>
            <button
              ref={providerRef}
              className={`u066-b${pending ? ' busy' : ''}`}
              type="button"
              disabled={disabled && !pending}
              aria-disabled={pending}
              aria-busy={pending}
              onClick={onGoogle}
            >
              <span className="u066-ic" aria-hidden="true">
                <svg viewBox="0 0 24 24">
                  <path
                    d="M21.6 12.2c0-.7-.1-1.3-.2-1.9H12v3.7h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.3z"
                    fill="#4285F4"
                  />
                  <path
                    d="M12 22c2.7 0 5-.9 6.6-2.4l-3.2-2.5c-.9.6-2 1-3.4 1-2.6 0-4.8-1.8-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22z"
                    fill="#34A853"
                  />
                  <path
                    d="M6.4 14c-.2-.6-.3-1.3-.3-2s.1-1.4.3-2V7.4H3.1A10 10 0 0 0 2 12c0 1.6.4 3.1 1.1 4.6z"
                    fill="#FBBC05"
                  />
                  <path
                    d="M12 6c1.5 0 2.8.5 3.8 1.5l2.9-2.9A10 10 0 0 0 3.1 7.4L6.4 10C7.2 7.7 9.4 6 12 6z"
                    fill="#EA4335"
                  />
                </svg>
              </span>
              <span className="u066-tx">Đăng nhập bằng Google</span>
              <span className="u066-st" aria-hidden="true">
                <i />
              </span>
            </button>
          </div>
        </div>
      </div>
      <p className="u066-msg" role="status">
        {pending && 'Tiếp tục đăng nhập trong cửa sổ Google.'}
      </p>
      <button
        className="u066-back"
        type="button"
        inert={!pending}
        aria-hidden={!pending}
        onClick={() => {
          onCancel();
          providerRef.current?.focus({ preventScroll: true });
        }}
      >
        Hủy đăng nhập Google
      </button>
    </div>
  );
}

export default SocialSignIn;
