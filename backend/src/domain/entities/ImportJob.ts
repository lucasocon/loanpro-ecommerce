export type ImportJobStatus = 'pending' | 'processing' | 'completed' | 'failed';

export interface ImportError {
  rowNumber: number;
  field: string | null;
  rawValue: string | null;
  message: string;
}

export interface ImportJob {
  id: string;
  filename: string;
  status: ImportJobStatus;
  totalRows: number;
  importedRows: number;
  failedRows: number;
  errors: ImportError[];
  createdAt: Date;
  completedAt: Date | null;
}
