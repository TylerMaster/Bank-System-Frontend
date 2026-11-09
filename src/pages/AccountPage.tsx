import type { FormEvent } from 'react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ApiError } from '../api/client';
import { useApi } from '../api/useApi';
import { useAuth } from '../auth/AuthContext';
import type { Account } from '../types/account';
import type { AccountEntry, TransactionType } from '../types/transaction';

const cadFormatter = new Intl.NumberFormat('en-CA', {
  style: 'currency',
  currency: 'CAD',
});

const dateFormatter = new Intl.DateTimeFormat('en-CA', {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
});

function getTransactionLabel(type: TransactionType, amount: number): string {
  if (type === 'Transfer') {
    return amount < 0 ? 'Transfer Out' : 'Transfer In';
  }
  return type;
}

function validateAmount(value: string): string | null {
  const num = parseFloat(value);
  if (!value || !isFinite(num) || num <= 0) {
    return 'Please enter an amount greater than zero.';
  }
  if (!/^\d+(\.\d{1,2})?$/.test(value)) {
    return 'Amount must have at most two decimal places.';
  }
  return null;
}

export default function AccountPage() {
  const { accountId } = useParams<{ accountId: string }>();
  const { logout } = useAuth();
  const api = useApi();

  const [account, setAccount] = useState<Account | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [entries, setEntries] = useState<AccountEntry[]>([]);
  const [isLoadingEntries, setIsLoadingEntries] = useState(true);
  const [entriesError, setEntriesError] = useState<string | null>(null);

  const [refreshCount, setRefreshCount] = useState(0);
  const [isTransacting, setIsTransacting] = useState(false);

  const [depositAmount, setDepositAmount] = useState('');
  const [depositError, setDepositError] = useState<string | null>(null);
  const [depositSuccess, setDepositSuccess] = useState<string | null>(null);

  const [withdrawalAmount, setWithdrawalAmount] = useState('');
  const [withdrawalError, setWithdrawalError] = useState<string | null>(null);
  const [withdrawalSuccess, setWithdrawalSuccess] = useState<string | null>(null);

  const [transferToAccountNumber, setTransferToAccountNumber] = useState('');
  const [transferAmount, setTransferAmount] = useState('');
  const [transferError, setTransferError] = useState<string | null>(null);
  const [transferSuccess, setTransferSuccess] = useState<string | null>(null);

  const parsedId = Number(accountId);
  const isValidId = Number.isInteger(parsedId) && parsedId > 0;

  useEffect(() => {
    if (!isValidId) {
      setError('This account could not be found.');
      setIsLoading(false);
      return;
    }

    let cancelled = false;

    async function fetchAccount() {
      setIsLoading(true);
      setError(null);

      try {
        const data = await api.get<Account>(`/api/accounts/${parsedId}`);
        if (!cancelled) setAccount(data);
      } catch (err) {
        if (cancelled) return;
        if (err instanceof ApiError) {
          if (err.status === 401) {
            logout();
          } else if (err.status === 403) {
            setError('You are not authorised to view this account.');
          } else if (err.status === 404) {
            setError('This account could not be found.');
          } else {
            setError(err.message || 'Failed to load account. Please try again.');
          }
        } else {
          setError('Unable to connect to the server. Please try again.');
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }

    fetchAccount();
    return () => {
      cancelled = true;
    };
  }, [api, isValidId, parsedId, logout, refreshCount]);

  useEffect(() => {
    if (!isValidId) {
      setIsLoadingEntries(false);
      return;
    }

    let cancelled = false;

    async function fetchEntries() {
      setIsLoadingEntries(true);
      setEntriesError(null);

      try {
        const data = await api.get<AccountEntry[]>(
          `/api/accounts/${parsedId}/accountentries`,
        );
        if (!cancelled) {
          setEntries(
            [...data].sort(
              (a, b) =>
                new Date(b.createdAt).getTime() -
                new Date(a.createdAt).getTime(),
            ),
          );
        }
      } catch (err) {
        if (cancelled) return;
        if (err instanceof ApiError) {
          if (err.status === 401) {
            logout();
          } else if (err.status === 403) {
            setEntriesError(
              "You are not authorised to view this account's transaction history.",
            );
          } else {
            setEntriesError(
              err.message ||
                'Failed to load transaction history. Please try again.',
            );
          }
        } else {
          setEntriesError('Unable to connect to the server. Please try again.');
        }
      } finally {
        if (!cancelled) setIsLoadingEntries(false);
      }
    }

    fetchEntries();
    return () => {
      cancelled = true;
    };
  }, [api, isValidId, parsedId, logout, refreshCount]);

  async function handleDeposit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    const validationError = validateAmount(depositAmount);
    if (validationError !== null) {
      setDepositError(validationError);
      return;
    }

    setIsTransacting(true);
    setDepositError(null);
    setDepositSuccess(null);

    try {
      await api.post<string>(`/api/accounts/${parsedId}/deposits`, {
        amount: parseFloat(depositAmount),
      });
      setDepositSuccess('Deposit successful.');
      setDepositAmount('');
      setRefreshCount(c => c + 1);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 401) {
          logout();
        } else if (err.status === 403) {
          setDepositError(
            'You are not authorised to deposit into this account.',
          );
        } else if (err.status === 400 || err.status === 409) {
          setDepositError(err.message || 'Deposit failed. Please try again.');
        } else {
          setDepositError('Something went wrong. Please try again.');
        }
      } else {
        setDepositError('Unable to connect to the server. Please try again.');
      }
    } finally {
      setIsTransacting(false);
    }
  }

  async function handleWithdrawal(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    const validationError = validateAmount(withdrawalAmount);
    if (validationError !== null) {
      setWithdrawalError(validationError);
      return;
    }

    setIsTransacting(true);
    setWithdrawalError(null);
    setWithdrawalSuccess(null);

    try {
      await api.post<string>(`/api/accounts/${parsedId}/withdrawals`, {
        amount: parseFloat(withdrawalAmount),
      });
      setWithdrawalSuccess('Withdrawal successful.');
      setWithdrawalAmount('');
      setRefreshCount(c => c + 1);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 401) {
          logout();
        } else if (err.status === 403) {
          setWithdrawalError(
            'You are not authorised to withdraw from this account.',
          );
        } else if (err.status === 400 || err.status === 409) {
          setWithdrawalError(
            err.message || 'Withdrawal failed. Please try again.',
          );
        } else {
          setWithdrawalError('Something went wrong. Please try again.');
        }
      } else {
        setWithdrawalError(
          'Unable to connect to the server. Please try again.',
        );
      }
    } finally {
      setIsTransacting(false);
    }
  }

  async function handleTransfer(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setTransferSuccess(null);

    if (transferToAccountNumber.trim().length === 0) {
      setTransferError('Please enter a destination account number.');
      return;
    }

    const amountError = validateAmount(transferAmount);
    if (amountError !== null) {
      setTransferError(amountError);
      return;
    }

    setIsTransacting(true);
    setTransferError(null);
    setTransferSuccess(null);

    try {
      await api.post<string>(`/api/accounts/${parsedId}/transfers`, {
        toAccountNumber: transferToAccountNumber.trim(),
        amount: parseFloat(transferAmount),
      });
      setTransferSuccess('Transfer successful.');
      setTransferToAccountNumber('');
      setTransferAmount('');
      setRefreshCount(c => c + 1);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 401) {
          logout();
        } else if (err.status === 403) {
          setTransferError(
            'You are not authorised to transfer from this account.',
          );
        } else if (err.status === 404) {
          setTransferError('Account not found.');
        } else if (err.status === 400 || err.status === 409) {
          setTransferError(err.message || 'Transfer failed. Please try again.');
        } else {
          setTransferError('Something went wrong. Please try again.');
        }
      } else {
        setTransferError('Unable to connect to the server. Please try again.');
      }
    } finally {
      setIsTransacting(false);
    }
  }

  return (
    <main>
      <Link to="/dashboard" className="nav-back btn btn-sm">← Back to Dashboard</Link>
      <h1>Account Details</h1>

      {isLoading && <p className="loading-text">Loading account…</p>}

      {error !== null && (
        <p role="alert" className="alert">
          {error}
        </p>
      )}

      {!isLoading && error === null && account !== null && (
        <>
          <div className="card">
            <div className="card-row">
              <div className="card-info">
                <span className="meta">Account {account.accountNumber}</span>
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
          </div>

          <div className="action-sections">
            <div className="card">
              <h2>Deposit</h2>
              <form onSubmit={handleDeposit}>
                <div className="form-group">
                  <label htmlFor="depositAmount">Amount (CAD)</label>
                  <input
                    id="depositAmount"
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={depositAmount}
                    onChange={e => {
                      setDepositAmount(e.target.value);
                      setDepositSuccess(null);
                    }}
                    disabled={isTransacting}
                    required
                  />
                </div>
                {depositError !== null && (
                  <p role="alert" className="alert">
                    {depositError}
                  </p>
                )}
                {depositSuccess !== null && (
                  <p role="status" className="status-msg">
                    {depositSuccess}
                  </p>
                )}
                <div className="card-actions">
                  <button
                    type="submit"
                    disabled={isTransacting}
                    className="btn btn-primary"
                  >
                    {isTransacting ? 'Processing…' : 'Deposit'}
                  </button>
                </div>
              </form>
            </div>

            <div className="card">
              <h2>Withdraw</h2>
              <form onSubmit={handleWithdrawal}>
                <div className="form-group">
                  <label htmlFor="withdrawalAmount">Amount (CAD)</label>
                  <input
                    id="withdrawalAmount"
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={withdrawalAmount}
                    onChange={e => {
                      setWithdrawalAmount(e.target.value);
                      setWithdrawalSuccess(null);
                    }}
                    disabled={isTransacting}
                    required
                  />
                </div>
                {withdrawalError !== null && (
                  <p role="alert" className="alert">
                    {withdrawalError}
                  </p>
                )}
                {withdrawalSuccess !== null && (
                  <p role="status" className="status-msg">
                    {withdrawalSuccess}
                  </p>
                )}
                <div className="card-actions">
                  <button
                    type="submit"
                    disabled={isTransacting}
                    className="btn btn-primary"
                  >
                    {isTransacting ? 'Processing…' : 'Withdraw'}
                  </button>
                </div>
              </form>
            </div>

            <div className="card">
              <h2>Transfer</h2>
              <form onSubmit={handleTransfer}>
                <div className="form-group">
                  <label htmlFor="transferToAccountNumber">
                    Destination Account Number
                  </label>
                  <input
                    id="transferToAccountNumber"
                    type="text"
                    value={transferToAccountNumber}
                    onChange={e => {
                      setTransferToAccountNumber(e.target.value);
                      setTransferSuccess(null);
                    }}
                    disabled={isTransacting}
                    required
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="transferAmount">Amount (CAD)</label>
                  <input
                    id="transferAmount"
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={transferAmount}
                    onChange={e => {
                      setTransferAmount(e.target.value);
                      setTransferSuccess(null);
                    }}
                    disabled={isTransacting}
                    required
                  />
                </div>
                {transferError !== null && (
                  <p role="alert" className="alert">
                    {transferError}
                  </p>
                )}
                {transferSuccess !== null && (
                  <p role="status" className="status-msg">
                    {transferSuccess}
                  </p>
                )}
                <div className="card-actions">
                  <button
                    type="submit"
                    disabled={isTransacting}
                    className="btn btn-primary"
                  >
                    {isTransacting ? 'Processing…' : 'Transfer'}
                  </button>
                </div>
              </form>
            </div>
          </div>

          <section>
            <h2>Transaction History</h2>

            {isLoadingEntries && (
              <p className="loading-text">Loading transactions…</p>
            )}

            {entriesError !== null && (
              <p role="alert" className="alert">
                {entriesError}
              </p>
            )}

            {!isLoadingEntries && entriesError === null && (
              entries.length === 0 ? (
                <p className="empty-text">No transactions yet.</p>
              ) : (
                <ul className="tx-list">
                  {entries.map(entry => (
                    <li key={entry.transactionId} className="tx-entry">
                      <span className="tx-type">
                        {getTransactionLabel(entry.transactionType, entry.amount)}
                      </span>
                      <span className="tx-date">
                        {dateFormatter.format(new Date(entry.createdAt))}
                      </span>
                      <span
                        className={`tx-amount ${entry.amount >= 0 ? 'tx-amount-credit' : 'tx-amount-debit'}`}
                      >
                        {cadFormatter.format(entry.amount)}
                      </span>
                    </li>
                  ))}
                </ul>
              )
            )}
          </section>
        </>
      )}
    </main>
  );
}
