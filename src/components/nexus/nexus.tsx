import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bell,
  Hash,
  Menu,
  MessageCircle,
  Plus,
  Search,
  Settings,
  Users,
  X,
  ChevronDown,
  LogOut,
  Compass,
  ArrowRight,
  Volume2,
  Megaphone,
  MessagesSquare,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { check, errorText, action, type Row, type Profile } from "@/lib/nexus";
import { Auth } from "./auth";
import { Avatar, Mark, Empty, Loading, Development, ErrorNotice, Modal } from "./shared";
import { Friends } from "./friends";
import { Chat } from "./chat";
import { SettingsView } from "./settings";
import { Notifications, SearchView } from "./discovery";
import { toast } from "sonner";
export type AppData = {
  profile: Profile;
  settings: Row<"user_settings">;
  profiles: Profile[];
  friends: Row<"friendships">[];
  servers: Row<"servers">[];
  members: Row<"server_members">[];
  channels: Row<"channels">[];
  conversations: Row<"conversation_members">[];
  notifications: Row<"notifications">[];
  invites: Row<"server_invites">[];
};
async function loadData(userId: string): Promise<AppData> {
  const [
    profile,
    settings,
    friends,
    servers,
    members,
    channels,
    conversations,
    notifications,
    invites,
  ] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", userId).single(),
    supabase.from("user_settings").select("*").eq("user_id", userId).single(),
    supabase.from("friendships").select("*").order("created_at", { ascending: false }).limit(500),
    supabase.from("servers").select("*").order("created_at").limit(500),
    supabase.from("server_members").select("*").limit(1000),
    supabase.from("channels").select("*").order("position").order("id").limit(1000),
    supabase.from("conversation_members").select("*").limit(1000),
    supabase.from("notifications").select("*").order("created_at", { ascending: false }).limit(100),
    supabase
      .from("server_invites")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(500),
  ]);
  const fs = check(friends);
  const cs = check(conversations);
  const ns = check(notifications);
  const ids = Array.from(
    new Set([
      userId,
      ...fs.flatMap((f) => [f.requester_id, f.addressee_id]),
      ...cs.map((c) => c.user_id),
      ...ns.flatMap((n) => (n.actor_id ? [n.actor_id] : [])),
    ]),
  );
  const ps = check(await supabase.from("profiles").select("*").in("id", ids));
  return {
    profile: check(profile),
    settings: check(settings),
    profiles: ps,
    friends: fs,
    servers: check(servers),
    members: check(members),
    channels: check(channels),
    conversations: cs,
    notifications: ns,
    invites: check(invites),
  };
}
export function Nexus() {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      setReady(true);
    });
    supabase.auth.getUser().then(({ data }) => {
      setUser(data.user);
      setReady(true);
    });
    const end = () => {
      if (sessionStorage.getItem("nexus-session-only"))
        void supabase.auth.signOut({ scope: "local" });
    };
    window.addEventListener("pagehide", end);
    return () => {
      data.subscription.unsubscribe();
      window.removeEventListener("pagehide", end);
    };
  }, []);
  if (!ready) return <Loading />;
  return user ? <Workspace user={user} /> : <Auth />;
}
function Workspace({ user }: { user: User }) {
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: ["workspace", user.id],
    queryFn: () => loadData(user.id),
    staleTime: 15000,
  });
  const [view, setView] = useState("friends");
  const [serverId, setServerId] = useState("");
  const [room, setRoom] = useState<{ id: string; kind: "channel" | "dm" } | null>(null);
  const [mobile, setMobile] = useState(false);
  const [modal, setModal] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const refresh = async () => {
    await qc.invalidateQueries({ queryKey: ["workspace", user.id] });
  };
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const invalidate = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        void refresh();
      }, 180);
    };
    const ch = supabase
      .channel(`personal-${user.id}-${crypto.randomUUID()}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${user.id}`,
        },
        invalidate,
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${user.id}`,
        },
        invalidate,
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") void refresh();
      });
    const focus = () => {
      void refresh();
    };
    window.addEventListener("focus", focus);
    return () => {
      clearTimeout(timer);
      void supabase.removeChannel(ch);
      window.removeEventListener("focus", focus);
    };
  }, [user.id]);
  const d = query.data;
  useEffect(() => {
    if (d) {
      document.documentElement.dataset["theme"] = d.settings.theme;
      document.documentElement.classList.toggle("large-text", d.settings.large_text);
      document.documentElement.classList.toggle("reduce-motion", d.settings.reduced_motion);
    }
  }, [d]);
  async function perform(fn: () => Promise<unknown>) {
    setBusy(true);
    setErr("");
    try {
      await fn();
      await refresh();
      setModal("");
      toast.success("Tudo certo! Alteração salva.");
    } catch (e) {
      setErr(errorText(e));
      toast.error(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  function openView(v: string) {
    setView(v);
    setRoom(null);
    setServerId("");
    setMobile(false);
  }
  function openRoom(id: string, kind: "channel" | "dm") {
    setRoom({ id, kind });
    setView("chat");
    setMobile(false);
  }
  function openServer(id: string) {
    setServerId(id);
    setView("server");
    setRoom(null);
    setMobile(false);
  }
  async function startDm(id: string) {
    try {
      const cid = await action("dm", id);
      await refresh();
      if (cid) openRoom(cid, "dm");
    } catch (e) {
      toast.error(errorText(e));
    }
  }
  if (query.isPending) return <Loading />;
  if (query.error || !d)
    return (
      <div className="invalid-link">
        <h1>Não conseguimos abrir seu espaço.</h1>
        <ErrorNotice message={errorText(query.error)} />
        <button className="btn primary" onClick={() => query.refetch()}>
          Tentar novamente
        </button>
        <button className="btn" onClick={() => supabase.auth.signOut()}>
          Sair
        </button>
      </div>
    );
  const server = d.servers.find((s) => s.id === serverId);
  const isManager = d.members.some(
    (m) => m.server_id === serverId && m.user_id === user.id && m.role !== "member",
  );
  const channel = room?.kind === "channel" ? d.channels.find((c) => c.id === room.id) : undefined;
  const otherId =
    room?.kind === "dm"
      ? d.conversations.find((c) => c.conversation_id === room.id && c.user_id !== user.id)?.user_id
      : undefined;
  const other = d.profiles.find((p) => p.id === otherId);
  const unread = d.notifications.filter((n) => !n.read_at).length;
  const dmIds = Array.from(new Set(d.conversations.map((c) => c.conversation_id)));
  const titles: Record<string, string> = {
    friends: "Amigos",
    notifications: "Notificações",
    settings: "Configurações",
    search: "Pesquisar no NEXUS",
    server: server?.name || "Comunidade",
    chat: channel?.name || other?.display_name || "Conversa",
  };
  return (
    <div className="workspace">
      <aside className={`workspace-nav ${mobile ? "mobile-open" : ""}`}>
        <nav className="server-rail" aria-label="Comunidades">
          <button
            className={`rail-home ${!serverId ? "selected" : ""}`}
            aria-label="Início NEXUS"
            onClick={() => openView("friends")}
          >
            <Mark small />
          </button>
          <span className="rail-divider" />
          {d.servers.map((s) => (
            <button
              className={`server-icon ${serverId === s.id ? "selected" : ""}`}
              key={s.id}
              title={s.name}
              aria-label={`Abrir ${s.name}`}
              onClick={() => openServer(s.id)}
            >
              {s.name.slice(0, 2).toUpperCase()}
            </button>
          ))}
          <button
            className="rail-add"
            aria-label="Criar comunidade"
            onClick={() => {
              setModal("server");
              setMobile(false);
            }}
          >
            <Plus />
          </button>
          <button
            className="rail-explore"
            aria-label="Pesquisar"
            onClick={() => openView("search")}
          >
            <Compass />
          </button>
          <span className="rail-bottom">N</span>
        </nav>
        <aside className="sidebar">
          <header className="sidebar-brand">
            <Mark />
            <button
              aria-label="Fechar navegação"
              className="mobile-only icon-btn"
              onClick={() => setMobile(false)}
            >
              <X />
            </button>
          </header>
          <button className="sidebar-search" onClick={() => openView("search")}>
            <Search size={16} />
            Encontre uma conversa<span>⌕</span>
          </button>
          {!serverId ? (
            <>
              <div className="sidebar-links">
                <button
                  className={view === "friends" ? "active" : ""}
                  onClick={() => openView("friends")}
                >
                  <Users size={20} />
                  Amigos
                </button>
                <button
                  className={view === "notifications" ? "active" : ""}
                  onClick={() => openView("notifications")}
                >
                  <Bell size={20} />
                  Notificações{unread > 0 && <span className="count">{unread}</span>}
                </button>
              </div>
              <div className="section-label">
                MENSAGENS DIRETAS
                <button aria-label="Nova mensagem direta" onClick={() => openView("friends")}>
                  <Plus size={16} />
                </button>
              </div>
              <div className="dm-list">
                {dmIds.map((id) => {
                  const p = d.profiles.find(
                    (p) =>
                      p.id ===
                      d.conversations.find((c) => c.conversation_id === id && c.user_id !== user.id)
                        ?.user_id,
                  );
                  return (
                    <button
                      key={id}
                      className={room?.id === id ? "active" : ""}
                      onClick={() => openRoom(id, "dm")}
                    >
                      <Avatar profile={p} />
                      <span>
                        {p?.display_name || "Conversa"}
                        <small>@{p?.username || "usuário"}</small>
                      </span>
                    </button>
                  );
                })}
                {dmIds.length === 0 && (
                  <p className="sidebar-empty">
                    Boas conversas começam
                    <br />
                    com um olá. Adicione um amigo.
                  </p>
                )}
              </div>
            </>
          ) : (
            <>
              <div className="server-heading">
                <h2>{server?.name}</h2>
                <span className="pill">Comunidade</span>
              </div>
              <button
                className="sidebar-server-overview"
                onClick={() => {
                  setView("server");
                  setRoom(null);
                }}
              >
                Visão geral
                <ChevronDown size={15} />
              </button>
              <div className="section-label">
                CANAIS
                {isManager && (
                  <button aria-label="Criar canal" onClick={() => setModal("channel")}>
                    <Plus size={16} />
                  </button>
                )}
              </div>
              <div className="channel-list">
                {d.channels
                  .filter((c) => c.server_id === serverId)
                  .map((c) => (
                    <button
                      className={room?.id === c.id ? "active" : ""}
                      key={c.id}
                      onClick={() => openRoom(c.id, "channel")}
                    >
                      {c.type === "voice" ? (
                        <Volume2 size={18} />
                      ) : c.type === "announcement" ? (
                        <Megaphone size={18} />
                      ) : c.type === "forum" ? (
                        <MessagesSquare size={18} />
                      ) : (
                        <Hash size={18} />
                      )}
                      <span>{c.name}</span>
                    </button>
                  ))}
              </div>
            </>
          )}
          <div className="sidebar-user">
            <Avatar profile={d.profile} />
            <button className="user-name" onClick={() => openView("settings")}>
              <strong>{d.profile.display_name}</strong>
              <small>@{d.profile.username}</small>
            </button>
            <button
              className="icon-btn"
              aria-label="Configurações"
              onClick={() => openView("settings")}
            >
              <Settings size={19} />
            </button>
          </div>
        </aside>
      </aside>
      {mobile && (
        <button
          className="nav-backdrop"
          aria-label="Fechar menu"
          onClick={() => setMobile(false)}
        />
      )}
      <main className="workspace-main">
        <header className="workspace-header">
          <button
            className="mobile-only icon-btn"
            aria-label="Abrir navegação"
            onClick={() => setMobile(true)}
          >
            <Menu />
          </button>
          <div className="page-title">
            {view === "chat" ? (
              <Hash size={22} />
            ) : view === "friends" ? (
              <Users size={22} />
            ) : view === "notifications" ? (
              <Bell size={22} />
            ) : view === "settings" ? (
              <Settings size={22} />
            ) : (
              <Compass size={22} />
            )}
            <h1>{titles[view]}</h1>
          </div>
          <span className="header-separator" />
          <p className="desktop-only">Seu espaço para conexões reais.</p>
          <div className="header-actions">
            <button
              className="icon-btn"
              aria-label="Pesquisa geral"
              onClick={() => openView("search")}
            >
              <Search size={20} />
            </button>
            <button
              className="icon-btn notification-icon"
              aria-label="Abrir notificações"
              onClick={() => openView("notifications")}
            >
              <Bell size={20} />
              {unread > 0 && <i />}
            </button>
          </div>
        </header>
        <div className={`workspace-content ${view === "chat" ? "chat-content" : ""}`}>
          {view === "friends" && <Friends data={d} refresh={refresh} startDm={startDm} />}{" "}
          {view === "notifications" && (
            <Notifications data={d} refresh={refresh} openServer={openServer} />
          )}{" "}
          {view === "settings" && <SettingsView data={d} user={user} refresh={refresh} />}{" "}
          {view === "search" && (
            <SearchView data={d} startDm={startDm} openServer={openServer} openRoom={openRoom} />
          )}{" "}
          {view === "chat" && room && (
            <Chat
              key={room.id}
              userId={user.id}
              room={room}
              channel={channel}
              other={other}
              manager={isManager}
            />
          )}
          {view === "server" && server && (
            <div className="server-page">
              <div className="community-cover">
                <span className="eyebrow">SEU ESPAÇO COMPARTILHADO</span>
                <h2>{server.name}</h2>
                <p>{server.description || "Uma comunidade, muitas possibilidades."}</p>
              </div>
              <div className="server-tools">
                {isManager && (
                  <>
                    <button className="btn primary" onClick={() => setModal("invite")}>
                      <Users size={18} />
                      Convidar pessoa
                    </button>
                    <button className="btn" onClick={() => setModal("channel")}>
                      <Plus size={18} />
                      Criar canal
                    </button>
                  </>
                )}
                <button
                  className="btn danger"
                  onClick={() =>
                    setModal(server.owner_id === user.id ? "delete-server" : "leave-server")
                  }
                >
                  {server.owner_id === user.id ? "Excluir comunidade" : "Sair da comunidade"}
                </button>
              </div>
              <div className="channels-grid">
                {d.channels
                  .filter((c) => c.server_id === serverId)
                  .map((c) => (
                    <div className="channel-card" key={c.id}>
                      <button onClick={() => openRoom(c.id, "channel")}>
                        <Hash />
                        <h3>{c.name}</h3>
                        <p>
                          {c.topic ||
                            {
                              text: "Comece uma conversa.",
                              announcement: "Novidades dos administradores.",
                              forum: "Ideias com espaço para discussão.",
                              voice: "Sala de voz não habilitada.",
                            }[c.type]}
                        </p>
                        <ArrowRight size={18} />
                      </button>
                      {isManager && (
                        <button
                          className="text-button danger-text"
                          onClick={() => {
                            setRoom({ id: c.id, kind: "channel" });
                            setModal("delete-channel");
                          }}
                        >
                          Excluir canal
                        </button>
                      )}
                    </div>
                  ))}
              </div>
              <Development />
            </div>
          )}
        </div>
      </main>
      {modal && (
        <Modal
          title={
            modal === "server"
              ? "Crie sua comunidade"
              : modal === "channel"
                ? "Um novo canal"
                : modal === "invite"
                  ? "Convide para sua comunidade"
                  : "Confirmar ação"
          }
          description={
            modal === "invite"
              ? "O convite aparecerá nas notificações do usuário."
              : "As alterações são persistentes no seu espaço."
          }
          onClose={() => {
            setModal("");
            setErr("");
          }}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              void perform(async () => {
                if (modal === "server") {
                  const id = await action("create_server", null, {
                    name: String(f.get("name")),
                    description: String(f.get("description")),
                  });
                  if (id) openServer(id);
                } else if (modal === "invite") {
                  await action("invite", serverId, { username: String(f.get("username")) });
                } else if (modal === "channel") {
                  check(
                    await supabase
                      .from("channels")
                      .insert({
                        server_id: serverId,
                        name: String(f.get("name")).trim(),
                        topic: String(f.get("description")),
                        type: String(f.get("type")),
                      }),
                  );
                } else if (modal === "delete-server") {
                  check(await supabase.from("servers").delete().eq("id", serverId));
                  openView("friends");
                } else if (modal === "leave-server") {
                  await action("leave_server", serverId);
                  openView("friends");
                } else if (modal === "delete-channel" && room) {
                  check(await supabase.from("channels").delete().eq("id", room.id));
                  setRoom(null);
                  setView("server");
                }
              });
            }}
          >
            {(modal === "server" || modal === "channel") && (
              <>
                <label className="field">
                  Nome
                  <input
                    name="name"
                    required
                    minLength={2}
                    maxLength={60}
                    placeholder={
                      modal === "server" ? "O nome do seu universo" : "Ex.: ideias-e-projetos"
                    }
                  />
                </label>
                <label className="field">
                  {modal === "server" ? "Descrição" : "Assunto"}
                  <textarea
                    name="description"
                    maxLength={500}
                    placeholder="Conte o que acontece por aqui"
                  />
                </label>
                {modal === "channel" && <ChannelType />}
              </>
            )}
            {modal === "invite" && (
              <label className="field">
                Username exato
                <input name="username" required placeholder="username" maxLength={24} />
              </label>
            )}
            {modal.startsWith("delete") && (
              <p className="confirm-warning">
                Esta ação remove permanentemente o espaço selecionado e suas mensagens. Não pode ser
                desfeita.
              </p>
            )}
            {modal === "leave-server" && <p>Você perderá acesso aos canais desta comunidade.</p>}
            <ErrorNotice message={err} />
            <button className="btn primary" disabled={busy}>
              {busy
                ? "Salvando…"
                : modal === "invite"
                  ? "Enviar convite"
                  : modal.startsWith("delete")
                    ? "Excluir permanentemente"
                    : modal === "leave-server"
                      ? "Sair da comunidade"
                      : "Criar"}
            </button>
          </form>
        </Modal>
      )}
    </div>
  );
}
import { Choice } from "./shared";
function ChannelType() {
  const [type, setType] = useState("text");
  return (
    <>
      <Choice
        label="Tipo de canal"
        value={type}
        onChange={setType}
        options={[
          { value: "text", label: "Texto" },
          { value: "announcement", label: "Anúncios" },
          { value: "forum", label: "Fórum" },
          { value: "voice", label: "Voz (não habilitada)" },
        ]}
      />
      <input type="hidden" name="type" value={type} />
    </>
  );
}
