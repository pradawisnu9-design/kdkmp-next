import { ArchiveDocumentList } from "@/components/ArchiveDocumentList";
import type { ArchiveSearchParams } from "@/lib/archive-filters";

export default function IncomingDocumentsPage({
  searchParams,
}: {
  searchParams: Promise<ArchiveSearchParams>;
}) {
  return <ArchiveDocumentList documentType="incoming" searchParams={searchParams} />;
}
