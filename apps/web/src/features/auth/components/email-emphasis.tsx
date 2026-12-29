import { Trans } from "react-i18next";

type EmailEmphasisProps = {
  i18nKey: "checkEmailDescription" | "deleteAccountDescription" | "forgotSentDescription" | "unverifiedPrompt";
  email: string;
};

export function EmailEmphasis({ i18nKey, email }: EmailEmphasisProps) {
  return (
    <Trans
      i18nKey={i18nKey}
      ns="auth"
      values={{ email }}
      components={{ strong: <strong className="font-medium text-foreground" /> }}
    />
  );
}
