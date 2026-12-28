import { useMutation } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router';
import { safeNext, withNext } from '../auth/safe-next.ts';
import { useAuth } from '../auth/use-auth.ts';
import forms from '../forms/forms.module.css';
import { TextField } from '../forms/TextField.tsx';
import styles from './pages.module.css';

export function RegisterPage() {
  const { user, register } = useAuth();
  const [searchParams] = useSearchParams();
  const next = safeNext(searchParams.get('next'));
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const signUp = useMutation({ mutationFn: register });

  if (user !== null) {
    return <Navigate to={next} replace />;
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    signUp.mutate({ name, email, password });
  }

  return (
    <>
      <h1 className={styles.title}>Sign up</h1>
      <form className={forms.form} onSubmit={submit}>
        <TextField
          label="Name"
          autoComplete="name"
          required
          maxLength={100}
          value={name}
          onChange={setName}
        />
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
          autoComplete="new-password"
          required
          minLength={8}
          maxLength={128}
          hint="At least 8 characters"
          value={password}
          onChange={setPassword}
        />
        {signUp.error !== null && (
          <p role="alert" className={forms.error}>
            {signUp.error.message}
          </p>
        )}
        <button
          type="submit"
          className={forms.submit}
          disabled={signUp.isPending}
        >
          {signUp.isPending ? 'Creating your account…' : 'Sign up'}
        </button>
      </form>
      <p className={forms.hint}>
        Already have an account?{' '}
        <Link to={withNext('/login', next)}>Log in</Link>
      </p>
    </>
  );
}
