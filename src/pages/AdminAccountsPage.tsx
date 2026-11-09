import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ApiError } from '../api/client';
import { useApi } from '../api/useApi';
import { useAuth } from '../auth/AuthContext';
import type { Account } from '../types/account';

const cadFormatter = new Intl.NumberFormat('en-CA', {
  style: 'currency',
  currency: 'CAD',
});

export default function AdminAccountsPage() {
  const { logout } = useAuth();
  const api = useApi();

  const [accounts, setAccounts] = useState<Account[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshCount, setRefreshCount] = useState(0);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [editAccountNumber, setEditAccountNumber] = useState('');
  const [editStatus, setEditStatus] = useState<'ACTIVE' | 'DISABLED'>('ACTIVE');
  const [accountNumberError, setAccountNumberError] = useState<string | null>(null);

  const [savingId, setSavingId] = useState<number | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function fetchAccounts() {
      setIsLoading(true);
      setError(null);

      try {
        const data = await api.get<Account[]>('/api/admin/accounts');
        if (!cancelled) setAccounts(data);
      } catch (err) {
        if (cancelled) return;
        if (err instanceof ApiError) {
          if (err.status === 401) {
            logout();
          } else if (err.status === 403) {
            setError('You are not authorised to access this page.');
          } else {
            setError(
              err.message || 'Failed to load accounts. Please try again.',
            );
          }
        } else {
          setError('Unable to connect to the server. Please try again.');
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }

    fetchAccounts();
    return () => {
      cancelled = true;
    };
  }, [api, logout, refreshCount]);

  function handleEdit(account: Account) {
    setEditingId(account.id);
    setEditAccountNumber(account.accountNumber);
    setEditStatus(account.status);
    setAccountNumberError(null);
    setActionError(null);
    setActionSuccess(null);
  }

  function handleCancelEdit() {
    setEditingId(null);
    setAccountNumberError(null);
  }

  async function handleSave(account: Account) {
    const trimmed = editAccountNumber.trim();

    if (trimmed.length === 0) {
      setAccountNumberError('Account number is required.');
      return;
    }

    if (trimmed.length > 20) {
      setAccountNumberError('Account number cannot exceed 20 characters.');
      return;
    }

    setAccountNumberError(null);
    setSavingId(account.id);
    setActionError(null);
    setActionSuccess(null);

    try {
      await api.put<Account>(`/api/admin/accounts/${account.id}`, {
        accountNumber: trimmed,
        status: editStatus,
      });
      setActionSuccess(`Account ${account.id} has been updated.`);
      setEditingId(null);
      setRefreshCount(c => c + 1);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 401) {
          logout();
        } else if (err.status === 403) {
          setActionError('You are not authorised to update this account.');
        } else if (err.status === 404) {
          setActionError('Account not found.');
        } else {
          setActionError(
            err.message || 'Failed to update account. Please try again.',
          );
        }
      } else {
        setActionError('Unable to connect to the server. Please try again.');
      }
    } finally {
      setSavingId(null);
    }
  }

  return (
    <main>
      <Link to="/admin" className="nav-back btn btn-sm">← Back to Admin Dashboard</Link>
      <h1>Account Management</h1>

      <section>
        <h2>All Accounts</h2>

        <div className="toolbar">
          <button
            type="button"
            onClick={() => setRefreshCount(c => c + 1)}
            className="btn btn-sm"
          >
            Refresh
          </button>
        </div>

        {actionError !== null && (
          <p role="alert" className="alert">
            {actionError}
          </p>
        )}
        {actionSuccess !== null && (
          <p role="status" className="status-msg">
            {actionSuccess}
          </p>
        )}

        {isLoading && <p className="loading-text">Loading accounts…</p>}

        {error !== null && (
          <p role="alert" className="alert">
            {error}
          </p>
        )}

        {!isLoading && error === null && accounts.length === 0 && (
          <p className="empty-text">No accounts found.</p>
        )}

        {!isLoading && error === null && accounts.length > 0 && (
          <ul className="card-list">
            {accounts.map(account => (
              <li key={account.id} className="card">
                <div className="card-row">
                  <div className="card-info">
                    <span className="meta">
                      Account #{account.id} · Customer #{account.customerId}
                    </span>
                    {editingId !== account.id && (
                      <span>{account.accountNumber}</span>
                    )}
                    <span className="meta">
                      {cadFormatter.format(account.balance)}
                    </span>
                  </div>
                  {editingId !== account.id && (
                    <span
                      className={`badge ${account.status === 'ACTIVE' ? 'badge-active' : 'badge-disabled'}`}
                    >
                      {account.status}
                    </span>
                  )}
                </div>
                {editingId === account.id ? (
                  <div className="inline-edit">
                    <div className="form-group">
                      <label htmlFor={`accountNumber-${account.id}`}>
                        Account Number
                      </label>
                      <input
                        id={`accountNumber-${account.id}`}
                        type="text"
                        value={editAccountNumber}
                        onChange={e => setEditAccountNumber(e.target.value)}
                        disabled={savingId !== null}
                      />
                      {accountNumberError !== null && (
                        <span role="alert" className="field-error">
                          {accountNumberError}
                        </span>
                      )}
                    </div>
                    <div className="form-group">
                      <label htmlFor={`status-${account.id}`}>Status</label>
                      <select
                        id={`status-${account.id}`}
                        value={editStatus}
                        onChange={e =>
                          setEditStatus(
                            e.target.value as 'ACTIVE' | 'DISABLED',
                          )
                        }
                        disabled={savingId !== null}
                      >
                        <option value="ACTIVE">ACTIVE</option>
                        <option value="DISABLED">DISABLED</option>
                      </select>
                    </div>
                    <div className="inline-edit-actions">
                      <button
                        type="button"
                        onClick={() => handleSave(account)}
                        disabled={savingId !== null}
                        className="btn btn-primary btn-sm"
                      >
                        {savingId === account.id ? 'Saving…' : 'Save'}
                      </button>
                      <button
                        type="button"
                        onClick={handleCancelEdit}
                        disabled={savingId !== null}
                        className="btn btn-sm"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="card-actions">
                    <button
                      type="button"
                      onClick={() => handleEdit(account)}
                      disabled={editingId !== null || savingId !== null}
                      className="btn btn-sm btn-secondary"
                    >
                      Edit
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
