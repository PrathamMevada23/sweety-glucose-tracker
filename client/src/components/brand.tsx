import { Activity } from 'lucide-react';

export function Brand() {
  return (
    <div className="flex items-center gap-3" aria-label="Sweety">
      <span className="grid size-10 shrink-0 place-items-center rounded-[12px] bg-primary text-primary-foreground shadow-xs">
        <Activity
          className="size-[22px]"
          aria-hidden="true"
          strokeWidth={2.25}
        />
      </span>
      <span className="text-[23px] font-bold tracking-[-0.07em]">Sweety</span>
    </div>
  );
}
