import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Auth } from "@/components/nexus/auth";
import { supabase } from "@/integrations/supabase/client";
import { Loading } from "@/components/nexus/shared";
export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Redefinir senha — NEXUS" },
      { name: "description", content: "Recupere com segurança o acesso à sua conta NEXUS." },
      { property: "og:title", content: "Redefinir senha — NEXUS" },
      { property: "og:description", content: "Recupere seu acesso ao NEXUS." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Reset,
});
function Reset() {
  const [state, setState] = useState("loading");
  useEffect(() => {
    const recovery = window.location.hash.includes("type=recovery");
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" && session) setState("ready");
    });
    supabase.auth
      .getUser()
      .then(({ data }) => setState(recovery && data.user ? "ready" : "invalid"));
    return () => data.subscription.unsubscribe();
  }, []);
  return state === "loading" ? (
    <Loading />
  ) : state === "ready" ? (
    <Auth recovery />
  ) : (
    <div className="invalid-link">
      <h1>Link inválido ou expirado</h1>
      <p>Solicite um novo link de recuperação na tela de entrada.</p>
      <a className="btn primary" href="/">
        Voltar ao NEXUS
      </a>
    </div>
  );
}
