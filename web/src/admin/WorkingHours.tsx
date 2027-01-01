import { useEffect, useRef, useState, type FormEvent } from 'react';
import { flushSync } from 'react-dom';
import type { WorkingInterval } from '../api/client.ts';
import forms from '../forms/forms.module.css';
import styles from './admin.module.css';
import { useSaveHours } from './use-save-hours.ts';
import {
  findHoursProblem,
  summarizeHours,
  WEEKDAY_NAMES,
} from './working-hours.ts';

interface DraftInterval extends WorkingInterval {
  id: number;
}

interface WorkingHoursProps {
  doctorId: number;
  hours: WorkingInterval[];
}

function startInputId(rowId: number): string {
  return `hours-${rowId}-start`;
}

function addButtonId(weekday: number): string {
  return `add-hours-${weekday}`;
}

export function WorkingHours({ doctorId, hours }: WorkingHoursProps) {
  const [draft, setDraft] = useState<DraftInterval[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const save = useSaveHours(doctorId);
  const nextId = useRef(0);
  const editButton = useRef<HTMLButtonElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const outcome = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    outcome.current?.focus();
  }, [save.status]);

  function newRow(interval: WorkingInterval): DraftInterval {
    nextId.current += 1;
    return { ...interval, id: nextId.current };
  }

  function edit() {
    save.reset();
    setProblem(null);
    flushSync(() =>
      setDraft(
        hours
          .toSorted(
            (first, second) =>
              first.weekday - second.weekday ||
              first.startTime.localeCompare(second.startTime),
          )
          .map(newRow),
      ),
    );
    form.current?.querySelector<HTMLElement>('input, button')?.focus();
  }

  function cancel() {
    if (save.isPending) {
      return;
    }
    save.reset();
    setProblem(null);
    flushSync(() => setDraft(null));
    editButton.current?.focus();
  }

  function add(rows: DraftInterval[], weekday: number) {
    const row = newRow({ weekday, startTime: '', endTime: '' });
    flushSync(() => setDraft([...rows, row]));
    document.getElementById(startInputId(row.id))?.focus();
  }

  function remove(rows: DraftInterval[], row: DraftInterval) {
    flushSync(() => setDraft(rows.filter((other) => other.id !== row.id)));
    document.getElementById(addButtonId(row.weekday))?.focus();
  }

  function change(
    rows: DraftInterval[],
    rowId: number,
    field: 'startTime' | 'endTime',
    value: string,
  ) {
    setDraft(
      rows.map((row) => (row.id === rowId ? { ...row, [field]: value } : row)),
    );
  }

  function submit(event: FormEvent<HTMLFormElement>, rows: DraftInterval[]) {
    event.preventDefault();
    if (save.isPending) {
      return;
    }
    const intervals = rows.map(({ weekday, startTime, endTime }) => ({
      weekday,
      startTime,
      endTime,
    }));
    const found = findHoursProblem(intervals);
    if (found !== null) {
      save.reset();
      flushSync(() => setProblem(found));
      outcome.current?.focus();
      return;
    }
    setProblem(null);
    save.mutate(intervals, { onSuccess: () => setDraft(null) });
  }

  if (draft === null) {
    return (
      <section aria-labelledby="hours-title" className={styles.hoursPanel}>
        <h2 id="hours-title" className={styles.hoursTitle}>
          Working hours
        </h2>
        <dl className={styles.hoursSummary}>
          {summarizeHours(hours).map((line) => (
            <div key={line.days} className={styles.hoursSummaryLine}>
              <dt>{line.days}</dt>
              <dd>{line.hours}</dd>
            </div>
          ))}
        </dl>
        {save.isSuccess && (
          <p ref={outcome} role="status" tabIndex={-1} className={styles.done}>
            Working hours saved.
          </p>
        )}
        <div className={styles.detailsActions}>
          <button
            ref={editButton}
            type="button"
            className={forms.secondary}
            onClick={edit}
          >
            Edit hours
          </button>
        </div>
      </section>
    );
  }

  const message = problem ?? (save.isError ? save.error.message : null);

  return (
    <section aria-labelledby="hours-title" className={styles.hoursPanel}>
      <h2 id="hours-title" className={styles.hoursTitle}>
        Edit working hours
      </h2>
      <form
        ref={form}
        noValidate
        aria-labelledby="hours-title"
        onSubmit={(event) => submit(event, draft)}
      >
        {WEEKDAY_NAMES.map((day, index) => {
          const weekday = index + 1;
          const rows = draft.filter((row) => row.weekday === weekday);
          return (
            <fieldset key={day} className={styles.hoursDay}>
              <legend className={styles.hoursDayName}>{day}</legend>
              <div className={styles.hoursDayRows}>
                {rows.length === 0 && (
                  <p className={styles.hoursNone}>Not working</p>
                )}
                {rows.map((row, position) => {
                  const name = `${day} hours ${position + 1}`;
                  return (
                    <div key={row.id} className={styles.hoursRow}>
                      <input
                        id={startInputId(row.id)}
                        type="time"
                        className={styles.hoursInput}
                        aria-label={`${name}, from`}
                        value={row.startTime}
                        onChange={(event) =>
                          change(draft, row.id, 'startTime', event.target.value)
                        }
                      />
                      <span aria-hidden="true">–</span>
                      <input
                        type="time"
                        className={styles.hoursInput}
                        aria-label={`${name}, to`}
                        value={row.endTime}
                        onChange={(event) =>
                          change(draft, row.id, 'endTime', event.target.value)
                        }
                      />
                      <button
                        type="button"
                        className={styles.hoursLink}
                        aria-label={`Remove ${name}`}
                        onClick={() => remove(draft, row)}
                      >
                        Remove
                      </button>
                    </div>
                  );
                })}
                <button
                  id={addButtonId(weekday)}
                  type="button"
                  className={styles.hoursLink}
                  aria-label={`Add hours on ${day}`}
                  onClick={() => add(draft, weekday)}
                >
                  + Add hours
                </button>
              </div>
            </fieldset>
          );
        })}
        {message !== null && (
          <p
            ref={outcome}
            role="alert"
            tabIndex={-1}
            className={styles.failure}
          >
            {message}
          </p>
        )}
        <div className={styles.detailsActions}>
          <button
            type="submit"
            className={forms.primary}
            aria-disabled={save.isPending}
          >
            {save.isPending ? 'Saving…' : 'Save hours'}
          </button>
          <button
            type="button"
            className={forms.secondary}
            aria-disabled={save.isPending}
            onClick={cancel}
          >
            Cancel
          </button>
        </div>
      </form>
    </section>
  );
}
