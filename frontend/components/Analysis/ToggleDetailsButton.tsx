import { Button } from "@/components/ui/button";

interface ToggleDetailsButtonProps {
  showDetails: boolean;
  onToggle: () => void;
}

export const ToggleDetailsButton = ({
  showDetails,
  onToggle,
}: ToggleDetailsButtonProps) => {
  return (
    <div className="my-8 px-margem">
      <Button
        onClick={onToggle}
        aria-expanded={showDetails}
        aria-controls="analise-completa"
        variant={showDetails ? "outline" : "default"}
        className="min-h-14 w-full px-8 text-lg sm:w-auto"
      >
        {showDetails ? "Ocultar análise completa" : "Ver análise completa"}
      </Button>
    </div>
  );
};
