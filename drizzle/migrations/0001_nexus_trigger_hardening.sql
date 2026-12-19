revoke execute on function public.signup_profile() from public,anon,authenticated;
revoke execute on function public.validate_message() from public,anon,authenticated;
create function public.validate_avatar() returns trigger language plpgsql set search_path=public as $$begin if new.avatar_url is not null and new.avatar_url not like new.id::text||'/avatar/%' then raise exception 'Avatar inválido';end if;return new;end$$;
create trigger avatar_validation before update on public.profiles for each row execute function public.validate_avatar();
create function public.validate_notification() returns trigger language plpgsql set search_path=public as $$begin if new.user_id<>old.user_id or new.actor_id is distinct from old.actor_id or new.entity_id is distinct from old.entity_id or new.type<>old.type or new.created_at<>old.created_at then raise exception 'Somente o estado de leitura pode ser alterado';end if;return new;end$$;
create trigger notification_validation before update on public.notifications for each row execute function public.validate_notification();
revoke execute on function public.validate_avatar(),public.validate_notification() from public,anon,authenticated;