import type { FormEvent } from 'react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ApiError } from '../api/client';
import { useApi } from '../api/useApi';
import { useAuth } from '../auth/AuthContext';
import type { AdminCustomer } from '../types/customer';

export default function AdminDashboardPage() {
  const { user, logout } = useAuth();
  const api = useApi();

  const [customers, setCustomers] = useState<AdminCustomer[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [searchInput, setSearchInput] = useState('');
  const [activeSearch, setActiveSearch] = useState('');
  const [refreshCount, setRefreshCount] = useState(0);

  const [changingStatusId, setChangingStatusId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [changingRoleId, setChangingRoleId] = useState<number | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function fetchCustomers() {
      setIsLoading(true);
      setError(null);

      try {
        const url =
          activeSearch.length > 0
            ? `/api/admin/customers/search?name=${encodeURIComponent(activeSearch)}`
            : '/api/admin/customers';
        const data = await api.get<AdminCustomer[]>(url);
        if (!cancelled) setCustomers(data);
      } catch (err) {
        if (cancelled) return;
        if (err instanceof ApiError) {
          if (err.status === 401) {
            logout();
          } else if (err.status === 403) {
            setError('You are not authorised to access this page.');
          } else {
            setError(
              err.message || 'Failed to load customers. Please try again.',
            );
          }
        } else {
          setError('Unable to connect to the server. Please try again.');
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }

    fetchCustomers();
    return () => {
      cancelled = true;
    };
  }, [api, logout, activeSearch, refreshCount]);

  function handleSearch(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setActiveSearch(searchInput.trim());
  }

  function handleClear() {
    setSearchInput('');
    setActiveSearch('');
  }

  async function handleDelete(customer: AdminCustomer) {
    const name = `${customer.firstName} ${customer.lastName}`;

    const confirmMessage =
      `Delete ${name} (${customer.email})?\n\n` +
      `If this customer has no accounts, they will be permanently deleted and this cannot be undone.\n\n` +
      `If this customer has accounts, they and all their linked accounts will be disabled instead. ` +
      `This cannot simply be undone.`;

    if (!window.confirm(confirmMessage)) return;

    setDeletingId(customer.id);
    setActionError(null);
    setActionSuccess(null);

    try {
      await api.del<void>(`/api/admin/customers/${customer.id}`);
      setActionSuccess(`${name} has been deleted or disabled.`);
      setRefreshCount(c => c + 1);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 401) {
          logout();
        } else if (err.status === 403) {
          setActionError('You are not authorised to delete this customer.');
        } else if (err.status === 404) {
          setActionError('Customer not found.');
        } else {
          setActionError(
            err.message || 'Failed to delete customer. Please try again.',
          );
        }
      } else {
        setActionError('Unable to connect to the server. Please try again.');
      }
    } finally {
      setDeletingId(null);
    }
  }

  async function handleRoleChange(customer: AdminCustomer) {
    const newRole = customer.role === 'ADMIN' ? 'CUSTOMER' : 'ADMIN';
    const name = `${customer.firstName} ${customer.lastName}`;
    const isSelf = user?.customerId === customer.id;

    let confirmMessage =
      newRole === 'ADMIN'
        ? `Promote ${name} to Admin?\n\nThis will grant them full administrator access, including the ability to manage all customers, change roles, and delete accounts.`
        : `Demote ${name} to Customer?\n\nThis will remove their administrator access. They will no longer be able to manage customers.`;

    if (isSelf) {
      confirmMessage +=
        '\n\nWarning: You are demoting your own account. You will immediately lose access to this admin dashboard on your next authenticated request.';
    }

    if (!window.confirm(confirmMessage)) return;

    setChangingRoleId(customer.id);
    setActionError(null);
    setActionSuccess(null);

    try {
      await api.put<string>(`/api/admin/customers/roles/${customer.id}`, {
        role: newRole,
      });
      setActionSuccess(
        newRole === 'ADMIN'
          ? `${name} has been promoted to Admin.`
          : `${name} has been demoted to Customer.`,
      );
      setRefreshCount(c => c + 1);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 401) {
          logout();
        } else if (err.status === 403) {
          setActionError(
            "You are not authorised to change this customer's role.",
          );
        } else if (err.status === 404) {
          setActionError('Customer not found.');
        } else {
          setActionError(
            err.message || 'Failed to update customer role. Please try again.',
          );
        }
      } else {
        setActionError('Unable to connect to the server. Please try again.');
      }
    } finally {
      setChangingRoleId(null);
    }
  }

  async function handleStatusChange(customer: AdminCustomer) {
    const newStatus = customer.status === 'ACTIVE' ? 'DISABLED' : 'ACTIVE';
    const name = `${customer.firstName} ${customer.lastName}`;

    const confirmMessage =
      newStatus === 'DISABLED'
        ? `Disable ${name}?\n\nThis will immediately prevent them from accessing the system and performing transactions. Their account records will remain unchanged.`
        : `Activate ${name}?\n\nThis will restore their access to the system.`;

    if (!window.confirm(confirmMessage)) return;

    setChangingStatusId(customer.id);
    setActionError(null);
    setActionSuccess(null);

    try {
      await api.put<string>(`/api/admin/customers/${customer.id}`, {
        status: newStatus,
      });
      setActionSuccess(
        newStatus === 'DISABLED'
          ? `${name} has been disabled.`
          : `${name} has been activated.`,
      );
      setRefreshCount(c => c + 1);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 401) {
          logout();
        } else if (err.status === 403) {
          setActionError(
            "You are not authorised to change this customer's status.",
          );
        } else if (err.status === 404) {
          setActionError('Customer not found.');
        } else {
          setActionError(
            err.message ||
              'Failed to update customer status. Please try again.',
          );
        }
      } else {
        setActionError('Unable to connect to the server. Please try again.');
      }
    } finally {
      setChangingStatusId(null);
    }
  }

  return (
    <main>
      <Link to="/dashboard" className="nav-back btn btn-sm">← Back to Dashboard</Link>
      <h1>Admin Dashboard</h1>
      <div className="page-links">
        <Link to="/admin/accounts" className="btn btn-secondary btn-sm">Account Management</Link>
      </div>

      <section>
        <h2>Customers</h2>

        <form className="toolbar" onSubmit={handleSearch}>
          <div className="form-group">
            <label htmlFor="searchInput">Search by name</label>
            <input
              id="searchInput"
              type="text"
              value={searchInput}
              onChange={e => setSearchInput(e.target.value)}
            />
          </div>
          <button type="submit" className="btn btn-primary btn-sm">
            Search
          </button>
          {activeSearch.length > 0 && (
            <button type="button" onClick={handleClear} className="btn btn-sm">
              Clear
            </button>
          )}
          <button
            type="button"
            onClick={() => setRefreshCount(c => c + 1)}
            className="btn btn-sm"
          >
            Refresh
          </button>
        </form>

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

        {isLoading && <p className="loading-text">Loading customers…</p>}

        {error !== null && (
          <p role="alert" className="alert">
            {error}
          </p>
        )}

        {!isLoading && error === null && customers.length === 0 && (
          <p className="empty-text">
            {activeSearch.length > 0
              ? 'No customers found matching your search.'
              : 'No customers yet.'}
          </p>
        )}

        {!isLoading && error === null && customers.length > 0 && (
          <ul className="card-list">
            {customers.map(customer => (
              <li key={customer.id} className="card">
                <div className="card-row">
                  <div className="card-info">
                    <span className="meta">ID {customer.id}</span>
                    <span>
                      {customer.firstName} {customer.lastName}
                    </span>
                    <span className="meta">{customer.email}</span>
                  </div>
                  <div className="badge-group">
                    <span
                      className={`badge ${customer.status === 'ACTIVE' ? 'badge-active' : 'badge-disabled'}`}
                    >
                      {customer.status}
                    </span>
                    <span
                      className={`badge ${customer.role === 'ADMIN' ? 'badge-admin' : 'badge-disabled'}`}
                    >
                      {customer.role}
                    </span>
                  </div>
                </div>
                <div className="card-actions">
                  <button
                    type="button"
                    onClick={() => handleStatusChange(customer)}
                    disabled={
                      changingStatusId !== null ||
                      deletingId !== null ||
                      changingRoleId !== null
                    }
                    className="btn btn-sm btn-secondary"
                  >
                    {changingStatusId === customer.id
                      ? 'Updating…'
                      : customer.status === 'ACTIVE'
                        ? 'Disable'
                        : 'Activate'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRoleChange(customer)}
                    disabled={
                      changingStatusId !== null ||
                      deletingId !== null ||
                      changingRoleId !== null
                    }
                    className="btn btn-sm"
                  >
                    {changingRoleId === customer.id
                      ? 'Updating…'
                      : customer.role === 'ADMIN'
                        ? 'Demote to Customer'
                        : 'Promote to Admin'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(customer)}
                    disabled={
                      changingStatusId !== null ||
                      deletingId !== null ||
                      changingRoleId !== null
                    }
                    className="btn btn-sm btn-danger"
                  >
                    {deletingId === customer.id ? 'Deleting…' : 'Delete'}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
