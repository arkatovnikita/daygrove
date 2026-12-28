import { useId, type InputHTMLAttributes } from 'react';
import forms from './forms.module.css';

interface TextFieldProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'onChange' | 'id'
> {
  label: string;
  hint?: string;
  value: string;
  onChange: (value: string) => void;
}

export function TextField({
  label,
  hint,
  value,
  onChange,
  ...inputProps
}: TextFieldProps) {
  const inputId = useId();
  const hintId = useId();

  return (
    <div className={forms.field}>
      <label htmlFor={inputId}>{label}</label>
      <input
        {...inputProps}
        id={inputId}
        aria-describedby={hint === undefined ? undefined : hintId}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
      {hint !== undefined && (
        <span id={hintId} className={forms.fieldHint}>
          {hint}
        </span>
      )}
    </div>
  );
}
