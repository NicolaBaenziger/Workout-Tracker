import { liveQuery } from 'dexie'
import { onUnmounted, shallowRef, type Ref } from 'vue'

/** Vue equivalent of dexie-react-hooks' useLiveQuery: subscribes to a Dexie liveQuery and exposes it as a ref. */
export function useLiveQuery<T>(querier: () => T | Promise<T>, initialValue: T): Ref<T> {
  const result = shallowRef(initialValue) as Ref<T>

  const subscription = liveQuery(querier).subscribe({
    next: (value) => {
      result.value = value
    },
    error: (err) => {
      console.error('useLiveQuery subscription error', err)
    },
  })

  onUnmounted(() => subscription.unsubscribe())

  return result
}
