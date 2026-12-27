"use client";

import { ArrowLeft, Copy, LoaderCircle, Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

import { useAuth } from "@/components/auth-provider";
import { PointsTable } from "@/components/points-table";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/i18n/config";
import { can } from "@/lib/auth/permissions";
import { ERROR_MESSAGES } from "@/lib/errors";
import { getFirebaseClient } from "@/lib/firebase/client";
import { deleteTemplate, updateTemplate, watchTemplate, type Template } from "@/lib/templates";

import { TemplateForm } from "../template-form";
import { formatWhen, toErrorCode, type TemplateTexts } from "../shared";

export function TemplateDetail({ lang, t }: { lang: Locale; t: TemplateTexts }) {
  const auth = useAuth();
  const router = useRouter();
  const id = useSearchParams().get("id") ?? "";
  const [item, setItem] = useState<Template | null | undefined>(undefined);
  const [editing, setEditing] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const tt = t.templates;

  const ready = auth.status === "ready";
  useEffect(() => {
    if (!ready || !id) return;
    return watchTemplate(getFirebaseClient().db, id, setItem, (e) => setMessage({ kind: "error", text: ERROR_MESSAGES[toErrorCode(e)][lang] }));
  }, [ready, id, lang]);

  if (auth.status !== "ready") return null;
  const actor = { uid: auth.user.uid, username: auth.profile.username };
  const canWrite = can(auth.profile.role, "templates.write");
  const canDelete = can(auth.profile.role, "records.delete");
  const back = (
    <Link href={`/${lang}/templates/`} className="text-muted-foreground inline-flex items-center gap-1 text-sm">
      <ArrowLeft className="size-4" aria-hidden /> {tt.back}
    </Link>
  );
  if (!id || item === null) return <div className="grid gap-6">{back}<p className="text-muted-foreground">{tt.notFound}</p></div>;
  if (item === undefined) return <LoaderCircle className="text-muted-foreground mx-auto size-6 animate-spin" aria-hidden />;
  const x = item;

  async function onDelete() {
    if (!window.confirm(tt.deleteConfirm.replace("{name}", x.name))) return;
    try {
      await deleteTemplate(getFirebaseClient().db, actor, x.id, x.name);
      router.replace(`/${lang}/templates/`);
    } catch (e) {
      setMessage({ kind: "error", text: ERROR_MESSAGES[toErrorCode(e)][lang] });
    }
  }

  return (
    <div className="grid min-w-0 gap-6">
      {back}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight" data-testid="template-name">{x.name}</h1>
            <Badge variant={x.status === "active" ? "secondary" : "outline"}>{tt.statuses[x.status]}</Badge>
          </div>
          <p className="text-muted-foreground mt-1 text-sm">
            {t.garments.categories[x.category]} · {x.sizes.join(", ")} · {tt.pointsCount.replace("{n}", String(x.points.length))}
          </p>
          {x.updatedBy && (
            <p className="text-muted-foreground mt-1 text-xs">
              {tt.lastUpdate.replace("{who}", x.updatedBy).replace("{when}", formatWhen(x.updatedAt, lang))}
            </p>
          )}
        </div>
        {!editing && (
          <div className="flex flex-wrap gap-2">
            {canWrite && <Button variant="outline" onClick={() => setEditing(true)}><Pencil /> {tt.edit}</Button>}
            {canWrite && (
              <Button variant="outline" asChild>
                <Link href={`/${lang}/templates/new/?from=${encodeURIComponent(x.id)}`}><Copy /> {tt.duplicate}</Link>
              </Button>
            )}
            {canDelete && <Button variant="outline" onClick={onDelete}><Trash2 /> {tt.delete}</Button>}
          </div>
        )}
      </div>
      {message && (
        <Alert variant={message.kind === "error" ? "destructive" : "default"} role={message.kind === "error" ? "alert" : "status"}>
          <AlertDescription>{message.text}</AlertDescription>
        </Alert>
      )}
      {!canWrite && <p className="text-muted-foreground text-sm">{tt.readOnly}</p>}
      {editing ? (
        <TemplateForm
          lang={lang} t={t} initial={x} submitLabel={tt.save}
          onSubmit={async (input) => {
            await updateTemplate(getFirebaseClient().db, actor, x.id, input);
            setEditing(false);
            setMessage({ kind: "ok", text: tt.saved });
          }}
          onCancel={() => setEditing(false)}
        />
      ) : (
        <>
          <PointsTable points={x.points} sizes={x.sizes} lang={lang} t={t.points} />
          {x.notes && <p className="text-sm whitespace-pre-wrap">{x.notes}</p>}
          <p className="text-muted-foreground text-xs">{tt.copyHint}</p>
        </>
      )}
    </div>
  );
}
