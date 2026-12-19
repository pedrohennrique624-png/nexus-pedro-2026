import { useState } from "react";
import {
  Bell,
  Search,
  UserPlus,
  Check,
  Users,
  Hash,
  MessageCircle,
  ArrowRight,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { action, check, errorText, dateLabel, type Profile, type Row } from "@/lib/nexus";
import type { AppData } from "./nexus";
import { Avatar, Empty, ErrorNotice } from "./shared";
import { toast } from "sonner";
export function Notifications({
  data,
  refresh,
  openServer,
}: {
  data: AppData;
  refresh: () => Promise<void>;
  openServer: (id: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function run(fn: () => Promise<unknown>) {
    setBusy(true);
    setError("");
    try {
      await fn();
      await refresh();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  const labels: Record<string, string> = {
    friend_request: "enviou um pedido de amizade.",
    friend_accepted: "aceitou seu pedido de amizade.",
    server_invite: "convidou você para uma comunidade.",
  };
  return (
    <div className="notifications-page">
      <div className="section-intro">
        <span className="eyebrow">FIQUE POR DENTRO</span>
        <h2>Suas conexões, em dia.</h2>
        <p>Pedidos e convites reais, reunidos em um só lugar.</p>
      </div>
      <button
        className="btn"
        disabled={busy || !data.notifications.some((n) => !n.read_at)}
        onClick={() =>
          run(async () =>
            check(
              await supabase
                .from("notifications")
                .update({ read_at: new Date().toISOString() })
                .eq("user_id", data.profile.id)
                .is("read_at", null),
            ),
          )
        }
      >
        <Check size={17} />
        Marcar todas como lidas
      </button>
      <ErrorNotice message={error} />
      {data.notifications.length === 0 ? (
        <Empty
          icon={<Bell />}
          title="Tudo tranquilo por aqui."
          description="Novos pedidos de amizade e convites aparecerão aqui."
        />
      ) : (
        <div className="notification-list">
          {data.notifications.map((n) => {
            const p = data.profiles.find((p) => p.id === n.actor_id);
            const friend = data.friends.find(
              (f) =>
                f.id === n.entity_id &&
                f.status === "pending" &&
                f.addressee_id === data.profile.id,
            );
            const invite = data.invites.find((i) => i.id === n.entity_id && i.status === "pending");
            return (
              <article className={`notification-row ${!n.read_at ? "unread" : ""}`} key={n.id}>
                <Avatar profile={p} />
                <div>
                  <p>
                    <strong>{p?.display_name || "Uma conexão"}</strong>{" "}
                    {labels[n.type] || "enviou uma atualização."}
                  </p>
                  <small>{dateLabel(n.created_at)}</small>
                  <div className="notification-actions">
                    {friend && (
                      <>
                        <button
                          className="btn primary"
                          disabled={busy}
                          onClick={() => run(() => action("accept_friend", friend.id))}
                        >
                          Aceitar amizade
                        </button>
                        <button
                          className="btn"
                          disabled={busy}
                          onClick={() => run(() => action("decline_friend", friend.id))}
                        >
                          Recusar
                        </button>
                      </>
                    )}
                    {invite && (
                      <>
                        <button
                          className="btn primary"
                          disabled={busy}
                          onClick={() =>
                            run(async () => {
                              const id = await action("accept_invite", invite.id);
                              if (id) openServer(id);
                            })
                          }
                        >
                          Aceitar convite
                        </button>
                        <button
                          className="btn"
                          disabled={busy}
                          onClick={() => run(() => action("decline_invite", invite.id))}
                        >
                          Recusar
                        </button>
                      </>
                    )}
                    {!n.read_at && (
                      <button
                        className="text-button"
                        disabled={busy}
                        onClick={() =>
                          run(async () =>
                            check(
                              await supabase
                                .from("notifications")
                                .update({ read_at: new Date().toISOString() })
                                .eq("id", n.id),
                            ),
                          )
                        }
                      >
                        Marcar como lida
                      </button>
                    )}
                  </div>
                </div>
                {!n.read_at && <span className="unread-dot" />}
              </article>
            );
          })}
        </div>
      )}
      <p className="settings-description">Exibindo as 100 notificações mais recentes.</p>
    </div>
  );
}
export function SearchView({
  data,
  startDm,
  openServer,
  openRoom,
}: {
  data: AppData;
  startDm: (id: string) => Promise<void>;
  openServer: (id: string) => void;
  openRoom: (id: string, kind: "channel" | "dm") => void;
}) {
  const [q, setQ] = useState("");
  const [searched, setSearched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [people, setPeople] = useState<Profile[]>([]);
  const [messages, setMessages] = useState<Row<"messages">[]>([]);
  const [term, setTerm] = useState("");
  async function search() {
    setBusy(true);
    setError("");
    try {
      const term = q.trim().replace(/[%_\\]/g, "");
      if (!term) throw new Error("Digite algo para pesquisar.");
      setTerm(term);
      const [p, m] = await Promise.all([
        supabase
          .from("profiles")
          .select("*")
          .ilike("username", `%${term.replace(/[^a-z0-9]/gi, "")}%`)
          .order("username")
          .limit(30),
        supabase
          .from("messages")
          .select("*")
          .eq("author_id", data.profile.id)
          .is("deleted_at", null)
          .ilike("content", `%${term}%`)
          .order("created_at", { ascending: false })
          .limit(30),
      ]);
      setPeople(check(p));
      setMessages(check(m));
      setSearched(true);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  const servers = data.servers.filter((s) => s.name.toLowerCase().includes(term.toLowerCase()));
  const channels = data.channels.filter((c) => c.name.toLowerCase().includes(term.toLowerCase()));
  return (
    <div className="search-page">
      <div className="section-intro">
        <span className="eyebrow">ENCONTRE SUA PRÓXIMA CONEXÃO</span>
        <h2>Explore seu universo.</h2>
        <p>Usuários, suas comunidades, canais e mensagens que você escreveu.</p>
      </div>
      <form
        className="search-form"
        onSubmit={(e) => {
          e.preventDefault();
          void search();
        }}
      >
        <Search size={20} />
        <input
          aria-label="Pesquisar no NEXUS"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          required
          maxLength={80}
          placeholder="O que você está procurando?"
        />
        <button className="btn primary" disabled={busy}>
          {busy ? "Pesquisando…" : "Pesquisar"}
        </button>
      </form>
      <ErrorNotice message={error} />
      {!searched ? (
        <Empty
          icon={<Search />}
          title="O que vamos encontrar?"
          description="A pesquisa respeita suas permissões. Só você e os membros têm acesso às conversas."
        />
      ) : (
        <div className="search-results">
          <h3>
            Usuários <span>{people.length}</span>
          </h3>
          {people.length === 0 && <p>Nenhum usuário encontrado.</p>}
          {people.map((p) => (
            <div className="person-row" key={p.id}>
              <Avatar profile={p} />
              <div className="person-name">
                <strong>{p.display_name}</strong>
                <span>@{p.username}</span>
                {p.bio && <small>{p.bio}</small>}
              </div>
              {p.id !== data.profile.id &&
                (data.friends.some(
                  (f) =>
                    f.status === "accepted" && (f.requester_id === p.id || f.addressee_id === p.id),
                ) ? (
                  <button className="btn" onClick={() => startDm(p.id)}>
                    <MessageCircle size={17} />
                    Conversar
                  </button>
                ) : (
                  <button
                    className="btn"
                    disabled={
                      busy ||
                      data.friends.some((f) => f.requester_id === p.id || f.addressee_id === p.id)
                    }
                    onClick={async () => {
                      setBusy(true);
                      try {
                        await action("friend_request", p.id);
                        toast.success("Pedido enviado.");
                      } catch (e) {
                        setError(errorText(e));
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    <UserPlus size={17} />
                    Adicionar
                  </button>
                ))}
            </div>
          ))}
          <h3>Comunidades e canais</h3>
          {servers.length === 0 && channels.length === 0 && (
            <p>Nenhum resultado nos espaços dos quais você participa.</p>
          )}
          {servers.map((s) => (
            <button className="search-result" key={s.id} onClick={() => openServer(s.id)}>
              <Users />
              <span>
                {s.name}
                <small>Comunidade</small>
              </span>
              <ArrowRight size={17} />
            </button>
          ))}
          {channels.map((c) => (
            <button
              className="search-result"
              key={c.id}
              onClick={() => {
                openServer(c.server_id);
                openRoom(c.id, "channel");
              }}
            >
              <Hash />
              <span>
                {c.name}
                <small>{data.servers.find((s) => s.id === c.server_id)?.name}</small>
              </span>
              <ArrowRight size={17} />
            </button>
          ))}
          <h3>
            Suas mensagens <span>{messages.length}</span>
          </h3>
          {messages.length === 0 && <p>Nenhuma mensagem sua encontrada.</p>}
          {messages.map((m) => (
            <button
              className="search-result"
              key={m.id}
              onClick={() => {
                if (m.channel_id) {
                  const channel = data.channels.find((c) => c.id === m.channel_id);
                  if (channel) openServer(channel.server_id);
                  openRoom(m.channel_id, "channel");
                } else if (m.conversation_id) openRoom(m.conversation_id, "dm");
              }}
            >
              <MessageCircle />
              <span>
                {m.content}
                <small>{dateLabel(m.created_at)}</small>
              </span>
              <ArrowRight size={17} />
            </button>
          ))}
          <p className="settings-description">
            Até 30 usuários e 30 mensagens por pesquisa. Refine os termos para encontrar mais.
          </p>
        </div>
      )}
    </div>
  );
}
