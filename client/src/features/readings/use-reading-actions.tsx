import type { Reading, Slot } from '@sweety/shared';
import { Check, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { ReadingEditor } from './reading-editor';
import type { EditorSelection } from './reading-editor';

export function useReadingEditor(today: string) {
  const [selection, setSelection] = useState<EditorSelection>();
  const [notice, setNotice] = useState('');
  const opener = useRef<HTMLElement | null>(null);
  function open(date: string, slot?: Slot, reading?: Reading) {
    opener.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    setSelection({ date, slot, reading });
  }

  const editor = selection && (
    <ReadingEditor
      selection={selection}
      today={today}
      opener={opener}
      close={() => setSelection(undefined)}
      onSaved={(message) => {
        setSelection(undefined);
        setNotice(message);
      }}
    />
  );

  return { open, editor, notice, setNotice };
}

export function Notice({
  message,
  dismiss,
}: {
  message: string;
  dismiss: () => void;
}) {
  return (
    <div role="status" aria-live="polite">
      {message && (
        <div className="fixed inset-x-4 bottom-[86px] z-30 mx-auto flex max-w-sm items-center gap-3 rounded-xl border border-border bg-card p-2 pl-4 text-sm font-semibold shadow-lg md:right-6 md:bottom-6 md:left-auto">
          <Check className="size-5 shrink-0 text-primary" aria-hidden="true" />
          <span className="flex-1">{message}</span>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={dismiss}
            aria-label="Dismiss notification"
          >
            <X />
          </Button>
        </div>
      )}
    </div>
  );
}
