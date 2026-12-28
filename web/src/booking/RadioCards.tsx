import styles from './booking.module.css';

export interface RadioCardOption {
  id: number;
  title: string;
  details: string[];
}

interface RadioCardsProps {
  name: string;
  legend: string;
  options: RadioCardOption[];
  selectedId: number | null;
  onSelect: (id: number) => void;
}

export function RadioCards({
  name,
  legend,
  options,
  selectedId,
  onSelect,
}: RadioCardsProps) {
  return (
    <fieldset className={styles.step}>
      <legend className={styles.legend}>{legend}</legend>
      <div className={styles.cards}>
        {options.map((option) => (
          <label
            key={option.id}
            className={
              option.id === selectedId
                ? `${styles.card} ${styles.selected}`
                : styles.card
            }
          >
            <input
              type="radio"
              name={name}
              className={styles.radio}
              checked={option.id === selectedId}
              onChange={() => onSelect(option.id)}
            />
            <span className={styles.cardTitle}>{option.title}</span>
            {option.details.map((detail) => (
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
