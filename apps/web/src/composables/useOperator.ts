import { inject, type InjectionKey } from 'vue';
import type { usePlayroom } from './usePlayroom';

export type OperatorApi = ReturnType<typeof usePlayroom>;

export const operatorApiKey: InjectionKey<OperatorApi> = Symbol('operatorApi');

export function useOperator(): OperatorApi {
  const api = inject(operatorApiKey);
  if (!api) {
    throw new Error('Operator pages must be rendered inside the operator layout.');
  }
  return api;
}
