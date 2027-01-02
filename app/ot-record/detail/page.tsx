import OTRecordDetailClient from "../[id]/OTRecordDetailClient";

export default async function OTRecordDetailPage({
  searchParams,
}: PageProps<"/ot-record/detail">) {
  const { record } = await searchParams;
  return <OTRecordDetailClient recordParam={typeof record === "string" ? record : null} />;
}
