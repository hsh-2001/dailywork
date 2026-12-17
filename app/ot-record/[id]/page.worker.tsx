import OTRecordDetailClient from "./OTRecordDetailClient";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <OTRecordDetailClient id={id} />;
}
