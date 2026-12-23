import { ArchiveDocumentList } from "@/components/ArchiveDocumentList";
import type { ArchiveSearchParams } from "@/lib/archive-filters";

export default function OutgoingDocumentsPage({
  searchParams,
}: {
  searchParams: Promise<ArchiveSearchParams>;
}) {
  return <ArchiveDocumentList documentType="outgoing" searchParams={searchParams} />;
}
