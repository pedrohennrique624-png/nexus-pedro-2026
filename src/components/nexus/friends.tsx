import { useState } from "react";
import { MessageCircle, Search, UserPlus, Users, Check, X, ArrowRight } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { action, check, errorText, normalizeUsername, type Profile } from "@/lib/nexus";
import type { AppData } from "./nexus";
import { Avatar, Empty, Development, ErrorNotice } from "./shared";
import { toast } from "sonner";
export function Friends({
  data,
  refresh,
  startDm,
}: {
  data: AppData;
  refresh: () => Promise<void>;
  startDm: (id: string) => Promise<void>;
}) {
  const [tab, setTab] = useState("all");
  const [search, setSearch] = useState("");
  const [results, setResults] = useState<Profile[]>([]);
  const [searched, setSearched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const uid = data.profile.id;
  const pending = data.friends.filter((f) => f.status === "pending");
  const accepted = data.friends.filter((f) => f.status === "accepted");
  async function run(name: string, id: string) {
    setBusy(true);
    setError("");
    try {
      await action(name, id);
      await refresh();
      toast.success(
        name === "friend_request" ? "Pedido de amizade enviado." : "Amizade atualizada.",
      );
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  async function find() {
    setBusy(true);
    setError("");
    try {
      const q = normalizeUsername(search).replace(/[^a-z0-9_]/g, "");
      if (!q) throw new Error("Digite um username para pesquisar.");
      setResults(
        check(
          await supabase
            .from("profiles")
            .select("*")
            .ilike("username", `%${q}%`)
            .neq("id", uid)
            .order("username")
            .limit(30),
        ),
      );
      setSearched(true);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="friends-page">
      <div className="content-tabs">
        <button className={tab === "all" ? "active" : ""} onClick={() => setTab("all")}>
          Todos {accepted.length > 0 && <span>{accepted.length}</span>}
        </button>
        <button className={tab === "pending" ? "active" : ""} onClick={() => setTab("pending")}>
          Pendentes {pending.length > 0 && <span>{pending.length}</span>}
        </button>
        <button className="btn primary add-friend" onClick={() => setTab("add")}>
          <UserPlus size={17} />
          Adicionar amigo
        </button>
      </div>
      <div className="friends-columns">
        <section className="friends-primary">
          {tab === "add" ? (
            <>
              <div className="section-intro">
                <span className="eyebrow">UMA CONEXÃO COMEÇA AQUI</span>
                <h2>Encontre sua galera.</h2>
                <p>Pesquise pelo nome de usuário. Nenhum e-mail é compartilhado.</p>
              </div>
              <form
                className="search-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  void find();
                }}
              >
                <Search size={20} />
                <input
                  aria-label="Pesquisar username"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Digite um username"
                  minLength={1}
                  maxLength={24}
                  required
                />
                <button className="btn primary" disabled={busy}>
                  Pesquisar
                </button>
              </form>
              <ErrorNotice message={error} />
              <div className="people-list">
                {results.map((p) => {
                  const existing = data.friends.find(
                    (f) => f.requester_id === p.id || f.addressee_id === p.id,
                  );
                  return (
                    <div className="person-row" key={p.id}>
                      <Avatar profile={p} />
                      <div className="person-name">
                        <strong>{p.display_name}</strong>
                        <span>@{p.username}</span>
                        {p.bio && <small>{p.bio}</small>}
                      </div>
                      {existing ? (
                        <span className="pill">
                          {existing.status === "accepted" ? "Amigos" : "Pedido pendente"}
                        </span>
                      ) : (
                        <button
                          className="btn primary"
                          disabled={busy}
                          onClick={() => run("friend_request", p.id)}
                        >
                          <UserPlus size={16} />
                          Adicionar
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
              {searched && results.length === 0 && (
                <Empty
                  icon={<Search />}
                  title="Nenhum usuário encontrado"
                  description="Confira o username ou tente uma parte do nome."
                />
              )}
            </>
          ) : (
            <>
              <div className="list-heading">
                <span>{tab === "pending" ? "PEDIDOS DE AMIZADE" : "SUAS CONEXÕES"}</span>
                <span>{tab === "pending" ? pending.length : accepted.length}</span>
              </div>
              <ErrorNotice message={error} />
              <div className="people-list">
                {(tab === "pending" ? pending : accepted).map((f) => {
                  const p = data.profiles.find(
                    (p) => p.id === (f.requester_id === uid ? f.addressee_id : f.requester_id),
                  );
                  return (
                    <div className="person-row" key={f.id}>
                      <Avatar profile={p} />
                      <div className="person-name">
                        <strong>{p?.display_name}</strong>
                        <span>@{p?.username}</span>
                        <small>
                          {tab === "pending"
                            ? f.requester_id === uid
                              ? "Pedido enviado"
                              : "Quer ser seu amigo"
                            : `Status escolhido: ${p?.status}`}
                        </small>
                      </div>
                      <div className="person-actions">
                        {tab === "all" ? (
                          <>
                            <button
                              className="icon-btn"
                              aria-label={`Conversar com ${p?.display_name}`}
                              onClick={() => p && startDm(p.id)}
                            >
                              <MessageCircle />
                            </button>
                            <button
                              className="icon-btn danger-text"
                              aria-label={`Remover ${p?.display_name}`}
                              disabled={busy}
                              onClick={() => run("remove_friend", f.id)}
                            >
                              <X />
                            </button>
                          </>
                        ) : (
                          <>
                            {f.addressee_id === uid && (
                              <button
                                className="icon-btn"
                                aria-label={`Aceitar ${p?.display_name}`}
                                disabled={busy}
                                onClick={() => run("accept_friend", f.id)}
                              >
                                <Check />
                              </button>
                            )}
                            <button
                              className="icon-btn"
                              aria-label={
                                f.requester_id === uid ? "Cancelar pedido" : "Recusar pedido"
                              }
                              disabled={busy}
                              onClick={() =>
                                run(
                                  f.requester_id === uid ? "remove_friend" : "decline_friend",
                                  f.id,
                                )
                              }
                            >
                              <X />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
              {(tab === "pending" ? pending : accepted).length === 0 && (
                <Empty
                  icon={tab === "pending" ? <UserPlus size={34} /> : <Users size={34} />}
                  title={
                    tab === "pending"
                      ? "Nenhum pedido por aqui."
                      : "Tudo fica melhor com companhia."
                  }
                  description={
                    tab === "pending"
                      ? "Quando alguém enviar um pedido, ele aparecerá aqui."
                      : "Adicione seu primeiro amigo e transforme um simples olá em uma boa conversa."
                  }
                >
                  <button className="btn primary" onClick={() => setTab("add")}>
                    <UserPlus size={18} />
                    Adicionar meu primeiro amigo
                    <ArrowRight size={17} />
                  </button>
                </Empty>
              )}
            </>
          )}
          <p className="presence-note">
            O status é escolhido por cada pessoa. Ele não indica presença em tempo real.
          </p>
        </section>
        <aside className="friends-aside">
          <div className="welcome-card">
            <div className="welcome-mini">
              <span className="tiny-diamond" />
              SEU UNIVERSO COMEÇA AQUI
            </div>
            <h3>
              Um espaço.
              <br />
              Muitas conexões.
            </h3>
            <p>Encontre amigos, compartilhe ideias e crie uma comunidade do seu jeito.</p>
            <div className="welcome-geometric">
              <span />
              <span />
              <span />
            </div>
          </div>
          <div className="aside-note">
            <Users size={22} />
            <h3>Conexões, não números.</h3>
            <p>Este espaço cresce com você. Sem pessoas fictícias, apenas conversas reais.</p>
          </div>
          <Development />
        </aside>
      </div>
    </div>
  );
}
