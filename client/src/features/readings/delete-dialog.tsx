import { slotLabels } from '@sweety/shared';
import type { Reading } from '@sweety/shared';
import { useMutation } from '@tanstack/react-query';
import { LoaderCircle } from 'lucide-react';
import { useRef } from 'react';
import type { RefObject } from 'react';
import { ErrorState } from '@/components/feedback';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';
import { api, messageFor } from '@/lib/api';
import { refreshReadings } from '@/lib/queries';
import { displayDate } from '@/lib/utils';

export function DeleteDialog({
  reading,
  close,
  deleted,
  opener,
  fallback,
}: {
  reading: Reading;
  close: () => void;
  deleted: () => void;
  opener: RefObject<HTMLElement | null>;
  fallback: RefObject<HTMLElement | null>;
}) {
  const cancel = useRef<HTMLButtonElement>(null);
  const removed = useRef(false);
  const mutation = useMutation({
    mutationFn: () => api.remove(reading.id),
    onSuccess: async () => {
      removed.current = true;
      await refreshReadings();
      deleted();
    },
  });

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !mutation.isPending) close();
      }}
    >
      <DialogContent
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          cancel.current?.focus();
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          (removed.current ? fallback.current : opener.current)?.focus();
        }}
      >
        <DialogTitle className="pr-9 text-2xl font-bold tracking-tight">
          Delete reading?
        </DialogTitle>
        <DialogDescription className="mt-2 mb-5 text-sm leading-relaxed text-muted-foreground">
          Remove your {slotLabels[reading.slot]} reading from{' '}
          {displayDate(reading.date)} ({reading.value} mg/dL).
        </DialogDescription>
        {mutation.isError && (
          <ErrorState message={messageFor(mutation.error)} />
        )}
        <div className="mt-5 flex justify-end gap-2">
          <Button
            ref={cancel}
            variant="outline"
            onClick={close}
            disabled={mutation.isPending}
          >
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={() => mutation.mutate()}
            disabled={mutation.isPending}
          >
            {mutation.isPending && (
              <LoaderCircle className="motion-safe:animate-spin" />
            )}
            {mutation.isPending ? 'Deleting…' : 'Delete reading'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
