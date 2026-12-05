import { Activity } from 'lucide-react';

export function Brand() {
  return (
    <div className="flex items-center gap-2.5" aria-label="Sweety">
      <span className="grid size-8 shrink-0 place-items-center rounded-md bg-primary text-primary-foreground">
        <Activity className="size-[18px]" aria-hidden="true" strokeWidth={2} />
      </span>
      <span className="text-[20px] leading-none font-semibold tracking-[-0.04em]">
        Sweety
      </span>
    </div>
  );
}
