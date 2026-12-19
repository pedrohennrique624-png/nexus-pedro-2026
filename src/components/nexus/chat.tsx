import { useEffect, useRef, useState } from "react";
import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Hash,
  MessageCircle,
  Paperclip,
  Send,
  Pencil,
  Trash2,
  Reply,
  X,
  MessagesSquare,
  Plus,
  ArrowLeft,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import {
  check,
  errorText,
  upload,
  signedUrl,
  validateMessage,
  dateLabel,
  type Row,
  type Profile,
} from "@/lib/nexus";
import { Avatar, Empty, ErrorNotice, Development, Loading } from "./shared";
import { toast } from "sonner";
export function Chat({
  userId,
  room,
  channel,
  other,
  manager,
}: {
  userId: string;
  room: { id: string; kind: "channel" | "dm" };
  channel: Row<"channels"> | undefined;
  other: Profile | undefined;
  manager: boolean;
}) {
  const qc = useQueryClient();
  const [content, setContent] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [reply, setReply] = useState<Row<"messages"> | null>(null);
  const [edit, setEdit] = useState<Row<"messages"> | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [topic, setTopic] = useState<Row<"forum_topics"> | null>(null);
  const [topicName, setTopicName] = useState("");
  const bottom = useRef<HTMLDivElement>(null);
  const key = ["messages", room.id, topic?.id ?? ""];
  const topics = useQuery({
    queryKey: ["topics", room.id],
    enabled: channel?.type === "forum",
    queryFn: async () =>
      check(
        await supabase
          .from("forum_topics")
          .select("*")
          .eq("channel_id", room.id)
          .order("created_at", { ascending: false })
          .limit(100),
      ),
  });
  const messages = useInfiniteQuery({
    queryKey: key,
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam }) => {
      let q = supabase
        .from("messages")
        .select("*")
        .eq(room.kind === "channel" ? "channel_id" : "conversation_id", room.id)
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .limit(50);
      if (topic) q = q.eq("topic_id", topic.id);
      else q = q.is("topic_id", null);
      if (pageParam) q = q.lt("created_at", pageParam);
      const rows = check(await q);
      const ids = Array.from(new Set(rows.map((m) => m.author_id)));
      const profiles = ids.length
        ? check(await supabase.from("profiles").select("*").in("id", ids))
        : [];
      return { rows, profiles };
    },
    getNextPageParam: (last) =>
      last.rows.length === 50 ? last.rows.at(-1)?.created_at : undefined,
    enabled: channel?.type !== "voice" && (channel?.type !== "forum" || !!topic),
  });
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const invalidate = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        void qc.invalidateQueries({ queryKey: ["messages", room.id] });
        void qc.invalidateQueries({ queryKey: ["topics", room.id] });
      }, 120);
    };
    const ch = supabase
      .channel(`room-${room.id}-${crypto.randomUUID()}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `${room.kind === "channel" ? "channel_id" : "conversation_id"}=eq.${room.id}`,
        },
        invalidate,
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "messages",
          filter: `${room.kind === "channel" ? "channel_id" : "conversation_id"}=eq.${room.id}`,
        },
        invalidate,
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") invalidate();
        if (status === "CHANNEL_ERROR")
          setError("A conexão ao vivo falhou. Use Atualizar para carregar novas mensagens.");
      });
    return () => {
      clearTimeout(timer);
      void supabase.removeChannel(ch);
    };
  }, [room.id, room.kind, qc]);
  const rows = (messages.data?.pages.flatMap((p) => p.rows) ?? []).slice().reverse();
  const profiles = messages.data?.pages.flatMap((p) => p.profiles) ?? [];
  useEffect(() => {
    if (!messages.isFetchingNextPage) bottom.current?.scrollIntoView({ behavior: "instant" });
  }, [rows.length]);
  async function send() {
    setError("");
    const invalid = validateMessage(content, !!file);
    if (invalid) {
      setError(invalid);
      return;
    }
    setBusy(true);
    let path: string | null = null;
    try {
      if (edit) {
        check(
          await supabase.from("messages").update({ content: content.trim() }).eq("id", edit.id),
        );
        setEdit(null);
      } else {
        if (file) path = await upload(file, userId);
        check(
          await supabase
            .from("messages")
            .insert({
              author_id: userId,
              channel_id: room.kind === "channel" ? room.id : null,
              conversation_id: room.kind === "dm" ? room.id : null,
              topic_id: topic?.id ?? null,
              content: content.trim(),
              attachment:
                path && file ? { path, name: file.name, size: file.size, type: file.type } : null,
              reply_to_id: reply?.id ?? null,
            }),
        );
      }
      setContent("");
      setFile(null);
      setReply(null);
      await qc.invalidateQueries({ queryKey: ["messages", room.id] });
    } catch (e) {
      if (path) await supabase.storage.from("nexus-files").remove([path]);
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  async function remove(id: string) {
    try {
      check(
        await supabase
          .from("messages")
          .update({ deleted_at: new Date().toISOString() })
          .eq("id", id),
      );
      await qc.invalidateQueries({ queryKey: ["messages", room.id] });
    } catch (e) {
      toast.error(errorText(e));
    }
  }
  if (channel?.type === "voice")
    return (
      <div className="voice-page">
        <Empty
          icon={<MessagesSquare />}
          title="Um espaço para sua voz."
          description="Esta sala está registrada na comunidade. Chamadas de voz e vídeo ainda não estão habilitadas."
        />
        <Development />
      </div>
    );
  if (channel?.type === "forum" && !topic)
    return (
      <div className="forum-page">
        <div className="section-intro">
          <span className="eyebrow">IDEIAS QUE MERECEM ESPAÇO</span>
          <h2>Abra uma discussão.</h2>
          <p>{channel.topic || "Crie tópicos e mantenha cada conversa organizada."}</p>
        </div>
        <form
          className="search-form"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError("");
            try {
              const t = check(
                await supabase
                  .from("forum_topics")
                  .insert({ channel_id: room.id, author_id: userId, title: topicName.trim() })
                  .select()
                  .single(),
              );
              setTopic(t);
              setTopicName("");
              void qc.invalidateQueries({ queryKey: ["topics", room.id] });
            } catch (err) {
              setError(errorText(err));
            } finally {
              setBusy(false);
            }
          }}
        >
          <input
            aria-label="Título do tópico"
            value={topicName}
            onChange={(e) => setTopicName(e.target.value)}
            placeholder="Qual é a sua ideia?"
            required
            minLength={3}
            maxLength={120}
          />
          <button className="btn primary" disabled={busy}>
            <Plus size={18} />
            Criar tópico
          </button>
        </form>
        <ErrorNotice message={error} />
        {topics.isPending ? (
          <Loading />
        ) : topics.error ? (
          <ErrorNotice message={errorText(topics.error)} />
        ) : topics.data?.length ? (
          <div className="topic-list">
            {topics.data.map((t) => (
              <button key={t.id} onClick={() => setTopic(t)}>
                <MessagesSquare />
                <span>
                  <strong>{t.title}</strong>
                  <small>{dateLabel(t.created_at)}</small>
                </span>
              </button>
            ))}
          </div>
        ) : (
          <Empty
            icon={<MessagesSquare />}
            title="A primeira ideia pode ser sua."
            description="Crie um tópico para começar a discussão."
          />
        )}
      </div>
    );
  const readonly = channel?.type === "announcement" && !manager;
  return (
    <div className="chat-panel">
      {topic && (
        <button
          className="topic-back"
          onClick={() => {
            setTopic(null);
            setContent("");
            setEdit(null);
            setReply(null);
          }}
        >
          <ArrowLeft size={16} />
          Todos os tópicos<span>{topic.title}</span>
        </button>
      )}
      <div className="message-scroll">
        {messages.hasNextPage && (
          <button
            className="btn older"
            disabled={messages.isFetchingNextPage}
            onClick={() => messages.fetchNextPage()}
          >
            {messages.isFetchingNextPage ? "Carregando…" : "Carregar mensagens anteriores"}
          </button>
        )}
        {messages.isPending ? (
          <Loading />
        ) : messages.error ? (
          <ErrorNotice message={errorText(messages.error)} />
        ) : rows.length === 0 ? (
          <Empty
            icon={room.kind === "dm" ? <MessageCircle /> : <Hash />}
            title={
              room.kind === "dm"
                ? `Diga olá para ${other?.display_name || "seu amigo"}.`
                : `Este é o começo de #${channel?.name || "uma conversa"}.`
            }
            description={
              channel?.topic || "Todas as boas conversas começam com uma primeira mensagem."
            }
          />
        ) : (
          rows.map((m) => {
            const p = profiles.find((p) => p.id === m.author_id);
            const referenced = rows.find((r) => r.id === m.reply_to_id);
            return (
              <article className={`message ${m.deleted_at ? "deleted" : ""}`} key={m.id}>
                <Avatar profile={p} />
                <div className="message-body">
                  <div className="message-meta">
                    <strong>{p?.display_name || "Usuário"}</strong>
                    <time dateTime={m.created_at}>{dateLabel(m.created_at)}</time>
                    {m.edited_at && !m.deleted_at && <small>editada</small>}
                  </div>
                  {m.deleted_at ? (
                    <p className="deleted-text">Mensagem apagada.</p>
                  ) : (
                    <>
                      {m.reply_to_id && (
                        <div className="reply-preview">
                          <Reply size={13} />
                          {referenced?.deleted_at
                            ? "Mensagem apagada"
                            : referenced?.content || "Resposta a uma mensagem anterior"}
                        </div>
                      )}
                      <p>{m.content}</p>
                      {m.attachment && <Attachment data={m.attachment} />}
                      <div className="message-actions">
                        {!readonly && (
                          <button
                            aria-label="Responder mensagem"
                            onClick={() => {
                              setReply(m);
                              setEdit(null);
                            }}
                          >
                            <Reply size={15} />
                          </button>
                        )}
                        {m.author_id === userId && (
                          <>
                            <button
                              aria-label="Editar mensagem"
                              onClick={() => {
                                setEdit(m);
                                setContent(m.content);
                                setReply(null);
                                setFile(null);
                              }}
                            >
                              <Pencil size={15} />
                            </button>
                            <button aria-label="Apagar mensagem" onClick={() => remove(m.id)}>
                              <Trash2 size={15} />
                            </button>
                          </>
                        )}
                      </div>
                    </>
                  )}
                </div>
              </article>
            );
          })
        )}
        <div ref={bottom} />
      </div>
      <div className="composer-area">
        <ErrorNotice message={error} />
        {error && (
          <button className="text-button" onClick={() => messages.refetch()}>
            Atualizar mensagens
          </button>
        )}
        {readonly ? (
          <div className="readonly">
            Somente administradores podem publicar neste canal de anúncios.
          </div>
        ) : (
          <>
            {(reply || edit || file) && (
              <div className="composer-context">
                <span>
                  {edit
                    ? "Editando mensagem"
                    : reply
                      ? `Respondendo: ${reply.content.slice(0, 80)}`
                      : file?.name}
                </span>
                <button
                  className="icon-btn"
                  aria-label="Cancelar edição ou resposta"
                  onClick={() => {
                    if (edit) setContent("");
                    setEdit(null);
                    setReply(null);
                    setFile(null);
                  }}
                >
                  <X size={16} />
                </button>
              </div>
            )}
            <form
              className="composer"
              onSubmit={(e) => {
                e.preventDefault();
                void send();
              }}
            >
              {!edit && (
                <label className="attachment-button" title="Anexar arquivo">
                  <Paperclip size={22} />
                  <input
                    aria-label="Anexar arquivo"
                    type="file"
                    accept="image/jpeg,image/png,image/webp,application/pdf,text/plain"
                    onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                  />
                </label>
              )}
              <textarea
                aria-label="Mensagem"
                placeholder={`Mensagem para ${room.kind === "dm" ? other?.display_name || "seu amigo" : "#" + channel?.name}`}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                maxLength={4000}
                rows={1}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    if (!busy) void send();
                  }
                }}
              />
              <button
                className="send-btn"
                aria-label={edit ? "Salvar mensagem" : "Enviar mensagem"}
                disabled={busy || (!content.trim() && !file)}
              >
                <Send size={20} />
              </button>
            </form>
            <div className="composer-hint">
              <span>Enter para enviar · Shift + Enter para nova linha</span>
              <span>Arquivos até 10 MB</span>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
import type { Json } from "@/integrations/supabase/types";
function Attachment({ data }: { data: Json }) {
  const [url, setUrl] = useState("");
  if (!data || typeof data !== "object" || Array.isArray(data)) return null;
  const path = String(data["path"] ?? "");
  const name = String(data["name"] ?? "Anexo");
  return (
    <button
      className="attachment-link"
      onClick={async () => {
        try {
          const link = url || (await signedUrl(path));
          setUrl(link);
          window.open(link, "_blank", "noopener,noreferrer");
        } catch (e) {
          toast.error(errorText(e));
        }
      }}
    >
      <Paperclip size={15} />
      {name}
      <span>Abrir arquivo</span>
    </button>
  );
}
