import { CreateGameForm } from "@/components/booking/create-game-form";
import { PageTopbar } from "@/components/booking/page-topbar";

export default function NewGamePage() {
  return (
    <div className="v1-scroll">
      <PageTopbar title="Create game" backHref="/app" />
      <CreateGameForm />
    </div>
  );
}
