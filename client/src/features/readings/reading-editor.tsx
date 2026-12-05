import { zodResolver } from '@hookform/resolvers/zod';
import {
  duplicateMessage,
  readingDateSchema,
  MAX_READINGS_MESSAGE,
  readingFormSchema,
  slotLabels,
  slots,
} from '@sweety/shared';
import type { Reading, ReadingInput, Slot } from '@sweety/shared';
import { useQuery } from '@tanstack/react-query';
import { ChevronDown, LoaderCircle } from 'lucide-react';
import { useRef } from 'react';
import type { RefObject } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import type { z } from 'zod';
import { ErrorState } from '@/components/feedback';
import { Field } from '@/components/field';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { ApiError, api, messageFor } from '@/lib/api';
import { readingsQuery, refreshReadings } from '@/lib/queries';

export type EditorSelection = { date: string; slot?: Slot; reading?: Reading };
type FormValues = z.input<ReturnType<typeof readingFormSchema>>;
type Props = {
  selection: EditorSelection;
  today: string;
  opener: RefObject<HTMLElement | null>;
  close: () => void;
  onSaved: (message: string) => void;
};

export function ReadingEditor({
  selection,
  today,
  opener,
  close,
  onSaved,
}: Props) {
  const isEdit = Boolean(selection.reading);
  const saving = useRef(false);
  const {
    register,
    control,
    handleSubmit,
    setError,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm<FormValues, unknown, ReadingInput>({
    resolver: zodResolver(readingFormSchema(today)),
    defaultValues: {
      date: selection.date,
      slot: selection.slot,
      value: selection.reading ? String(selection.reading.value) : '',
    },
  });
  const date = useWatch({ control, name: 'date' });
  const currentSlot = useWatch({ control, name: 'slot' });
  const dateValid = readingDateSchema(today).safeParse(date).success;
  const existing = useQuery({
    ...readingsQuery({ startDate: date, endDate: date }),
    enabled: dateValid,
  });
  const occupied =
    existing.data?.readings
      .filter((reading) => reading.id !== selection.reading?.id)
      .map((reading) => reading.slot) ?? [];
  const full = occupied.length === slots.length;
  const currentOccupied = Boolean(
    currentSlot && occupied.includes(currentSlot),
  );

  const submit = handleSubmit(async (values) => {
    if (saving.current) return;
    clearErrors('root');
    if (full || occupied.includes(values.slot)) {
      setError('slot', {
        message: full ? MAX_READINGS_MESSAGE : duplicateMessage(values.slot),
      });
      return;
    }
    saving.current = true;
    try {
      await api.save(values, selection.reading?.id);
      await refreshReadings();
      onSaved(isEdit ? 'Reading updated.' : 'Reading added.');
    } catch (error) {
      const fields =
        error instanceof ApiError ? error.detail.fields : undefined;
      let fieldError = false;
      for (const name of ['date', 'slot', 'value'] as const) {
        if (fields?.[name]) {
          setError(name, { message: fields[name] });
          fieldError = true;
        }
      }
      if (!fieldError) setError('root', { message: messageFor(error) });
      if (error instanceof ApiError && error.status === 409)
        void existing.refetch();
    } finally {
      saving.current = false;
    }
  });

  function closeWhenReady() {
    if (!saving.current && !isSubmitting) close();
  }

  const slotError =
    errors.slot?.message ||
    (full
      ? MAX_READINGS_MESSAGE
      : currentOccupied && currentSlot
        ? duplicateMessage(currentSlot)
        : undefined);
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) closeWhenReady();
      }}
    >
      <DialogContent
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          opener.current?.focus();
        }}
      >
        <DialogTitle className="pr-9 text-2xl font-bold tracking-tight">
          {isEdit ? 'Edit reading' : 'Add reading'}
        </DialogTitle>
        <DialogDescription className="mt-1 mb-6 text-sm text-muted-foreground">
          Enter the date, time slot, and glucose value.
        </DialogDescription>
        <form
          className="space-y-4"
          onSubmit={submit}
          noValidate
          aria-busy={isSubmitting}
        >
          <Field id="reading-date" label="Date" error={errors.date?.message}>
            <Input
              id="reading-date"
              className="date-control"
              type="date"
              max={today}
              min="0001-01-01"
              required
              disabled={isSubmitting}
              aria-invalid={!!errors.date}
              aria-describedby={errors.date ? 'reading-date-error' : undefined}
              {...register('date', {
                onChange: () => clearErrors(['slot', 'date']),
              })}
            />
          </Field>
          <Field id="reading-slot" label="Time slot" error={slotError}>
            <div className="relative">
              <select
                id="reading-slot"
                className="control pr-10"
                required
                disabled={isSubmitting}
                aria-invalid={!!slotError}
                aria-describedby={
                  slotError
                    ? 'reading-slot-error'
                    : dateValid
                      ? 'reading-slot-status'
                      : undefined
                }
                {...register('slot', { onChange: () => clearErrors('slot') })}
              >
                <option value="">Select a time slot</option>
                {slots.map((slot) => (
                  <option
                    key={slot}
                    value={slot}
                    disabled={occupied.includes(slot)}
                  >
                    {slotLabels[slot]}
                    {occupied.includes(slot) ? ' (occupied)' : ''}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute top-3.5 right-3 size-4 text-muted-foreground"
                aria-hidden="true"
              />
            </div>
            {dateValid && (
              <p
                id="reading-slot-status"
                className="text-sm text-muted-foreground"
              >
                {existing.isPending
                  ? 'Checking available slots…'
                  : existing.isError
                    ? 'Could not check slots. Sweety will validate when you save.'
                    : `${existing.data?.readings.length ?? 0} of 4 slots occupied.`}
              </p>
            )}
          </Field>
          <Field
            id="reading-value"
            label="Glucose value"
            error={errors.value?.message}
          >
            <div className="relative">
              <Input
                id="reading-value"
                className="pr-[76px]"
                type="text"
                inputMode="numeric"
                required
                disabled={isSubmitting}
                aria-invalid={!!errors.value}
                aria-describedby={
                  errors.value
                    ? 'reading-value-error reading-unit'
                    : 'reading-unit'
                }
                {...register('value', { onChange: () => clearErrors('value') })}
              />
              <span
                id="reading-unit"
                className="pointer-events-none absolute top-3 right-3 text-sm font-medium text-muted-foreground"
              >
                mg/dL
              </span>
            </div>
          </Field>
          {errors.root?.message && <ErrorState message={errors.root.message} />}
          <div className="flex justify-end gap-2 pt-3">
            <Button
              type="button"
              variant="outline"
              onClick={closeWhenReady}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={
                isSubmitting ||
                (dateValid && existing.isPending) ||
                full ||
                currentOccupied
              }
            >
              {isSubmitting && (
                <LoaderCircle className="motion-safe:animate-spin" />
              )}
              {isSubmitting ? 'Saving…' : 'Save reading'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
