import { User as UserType } from "@/types";
import { Topo } from "@/components/papel/Topo";

interface DashboardHeaderProps {
  user: UserType;
  onLogout: () => void;
}

export default function DashboardHeader({
  user,
  onLogout,
}: DashboardHeaderProps) {
  return (
    <Topo destino="/dashboard">
      <div className="flex min-w-0 items-center gap-3 sm:gap-6">
        <span className="min-w-0 truncate max-[479px]:sr-only" title={user.name}>
          {user.name}
        </span>
        <button
          type="button"
          onClick={onLogout}
          className="min-h-11 shrink-0 px-2 font-bold underline hover:no-underline"
        >
          Sair
        </button>
      </div>
    </Topo>
  );
}
