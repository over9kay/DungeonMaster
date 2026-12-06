import DOMPurify from "dompurify";
import type { ComponentChildren } from "preact";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { ChatItem } from "../../shared/protocol.ts";
import { pointFor } from "../../shared/goBack.ts";
import { secretRollText } from "../dice.ts";
import { gmHtml } from "../markdown.ts";
import type { UiState } from "../store.ts";
import { gameWords } from "../words.ts";
import { GoBack } from "./GoBack.tsx";
import { RollCard } from "./RollCard.tsx";

function renderMarkdown(text: string): string {
  return DOMPurify.sanitize(gmHtml(text));
}

function GmMessage({ item, back }: { item: Extract<ChatItem, { kind: "gm" }>; back?: ComponentChildren }) {
  const html = useMemo(() => renderMarkdown(item.text), [item.text]);
  return (
    <article class={`msg msg-gm ${item.done ? "" : "is-writing"}`}>
      <div class="msg-who">GM {back}</div>
      <div class="msg-body prose" dangerouslySetInnerHTML={{ __html: html }} />
    </article>
  );
}

export function Chat({
  state,
  onZoom,
  onGoBack,
  top,
}: {
  state: UiState;
  onZoom: (id: string) => void;
  onGoBack: (id: string) => void;
  /** Shown stuck to the top of the story (the fight's one-line summary in a narrow window). */
  top?: ComponentChildren;
}) {
  /** The message whose "go back?" question is showing. */
  const [asking, setAsking] = useState<string | null>(null);
  const backFor = (item: ChatItem) =>
    pointFor(state.chat, state.points, item.id) === null ? null : (
      <GoBack
        asking={asking === item.id}
        players={item.kind === "players"}
        busy={state.busy}
        onAsk={() => setAsking(item.id)}
        onCancel={() => setAsking(null)}
        onGo={() => {
          setAsking(null);
          onGoBack(item.id);
        }}
      />
    );
  const box = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  const lastItem = state.chat.at(-1);
  const thinking = state.busy && !(lastItem?.kind === "gm" && !lastItem.done);

  // Follow the newest text unless the players scrolled up to re-read something.
  useEffect(() => {
    const el = box.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  });

  return (
    <div
      class="chat"
      ref={box}
      onScroll={() => {
        const el = box.current!;
        stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
      }}
    >
      {top && <div class="chat-top">{top}</div>}
      {state.chat.length === 0 && !state.busy && <p class="chat-empty">The table is set. Say what your {gameWords(state).characters} do.</p>}
      {state.chat.map((item) => {
        if (item.kind === "gm") return <GmMessage item={item} key={item.id} back={backFor(item)} />;
        if (item.kind === "players") {
          return (
            <article class="msg msg-players" key={item.id}>
              {item.entries.map((e) => (
                <p key={e.laneId}>
                  <span class="msg-who">{e.label}</span> {e.text}
                  {e.rolls && e.rolls.length > 0 && (
                    <span class="msg-rolls">
                      {e.rolls.map((r) => (
                        <RollCard roll={r} size="chip" dice={state.dice ?? undefined} key={r.id} />
                      ))}
                    </span>
                  )}
                </p>
              ))}
              {backFor(item)}
            </article>
          );
        }
        if (item.kind === "picture") {
          return (
            <figure class="msg msg-picture" key={item.id}>
              <button type="button" class="picture-button" onClick={() => onZoom(item.id)} aria-label={`Enlarge picture: ${item.caption}`}>
                <img
                  src={item.url}
                  alt={item.caption}
                  onLoad={() => {
                    // A picture gets its height only once loaded: follow it down like new text.
                    const el = box.current;
                    if (el && stick.current) el.scrollTop = el.scrollHeight;
                  }}
                />
              </button>
              <figcaption>{item.caption}</figcaption>
            </figure>
          );
        }
        if (item.kind === "roll") {
          const r = item.roll;
          // A secret roll: only the GM knows it. Nothing of it is shown: no label, no dice, no total.
          if (r.secret) {
            return (
              <article class="msg msg-roll is-secret" key={item.id}>
                <p class="roll-secret">
                  <span aria-hidden="true">🎲</span> {secretRollText}
                </p>
              </article>
            );
          }
          return (
            <article class="msg msg-roll" key={item.id}>
              <div class="msg-who">
                GM{r.label ? ` · ${r.label}` : ""}
              </div>
              <RollCard roll={{ ...r, label: "" }} size="big" dice={state.dice ?? undefined} />
              <p class="msg-roll-text">{r.text}</p>
            </article>
          );
        }
        return (
          <p class={`msg msg-notice is-${item.level}`} key={item.id} role={item.level === "error" ? "alert" : "status"}>
            {item.text}
          </p>
        );
      })}
      {thinking && (
        <p class="thinking" role="status">
          The GM is thinking<span class="dots" aria-hidden="true" />
        </p>
      )}
    </div>
  );
}
