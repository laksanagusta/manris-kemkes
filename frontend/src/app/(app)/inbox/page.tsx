import { redirect } from "next/navigation";

export default async function InboxPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string }>;
}) {
  const { type } = await searchParams;
  if (type === "working_paper") redirect("/risk/working-papers?status=my_signing");
  redirect("/risk/register?status=my_approvals");
}
