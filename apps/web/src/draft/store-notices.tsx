import { appStore } from "../app-store.ts"
import { home } from "../copy/id/home.ts"
import { useStore } from "../store/use-store.ts"
import { Notice } from "../ui/notice.tsx"

/** Only the notices that say progress is no longer being saved; the rest belong to the home screen. */
export function StoreNotices() {
  const { notices } = useStore(appStore)
  return notices
    .filter((code) => code === "not-saved" || code === "other-tab" || code === "newer-version")
    .map((code) => (
      <Notice key={code} tone="warning" title={home.notices[code].title} onDismiss={() => appStore.dismissNotice(code)}>
        {home.notices[code].body}
      </Notice>
    ))
}
