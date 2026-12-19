import { useState } from "react";
import type { User } from "@supabase/supabase-js";
import {
  Bell,
  Shield,
  Palette,
  UserRound,
  Accessibility,
  LogOut,
  Check,
  Upload,
  Globe,
  LockKeyhole,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { check, errorText, upload, normalizeUsername, validateUsername } from "@/lib/nexus";
import type { AppData } from "./nexus";
import { Avatar, Choice, ErrorNotice } from "./shared";
import { toast } from "sonner";
export function SettingsView({
  data,
  user,
  refresh,
}: {
  data: AppData;
  user: User;
  refresh: () => Promise<void>;
}) {
  const [tab, setTab] = useState("profile");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState(data.profile.status);
  const [avatar, setAvatar] = useState<File | null>(null);
  const tabs = [
    { id: "profile", label: "Conta e perfil", icon: UserRound },
    { id: "privacy", label: "Privacidade", icon: Shield },
    { id: "notifications", label: "Notificações", icon: Bell },
    { id: "appearance", label: "Aparência", icon: Palette },
    { id: "accessibility", label: "Acessibilidade", icon: Accessibility },
    { id: "sessions", label: "Sessões e segurança", icon: LockKeyhole },
  ];
  async function save(fn: () => Promise<unknown>) {
    setBusy(true);
    setError("");
    try {
      await fn();
      await refresh();
      toast.success("Configurações salvas.");
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  async function setting(values: Partial<AppData["settings"]>) {
    await save(async () =>
      check(await supabase.from("user_settings").update(values).eq("user_id", user.id)),
    );
  }
  return (
    <div className="settings-page">
      <nav className="settings-tabs" aria-label="Categorias de configurações">
        {tabs.map((t) => (
          <button
            className={tab === t.id ? "active" : ""}
            key={t.id}
            onClick={() => {
              setTab(t.id);
              setError("");
            }}
          >
            <t.icon size={18} />
            {t.label}
          </button>
        ))}
      </nav>
      <section className="settings-body">
        <span className="eyebrow">DO SEU JEITO</span>
        <h2>{tabs.find((t) => t.id === tab)?.label}</h2>
        <ErrorNotice message={error} />
        {tab === "profile" && (
          <>
            <div className="profile-banner" />
            <div className="profile-heading">
              <Avatar profile={data.profile} size="large" />
              <div>
                <h3>{data.profile.display_name}</h3>
                <p>@{data.profile.username}</p>
              </div>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                void save(async () => {
                  const username = normalizeUsername(String(f.get("username")));
                  const err = validateUsername(username);
                  if (err) throw new Error(err);
                  let path: string | null = null;
                  try {
                    if (avatar) path = await upload(avatar, user.id, true);
                    check(
                      await supabase
                        .from("profiles")
                        .update({
                          username,
                          display_name: String(f.get("name")).trim(),
                          bio: String(f.get("bio")),
                          status,
                          avatar_url: path ?? data.profile.avatar_url,
                          updated_at: new Date().toISOString(),
                        })
                        .eq("id", user.id),
                    );
                    setAvatar(null);
                  } catch (e) {
                    if (path) await supabase.storage.from("nexus-files").remove([path]);
                    throw e;
                  }
                });
              }}
            >
              <label className="field">
                Avatar{" "}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => setAvatar(e.target.files?.[0] ?? null)}
                />
                <small>JPG, PNG ou WebP. Até 2 MB. Visível para usuários autenticados.</small>
              </label>
              <label className="field">
                Nome de exibição
                <input
                  name="name"
                  defaultValue={data.profile.display_name}
                  required
                  maxLength={60}
                />
              </label>
              <label className="field">
                Nome de usuário
                <input
                  name="username"
                  defaultValue={data.profile.username}
                  required
                  minLength={3}
                  maxLength={24}
                />
              </label>
              <label className="field">
                Sobre você
                <textarea
                  name="bio"
                  defaultValue={data.profile.bio}
                  maxLength={500}
                  placeholder="Um pouco sobre você…"
                />
              </label>
              <Choice
                label="Status escolhido (não é presença online)"
                value={status}
                onChange={setStatus}
                options={["disponível", "ocupado", "ausente", "invisível"].map((v) => ({
                  value: v,
                  label: v,
                }))}
              />
              <button className="btn primary" disabled={busy}>
                <Check size={18} />
                {busy ? "Salvando…" : "Salvar perfil"}
              </button>
            </form>
            <div className="setting-info">
              <Globe size={18} />
              Idioma: Português (Brasil). Outros idiomas estão planejados.
            </div>
          </>
        )}
        {tab === "privacy" && (
          <>
            <p className="settings-description">
              Escolha como novas pessoas podem se conectar com você.
            </p>
            <Toggle
              title="Receber pedidos de amizade"
              description="Permitir que usuários encontrem seu perfil e enviem um pedido. A busca de perfis continua disponível."
              checked={data.settings.allow_requests}
              disabled={busy}
              onChange={(v) => setting({ allow_requests: v })}
            />
            <div className="setting-info">
              <Shield size={20} />
              Seu e-mail é privado. Conversas e comunidades só podem ser acessadas por seus membros.
            </div>
            <div className="planned">
              <span className="pill">Planejado</span>
              <h3>Bloqueio e controles avançados</h3>
              <p>
                Bloquear usuários e configurar permissões detalhadas ainda não estão disponíveis.
              </p>
            </div>
          </>
        )}
        {tab === "notifications" && (
          <>
            <Toggle
              title="Destaques de notificações"
              description="Exibir avisos de novas solicitações dentro do app. O histórico sempre fica disponível na aba Notificações."
              checked={data.settings.notifications_enabled}
              disabled={busy}
              onChange={(v) => setting({ notifications_enabled: v })}
            />
            <div className="planned">
              <span className="pill">Não habilitado</span>
              <h3>Notificações fora do NEXUS</h3>
              <p>Push, sons e avisos por e-mail não estão habilitados.</p>
            </div>
          </>
        )}
        {tab === "appearance" && (
          <>
            <p className="settings-description">
              Um espaço que combina com você. Sua escolha fica salva na conta.
            </p>
            <div className="theme-options">
              {[
                { value: "dark", label: "Escuro", description: "O universo NEXUS original" },
                { value: "light", label: "Claro", description: "Mais luz para suas conversas" },
              ].map((t) => (
                <button
                  disabled={busy}
                  aria-pressed={data.settings.theme === t.value}
                  className={`theme-option ${t.value} ${data.settings.theme === t.value ? "selected" : ""}`}
                  key={t.value}
                  onClick={() => setting({ theme: t.value })}
                >
                  <div className="theme-preview">
                    <span />
                    <div>
                      <i />
                      <i />
                      <i />
                    </div>
                  </div>
                  <strong>{t.label}</strong>
                  <small>{t.description}</small>
                </button>
              ))}
            </div>
          </>
        )}
        {tab === "accessibility" && (
          <>
            <Toggle
              title="Reduzir movimento"
              description="Desativar animações e transições da interface."
              checked={data.settings.reduced_motion}
              disabled={busy}
              onChange={(v) => setting({ reduced_motion: v })}
            />
            <Toggle
              title="Texto ampliado"
              description="Aumentar o tamanho do texto para facilitar a leitura."
              checked={data.settings.large_text}
              disabled={busy}
              onChange={(v) => setting({ large_text: v })}
            />
            <div className="setting-info">
              O NEXUS respeita a preferência de movimento reduzido do seu dispositivo e oferece
              navegação por teclado.
            </div>
          </>
        )}
        {tab === "sessions" && (
          <>
            <div className="account-email">
              <span>E-mail da sua conta (privado)</span>
              <strong>{user.email}</strong>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                void save(async () => {
                  if (f.get("password") !== f.get("confirm"))
                    throw new Error("As senhas precisam ser iguais.");
                  check(
                    await supabase.auth.updateUser({
                      password: String(f.get("password")),
                      current_password: String(f.get("current")),
                    }),
                  );
                });
              }}
            >
              <h3>Alterar senha</h3>
              <label className="field">
                Senha atual
                <input name="current" type="password" required autoComplete="current-password" />
              </label>
              <label className="field">
                Nova senha
                <input
                  name="password"
                  type="password"
                  required
                  minLength={8}
                  maxLength={72}
                  autoComplete="new-password"
                />
              </label>
              <label className="field">
                Confirmar nova senha
                <input
                  name="confirm"
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                />
              </label>
              <button className="btn primary" disabled={busy}>
                Alterar senha
              </button>
            </form>
            <div className="session-actions">
              <button
                className="btn danger"
                disabled={busy}
                onClick={() =>
                  save(async () => check(await supabase.auth.signOut({ scope: "local" })))
                }
              >
                <LogOut size={18} />
                Sair deste dispositivo
              </button>
              <button
                className="btn"
                disabled={busy}
                onClick={() =>
                  save(async () => check(await supabase.auth.signOut({ scope: "global" })))
                }
              >
                Encerrar todas as sessões
              </button>
            </div>
            <p className="settings-description">
              A lista detalhada de dispositivos está planejada. Ao encerrar todas as sessões, tokens
              já emitidos podem permanecer válidos até expirar.
            </p>
          </>
        )}
      </section>
    </div>
  );
}
function Toggle({
  title,
  description,
  checked,
  disabled,
  onChange,
}: {
  title: string;
  description: string;
  checked: boolean;
  disabled: boolean;
  onChange: (v: boolean) => Promise<void>;
}) {
  return (
    <div className="setting-row">
      <div>
        <h3>{title}</h3>
        <p>{description}</p>
      </div>
      <button
        role="switch"
        aria-label={title}
        aria-checked={checked}
        disabled={disabled}
        className={`toggle ${checked ? "on" : ""}`}
        onClick={() => onChange(!checked)}
      >
        <span />
      </button>
    </div>
  );
}
