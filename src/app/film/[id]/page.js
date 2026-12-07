import { Suspense } from "react";
import { redirect } from "next/navigation";

async function FilmRedirectInner({ params }) {
  const { id } = await params;
  redirect(`/ruang/${encodeURIComponent(id || "")}`);
}

export default function FilmDetailRedirectPage({ params }) {
  return (
    <Suspense fallback={null}>
      <FilmRedirectInner params={params} />
    </Suspense>
  );
}
