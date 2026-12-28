import { useMutation } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Link, Navigate } from 'react-router';
import { useAuth } from '../auth/use-auth.ts';
import forms from './forms.module.css';
import styles from './pages.module.css';

export function LoginPage() {
  const { user, logIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const login = useMutation({ mutationFn: logIn });

  if (user !== null) {
    return <Navigate to="/" replace />;
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    login.mutate({ email, password });
  }

  return (
    <>
      <h1 className={styles.title}>Log in</h1>
      <form className={forms.form} onSubmit={submit}>
        <label className={forms.field}>
          Email
          <input
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </label>
        <label className={forms.field}>
          Password
          <input
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </label>
        {login.error !== null && (
          <p role="alert" className={forms.error}>
            {login.error.message}
          </p>
        )}
        <button
          type="submit"
          className={forms.submit}
          disabled={login.isPending}
        >
          {login.isPending ? 'Logging in…' : 'Log in'}
        </button>
      </form>
      <p className={forms.hint}>
        No account yet? <Link to="/register">Sign up</Link>
      </p>
    </>
  );
}
