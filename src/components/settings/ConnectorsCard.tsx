import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useAgent, useUpdateAgent } from "@/api/agent";
import { api, errorMessage } from "@/api/client";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

/** Setting up Notion (Phase 12 item 100), opened from its card on the Customize page. */
export function ConnectorsCard({ bare = false }: { bare?: boolean }) {
  const { t } = useTranslation();
  const agent = useAgent();
  const update = useUpdateAgent();
  const [token, setToken] = useState("");
  const test = useMutation({
    mutationFn: () => api<{ name: string; workspace: string }>("/api/agent/connectors/notion/test", { method: "POST" }),
  });
  const s = agent.data?.settings;
  if (!s) return null;
  const set = !!s.notion_token_set;

  return (
    <Card className="grid gap-2 text-[12.5px]">
      {!bare && <CardTitle>{t("connectors.title")}</CardTitle>}
      {!bare && <p className="text-mute wrap-anywhere">{t("connectors.intro")}</p>}
      {!bare && <h3 className="mt-1 font-semibold">Notion</h3>}
      <ol className="list-decimal pl-5 text-mute wrap-anywhere">
        <li>{t("connectors.notionStep1")}</li>
        <li>{t("connectors.notionStep2")}</li>
        <li>{t("connectors.notionStep3")}</li>
      </ol>
      <form
        className="flex flex-wrap gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (token.trim()) update.mutate({ notion_token: token.trim() }, { onSuccess: () => setToken("") });
        }}
      >
        <Input
          type="password"
          autoComplete="off"
          className="min-w-0 flex-1"
          aria-label={t("connectors.notionToken")}
          placeholder={set ? t("connectors.tokenSaved") : t("connectors.notionToken")}
          value={token}
          onChange={(e) => setToken(e.target.value)}
        />
        <Button type="submit" variant="primary" disabled={!token.trim() || update.isPending}>
          {t("common.save")}
        </Button>
        {set && (
          <>
            <Button type="button" disabled={test.isPending} onClick={() => test.mutate()}>
              {t("connectors.test")}
            </Button>
            <Button type="button" variant="danger" onClick={() => update.mutate({ notion_token: "" })}>
              {t("agent.remove")}
            </Button>
          </>
        )}
      </form>
      {test.isSuccess && (
        <p role="status" className="text-ok wrap-anywhere">
          {t("connectors.testOk", { name: test.data.name || "?", workspace: test.data.workspace || "?" })}
        </p>
      )}
      {(test.isError || update.isError) && (
        <p role="alert" className="text-rec wrap-anywhere">
          {errorMessage(t, test.error ?? update.error)}
        </p>
      )}
      <p className="text-warn wrap-anywhere">{t("connectors.notionPrivacy")}</p>
    </Card>
  );
}
