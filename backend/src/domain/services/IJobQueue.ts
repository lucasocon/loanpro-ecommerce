export interface IJobQueue {
  send(queueName: string, payload: unknown): Promise<void>;
}
