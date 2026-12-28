import { useMutation } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Link, Navigate } from 'react-router';
import { useAuth } from '../auth/use-auth.ts';
import forms from '../forms/forms.module.css';
import { TextField } from '../forms/TextField.tsx';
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
        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={setEmail}
        />
        <TextField
          label="Password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={setPassword}
        />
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
