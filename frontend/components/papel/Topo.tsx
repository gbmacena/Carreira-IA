import Link from "next/link";
import { Logo } from "./Logo";

export function Topo({
  destino = "/",
  children,
}: {
  destino?: string;
  children?: React.ReactNode;
}) {
  return (
    <header className="mx-auto flex w-full max-w-[84rem] items-center justify-between gap-4 px-5 py-4 sm:px-8">
      <Link
        href={destino}
        className="inline-flex min-h-11 shrink-0 items-center pr-2"
      >
        <Logo />
      </Link>
      {children}
    </header>
  );
}
