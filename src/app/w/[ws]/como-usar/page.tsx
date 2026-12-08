import { Card, CardHeader, PageHeader } from "@/components/ui";
import { FULL_TUTORIAL } from "@/lib/tutorials";
import { FullTutorial, MicroList } from "./guide";

export const metadata = { title: "Como usar" };

export default function ComoUsarPage() {
  return (
    <>
      <PageHeader eyebrow="Ajuda" title="Como usar" subtitle="Vídeos curtos para aprender cada parte do app, no seu ritmo." />
      <Card className="mb-5">
        <CardHeader title={FULL_TUTORIAL.title} subtitle={`${FULL_TUTORIAL.minutes} minutos · toque num capítulo para pular direto para ele`} />
        <div className="p-4 sm:p-5"><FullTutorial /></div>
      </Card>
      <Card>
        <CardHeader title="Por tema" subtitle="Menos de um minuto cada" />
        <div className="p-4 sm:p-5"><MicroList /></div>
      </Card>
    </>
  );
}
