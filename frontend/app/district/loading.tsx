/**
 * Loading boundary for /district. The page waits on three shared sources on the server (about 1–1.5 s on prod
 * for a 小選挙区), so without this a click on 「この区の議員を比べる」 showed nothing until the whole page arrived.
 * Same heading and intro as page.tsx, a visible loading line, then member-card-shaped skeletons.
 */
import { Heading } from "@/app/components/shared/Card";
import { PageShell } from "@/app/components/shared/PageShell";
import { Spinner } from "@/app/components/shared/states";
import { Bone } from "@/app/components/dashboard/Skeletons";

function CardBone() {
  return (
    <div className="rounded-2xl border border-line-subtle bg-surface p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1">
          <Bone className="h-5 w-28" />
          <Bone className="mt-2 h-3 w-20" />
        </div>
        <Bone className="h-6 w-16 rounded-full" />
      </div>
      <Bone className="mt-4 h-3 w-full" />
      <Bone className="mt-2 h-3 w-4/5" />
      <Bone className="mt-4 h-8 w-full" />
    </div>
  );
}

function SectionBone({ cards }: { cards: number }) {
  return (
    <section className="space-y-3">
      <Bone className="h-5 w-40" />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: cards }, (_, i) => (
          <CardBone key={i} />
        ))}
      </div>
    </section>
  );
}

export default function DistrictLoading() {
  return (
    <PageShell>
      <Heading level={1}>選挙区から議員を探す</Heading>
      <p className="mt-2 mb-6 max-w-2xl text-body-md text-ink-muted">
        都道府県と小選挙区を選ぶと、その地域から選ばれた衆議院と参議院の現職議員が表示されます。
      </p>
      <div className="space-y-6" aria-busy>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Bone className="h-11 w-full rounded-full" />
          <Bone className="h-11 w-full rounded-full" />
        </div>
        <p role="status" className="flex min-h-5 items-center gap-2 text-body-sm text-ink-muted">
          <Spinner />
          議員の一覧を読み込み中…
        </p>
        <div className="space-y-10">
          <SectionBone cards={1} />
          <SectionBone cards={3} />
        </div>
      </div>
    </PageShell>
  );
}
