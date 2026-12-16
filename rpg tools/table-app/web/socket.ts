import type { ClientMsg, ServerMsg } from "../shared/protocol.ts";

/** One WebSocket to the table server that reconnects by itself. */
export function connect(onMessage: (msg: ServerMsg) => void, onStatus: (online: boolean) => void) {
  let ws: WebSocket | null = null;

  const open = () => {
    // A guest's page comes over https through the door, and so must its socket.
    ws = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/ws`);
    ws.onopen = () => onStatus(true);
    ws.onmessage = (ev) => {
      try {
        onMessage(JSON.parse(String(ev.data)));
      } catch {
        // ignore anything that is not a table message
      }
    };
    ws.onclose = () => {
      onStatus(false);
      setTimeout(open, 2000);
    };
  };
  open();

  return {
    send(msg: ClientMsg): boolean {
      if (ws?.readyState !== WebSocket.OPEN) return false;
      ws.send(JSON.stringify(msg));
      return true;
    },
  };
}
