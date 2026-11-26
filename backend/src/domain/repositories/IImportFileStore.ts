export interface IImportFileStore {
  save(buffer: Buffer): Promise<string>;
  load(id: string): Promise<Buffer>;
  delete(id: string): Promise<void>;
}
