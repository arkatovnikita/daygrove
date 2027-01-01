import type { ReactNode } from 'react';
import styles from './booking.module.css';

export interface RadioCardOption<Id extends number | string> {
  id: Id;
  title: string;
  details?: string[];
  disabled?: boolean;
}

interface RadioCardsProps<Id extends number | string> {
  name: string;
  legend: string;
  options: RadioCardOption<Id>[];
  selectedId: Id | null;
  onSelect: (id: Id) => void;
  compact?: boolean;
  header?: ReactNode;
}

export function RadioCards<Id extends number | string>({
  name,
  legend,
  options,
  selectedId,
  onSelect,
  compact = false,
  header,
}: RadioCardsProps<Id>) {
  return (
    <fieldset className={styles.step}>
      <legend className={styles.legend}>{legend}</legend>
      {header}
      <div className={compact ? styles.compactCards : styles.cards}>
        {options.map((option) => (
          <label
            key={option.id}
            className={[
              styles.card,
              option.id === selectedId && styles.selected,
              option.disabled === true && styles.disabled,
            ]
              .filter(Boolean)
              .join(' ')}
          >
            <input
              type="radio"
              name={name}
              className={styles.radio}
              checked={option.id === selectedId}
              disabled={option.disabled}
              onChange={() => {
                if (option.disabled !== true) {
                  onSelect(option.id);
                }
              }}
            />
            <span className={styles.cardTitle}>{option.title}</span>
            {option.details?.map((detail) => (
              <span key={detail} className={styles.cardDetail}>
                {detail}
              </span>
            ))}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
