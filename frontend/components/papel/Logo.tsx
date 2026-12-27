import { cn } from "@/lib/utils";

/** "Carreira" impresso e "AI" acrescentado à caneta, com o sinal de inserção. */
export function Logo({ className }: { className?: string }) {
  return (
    <span
      className={cn("inline-flex items-baseline text-[min(1.625rem,7.4vw)]", className)}
    >
      <span className="sr-only">CarreiraAI</span>
      <span
        aria-hidden="true"
        className="font-extrabold leading-none tracking-[-0.03em]"
      >
        Carreira
      </span>
      <span
        aria-hidden="true"
        className="relative ml-[0.12em] inline-block -translate-y-[0.3em] -rotate-3 font-caneta font-bold leading-none text-caneta"
      >
        AI
        <svg
          viewBox="0 0 20 12"
          className="absolute left-[0.05em] top-[0.92em] h-[0.4em] w-[0.7em] rotate-3"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M2 10.5 10.4 2 18 10" />
        </svg>
      </span>
    </span>
  );
}
