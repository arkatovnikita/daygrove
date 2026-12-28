import { useMutation } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router';
import { demoAccounts } from '../auth/demo-accounts.ts';
import { safeNext, withNext } from '../auth/safe-next.ts';
import { useAuth } from '../auth/use-auth.ts';
import forms from '../forms/forms.module.css';
import { TextField } from '../forms/TextField.tsx';
import styles from './pages.module.css';

export function LoginPage() {
  const { user, logIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const login = useMutation({ mutationFn: logIn });
  const [searchParams] = useSearchParams();
  const next = safeNext(searchParams.get('next'));

  if (user !== null) {
    return <Navigate to={next} replace />;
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
        No account yet? <Link to={withNext('/register', next)}>Sign up</Link>
      </p>
      <section aria-labelledby="demo-title" className={forms.demo}>
        <h2 id="demo-title" className={forms.demoTitle}>
          Try the demo
        </h2>
        <p className={forms.demoText}>
          Log in with one click as a client, the clinic admin or one of the two
          doctors. The demo accounts are shared by everyone who visits.
        </p>
        <div className={forms.demoButtons}>
          {demoAccounts.map((account) => (
            <button
              key={account.label}
              type="button"
              className={forms.demoButton}
              disabled={login.isPending}
              onClick={() =>
                login.mutate({
                  email: account.email,
                  password: account.password,
                })
              }
            >
              {account.label}
            </button>
          ))}
        </div>
      </section>
    </>
  );
}
