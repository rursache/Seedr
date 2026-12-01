export interface SeedrEvent {
  id: number;
  type: string;
  data?: Record<string, unknown>;
  time: number;
}
