export interface WidgetEmitter {
  on(name: string, cb: (...args: unknown[]) => void): unknown;
  off(name: string, cb: (...args: unknown[]) => void): unknown;
}
