export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

type Table<Row, Insert = Partial<Row>> = {
  Row: Row;
  Insert: Insert;
  Update: Partial<Insert>;
  Relationships: [];
};

export type PublicUser = {
  id: number;
  name: string;
  email: string;
  role: string;
  organization_id: number | null;
  kdkmp_id: number | null;
  email_verified_at: string | null;
  is_active: boolean;
  whatsapp_wa_id: string | null;
  created_at: string | null;
  updated_at: string | null;
};

export type Kdkmp = {
  id: number;
  organization_id: number;
  name: string;
  village: string | null;
  district: string | null;
  regency: string | null;
  created_at: string | null;
  updated_at: string | null;
};

export type Task = {
  id: number;
  organization_id: number;
  kdkmp_id: number;
  created_by: number;
  title: string;
  description: string | null;
  instructions: string | null;
  category: string;
  source: string | null;
  assignee_id: number | null;
  deadline: string | null;
  priority: string;
  status: string;
  notes: string | null;
  created_at: string | null;
  updated_at: string | null;
};

export type LinkRecord = {
  id: number;
  organization_id: number;
  kdkmp_id: number;
  created_by: number;
  task_id: number | null;
  title: string;
  url: string;
  type: string;
  description: string | null;
  source: string | null;
  category: string;
  status: string;
  deadline: string | null;
  created_at: string | null;
  updated_at: string | null;
};

export type IncomingMessage = {
  id: number;
  organization_id: number | null;
  kdkmp_id: number | null;
  provider_message_id: string | null;
  sender_wa_id: string | null;
  sender_name: string | null;
  message_text: string;
  extracted_payload: Json | null;
  review_status: string;
  task_id: number | null;
  received_at: string;
  reviewed_at: string | null;
  created_at: string | null;
  updated_at: string | null;
};

export type ArchiveDocument = {
  id: number;
  organization_id: number;
  kdkmp_id: number;
  created_by: number;
  document_type: string | null;
  document_number: string | null;
  title: string;
  description: string | null;
  category: string;
  file_path: string;
  document_date: string | null;
  status: string;
  created_at: string | null;
  updated_at: string | null;
};

export type DailyFinancial = {
  id: number;
  organization_id: number;
  kdkmp_id: number;
  created_by: number;
  updated_by: number;
  entry_date: string;
  actual_revenue: number;
  actual_hpp: number;
  created_at: string;
  updated_at: string;
};

export type Pengeluaran = {
  id: string;
  organization_id: number;
  kdkmp_id: number;
  created_by: number;
  tanggal: string;
  nominal: number;
  sumber: string;
  keterangan: string;
  bukti_url: string | null;
  created_at: string;
};

export type PemasukanLainnya = {
  id: string;
  organization_id: number;
  kdkmp_id: number;
  created_by: number;
  tanggal: string;
  kategori: string;
  nama_pemasukan: string;
  sumber: string;
  deskripsi: string | null;
  nominal: number;
  metode_pembayaran: string;
  bukti_url: string | null;
  created_at: string;
};

export type Database = {
  public: {
    Tables: {
      organizations: Table<{
        id: number;
        name: string;
        code: string | null;
        created_at: string | null;
        updated_at: string | null;
      }>;
      kdkmps: Table<Kdkmp>;
      users: Table<PublicUser>;
      kdkmp_memberships: Table<{
        user_id: number;
        organization_id: number;
        kdkmp_id: number;
        created_at: string | null;
        updated_at: string | null;
      }>;
      tasks: Table<Task, Omit<Task, "id">>;
      links: Table<LinkRecord, Omit<LinkRecord, "id">>;
      incoming_messages: Table<
        IncomingMessage,
        Omit<IncomingMessage, "id">
      >;
      documents: Table<ArchiveDocument, Omit<ArchiveDocument, "id">>;
      kdkmp_daily_financials: Table<DailyFinancial, Omit<DailyFinancial, "id">>;
      pengeluaran: Table<Pengeluaran, Omit<Pengeluaran, "id"> & { id?: string }>;
      pemasukan_lainnya: Table<PemasukanLainnya, Omit<PemasukanLainnya, "id"> & { id?: string }>;
      whatsapp_sender_mappings: Table<{
        id: number;
        sender_wa_id: string;
        user_id: number | null;
        organization_id: number;
        kdkmp_id: number;
        verified_by: number | null;
        verified_at: string | null;
        created_at: string | null;
        updated_at: string | null;
      }>;
      audit_logs: Table<{
        id: number;
        actor_id: number | null;
        action: string;
        subject_type: string;
        subject_id: number | null;
        before: Json | null;
        after: Json | null;
        created_at: string;
      }>;
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
