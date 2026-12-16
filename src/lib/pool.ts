import type { Part } from "../components/ui";
import type { Progress } from "./storage";
import { chunkEven } from "./util";

/** Chia danh sách (đã sắp theo thứ tự) thành các nhóm ~15 mục. */
export const groupsOf = <T,>(items: T[]) => chunkEven(items, 15);

/** Lọc danh sách theo nhóm đang chọn. */
export function filterPart<T extends { id: string }>(items: T[], part: Part, p: Progress): T[] {
  if (part === "all") return items;
  if (part === "unk") return items.filter((x) => !p.known[x.id]);
  if (part === "weak") return items.filter((x) => (p.weak[x.id] ?? 0) > 0);
  return groupsOf(items)[part] ?? items;
}
