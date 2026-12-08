import { useUltron } from "../../lib/store";
import { Composer } from "../chat/Composer";
import { Transcript } from "../chat/Transcript";
import { Welcome } from "../chat/Welcome";

export function ConsoleView() {
  const { send, stop, conversations, activeId } = useUltron();
  const conv = conversations.find((c) => c.id === activeId);
  const hasThread = Boolean(conv && conv.messages.length > 0);

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      {hasThread ? <Transcript /> : <Welcome onPick={send} />}
      <Composer onSend={send} onStop={stop} />
    </div>
  );
}
