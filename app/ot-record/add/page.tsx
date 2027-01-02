import AddRecordClient from "./AddRecordClient";

export default async function AddRecordPage({
  searchParams,
}: PageProps<"/ot-record/add">) {
  const { record } = await searchParams;
  return <AddRecordClient recordParam={typeof record === "string" ? record : null} />;
}
