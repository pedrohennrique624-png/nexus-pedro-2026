import { createFileRoute } from "@tanstack/react-router";
import { Nexus } from "@/components/nexus/nexus";
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "NEXUS — Seu lugar. Sua galera. Seu universo." },
      {
        name: "description",
        content:
          "Converse com amigos e crie suas comunidades no NEXUS. Um espaço original para conexões reais.",
      },
      { property: "og:title", content: "NEXUS — Conexões que fazem sentido" },
      {
        property: "og:description",
        content: "Seu mundo, suas conexões. Conversas e comunidades em um só espaço.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Nexus,
});
