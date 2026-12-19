import { useState, type FormEvent } from "react";
import {
  ArrowRight,
  Eye,
  EyeOff,
  LockKeyhole,
  MessageCircle,
  Users,
  Sparkles,
  ArrowLeft,
  Check,
  ShieldCheck,
  AudioLines,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { normalizeUsername, validateUsername, check, errorText } from "@/lib/nexus";
import { Mark, ErrorNotice } from "./shared";
export function Auth({ recovery = false }: { recovery?: boolean }) {
  const [mode, setMode] = useState<"login" | "signup" | "forgot" | "reset">(
    recovery ? "reset" : "login",
  );
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [remember, setRemember] = useState(true);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setSuccess("");
    setBusy(true);
    const d = new FormData(e.currentTarget);
    const email = String(d.get("email") || "");
    const password = String(d.get("password") || "");
    try {
      if (mode === "forgot") {
        check(
          await supabase.auth.resetPasswordForEmail(email, {
            redirectTo: `${window.location.origin}/reset-password`,
          }),
        );
        setSuccess(
          "Se este e-mail estiver cadastrado, você receberá um link para redefinir a senha.",
        );
      } else if (mode === "signup") {
        if (password !== d.get("confirm")) throw new Error("As senhas precisam ser iguais.");
        const username = normalizeUsername(String(d.get("username")));
        const v = validateUsername(username);
        if (v) throw new Error(v);
        check(
          await supabase.auth.signUp({
            email,
            password,
            options: {
              data: { username, display_name: String(d.get("name")).trim() },
              emailRedirectTo: window.location.origin,
            },
          }),
        );
        setSuccess("Conta criada! Confira seu e-mail e confirme o cadastro antes de entrar.");
      } else if (mode === "reset") {
        if (password !== d.get("confirm")) throw new Error("As senhas precisam ser iguais.");
        check(await supabase.auth.updateUser({ password }));
        check(await supabase.auth.signOut());
        window.location.assign("/");
      } else {
        check(await supabase.auth.signInWithPassword({ email, password }));
        if (!remember) {
          sessionStorage.setItem("nexus-session-only", "true");
        } else {
          sessionStorage.removeItem("nexus-session-only");
        }
      }
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }
  function change(m: typeof mode) {
    setMode(m);
    setError("");
    setSuccess("");
  }
  return (
    <div className="auth-page">
      <header className="auth-header">
        <Mark />
        <span className="auth-header-note">SEU MUNDO. SUAS CONEXÕES.</span>
        <span className="header-tag">
          <span />
          Um novo espaço para conectar
        </span>
      </header>
      <main className="auth-main">
        <section className="auth-story">
          <div className="eyebrow">
            <span /> CONEXÕES QUE FAZEM SENTIDO
          </div>
          <h1>
            Seu lugar.
            <br />
            Sua galera.
            <br />
            <span>Seu universo.</span>
          </h1>
          <p className="story-description">
            Conversas que aproximam. Comunidades que inspiram.
            <br className="desktop-only" /> Um espaço para ser você, junto de quem importa.
          </p>
          <div className="connection-art" aria-hidden="true">
            <div className="orbit orbit-one" />
            <div className="orbit orbit-two" />
            <div className="orbit orbit-three" />
            <div className="art-center">
              <Mark small />
            </div>
            <div className="art-node node-chat">
              <MessageCircle />
            </div>
            <div className="art-node node-users">
              <Users />
            </div>
            <div className="art-node node-spark">
              <Sparkles />
            </div>
            <div className="art-node node-audio">
              <AudioLines />
            </div>
            <i className="star s1" />
            <i className="star s2" />
            <i className="star s3" />
            <div className="art-label label-one">Converse. Compartilhe.</div>
            <div className="art-label label-two">Encontre sua comunidade.</div>
          </div>
          <div className="story-features">
            <span>
              <MessageCircle size={16} />
              Conversas de verdade
            </span>
            <span>
              <Users size={16} />
              Seu próprio espaço
            </span>
            <span>
              <ShieldCheck size={16} />
              Você no controle
            </span>
          </div>
        </section>
        <section className="auth-form-area">
          <div className="auth-card">
            <span className="mini-label">BEM-VINDO AO SEU PRÓXIMO ESPAÇO</span>
            <h2>
              {mode === "signup"
                ? "Tudo começa com você."
                : mode === "forgot"
                  ? "Vamos recuperar seu acesso."
                  : mode === "reset"
                    ? "Uma nova senha."
                    : "Bom ter você por aqui."}
            </h2>
            <p className="auth-subtitle">
              {mode === "signup"
                ? "Crie sua conta e encontre novas conexões."
                : mode === "login"
                  ? "Entre e continue de onde a conversa parou."
                  : "Cuide da sua conta com segurança."}
            </p>
            {(mode === "login" || mode === "signup") && (
              <div className="auth-tabs">
                <button
                  onClick={() => change("login")}
                  className={mode === "login" ? "active" : ""}
                >
                  Entrar
                </button>
                <button
                  onClick={() => change("signup")}
                  className={mode === "signup" ? "active" : ""}
                >
                  Criar conta
                </button>
              </div>
            )}
            <form onSubmit={submit}>
              {mode === "signup" && (
                <div className="signup-fields">
                  <label className="field">
                    Seu nome
                    <input
                      name="name"
                      required
                      maxLength={60}
                      autoComplete="name"
                      placeholder="Como quer ser chamado?"
                    />
                  </label>
                  <label className="field">
                    Nome de usuário
                    <input
                      name="username"
                      required
                      minLength={3}
                      maxLength={24}
                      autoCapitalize="none"
                      placeholder="seu_username"
                    />
                    <small>Letras, números e _. Sem espaços.</small>
                  </label>
                </div>
              )}
              {mode !== "reset" && (
                <label className="field">
                  E-mail
                  <input
                    name="email"
                    type="email"
                    required
                    autoComplete="email"
                    placeholder="voce@exemplo.com"
                  />
                </label>
              )}
              {mode !== "forgot" && (
                <>
                  <label className="field">
                    Senha
                    <span className="password-input">
                      <input
                        name="password"
                        type={show ? "text" : "password"}
                        required
                        minLength={8}
                        maxLength={72}
                        autoComplete={mode === "login" ? "current-password" : "new-password"}
                        placeholder={mode === "login" ? "Sua senha" : "Pelo menos 8 caracteres"}
                      />
                      <button
                        type="button"
                        aria-label={show ? "Ocultar senha" : "Mostrar senha"}
                        onClick={() => setShow(!show)}
                      >
                        {show ? <EyeOff size={18} /> : <Eye size={18} />}
                      </button>
                    </span>
                  </label>
                  {(mode === "signup" || mode === "reset") && (
                    <label className="field">
                      Confirmar senha
                      <input
                        name="confirm"
                        type={show ? "text" : "password"}
                        required
                        minLength={8}
                        maxLength={72}
                        autoComplete="new-password"
                        placeholder="Repita sua senha"
                      />
                    </label>
                  )}
                </>
              )}
              {mode === "login" && (
                <div className="login-options">
                  <label>
                    <input
                      type="checkbox"
                      checked={remember}
                      onChange={(e) => setRemember(e.target.checked)}
                    />
                    Lembrar de mim
                  </label>
                  <button className="text-button" type="button" onClick={() => change("forgot")}>
                    Esqueceu a senha?
                  </button>
                </div>
              )}
              <ErrorNotice message={error} />
              {success && (
                <p className="success-notice" role="status">
                  <Check size={18} />
                  {success}
                </p>
              )}
              <button className="btn primary auth-submit" disabled={busy}>
                {busy
                  ? "Aguarde…"
                  : mode === "login"
                    ? "Entrar no NEXUS"
                    : mode === "signup"
                      ? "Criar minha conta"
                      : mode === "forgot"
                        ? "Enviar link de recuperação"
                        : "Salvar nova senha"}
                <ArrowRight size={18} />
              </button>
              {mode === "forgot" && (
                <button type="button" className="back-login" onClick={() => change("login")}>
                  <ArrowLeft size={16} />
                  Voltar para entrar
                </button>
              )}
            </form>
            <div className="auth-divider">
              <span />
              <LockKeyhole size={13} />
              <span />
            </div>
            <p className="auth-footnote">
              Seu espaço começa com confiança.
              <br />
              Seu e-mail nunca aparece para outros usuários.
            </p>
          </div>
          <p className="under-card">
            <span className="tiny-diamond" /> Conexões reais. Possibilidades infinitas.
          </p>
        </section>
      </main>
      <footer className="auth-footer">
        <span>© {new Date().getFullYear()} NEXUS</span>
        <span>Feito para aproximar.</span>
        <span>Português (Brasil)</span>
      </footer>
    </div>
  );
}
