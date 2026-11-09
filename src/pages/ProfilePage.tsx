import type { FormEvent } from 'react';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ApiError } from '../api/client';
import { useApi } from '../api/useApi';
import { useAuth } from '../auth/AuthContext';

interface CustomerProfile {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  status: string;
}

function validateEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export default function ProfilePage() {
  const { user, logout, updateUser } = useAuth();
  const api = useApi();
  const navigate = useNavigate();

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;

    async function fetchProfile() {
      setIsLoading(true);
      setLoadError(null);

      try {
        const data = await api.get<CustomerProfile>(
          `/api/customers/${user.customerId}`,
        );
        if (!cancelled) {
          setFirstName(data.firstName);
          setLastName(data.lastName);
          setEmail(data.email);
        }
      } catch (err) {
        if (cancelled) return;
        if (err instanceof ApiError) {
          if (err.status === 401) {
            logout();
          } else if (err.status === 403) {
            setLoadError('You are not authorised to view this profile.');
          } else if (err.status === 404) {
            setLoadError('Customer not found.');
          } else {
            setLoadError(
              err.message || 'Failed to load profile. Please try again.',
            );
          }
        } else {
          setLoadError('Unable to connect to the server. Please try again.');
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }

    fetchProfile();
    return () => {
      cancelled = true;
    };
  }, [api, user, logout]);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitSuccess(null);

    const trimmedFirstName = firstName.trim();
    const trimmedLastName = lastName.trim();
    const trimmedEmail = email.trim();

    if (trimmedFirstName.length === 0) {
      setSubmitError('First name is required.');
      return;
    }

    if (trimmedLastName.length === 0) {
      setSubmitError('Last name is required.');
      return;
    }

    if (trimmedEmail.length === 0) {
      setSubmitError('Email is required.');
      return;
    }

    if (!validateEmail(trimmedEmail)) {
      setSubmitError('Please enter a valid email address.');
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);

    try {
      await api.put<CustomerProfile>(`/api/customers/${user.customerId}`, {
        firstName: trimmedFirstName,
        lastName: trimmedLastName,
        email: trimmedEmail,
        password: 'placeholder',
      });

      if (trimmedEmail !== user.email) {
        logout();
        navigate('/login', {
          replace: true,
          state: {
            message:
              'Your email was updated successfully. Please sign in again using your new email address.',
          },
        });
      } else {
        updateUser({
          firstName: trimmedFirstName,
          lastName: trimmedLastName,
          email: trimmedEmail,
        });
        setSubmitSuccess('Profile updated successfully.');
      }
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 401) {
          logout();
        } else if (err.status === 403) {
          setSubmitError('You are not authorised to update this profile.');
        } else if (err.status === 404) {
          setSubmitError('Customer not found.');
        } else if (err.status === 400 || err.status === 409) {
          setSubmitError(err.message || 'Update failed. Please try again.');
        } else {
          setSubmitError('Something went wrong. Please try again.');
        }
      } else {
        setSubmitError('Unable to connect to the server. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main>
      <Link to="/dashboard" className="nav-back btn btn-sm">← Back to Dashboard</Link>
      <h1>Profile</h1>

      {isLoading && <p className="loading-text">Loading profile…</p>}

      {loadError !== null && (
        <p role="alert" className="alert">
          {loadError}
        </p>
      )}

      {!isLoading && loadError === null && (
        <div className="card">
          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label htmlFor="firstName">First Name</label>
              <input
                id="firstName"
                type="text"
                value={firstName}
                onChange={e => {
                  setFirstName(e.target.value);
                  setSubmitSuccess(null);
                }}
                disabled={isSubmitting}
                required
                autoComplete="given-name"
              />
            </div>
            <div className="form-group">
              <label htmlFor="lastName">Last Name</label>
              <input
                id="lastName"
                type="text"
                value={lastName}
                onChange={e => {
                  setLastName(e.target.value);
                  setSubmitSuccess(null);
                }}
                disabled={isSubmitting}
                required
                autoComplete="family-name"
              />
            </div>
            <div className="form-group">
              <label htmlFor="email">Email</label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={e => {
                  setEmail(e.target.value);
                  setSubmitSuccess(null);
                }}
                disabled={isSubmitting}
                required
                autoComplete="email"
              />
            </div>
            {submitError !== null && (
              <p role="alert" className="alert">
                {submitError}
              </p>
            )}
            {submitSuccess !== null && (
              <p role="status" className="status-msg">
                {submitSuccess}
              </p>
            )}
            <div className="card-actions">
              <button
                type="submit"
                disabled={isSubmitting}
                className="btn btn-primary"
              >
                {isSubmitting ? 'Saving…' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}
    </main>
  );
}
