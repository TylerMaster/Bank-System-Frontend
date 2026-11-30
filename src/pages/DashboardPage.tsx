import type { FormEvent } from 'react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ApiError } from '../api/client';
import { useApi } from '../api/useApi';
import { useAuth } from '../auth/AuthContext';
import type { Account } from '../types/account';
import UpgradeToAdminModal from '../components/UpgradeToAdminModal';

const cadFormatter = new Intl.NumberFormat('en-CA', {
  style: 'currency',
  currency: 'CAD',
});

export default function DashboardPage() {
  const { user, logout } = useAuth();
  const api = useApi();

  const [accounts, setAccounts] = useState<Account[]>([]);
  const [isLoadingAccounts, setIsLoadingAccounts] = useState(true);
  const [accountsError, setAccountsError] = useState<string | null>(null);

  const [showUpgradeModal, setShowUpgradeModal] = useState(false);

  const [refreshCount, setRefreshCount] = useState(0);
  const [isCreating, setIsCreating] = useState(false);
  const [newAccountNumber, setNewAccountNumber] = useState('');
  const [createError, setCreateError] = useState<string | null>(null);
  const [createSuccess, setCreateSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    const { customerId } = user;
    let cancelled = false;

    async function fetchAccounts() {
      setIsLoadingAccounts(true);
      setAccountsError(null);

      try {
        const data = await api.get<Account[]>(
          `/api/customers/${customerId}/accounts`,
        );
        if (!cancelled) setAccounts(data);
      } catch (err) {
        if (cancelled) return;
        if (err instanceof ApiError) {
          if (err.status === 401) {
            logout();
          } else if (err.status === 403) {
            setAccountsError('You are not authorised to view these accounts.');
          } else if (err.status === 404) {
            setAccountsError('Account information could not be found.');
          } else {
            setAccountsError(
              err.message || 'Failed to load accounts. Please try again.',
            );
          }
        } else {
          setAccountsError(
            'Unable to connect to the server. Please try again.',
          );
        }
      } finally {
        if (!cancelled) setIsLoadingAccounts(false);
      }
    }

    fetchAccounts();
    return () => {
      cancelled = true;
    };
  }, [api, user, logout, refreshCount]);

  async function handleCreateAccount(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setCreateSuccess(null);

    const trimmed = newAccountNumber.trim();

    if (trimmed.length === 0) {
      setCreateError('Please enter an account number.');
      return;
    }

    if (trimmed.length > 20) {
      setCreateError('Account number cannot exceed 20 characters.');
      return;
    }

    setIsCreating(true);
    setCreateError(null);

    try {
      await api.post<Account>(`/api/customers/${user.customerId}/accounts`, {
        accountNumber: trimmed,
      });
      setCreateSuccess('Account created successfully.');
      setNewAccountNumber('');
      setRefreshCount(c => c + 1);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 401) {
          logout();
        } else if (err.status === 403) {
          setCreateError(
            'You are not authorised to create an account for this customer.',
          );
        } else if (err.status === 404) {
          setCreateError('Customer not found.');
        } else if (err.status === 400) {
          setCreateError(
            err.message || 'Account creation failed. Please try again.',
          );
        } else {
          setCreateError('Something went wrong. Please try again.');
        }
      } else {
        setCreateError('Unable to connect to the server. Please try again.');
      }
    } finally {
      setIsCreating(false);
    }
  }

  if (!user) return null;

  return (
    <main>
      <div className="page-header">
        <div>
          <h1>Dashboard</h1>
          <p className="meta">
            Welcome, {user.firstName} · {user.email} · {user.role}
          </p>
        </div>
        <div className="page-header-actions">
          <Link to="/profile" className="btn btn-secondary btn-sm">
            Edit Profile
          </Link>
          {user.role === 'ADMIN' && (
            <Link to="/admin" className="btn btn-secondary btn-sm">
              Admin Dashboard
            </Link>
          )}
          {user.role === 'CUSTOMER' && (
            <button
              type="button"
              onClick={() => setShowUpgradeModal(true)}
              className="btn btn-secondary btn-sm"
            >
              Upgrade to Admin
            </button>
          )}
          <button type="button" onClick={logout} className="btn btn-sm">
            Sign out
          </button>
        </div>
      </div>

      <section>
        <h2>Accounts</h2>

        {isLoadingAccounts && <p className="loading-text">Loading accounts…</p>}

        {accountsError !== null && (
          <p role="alert" className="alert">
            {accountsError}
          </p>
        )}

        {!isLoadingAccounts && accountsError === null && accounts.length === 0 && (
          <p className="empty-text">You have no accounts yet.</p>
        )}

        {accounts.length > 0 && (
          <ul className="card-list">
            {accounts.map(account => (
              <li key={account.id}>
                <Link
                  to={`/accounts/${account.id}`}
                  className="card card-link"
                >
                  <div className="card-row">
                    <div className="card-info">
                      <span className="meta">Account · {account.accountNumber}</span>
                      <span className="balance">
                        {cadFormatter.format(account.balance)}
                      </span>
                    </div>
                    <span
                      className={`badge ${account.status === 'ACTIVE' ? 'badge-active' : 'badge-disabled'}`}
                    >
                      {account.status}
                    </span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}

        <div className="card section-gap">
          <h2>Open New Account</h2>
          <form onSubmit={handleCreateAccount}>
            <div className="form-group">
              <label htmlFor="newAccountNumber">Account Number</label>
              <input
                id="newAccountNumber"
                type="text"
                value={newAccountNumber}
                onChange={e => {
                  setNewAccountNumber(e.target.value);
                  setCreateSuccess(null);
                }}
                disabled={isCreating}
                required
              />
            </div>
            {createError !== null && (
              <p role="alert" className="alert">
                {createError}
              </p>
            )}
            {createSuccess !== null && (
              <p role="status" className="status-msg">
                {createSuccess}
              </p>
            )}
            <div className="card-actions">
              <button type="submit" disabled={isCreating} className="btn btn-primary">
                {isCreating ? 'Creating…' : 'Create Account'}
              </button>
            </div>
          </form>
        </div>
      </section>

      {showUpgradeModal && (
        <UpgradeToAdminModal onClose={() => setShowUpgradeModal(false)} />
      )}
    </main>
  );
}
