import { useEffect, useState, type ReactNode } from "react";
import { ArrowUpRight, LoaderCircle, Hexagon } from "lucide-react";
import { signedUrl, type Profile } from "@/lib/nexus";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import {
  Select,
  SelectTrigger,
  SelectContent,
  SelectItem,
  SelectValue,
} from "@/components/ui/select";
export function Mark({ small = false }: { small?: boolean }) {
  return (
    <span className={`brand ${small ? "small" : ""}`}>
      <span className="brand-symbol">
        <Hexagon />
        <span />
      </span>
      {!small && (
        <span>
          NEXUS<span className="brand-dot">.</span>
        </span>
      )}
    </span>
  );
}
export function Avatar({
  profile,
  size = "normal",
}: {
  profile: Pick<Profile, "display_name" | "avatar_url"> | undefined;
  size?: string;
}) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    let active = true;
    setUrl("");
    if (profile?.avatar_url)
      signedUrl(profile.avatar_url)
        .then((v) => {
          if (active) setUrl(v);
        })
        .catch(() => {});
    return () => {
      active = false;
    };
  }, [profile?.avatar_url]);
  return (
    <span className={`avatar ${size}`}>
      {url ? (
        <img src={url} alt="" />
      ) : (
        profile?.display_name.slice(0, 2).toUpperCase() || <Hexagon size={20} />
      )}
    </span>
  );
}
export function Empty({
  icon,
  title,
  description,
  children,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <div className="empty">
      <div className="empty-symbol">{icon}</div>
      <h2>{title}</h2>
      <p>{description}</p>
      {children}
    </div>
  );
}
export function Loading() {
  return (
    <div className="loading" role="status">
      <LoaderCircle className="spin" />
      Carregando seu espaço…
    </div>
  );
}
export function Modal({
  title,
  description,
  children,
  onClose,
}: {
  title: string;
  description: string;
  children: ReactNode;
  onClose: () => void;
}) {
  return (
    <Dialog
      open
      onOpenChange={(v) => {
        if (!v) onClose();
      }}
    >
      <DialogContent className="nexus-modal">
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
        {children}
      </DialogContent>
    </Dialog>
  );
}
export function Choice({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (v: string) => void;
}) {
  return (
    <div className="field">
      <span>{label}</span>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger aria-label={label}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((o) => (
            <SelectItem value={o.value} key={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
export function Primary({ children, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button className="btn primary" {...props}>
      {children}
    </button>
  );
}
export function ErrorNotice({ message }: { message: string }) {
  return message ? (
    <p role="alert" className="error-notice">
      {message}
    </p>
  ) : null;
}
export function Development() {
  return (
    <div className="development">
      <span className="eyebrow">O PRÓXIMO CAPÍTULO</span>
      <h3>Mais maneiras de se conectar.</h3>
      <p>
        Voz, vídeo e compartilhamento de tela estão em desenvolvimento. Nenhuma chamada está
        habilitada.
      </p>
      <span className="pill">
        Em desenvolvimento <ArrowUpRight size={13} />
      </span>
    </div>
  );
}
