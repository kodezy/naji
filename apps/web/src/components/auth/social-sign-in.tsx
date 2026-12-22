import { Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { DiscordIcon, GoogleIcon } from "@/components/communities/brand-icons";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { authClient } from "@/shared/auth/client";
import { authClientErrorMessage } from "@/shared/auth/error-message";
import { notifyError } from "@/shared/feedback/notify";

type SocialProvider = "google" | "discord";

type SocialSignInProps = {
  callbackURL: string;
};

const PROVIDERS = [
  { provider: "google", name: "Google", Icon: GoogleIcon },
  { provider: "discord", name: "Discord", Icon: DiscordIcon },
] as const;

export function SocialSignIn({ callbackURL }: SocialSignInProps) {
  const { t } = useTranslation("auth");
  const [pending, setPending] = useState<SocialProvider>();

  useEffect(() => {
    const release = () => setPending(undefined);

    window.addEventListener("pageshow", release);

    return () => window.removeEventListener("pageshow", release);
  }, []);

  async function signIn(provider: SocialProvider) {
    setPending(provider);

    try {
      const { error } = await authClient.signIn.social({ provider, callbackURL, errorCallbackURL: errorCallbackURL() });

      if (!error) {
        return;
      }

      notifyError(authClientErrorMessage(error, t("couldNotSignIn")));
    } catch {
      notifyError(t("couldNotSignIn"));
    }

    setPending(undefined);
  }

  return (
    <div className="mt-4 flex flex-col gap-4">
      <div className="flex items-center gap-3 text-xs text-muted-foreground">
        <Separator className="flex-1" />
        {t("orContinueWith")}
        <Separator className="flex-1" />
      </div>

      <div className="grid grid-cols-2 gap-2">
        {PROVIDERS.map(({ provider, name, Icon }) => (
          <Button
            key={provider}
            type="button"
            variant="outline"
            disabled={pending !== undefined}
            aria-label={t("continueWith", { provider: name })}
            onClick={() => signIn(provider)}
          >
            {pending === provider ? <Loader2 className="animate-spin" /> : <Icon className="size-4" />}
            {name}
          </Button>
        ))}
      </div>
    </div>
  );
}

function errorCallbackURL(): string {
  const params = new URLSearchParams(window.location.search);

  if (!params.has("sig")) {
    return "/login";
  }

  params.delete("error");
  params.delete("error_description");

  return `/login?${params}`;
}
