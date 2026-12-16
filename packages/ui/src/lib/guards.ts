export function isFunction<Value>(
  value: Value
): value is Extract<Value, (...args: readonly never[]) => void> {
  return typeof value === "function";
}
