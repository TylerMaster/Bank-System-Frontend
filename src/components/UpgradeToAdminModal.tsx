import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ApiError } from '../api/client';
import { useApi } from '../api/useApi';
import { useAuth } from '../auth/AuthContext';

interface Props {
  onClose: () => void;
}

export default function UpgradeToAdminModal({ onClose }: Props) {
  const { user, logout } = useAuth();
  const api = useApi();
  const navigate = useNavigate();

  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [succeeded, setSucceeded] = useState(false);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!user || isSubmitting) return;

    setIsSubmitting(true);
    setError(null);

    try {
      await api.put<string>(`/api/customers/roles/${user.customerId}`, {
        password,
      });
      setSucceeded(true);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 401) {
          logout();
        } else if (err.status === 403) {
          setError('Incorrect upgrade password. Please try again.');
        } else {
          setError('Something went wrong. Please try again.');
        }
      } else {
        setError('Unable to connect to the server. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleSignInAgain() {
    logout();
    navigate('/login', {
      replace: true,
      state: {
        message:
          'Your account has been upgraded to Admin. Please sign in again to continue with your new permissions.',
      },
    });
  }

  return (
    <div
      className="modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="upgrade-modal-title"
    >
      <div className="modal-content card">
        <h2 id="upgrade-modal-title">Upgrade to Admin</h2>

        {!succeeded ? (
          <>
            <p>
              Enter the administrator upgrade password to elevate your account
              to Admin access.
            </p>
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label htmlFor="upgradePassword">Upgrade Password</label>
                <input
                  id="upgradePassword"
                  type="password"
                  value={password}
                  onChange={e => {
                    setPassword(e.target.value);
                    setError(null);
                  }}
                  disabled={isSubmitting}
                  autoComplete="off"
                  required
                />
              </div>
              {error !== null && (
                <p role="alert" className="alert">
                  {error}
                </p>
              )}
              <div className="card-actions">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="btn btn-primary"
                >
                  {isSubmitting ? 'Upgrading…' : 'Confirm Upgrade'}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  disabled={isSubmitting}
                  className="btn"
                >
                  Cancel
                </button>
              </div>
            </form>
          </>
        ) : (
          <>
            <p role="status" className="status-msg">
              Your account has been upgraded to Admin.
            </p>
            <p>
              You need to sign in again so your new permissions take effect.
            </p>
            <div className="card-actions">
              <button
                type="button"
                onClick={handleSignInAgain}
                className="btn btn-primary"
              >
                Sign in again
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
